import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { koreaDayStartIso, todayInKorea } from "@/lib/korea-date";
import { summarizeChildDay, type ChildDaySummary, type DayRecord } from "@/lib/day-summary";
import { findSignals, type CareSignal, type CareSignalRule } from "@/lib/care-signals";
import {
  checkLetter,
  evaluateDay,
  healthFacts,
  isSickDay,
  koreaDayOf,
  LETTER_MIN_RECORDS,
  LETTER_MODEL,
  letterInput,
  letterParams,
  monthsOn,
  parseLetter,
  pickCareFacts,
  shiftDay,
  sleepWeek,
  type CareFact,
  type HealthFacts,
  type LetterChild,
  type LetterContext,
  type LetterInput,
  type NormRow,
} from "@/lib/daily-letter";

// 육아 비서 편지 만들기 (S30, Q51): 밤에 Message Batches로 한꺼번에 보내고, 끝나면 받아서 칸별로 검사해 저장한다
// - 보내기: 매일 0시 10분(한국 시간) Vercel Cron → /api/cron/letters?step=submit (어제 날짜)
// - 받기: 1시 10분 · 3시 10분 Cron → step=collect. 하루 정리를 열었을 때 아직 pending이면 그 자리에서도 한 번 받는다
// - 편지 동의를 켠 집만, 기록 3개 이상인 날만, 아이 · 날짜마다 한 번
// - 쓰기는 서버 비밀 키(lib/supabase/admin.ts)로만 한다. Anthropic은 Batch 결과를 29일 보관한다(동의 문구에 적음)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = SupabaseClient<any, any, any>;

const shortDay = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric" });

/** 편지 첫 문장의 날짜: 읽는 날 기준 어제면 "어제", 아니면 "12월 10일에" */
export function letterDayLabel(day: string) {
  return day === shiftDay(todayInKorea(), -1) ? "어제" : `${shortDay.format(new Date(`${day}T12:00:00+09:00`))}에`;
}

export type LetterDay = {
  children: LetterChild[];
  family: string[];
  nameOf: (userId: string) => string;
  /** 그날 앞 7일부터 다음 날까지의 기록 (잠 평균 · 열이 이어진 날 · 기저귀 간격용) */
  history: (DayRecord & { child_id: string })[];
  rules: CareSignalRule[];
  facts: CareFact[];
  norms: NormRow[];
  /** 아이 · 구성원 · 기록 중 하나라도 읽지 못했는지 (S71) */
  failed: boolean;
};

export async function loadLetterDay(db: Db, householdId: string, day: string): Promise<LetterDay> {
  const from = koreaDayStartIso(shiftDay(day, -7));
  const to = koreaDayStartIso(shiftDay(day, 1));
  const [children, members, records, rules, facts, norms] = await Promise.all([
    db
      .from("children")
      .select("id, nickname, birth_date, eats")
      .eq("household_id", householdId)
      .is("deleted_at", null)
      .order("sort_order")
      .order("created_at"),
    db.from("members").select("user_id, display_name").eq("household_id", householdId),
    db
      .from("records")
      .select("child_id, kind, started_at, ended_at, menu, detail, memo, created_by")
      .eq("household_id", householdId)
      .is("deleted_at", null)
      .not("child_id", "is", null)
      .gte("started_at", from)
      .lt("started_at", to),
    db.from("care_signals").select("code, level, kind, from_month, to_month, threshold, message, source_name, source_url"),
    db
      .from("care_facts")
      .select("situation, fact, from_month, to_month, source_name, source_url")
      .not("checked_on", "is", null),
    db
      .from("month_norms")
      .select("item, from_month, to_month, min, max, unit, source_name, source_year")
      .not("checked_on", "is", null),
  ]);
  const names = new Map(((members.data ?? []) as { user_id: string; display_name: string }[]).map((m) => [m.user_id, m.display_name]));
  return {
    children: ((children.data ?? []) as LetterChild[]).map((c) => ({ ...c, eats: c.eats ?? [] })),
    family: [...names.values()],
    nameOf: (id) => names.get(id) ?? "구성원",
    history: (records.data ?? []) as LetterDay["history"],
    rules: (rules.data ?? []) as CareSignalRule[],
    facts: (facts.data ?? []) as CareFact[],
    norms: (norms.data ?? []) as NormRow[],
    failed: Boolean(children.error || members.error || records.error),
  };
}

export type ChildLetterDay = {
  rows: DayRecord[];
  summary: ChildDaySummary;
  months: number | null;
  signals: CareSignal[];
  health: HealthFacts;
  ctx: LetterContext | null;
};

