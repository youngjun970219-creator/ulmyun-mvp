import { Siren, Stethoscope } from "lucide-react";
import type { CareSignal } from "@/lib/care-signals";

// 진료 신호 카드 (S30d, decisions.md Q51). 홈 아이 카드 위 · 편지 칸 7이 같이 쓴다
// 서버 고정 규칙의 문장만 보여 준다(AI가 쓰지 않음). 경고 색 없음 규칙(Q33)의 예외로 이 카드만 눈에 띄는 모양 [제안]
export function CareSignalCard({ signals, title }: { signals: CareSignal[]; title?: string }) {
  if (signals.length === 0) return null;
  const emergency = signals.some((s) => s.level === "emergency");
  const sources = [...new Map(signals.map((s) => [s.source_url, s.source_name])).entries()];

  return (
    <section
      role="alert"
      aria-label={title ?? "진료 신호"}
      className={`flex flex-col gap-3 rounded-card border-2 p-5 ${
        emergency ? "border-danger bg-danger-subtle" : "border-coral bg-coral-soft"
      }`}
    >
      {title && <h2 className="text-sm font-semibold text-muted">{title}</h2>}
      <ul className="flex flex-col gap-3">
        {signals.map((s) => (
          <li key={s.code} className="flex items-start gap-2">
            {s.level === "emergency" ? (
              <Siren aria-hidden size={22} className="mt-0.5 shrink-0 text-danger" />
            ) : (
              <Stethoscope aria-hidden size={22} className="mt-0.5 shrink-0 text-coral-dark" />
            )}
            <span className="flex flex-col gap-0.5">
              <span className="text-lg leading-snug font-bold break-keep">{s.message}</span>
              <span className="text-sm text-muted break-keep">기록: {s.evidence}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="text-sm leading-relaxed break-keep">
        급할 때는 <b>119</b>, 상담은 <b>1339</b>(응급의료 상담)에 물어볼 수 있어요.
      </p>
      <p className="text-xs leading-relaxed text-muted break-keep">
        기준:{" "}
        {sources.map(([url, name], i) => (
          <span key={url}>
            {i > 0 && ", "}
            <a href={url} target="_blank" rel="noreferrer" className="underline">
              {name}
            </a>
          </span>
        ))}{" "}
        · 앱이 기록으로 계산한 참고용이며 의학적 판단이 아닙니다
      </p>
    </section>
  );
}
