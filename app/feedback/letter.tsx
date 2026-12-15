import { ClipboardCheck, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { collectLetters, type ChildLetterDay } from "@/lib/letter-batch";
import { shiftDay, type LetterChild, type LetterSections } from "@/lib/daily-letter";
import { todayInKorea } from "@/lib/korea-date";
import { koreaClock } from "@/lib/care-signals";
import { CareSignalCard } from "@/components/care-signal-card";
import { LetterViewed } from "./letter-viewed";

// 육아 비서 편지 (S30, decisions.md Q51). 지난 날짜에 아이마다 사실 요약 위에 보인다
// 순서: ⑦ 진료 신호(서버, 맨 위) → 편지(AI 칸 ① 인사 · ② 아픈 날 · ③ 하루 · ④ 기분 · ⑥ 고마움) → ⑧ 오늘 챙길 것(서버) → ⑩ 아래 줄(서버)
// - 편지는 밤 Batch가 미리 만든다. 아직 받지 못했으면(pending) 여기서 한 번 받아 본다
// - 편지가 없거나 실패해도 ⑦ · ⑧은 기록에서 바로 계산해 보인다 (완료 조건)
// - ⑦은 편지 동의와 관계없이 보인다(서버 고정 규칙, AI 아님). ⑧ · 편지는 편지 동의를 켠 집만

type Stored = {
  status: "pending" | "done";
  source: "ai" | "template" | null;
  sections: Partial<LetterSections> | null;
  norms_source: string | null;
};

const FIELD_ORDER = ["greeting", "sick", "day", "mood", "thanks"] as const;

function checklist(built: ChildLetterDay, foodsLeft: { name: string; count: number }[]) {
  const items: { label: string; text: string }[] = [];
  const { summary: s, health: h } = built;
  if (s.medicines.length) {
    items.push({
      label: "약 (적어 두신 내용)",
      text: s.medicines.map((m) => `${m.label} · ${koreaClock(m.at)} 먹임 (${m.by})`).join(", "),
    });
  }
  if (h.temps.length) {
    items.push({ label: "체온", text: h.temps.map((t) => `${t.time} ${t.celsius.toFixed(1)}℃`).join(" → ") });
  }
  const diaper = [
    h.loose > 0 ? `대변 "묽음" ${h.loose}번` : null,
    h.blood > 0 ? `피·점액이 보인 기록 ${h.blood}번` : null,
    ...h.diaperMemos,
  ].filter(Boolean);
  if (diaper.length) items.push({ label: "기저귀", text: diaper.join(" · ") });
  if (foodsLeft.length) {
    items.push({ label: "남은 이유식", text: foodsLeft.map((f) => `${f.name} ${f.count}개`).join(", ") });
  }
  const openSleep = s.sleep?.open ?? 0;
  const blanks = [
    openSleep > 0 ? `끝 시각이 빠진 잠 ${openSleep}개` : null,
    s.openFeeds > 0 ? `끝 시각이 빠진 수유 ${s.openFeeds}개` : null,
  ].filter(Boolean);
  if (blanks.length) items.push({ label: "기록 빈칸", text: blanks.join(" · ") });
  return items;
}

export async function DailyLetter({
  householdId,
  child,
  day,
  built,
  letterOn,
  foodsLeft,
}: {
  householdId: string;
  child: LetterChild;
  day: string;
  built: ChildLetterDay;
  letterOn: boolean;
  foodsLeft: { name: string; count: number }[];
}) {
  const supabase = await createClient();
  const read = async () =>
    (
      await supabase
        .from("daily_feedback")
        .select("status, source, sections, norms_source")
        .eq("child_id", child.id)
        .eq("date", day)
        .maybeSingle<Stored>()
    ).data;

  let stored = letterOn ? await read() : null;
  if (stored?.status === "pending") {
    await collectLetters(householdId);
    stored = await read();
  }

  const sections = stored?.status === "done" && stored.source === "ai" ? stored.sections : null;
  // 남은 이유식은 집 공통이라 편지 안에서만 보인다. 편지가 없으면 그 아이의 건강 · 빈칸만 (아이마다 같은 줄이 반복되지 않게)
  const items = letterOn ? checklist(built, sections ? foodsLeft : []) : [];
  const checklistTitle = day === shiftDay(todayInKorea(), -1) ? "오늘 챙길 것" : "다음 날 챙길 것";

  const checklistBox =
    items.length > 0 ? (
      <section aria-label={checklistTitle} className="flex flex-col gap-2 rounded-field bg-card p-4">
        <h3 className="flex items-center gap-1.5 text-base font-bold">
          <ClipboardCheck aria-hidden size={18} className="text-coral" />
          {checklistTitle}
        </h3>
        <ul className="flex flex-col gap-1.5">
          {items.map((it) => (
            <li key={it.label} className="text-sm leading-relaxed break-keep">
              <span className="font-semibold">{it.label}</span> · {it.text}
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  // 아래 줄 기준: 개월 기준 출처 + 편지에 쓴 돌봄 사실 출처
  const factSources = sections?.sick
    ? [...new Map((built.ctx?.careFacts ?? []).map((f) => [f.source_url, f.source_name])).entries()]
    : [];

  return (
    <>
      <CareSignalCard signals={built.signals} title={`${child.nickname} 진료 신호`} />

      {stored?.status === "pending" && (
        <p className="rounded-card bg-coral-soft/60 px-4 py-3 text-sm text-muted break-keep">
          {child.nickname}의 하루 편지를 쓰고 있어요. 잠시 뒤 다시 열어 주세요.
        </p>
      )}

      {sections ? (
        <article className="flex flex-col gap-3 rounded-card bg-coral-soft/60 p-5 shadow-card">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Mail aria-hidden size={20} className="text-coral" />
            {child.nickname}의 하루 편지
          </h2>
          {FIELD_ORDER.map((field) =>
            sections[field] ? (
              <p key={field} data-field={field} className="leading-relaxed break-keep">
                {sections[field]}
              </p>
            ) : null,
          )}
          {checklistBox}
          <p className="text-xs leading-relaxed text-muted break-keep">
            이 편지는 AI가 썼어요 · 참고용이며 의학적 판단이 아닙니다 · 걱정되면 진료를 받으세요
            {(stored?.norms_source || factSources.length > 0) && " · 기준: "}
            {stored?.norms_source}
            {factSources.map(([url, name], i) => (
              <span key={url}>
                {(i > 0 || stored?.norms_source) && ", "}
                <a href={url} target="_blank" rel="noreferrer" className="underline">
                  {name}
                </a>
              </span>
            ))}
          </p>
          <LetterViewed childId={child.id} date={day} />
        </article>
      ) : (
        checklistBox && <div className="rounded-card bg-coral-soft/60 p-1">{checklistBox}</div>
      )}
    </>
  );
}
