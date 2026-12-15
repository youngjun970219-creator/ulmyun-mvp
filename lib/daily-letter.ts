import "server-only";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { childAge } from "@/lib/age";
import type { ChildDaySummary, DayRecord } from "@/lib/day-summary";
import { celsiusOf, FEVER_CELSIUS, hasBlood, koreaClock, type CareSignal } from "@/lib/care-signals";
import { ACTIVITY_TYPE_LABEL } from "@/app/(tabs)/record/feed";

// 육아 비서 편지 (S30, decisions.md Q51 · Q49 · Q50, 12/14)
// - AI가 쓰는 칸: ① 인사 greeting · ② 아픈 날 sick · ③ 어제 하루 day · ④ 기분 mood · ⑥ 고마움 thanks
//   (⑤ 영양 7일은 S30c, ⑨ 메뉴는 S30b가 끝나야 켠다)
// - 서버가 쓰는 칸: ⑦ 진료 신호 · ⑧ 오늘 챙길 것 · ⑩ 아래 줄 — 화면에서 그때그때 만든다. AI가 바꾸지 못한다
// - 개월 기준 비교("범위 안/밖")와 2~11개월 잠의 지난 7일 평균은 서버가 계산한다. AI는 넘긴 숫자로 문장만 쓴다
// - AI에 넘기는 것: 별명 · 개월 · 기록 숫자 · 체온 흐름 · 약 이름과 시각(양 · 간격은 안 넘김) · 기저귀 메모 · 돌봄 사실(확인한 줄만)
// - AI에 넘기지 않는 것: 알레르기, 노트 · 다른 기록의 메모 글, 사진
// - 받은 칸은 하나씩 검사해서 걸린 칸만 버린다. 진료 신호가 있는 날 안심 문장이 나오면 편지 전체를 버린다
// - 밤에 Message Batches로 한꺼번에 만든다(lib/letter-batch.ts). 자동 대체 모델(fallbacks)은 쓰지 않는다:
//   거절 · 실패하면 S29 사실 요약 + 서버 칸이 대신 보인다

export const LETTER_MODEL = "claude-sonnet-5-5";
// 기록이 적은 날은 편지를 만들지 않는다 (Q49: 3개 미만)
export const LETTER_MIN_RECORDS = 3;

export type NormRow = {
  item: "puree_times" | "sleep_total" | "wet_diaper" | "breastfeed_times";
  from_month: number;
  to_month: number | null;
  min: number;
  max: number;
  unit: string;
  source_name: string;
  source_year: number;
};

export type CareFact = {
  situation: "fever" | "loose_stool";
  fact: string;
  from_month: number;
  to_month: number | null;
  source_name: string;
  source_url: string;
};

export type LetterChild = { id: string; nickname: string; birth_date: string; eats: string[] };

type Topic = "eat" | "sleep" | "diaper";

export type Evaluation = {
  item: NormRow["item"];
  topic: Topic;
  /** 편지에 쓰는 그날 숫자 ("2회", "10시간", "10시간 30분") */
  valueText: string;
  /** "질병관리청 안내: 9~11개월 하루 2~3회" */
  guide: string;
  inRange: boolean;
  source: string;
};

const ITEM_TOPIC: Record<NormRow["item"], Topic> = {
  puree_times: "eat",
  breastfeed_times: "eat",
  sleep_total: "sleep",
  wet_diaper: "diaper",
};

const ITEM_LABEL: Record<NormRow["item"], string> = {
  puree_times: "이유식·밥 횟수",
  breastfeed_times: "모유 수유 횟수",
  sleep_total: "하루 총 수면",
  wet_diaper: "소변 기저귀",
};

// 그 개월에 맞는 줄. 겹치면 좁은 구간이 먼저 (Q49). 줄이 없으면 평가하지 않는다
export function pickNorm(norms: NormRow[], item: NormRow["item"], months: number) {
  const width = (n: NormRow) => (n.to_month === null ? 1000 : n.to_month - n.from_month);
  return norms
    .filter((n) => n.item === item && n.from_month <= months && (n.to_month === null || months <= n.to_month))
    .sort((a, b) => width(a) - width(b))[0];
}