/** 아이 한 명의 그날: 사실 요약 · 진료 신호(칸 7) · 건강 사실(칸 8) · AI에 넘길 내용 */
export function childLetterDay(data: LetterDay, child: LetterChild, day: string): ChildLetterDay {
  const childHistory = data.history.filter((r) => r.child_id === child.id);
  const rows = childHistory.filter((r) => koreaDayOf(r.started_at) === day);
  const summary = summarizeChildDay(rows, data.nameOf);
  const health = healthFacts(rows);
  const months = monthsOn(child.birth_date, day);
  if (months === null) return { rows, summary, months, signals: [], health, ctx: null };

  const signals = findSignals(data.rules, months, childHistory, {
    from: Date.parse(koreaDayStartIso(day)),
    to: Date.parse(koreaDayStartIso(shiftDay(day, 1))),
  });
  const ctx: LetterContext = {
    child,
    months,
    dayLabel: letterDayLabel(day),
    family: data.family,
    summary,
    evaluations: evaluateDay(child, months, rows, summary, data.norms),
    week: sleepWeek(months, day, childHistory, summary),
    health,
    sick: isSickDay(health),
    signals,
    careFacts: pickCareFacts(data.facts, months, health),
  };
  return { rows, summary, months, signals, health, ctx };
}

const customId = (childId: string, day: string) => `${childId}_${day}`;

// 개발 서버에서만: LETTER_TEST_REPLY가 있으면 API 대신 그 글(JSON)을 응답으로 쓴다 (검사 완료 조건 확인용)
function testReply() {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.LETTER_TEST_REPLY || null;
}

type PendingRow = {
  id: number;
  household_id: string;
  child_id: string;
  date: string;
  batch_id: string | null;
  input: LetterInput;
};

async function logEvent(db: Db, householdId: string, name: string, props: Record<string, unknown>) {
  // 서버가 쓰는 이벤트: 편지 동의를 켠 사람 이름으로 남긴다 [가정]
  const { data } = await db.from("households").select("letter_changed_by").eq("id", householdId).maybeSingle();
  const userId = (data as { letter_changed_by: string | null } | null)?.letter_changed_by;
  if (!userId) return;
  await db.from("events").insert({ household_id: householdId, user_id: userId, name, props });
}

/** 받은 글(JSON)을 검사해 저장한다. text가 null이면 실패(reason)로 저장 */
async function finishRow(db: Db, row: PendingRow, text: string | null, failReason?: string) {
  let update: Record<string, unknown>;
  let reason: string | null = failReason ?? null;
  let dropped: Record<string, string> | undefined;

  const letter = text === null ? null : parseLetter(text);
  if (text !== null && !letter) reason = "rejected:parse_failed";
  const checked = letter ? checkLetter(letter, row.input) : null;

  if (checked?.ok) {
    dropped = checked.dropped as Record<string, string>;
    const droppedText = Object.entries(dropped)
      .map(([k, v]) => `${k}:${v}`)
      .join(", ");
    update = {
      status: "done",
      source: "ai",
      sections: checked.sections,
      rejected_reason: droppedText || null,
      norms_source: row.input.normsSource,
    };
  } else {
    if (checked && !checked.ok) {
      reason = `rejected:${checked.reason}`;
      dropped = checked.dropped as Record<string, string> | undefined;
    }
    update = { status: "done", source: "template", sections: null, rejected_reason: reason ?? "unknown" };
  }

  if (process.env.NODE_ENV !== "production") {
    console.log(`[letter] ${row.child_id} ${row.date} → ${update.source}`, update.rejected_reason ?? "", text ?? "");
  }

  await db
    .from("daily_feedback")
    .update({ ...update, model: LETTER_MODEL, updated_at: new Date().toISOString() })
    .eq("id", row.id);

  const props = { child_id: row.child_id, date: row.date, source: update.source, reason: update.rejected_reason ?? null };
  await logEvent(db, row.household_id, "feedback_letter_created", props);
  if (update.source === "template" && String(update.rejected_reason).startsWith("rejected:")) {
    await logEvent(db, row.household_id, "feedback_ai_rejected", { ...props, dropped: dropped ?? null });
  } else if (dropped && Object.keys(dropped).length) {
    await logEvent(db, row.household_id, "feedback_ai_rejected", { ...props, dropped });
  }
}

export type SubmitResult = { ok: boolean; error?: string; day: string; sent: number; batchId?: string; skipped: number };

