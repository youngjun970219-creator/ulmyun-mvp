"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ChartPie, ChevronRight } from "lucide-react";
import { useNow } from "@/lib/use-now";
import { durationText } from "@/lib/elapsed";
import type { PatternGroup, PatternItem } from "@/lib/today-pattern";
import { logPatternOpened } from "./actions";

// 홈 "오늘 패턴" 원형 (S31a, docs/11 3-5). 기록된 사실만 그린다. 예측선 · "다음" 없음 (지킬 것 3)
// 바깥 줄 = 잠, 가운데 줄 = 수유(모유 · 분유), 안쪽 점 = 이유식 · 밥 · 간식 · 기저귀 · 약
// 요약 칸(잠 · 수유 · 기저귀)을 누르면 그 종류만 진하게, 가운데에 합계, 아래에 기록 줄
// S31b: 보기 전환 원형 ↔ 타임라인. 타임라인은 시각 순 칩, 누르면 고치기
// (먹이기는 기록하기 시트 고치기 모드 S42, 나머지는 기록 화면 S26 → 저장 · 지우기 뒤 홈)

// 고른 보기는 이 창(sessionStorage)에 기억해서, 고치고 돌아와도 그대로다
const VIEW_KEY = "today-pattern-view";
const VIEW_EVENT = "today-pattern-view";
function subscribeView(onChange: () => void) {
  window.addEventListener(VIEW_EVENT, onChange);
  return () => window.removeEventListener(VIEW_EVENT, onChange);
}
function readView() {
  return sessionStorage.getItem(VIEW_KEY) === "timeline"
    ? "timeline"
    : "circle";
}
function setView(view: "circle" | "timeline") {
  sessionStorage.setItem(VIEW_KEY, view);
  window.dispatchEvent(new Event(VIEW_EVENT));
}

const FEED_KINDS = ["breast", "formula"];
function editHref(i: PatternItem) {
  return FEED_KINDS.includes(i.kind)
    ? `/record?edit=${i.id}`
    : `/records/${i.id}?from=home`;
}

const NAME: Record<PatternGroup, string> = {
  sleep: "잠",
  feed: "수유",
  meal: "이유식 · 밥",
  diaper: "기저귀",
  medicine: "약",
};

// 종류별 색 [가정]. 경고에 쓰는 빨강은 쓰지 않는다
const COLOR: Record<PatternGroup, string> = {
  sleep: "#7b8fd6",
  feed: "#ee6f57",
  meal: "#e8a33d",
  diaper: "#4fb0a5",
  medicine: "#a27bd0",
};

const LEGEND_ORDER: PatternGroup[] = [
  "sleep",
  "feed",
  "meal",
  "diaper",
  "medicine",
];
type TileGroup = "sleep" | "feed" | "diaper";

const SIZE = 280;
const C = SIZE / 2;
const R = { sleep: 112, feed: 92, dot: 72, label: 131 };
const STROKE = 14;

function point(min: number, r: number) {
  const a = (min / 1440) * 2 * Math.PI - Math.PI / 2;
  return [C + r * Math.cos(a), C + r * Math.sin(a)] as const;
}