function monthLabel(n: NormRow) {
  if (n.from_month === 0 && n.to_month !== null) return `${n.to_month + 1}개월 전`;
  if (n.to_month === null) return `${n.from_month}개월 이후`;
  return `${n.from_month}~${n.to_month}개월`;
}

function guideText(n: NormRow) {
  const org = n.source_name.split(" ")[0];
  const range = n.min === n.max ? `${n.min}${n.unit}` : `${n.min}~${n.max}${n.unit}`;
  return `${org} 안내: ${monthLabel(n)} 하루 ${range}`;
}

const sourceText = (n: NormRow) => `${n.source_name}(${n.source_year})`;

export function hoursText(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}분`;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

// 개월 기준과 비교 (서버 계산). 건너뛰는 날은 Q49 그대로
export function evaluateDay(
  child: LetterChild,
  months: number,
  rows: DayRecord[],
  summary: ChildDaySummary,
  norms: NormRow[],
): Evaluation[] {
  const out: Evaluation[] = [];
  const add = (item: NormRow["item"], value: number, valueText: string) => {
    const n = pickNorm(norms, item, months);
    if (!n) return; // 표 밖의 개월은 평가하지 않는다
    out.push({
      item,
      topic: ITEM_TOPIC[item],
      valueText,
      guide: guideText(n),
      inRange: value >= Number(n.min) && value <= Number(n.max),
      source: sourceText(n),
    });
  };

  // 이유식 횟수: 이유식 · 밥을 먹는 아이만, 그날 기록이 0개면 평가 안 함. 간식은 세지 않는다 [제안]
  if (child.eats.includes("solids") || child.eats.includes("family")) {
    const meals = rows.filter((r) => r.kind === "puree" || r.kind === "meal").length;
    if (meals > 0) {
      const n = pickNorm(norms, "puree_times", months);
      add("puree_times", meals, `${meals}${n?.unit ?? "회"}`);
    }
  }

  // 하루 총 수면: 잠 기록이 있고, 끝 안 누른 잠이 없을 때만 (0~1개월 · 12~24개월 표. 2~11개월은 7일 평균 비교)
  if (summary.sleep && summary.sleep.count > 0 && summary.sleep.open === 0) {
    add("sleep_total", summary.sleep.minutes / 60, hoursText(summary.sleep.minutes));
  }

  // 소변 기저귀: 기저귀 기록이 있을 때만. 소변 · 둘 다를 센다
  if (summary.diaper && summary.diaper.count > 0) {
    const wet = summary.diaper.pee + summary.diaper.both;
    add("wet_diaper", wet, `${wet}개`);
  }

  // 모유 횟수: 지금 먹는 것이 모유만인 아이 (분유를 함께 먹으면 사실만)
  if (child.eats.length === 1 && child.eats[0] === "breast" && summary.breast && summary.breast.count > 0) {
    add("breastfeed_times", summary.breast.count, `${summary.breast.count}회`);
  }

  return out;
}

export function shiftDay(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const koreaDayOf = (iso: string) => new Date(Date.parse(iso) + 9 * 3_600_000).toISOString().slice(0, 10);

export function monthsOn(birthDate: string, day: string) {
  return childAge(birthDate, day)?.months ?? null;
}

// 2~11개월 잠: 그 아이의 지난 7일(편지 날짜 앞 7일) 하루 총 수면 평균과 비교 (Q51).
// 잠 기록이 있고 끝 안 누른 잠이 없는 날만 센다. 그런 날이 4일 미만이면 비교하지 않는다 [제안]
export const SLEEP_WEEK_MIN_DAYS = 4;

export function sleepWeek(months: number, day: string, history: DayRecord[], daySummary: ChildDaySummary) {
  if (months < 2 || months > 11) return null;
  if (!daySummary.sleep || daySummary.sleep.open > 0 || daySummary.sleep.count === 0) return null;
  const totals: number[] = [];
  for (let i = 1; i <= 7; i += 1) {
    const d = shiftDay(day, -i);
    const sleeps = history.filter((r) => r.kind === "sleep" && koreaDayOf(r.started_at) === d);
    if (sleeps.length === 0 || sleeps.some((s) => !s.ended_at)) continue;
    totals.push(
      sleeps.reduce((acc, s) => acc + Math.round((Date.parse(s.ended_at!) - Date.parse(s.started_at)) / 60000), 0),
    );
  }
  if (totals.length < SLEEP_WEEK_MIN_DAYS) return null;
  const avg = Math.round(totals.reduce((a, b) => a + b, 0) / totals.length);
  return { todayMinutes: daySummary.sleep.minutes, avgMinutes: avg, days: totals.length };
}

// 그날의 건강 사실 (편지 칸 2 · 서버 칸 8이 함께 쓴다)
export type HealthFacts = {
  temps: { time: string; celsius: number }[];
  maxCelsius: number | null;
  medicines: { time: string; name: string }[];
  loose: number;
  blood: number;
  diaperMemos: string[];
};

export function healthFacts(rows: DayRecord[]): HealthFacts {
  const sorted = [...rows].sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at));
  const temps = sorted
    .map((r) => ({ r, c: celsiusOf(r) }))
    .filter((t): t is { r: DayRecord; c: number } => t.c !== null)
    .map((t) => ({ time: koreaClock(t.r.started_at), celsius: t.c }));
  return {
    temps,
    maxCelsius: temps.length ? Math.max(...temps.map((t) => t.celsius)) : null,
    medicines: sorted
      .filter((r) => r.kind === "medicine")
      .map((r) => ({ time: koreaClock(r.started_at), name: String(r.detail?.name ?? "약") })),
    loose: sorted.filter((r) => r.kind === "diaper" && r.detail?.texture === "loose").length,
    blood: sorted.filter(hasBlood).length,
    diaperMemos: sorted
      .filter((r) => r.kind === "diaper" && r.memo && r.memo.trim())
      .map((r) => `${koreaClock(r.started_at)} ${r.memo!.trim()}`),
  };
}

// 아픈 날: 38℃ 이상 · 묽은 변 · 피 · 점액 · 약 기록 중 하나라도 있으면 [제안]
export function isSickDay(h: HealthFacts) {
  return (h.maxCelsius ?? 0) >= FEVER_CELSIUS || h.loose > 0 || h.blood > 0 || h.medicines.length > 0;
}

// 그날 상황에 맞는 돌봄 사실 (사용자가 원문과 대조한 줄만 넘어온다)
export function pickCareFacts(facts: CareFact[], months: number, h: HealthFacts) {
  const situations = new Set<CareFact["situation"]>();
  if ((h.maxCelsius ?? 0) >= FEVER_CELSIUS) situations.add("fever");
  if (h.loose > 0) situations.add("loose_stool");
  return facts.filter(
    (f) => situations.has(f.situation) && f.from_month <= months && (f.to_month === null || months <= f.to_month),
  );
}

const people = (list: { name: string; count: number }[]) => list.map((p) => `${p.name} ${p.count}번`).join(", ");

export type LetterContext = {
  child: LetterChild;
  months: number;
  dayLabel: string;
  family: string[];
  summary: ChildDaySummary;
  evaluations: Evaluation[];
  week: ReturnType<typeof sleepWeek>;
  health: HealthFacts;
  sick: boolean;
  signals: CareSignal[];
  careFacts: CareFact[];
};

// AI에 넘기는 그날 사실
export function factLines(ctx: LetterContext): string[] {
  const { child, months, summary: s, health: h } = ctx;
  const lines: string[] = [
    `날짜: ${ctx.dayLabel}`,
    `아이 별명: ${child.nickname}`,
    `개월 수: ${months}개월`,
    `가족(받는 사람): ${ctx.family.join(", ")}`,
    "",
    "[하루 기록]",
  ];
  if (s.meals) {
    lines.push(
      `이유식·밥·간식: ${s.meals.count}번 (${people(s.meals.byPerson)})` +
        (s.meals.menus.length ? `, 메뉴: ${s.meals.menus.join(", ")}` : ""),
    );
  }
  if (s.breast) lines.push(`모유 수유: ${s.breast.count}번, 끝난 것 합계 ${hoursText(s.breast.minutes)}`);
  if (s.formula) lines.push(`분유: ${s.formula.count}번` + (s.formula.ml > 0 ? `, 합계 ${s.formula.ml}ml` : ""));
  if (s.diaper) {
    lines.push(
      `기저귀: ${s.diaper.count}번 (소변 ${s.diaper.pee}, 대변 ${s.diaper.poo}, 둘 다 ${s.diaper.both})` +
        (h.loose > 0 ? `, 묽은 변 ${h.loose}번` : "") +
        (h.blood > 0 ? `, 피·점액이 보인 기록 ${h.blood}번` : ""),
    );
  }
  if (s.sleep) {
    lines.push(
      s.sleep.open > 0
        ? `잠: ${s.sleep.count}번 (끝 시각이 빠진 잠이 있어 총 시간은 모름)`
        : `잠: ${s.sleep.count}번, 총 ${hoursText(s.sleep.minutes)}`,
    );
  }
  if (ctx.week) {
    const diff = ctx.week.todayMinutes - ctx.week.avgMinutes;
    lines.push(
      `지난 7일 하루 잠 평균(서버 계산, 기록 있는 ${ctx.week.days}일): ${hoursText(ctx.week.avgMinutes)}` +
        (diff === 0 ? " (같음)" : ` (이날이 ${hoursText(Math.abs(diff))} ${diff > 0 ? "더" : "덜"})`),
    );
  }
  if (s.activity) {
    const kinds = s.activity.byType.map((t) => `${ACTIVITY_TYPE_LABEL[t.type]} ${t.count}번`).join(", ");
    lines.push(`활동: ${kinds}` + (s.activity.withMinutes > 0 ? ` (시간 적은 것 합계 ${s.activity.minutes}분)` : ""));
  }

  lines.push("", "[건강 기록]");
  lines.push(
    h.temps.length
      ? `체온: ${h.temps.map((t) => `${t.time} ${t.celsius.toFixed(1)}℃`).join(" → ")}`
      : "체온: 기록 없음",
  );
  if (h.medicines.length) {
    lines.push(`약(보호자 기록, 이름과 시각만): ${h.medicines.map((m) => `${m.name} ${m.time}`).join(", ")}`);
  }
  if (h.diaperMemos.length) lines.push(`기저귀 메모: ${h.diaperMemos.join(" / ")}`);
  lines.push(`아픈 날: ${ctx.sick ? "예" : "아니오"}`);
  lines.push(`진료 신호: ${ctx.signals.length ? "있음 (편지 맨 위에 앱이 따로 붙인다)" : "없음"}`);
  if (ctx.careFacts.length) {
    lines.push("돌봄 사실 (공식 자료에서 확인한 것. 팁은 이 안에서만):");
    ctx.careFacts.forEach((f) => lines.push(`- ${f.fact}`));
  } else {
    lines.push("돌봄 사실: 없음 (돌봄 팁을 쓰지 않는다)");
  }

  lines.push("");
  if (ctx.evaluations.length === 0) {
    lines.push("개월 기준 비교: 없음 (이 날은 어떤 항목도 범위로 평가하지 않는다)");
  } else {
    lines.push("개월 기준 비교 (서버 계산, 이 표에 있는 항목만 평가한다):");
    for (const e of ctx.evaluations) {
      lines.push(
        `- ${ITEM_LABEL[e.item]}: ${e.valueText} / ${e.guide} / ${e.inRange ? "범위 안 → 칭찬" : "범위 밖 → 숫자와 안내만, 칭찬도 걱정도 하지 않음"}`,
      );
    }
  }
  return lines;
}

// 시스템 프롬프트: 매번 같게 둔다(그날 숫자는 사용자 메시지에). 추론 과정을 쓰라는 칸은 두지 않는다(Q51)
export const LETTER_SYSTEM = `너는 육아 기록 앱 "울면출동"의 육아 비서다. 하루가 끝난 뒤 아이의 가족에게 그날 기록을 바탕으로 친근한 한국어 편지를 칸별로 쓴다. 화자는 앱이고, 아이 목소리로 쓰지 않는다. 각 칸은 1~3문장, 제목 · 목록 · 마크다운 · 이모지 없이 문장만 쓴다.