/** 그날 편지를 Batch로 보낸다. householdId를 주면 그 집만 (개발 · 시험용) */
export async function submitLetters(day: string, householdId?: string): Promise<SubmitResult> {
  const db = createAdminClient();
  if (!db) return { ok: false, error: "no_secret_key", day, sent: 0, skipped: 0 };
  if (day >= todayInKorea()) return { ok: false, error: "not_finished_day", day, sent: 0, skipped: 0 };

  let q = db.from("households").select("id").eq("letter_enabled", true);
  if (householdId) q = q.eq("id", householdId);
  const { data: households, error } = await q;
  if (error) return { ok: false, error: "db_households", day, sent: 0, skipped: 0 };

  const requests: { custom_id: string; params: ReturnType<typeof letterParams> }[] = [];
  const rows: Omit<PendingRow, "id" | "batch_id">[] = [];
  let skipped = 0;

  for (const h of (households ?? []) as { id: string }[]) {
    const [data, existing] = await Promise.all([
      loadLetterDay(db, h.id, day),
      db.from("daily_feedback").select("child_id").eq("household_id", h.id).eq("date", day),
    ]);
    // 기록을 다 읽지 못한 집은 빠진 내용으로 편지를 쓰지 않는다 (S71)
    if (data.failed) {
      console.error("[letter] 기록 읽기 실패로 건너뜀", day);
      skipped += 1;
      continue;
    }
    const done = new Set(((existing.data ?? []) as { child_id: string }[]).map((r) => r.child_id));
    for (const child of data.children) {
      if (done.has(child.id)) continue;
      const built = childLetterDay(data, child, day);
      if (!built.ctx || built.summary.total < LETTER_MIN_RECORDS) {
        skipped += 1;
        continue;
      }
      const params = letterParams(built.ctx);
      if (process.env.NODE_ENV !== "production") {
        // 완료 조건 "알레르기가 AI 요청 내용에 없다" 확인용 (개발 서버 로그에만)
        console.log(`[letter] AI 요청 내용 ${child.nickname} ${day}\n${params.messages[0].content}`);
      }
      requests.push({ custom_id: customId(child.id, day), params });
      rows.push({ household_id: h.id, child_id: child.id, date: day, input: letterInput(built.ctx) });
    }
  }
  if (requests.length === 0) return { ok: true, day, sent: 0, skipped };

  const fake = testReply();
  let batchId: string;
  if (fake) {
    batchId = `test_${Date.now()}`;
  } else {
    if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: "no_api_key", day, sent: 0, skipped };
    try {
      const client = new Anthropic();
      const batch = await client.messages.batches.create({ requests });
      batchId = batch.id;
    } catch (e) {
      const status = e instanceof Anthropic.APIError ? e.status : "unknown";
      console.error("[letter] Batch 보내기 실패", status);
      return { ok: false, error: `api_${status}`, day, sent: 0, skipped };
    }
  }

  const { data: inserted, error: insertError } = await db
    .from("daily_feedback")
    .upsert(
      rows.map((r) => ({ ...r, status: "pending", batch_id: batchId, sent_at: new Date().toISOString(), model: LETTER_MODEL })),
      { onConflict: "household_id,child_id,date", ignoreDuplicates: true },
    )
    .select("id, household_id, child_id, date, batch_id, input");
  if (insertError) return { ok: false, error: "db_insert", day, sent: requests.length, batchId, skipped };

  if (fake) {
    for (const row of (inserted ?? []) as PendingRow[]) await finishRow(db, row, fake);
  }
  return { ok: true, day, sent: requests.length, batchId, skipped };
}

export type CollectResult = { ok: boolean; error?: string; finished: number; waiting: number };

/** 끝난 Batch의 결과를 받아 저장한다. householdId를 주면 그 집의 pending만 */
export async function collectLetters(householdId?: string): Promise<CollectResult> {
  const db = createAdminClient();
  if (!db) return { ok: false, error: "no_secret_key", finished: 0, waiting: 0 };

  let q = db.from("daily_feedback").select("id, household_id, child_id, date, batch_id, input").eq("status", "pending");
  if (householdId) q = q.eq("household_id", householdId);
  const { data: pending } = await q;
  const rows = (pending ?? []) as PendingRow[];
  if (rows.length === 0) return { ok: true, finished: 0, waiting: 0 };
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: "no_api_key", finished: 0, waiting: rows.length };

  const client = new Anthropic();
  let finished = 0;
  let waiting = 0;
  for (const batchId of [...new Set(rows.map((r) => r.batch_id!).filter(Boolean))]) {
    const batchRows = rows.filter((r) => r.batch_id === batchId);
    try {
      const batch = await client.messages.batches.retrieve(batchId);
      if (batch.processing_status !== "ended") {
        waiting += batchRows.length;
        continue;
      }
      const seen = new Set<number>();
      for await (const result of await client.messages.batches.results(batchId)) {
        const row = batchRows.find((r) => customId(r.child_id, r.date) === result.custom_id);
        if (!row) continue;
        seen.add(row.id);
        if (result.result.type === "succeeded") {
          const message = result.result.message;
          if (message.stop_reason === "refusal" || message.stop_reason === "max_tokens") {
            await finishRow(db, row, null, `rejected:stop_${message.stop_reason}`);
          } else {
            const text = message.content
              .filter((b): b is Anthropic.TextBlock => b.type === "text")
              .map((b) => b.text)
              .join("");
            await finishRow(db, row, text);
          }
        } else {
          await finishRow(db, row, null, `batch_${result.result.type}`);
        }
        finished += 1;
      }
      for (const row of batchRows.filter((r) => !seen.has(r.id))) {
        await finishRow(db, row, null, "batch_missing");
        finished += 1;
      }
    } catch (e) {
      const status = e instanceof Anthropic.APIError ? e.status : "unknown";
      console.error("[letter] Batch 받기 실패", batchId, status);
      waiting += batchRows.length;
    }
  }
  return { ok: true, finished, waiting };
}