function arcPath(from: number, to: number, r: number) {
  const end = Math.min(to, from + 1439.9);
  const [x1, y1] = point(from, r);
  const [x2, y2] = point(end, r);
  const large = end - from > 720 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

function totalText(group: TileGroup, items: PatternItem[]) {
  const today = items.filter((i) => i.group === group && i.startedToday);
  if (today.length === 0) return null;
  if (group === "sleep") {
    const minutes = today.reduce((sum, i) => sum + (i.minutes ?? 0), 0);
    const open = today.some((i) => i.endMin === null);
    return `${minutes > 0 ? `${durationText(minutes)} · ` : ""}${today.length}번${open ? " · 자는 중" : ""}`;
  }
  if (group === "feed") {
    const ml = today.reduce((sum, i) => sum + (i.ml ?? 0), 0);
    return `${ml > 0 ? `${ml}ml · ` : ""}${today.length}번`;
  }
  const pee = today.filter(
    (i) => i.diaperType === "pee" || i.diaperType === "both",
  ).length;
  const poo = today.filter(
    (i) => i.diaperType === "poo" || i.diaperType === "both",
  ).length;
  return `${today.length}번 · 소변 ${pee} · 대변 ${poo}`;
}

export function TodayPattern({
  dateLine,
  ageLine,
  items,
  serverNow,
  dayStartMs,
  healthConsent,
}: {
  dateLine: string;
  ageLine: string;
  items: PatternItem[];
  serverNow: number;
  dayStartMs: number;
  healthConsent: boolean;
}) {
  const now = useNow(serverNow);
  const nowMin = Math.min(1440, Math.max(0, (now - dayStartMs) / 60000));
  const [selected, setSelected] = useState<TileGroup | null>(null);
  const view = useSyncExternalStore(
    subscribeView,
    readView,
    () => "circle" as const,
  );

  const present = LEGEND_ORDER.filter((g) => items.some((i) => i.group === g));
  const tiles: TileGroup[] = healthConsent
    ? ["sleep", "feed", "diaper"]
    : ["sleep", "feed"];
  const faded = (g: PatternGroup) => selected !== null && g !== selected;

  function choose(group: TileGroup) {
    const next = selected === group ? null : group;
    setSelected(next);
    if (next) logPatternOpened(next).catch(() => {});
  }

  const selectedTotal = selected ? totalText(selected, items) : null;
  const selectedRows = selected
    ? items.filter((i) => i.group === selected)
    : [];

  return (
    <section className="flex flex-col gap-4 rounded-card bg-card p-5 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <ChartPie aria-hidden size={22} className="text-coral" />
          오늘 패턴
        </h2>
        <div
          role="group"
          aria-label="보기"
          className="flex rounded-pill bg-soft p-0.5 text-sm"
        >
          {(["circle", "timeline"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`min-h-9 rounded-pill px-3 font-semibold ${view === v ? "bg-card text-ink shadow-card" : "text-muted"}`}
            >
              {v === "circle" ? "원형" : "타임라인"}
            </button>
          ))}
        </div>
      </div>

      {view === "timeline" ? (
        items.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">
            오늘 기록이 아직 없어요
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {items.map((i) => (
              <li key={i.id}>
                <Link
                  href={editHref(i)}
                  className="flex min-h-12 items-center gap-2 rounded-field bg-soft px-3 py-2 text-sm active:bg-line"
                >
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ background: COLOR[i.group] }}
                  />
                  <span className="min-w-0 flex-1 break-keep">
                    <span className="font-semibold tabular-nums">
                      {i.clock}
                    </span>{" "}
                    · {i.text}
                    {i.by && <span className="text-muted"> · {i.by}</span>}
                  </span>
                  <ChevronRight
                    aria-hidden
                    size={16}
                    className="shrink-0 text-faint"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : (
        <>
          <svg
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            className="mx-auto w-full max-w-72"
            role="img"
            aria-label={`오늘 패턴. ${present.map((g) => NAME[g]).join(", ") || "기록 없음"}`}
          >
            {/* 바탕 줄 */}
            <circle
              cx={C}
              cy={C}
              r={R.sleep}
              fill="none"
              stroke="var(--color-soft)"
              strokeWidth={STROKE}
            />
            <circle
              cx={C}
              cy={C}
              r={R.feed}
              fill="none"
              stroke="var(--color-soft)"
              strokeWidth={STROKE}
            />
            <circle
              cx={C}
              cy={C}
              r={R.dot}
              fill="none"
              stroke="var(--color-line)"
              strokeWidth={1}
            />

            {/* 시 눈금 · 0 · 6 · 12 · 18 */}
            {Array.from({ length: 24 }, (_, h) => {
              const [x1, y1] = point(h * 60, R.sleep + STROKE / 2 + 1);
              const [x2, y2] = point(
                h * 60,
                R.sleep + STROKE / 2 + (h % 6 === 0 ? 6 : 3),
              );
              return (
                <line
                  key={h}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="var(--color-faint)"
                  strokeWidth={1}
                />
              );
            })}
            {[0, 6, 12, 18].map((h) => {
              const [x, y] = point(h * 60, R.label);
              return (
                <text
                  key={h}
                  x={x}
                  y={y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={11}
                  fill="var(--color-muted)"
                >
                  {h}
                </text>
              );
            })}

            {/* 잠 · 수유 띠. 진행 중이면 지금까지 */}
            {items
              .filter((i) => i.group === "sleep" || i.group === "feed")
              .map((i) => {
                const end = i.endMin ?? Math.max(i.startMin, nowMin);
                const to = Math.max(end, i.startMin + 4);
                return (
                  <path
                    key={i.id}
                    d={arcPath(
                      i.startMin,
                      to,
                      i.group === "sleep" ? R.sleep : R.feed,
                    )}
                    fill="none"
                    stroke={COLOR[i.group]}
                    strokeWidth={STROKE}
                    strokeLinecap="butt"
                    opacity={faded(i.group) ? 0.2 : 1}
                  />
                );
              })}

            {/* 이유식 · 밥 · 기저귀 · 약 점 */}
            {items
              .filter((i) => i.group !== "sleep" && i.group !== "feed")
              .map((i) => {
                const [x, y] = point(i.startMin, R.dot);
                return (
                  <circle
                    key={i.id}
                    cx={x}
                    cy={y}
                    r={5}
                    fill={COLOR[i.group]}
                    stroke="var(--color-card)"
                    strokeWidth={1.5}
                    opacity={faded(i.group) ? 0.2 : 1}
                  />
                );
              })}

            {/* 지금 */}
            {(() => {
              const [x1, y1] = point(nowMin, R.dot - 10);
              const [x2, y2] = point(nowMin, R.sleep + STROKE / 2);
              return (
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="var(--color-ink)"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                />
              );
            })()}

            {/* 가운데 */}
            {selected ? (
              <>
                <text
                  x={C}
                  y={C - 10}
                  textAnchor="middle"
                  fontSize={13}
                  fill="var(--color-muted)"
                >
                  {NAME[selected]} 합계
                </text>
                <text
                  x={C}
                  y={C + 12}
                  textAnchor="middle"
                  fontSize={15}
                  fontWeight={700}
                  fill="var(--color-ink)"
                >
                  {selectedTotal ?? "기록 없음"}
                </text>
              </>
            ) : (
              <>
                <text
                  x={C}
                  y={C - 10}
                  textAnchor="middle"
                  fontSize={14}
                  fontWeight={700}
                  fill="var(--color-ink)"
                >
                  {dateLine}
                </text>
                <text
                  x={C}
                  y={C + 12}
                  textAnchor="middle"
                  fontSize={12}
                  fill="var(--color-muted)"
                >
                  {ageLine}
                </text>
              </>
            )}
          </svg>

          {/* 범례: 그날 기록된 종류만 */}
          {present.length > 0 ? (
            <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-muted">
              {present.map((g) => (
                <li key={g} className="flex items-center gap-1.5">
                  <span
                    aria-hidden
                    className="size-2.5 rounded-full"
                    style={{ background: COLOR[g] }}
                  />
                  {NAME[g]}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-center text-sm text-muted">
              오늘 기록이 아직 없어요
            </p>
          )}

          {/* 요약 칸 */}
          <div
            className={`grid gap-2 ${tiles.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}
          >
            {tiles.map((g) => {
              const on = selected === g;
              return (
                <button
                  key={g}
                  type="button"
                  aria-pressed={on}
                  onClick={() => choose(g)}
                  className={`flex min-h-16 flex-col items-start justify-center gap-0.5 rounded-field px-3 py-2 text-left ${on ? "bg-coral-soft ring-2 ring-coral" : "bg-soft active:bg-line"}`}
                >
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    <span
                      aria-hidden
                      className="size-2.5 rounded-full"
                      style={{ background: COLOR[g] }}
                    />
                    {NAME[g]}
                  </span>
                  <span className="text-xs text-muted break-keep">
                    {totalText(g, items) ?? "기록 없음"}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 고른 종류의 기록 줄 */}
          {selected &&
            (selectedRows.length === 0 ? (
              <p className="text-sm text-muted">
                오늘 {NAME[selected]} 기록이 없어요
              </p>
            ) : (
              <ul className="flex flex-col">
                {selectedRows.map((i) => (
                  <li
                    key={i.id}
                    className="flex flex-wrap items-baseline gap-x-2 border-t border-line py-2 text-sm first:border-t-0"
                  >
                    <span className="font-semibold tabular-nums">{i.time}</span>
                    <span className="min-w-0 flex-1">{i.text}</span>
                    <span className="text-muted">{i.by}</span>
                  </li>
                ))}
              </ul>
            ))}
        </>
      )}
    </section>
  );
}