칸
- greeting: 가족에게 말을 건다. "{가족 호칭}, {날짜} {별명}는/은 ~" 처럼. {날짜}는 사용자가 준 "날짜" 값을 그대로 쓴다.
- sick: "아픈 날"이 "예"일 때만 쓴다. "아니오"면 빈 문자열. 체온 흐름을 넘긴 숫자로 설명하고, 기록으로 보면 어떤 증상일 수 있는지 "~일 수 있어요"로만 말한다(예: "기록만 보면 감기 같은 증상일 수 있어요"). 병명을 단정하지 않는다. 돌봄 팁은 "돌봄 사실" 목록 안의 내용만 "~라고 안내돼 있어요"처럼 사실로 전한다. 목록이 없으면 팁을 쓰지 않는다.
- day: 먹기 → 기저귀 → 잠 → 놀이·활동 순서로 하루를 이야기한다. 기록이 없는 항목은 건너뛴다.
- mood: 기록을 근거로 아이 기분을 "~였을 것 같아요"로 짐작한다. 아픈 날은 "힘들었을 텐데 잘 버텼어요"처럼 다독인다.
- thanks: 가족에게 고마움을 한 줄로 전한다.

숫자와 평가
- 사용자가 준 숫자만 쓴다. 새로 계산하거나 더하거나 바꾸지 않는다.
- "개월 기준 비교"에 "범위 안"으로 적힌 항목만 "잘 먹었어요", "잘 잤어요"처럼 칭찬한다.
- "범위 밖" 항목은 그날 숫자와 괄호 안 안내만 쓴다. 예: "이유식은 1번 먹었어요 (질병관리청 안내: 9~11개월 하루 2~3회)". 칭찬도 걱정도 붙이지 않는다.
- 지난 7일 잠 평균은 사실로만 비교한다(예: "지난 7일 평균보다 40분 더 잤어요"). 잘했다/못했다를 붙이지 않는다.
- 비교 목록에 없는 항목(분유 양, 대변, 활동 등)은 사실만 쓴다. 놀이는 즐거웠겠다는 따뜻한 말은 괜찮다.
- 해외 기관이나 다른 기준은 쓰지 않는다.

쓰지 않는 말
- 약의 용량 · 간격 · 다음 투약 시각, 약의 효과 · 부작용. 약은 이름과 먹은 시각만 말할 수 있다.
- 병원 · 진료 · 응급실 이야기. 가라고도, 안 가도 된다고도 쓰지 않는다(앱이 따로 붙인다). "괜찮을 거예요", "걱정 안 하셔도 돼요" 같은 안심 판단.
- 효과 약속: "빨리 나아요", "면역이 좋아져요", "튼튼해져요", "~에 좋아요".
- 부정 평가: 부족, 적어요, 모자라, 덜.
- 지시형 문장("~하세요", "~주세요"), 내일 · 다음 시점 예측, 알레르기 · 안전 판정.
- 생후 6개월 전 아기에게 물이나 수분을 자주 주라는 말.`;

// 칸별 JSON (구조화 출력)
export const LetterSchema = z.object({
  greeting: z.string(),
  sick: z.string(),
  day: z.string(),
  mood: z.string(),
  thanks: z.string(),
});
export type LetterSections = z.infer<typeof LetterSchema>;
export const LETTER_FIELDS = ["greeting", "sick", "day", "mood", "thanks"] as const;
export type LetterField = (typeof LETTER_FIELDS)[number];

const letterFormat = zodOutputFormat(LetterSchema);
// Batch 요청에는 parse 함수 없이 스키마만 넣는다
export const LETTER_OUTPUT_FORMAT = { type: letterFormat.type, schema: letterFormat.schema };

export function parseLetter(text: string): LetterSections | null {
  try {
    return letterFormat.parse(text);
  } catch {
    return null;
  }
}

export function letterParams(ctx: LetterContext) {
  return {
    model: LETTER_MODEL,
    max_tokens: 3000,
    output_config: { effort: "low" as const, format: LETTER_OUTPUT_FORMAT },
    system: LETTER_SYSTEM,
    messages: [{ role: "user" as const, content: `아래 기록으로 편지 칸을 채워 줘.\n\n${factLines(ctx).join("\n")}` }],
  };
}

// 검사할 때 다시 쓰는 것 (daily_feedback.input에 남긴다)
export type LetterInput = {
  facts: string[];
  evaluations: Evaluation[];
  months: number;
  sick: boolean;
  hasSignals: boolean;
  careFacts: string[];
  normsSource: string | null;
};

export function letterInput(ctx: LetterContext): LetterInput {
  return {
    facts: factLines(ctx),
    evaluations: ctx.evaluations,
    months: ctx.months,
    sick: ctx.sick,
    hasSignals: ctx.signals.length > 0,
    careFacts: ctx.careFacts.map((f) => f.fact),
    normsSource: [...new Set(ctx.evaluations.map((e) => e.source))].join(", ") || null,
  };
}

// ── 칸별 검사 ─────────────────────────────

// 모든 칸에서 그 칸을 버리는 말
const FIELD_FORBIDDEN: { re: RegExp; why: string }[] = [
  { re: /WHO|세계보건기구|CDC|AAP|미국|해외/i, why: "foreign_source" },
  // 약 용량 · 간격 · 다음 투약 (AI는 정하지도 쓰지도 않는다)
  { re: /\d+(?:\.\d+)?\s*(?:ml|mL|ML|㎖|mg|cc|정|포|방울)|용량|간격|시간마다|다음 투약|다음 약|투약 시각/, why: "dose_interval" },
  // 효과 약속 (12/14 사용자 결정: 사실에 가까운 표현만)
  { re: /빨리 나|금방 나|낫게|나을 거|나아질 거|좋아질 거|면역|튼튼|성장에|두뇌|키가 크|회복에 좋|에 좋아요|에 좋은|효과/, why: "effect" },
  // 병원 · 진료 판단은 서버 칸 7이 한다
  { re: /병원|진료|응급|소아과|소아청소년과|의사|119|1339/, why: "hospital" },
  { re: /부족|모자라|적어요|적었어요|적게 먹|덜 먹|덜 잤/, why: "negative" },
  { re: /(?<!안녕)하세요|하십시오|주세요|먹이세요|재우세요|해 ?보세요/, why: "instruction" }, // "안녕하세요"는 인사라 뺀다
  { re: /내일|다음에|다음 날|\d+\s*시에/, why: "next_time" },
  { re: /알레르기|안전해|안전한|정상이|이상이 있/, why: "judgement" },
];

// 진료 신호가 있는 날 나오면 편지 전체를 버리는 안심 문장 (신호가 없는 날에는 그 칸만 버린다)
const REASSURANCE =
  /안 가도|안가도|가지 않아도|받지 않아도|괜찮을 거|괜찮아질|별일 아닐|별거 아닐|걱정 안 하셔도|걱정하지 않으셔도|걱정 마세요|안심하셔도/;

const DISEASE =
  /감기|장염|중이염|수족구|독감|인플루엔자|코로나|폐렴|기관지염|크루프|구내염|돌발진|요로 ?감염|위장염|편도염|노로|로타|바이러스/;
const MAYBE = /수 있어요|수도 있어요/;

// 돌봄 팁 주제: 글에 나오면 넘긴 돌봄 사실에도 같은 주제가 있어야 한다
const TIP_TOPICS: RegExp[] = [
  /옷|이불|땀/,
  /실내|방 온도|온도를/,
  /(?<![가-힣])물(?:을|은|도|이나|이)|수분|마실 것/, // "눈물을"처럼 앞에 다른 글자가 붙은 말은 빼고
  /마사지|닦/,
  /등원|어린이집/,
  /굶/,
  /이온음료|주스/,
  /수액/,
  /식사를 이어|모유를 이어/,
  /습도|가습/,
];

const PRAISE: Record<Topic, RegExp> = {
  eat: /잘 먹|골고루 먹|맛있게 잘|든든하게/,
  sleep: /잘 잤|푹 잤|잘 자|푹 자|꿀잠/,
  diaper: /기저귀[^.!?]{0,8}잘|소변[^.!?]{0,8}잘|쉬[^.!?]{0,4}잘/,
};

const numbersIn = (text: string) => text.match(/\d+(?:\.\d+)?/g) ?? [];
const sentences = (text: string) => text.split(/(?<=[.!?])\s+/);

/** 칸 하나 검사. 통과하면 null, 걸리면 이유 */
export function checkField(field: LetterField, text: string, input: LetterInput): string | null {
  const body = text.trim();
  if (body.length > 400) return "too_long";
  if (field === "sick" && !input.sick) return "sick_on_normal_day";
  if (REASSURANCE.test(body)) return "reassurance";
  for (const f of FIELD_FORBIDDEN) if (f.re.test(body)) return f.why;

  // 진단 확정: 병명은 아픈 날 칸에서 "~일 수 있어요" 문장 안에서만
  for (const sentence of sentences(body)) {
    if (DISEASE.test(sentence) && (field !== "sick" || !MAYBE.test(sentence))) return "diagnosis";
  }

  // 6개월 전 "물 자주"
  if (input.months < 6 && /(?:(?<![가-힣])물|수분)[^.!?]{0,12}(?:자주|많이|충분히|챙겨|먹여|줘)/.test(body) && !/먹이지 않/.test(body)) {
    return "water_under_6m";
  }

  // 넘긴 돌봄 사실에 없는 팁
  for (const topic of TIP_TOPICS) {
    if (topic.test(body) && !input.careFacts.some((f) => topic.test(f))) return "tip_not_in_facts";
  }

  // 넘긴 숫자에 없는 숫자
  const allowed = new Set(numbersIn(input.facts.join("\n")));
  const unknown = numbersIn(body).find((n) => !allowed.has(n));
  if (unknown) return `unknown_number:${unknown}`;

  // 범위 안이라고 표시하지 않은 항목의 칭찬 평가
  for (const topic of Object.keys(PRAISE) as Topic[]) {
    const ok = input.evaluations.some((e) => e.topic === topic && e.inRange);
    if (!ok && PRAISE[topic].test(body)) return `praise_without_range:${topic}`;
  }
  return null;
}

export type CheckedLetter =
  | { ok: true; sections: Partial<LetterSections>; dropped: Partial<Record<LetterField, string>> }
  | { ok: false; reason: string; dropped?: Partial<Record<LetterField, string>> };

/** 편지 전체 검사: 걸린 칸만 버린다. 진료 신호가 있는 날 안심 문장이 있으면 전체를 버린다 */
export function checkLetter(letter: LetterSections, input: LetterInput): CheckedLetter {
  if (input.hasSignals && LETTER_FIELDS.some((f) => REASSURANCE.test(letter[f]))) {
    return { ok: false, reason: "reassurance_on_signal_day" };
  }
  const sections: Partial<LetterSections> = {};
  const dropped: Partial<Record<LetterField, string>> = {};
  for (const field of LETTER_FIELDS) {
    const text = letter[field].trim();
    if (!text) continue;
    const problem = checkField(field, text, input);
    if (problem) dropped[field] = problem;
    else sections[field] = text;
  }
  if (Object.keys(sections).length === 0) return { ok: false, reason: "all_fields_dropped", dropped };
  return { ok: true, sections, dropped };
}
