// 날짜별 막대 그래프 하나 (S32, S33에서도 씀). 값이 있는 날만 막대. 평균선 · 색 판정 없음
export function BarChart({
  title,
  unit,
  color,
  values,
  subs,
  labels,
  showValues,
  emptyText = "이 기간에 남긴 기록이 없어요",
}: {
  title: string;
  unit: string;
  color: string;
  values: number[];
  /** 막대 아래 작은 글(예: 모유 횟수) */
  subs?: string[];
  labels: string[];
  /** 막대 위에 숫자를 쓸지 (7일 그래프만) */
  showValues: boolean;
  /** 그릴 값이 하나도 없을 때의 글 */
  emptyText?: string;
}) {
  const max = Math.max(...values, 0);
  const empty = max === 0;
  return (
    <section className="flex flex-col gap-3 rounded-card bg-card p-5 shadow-card">
      <h2 className="flex items-baseline justify-between font-bold">
        {title}
        {!empty && (
          <span className="text-xs font-normal text-muted">
            가장 많은 날 {max.toLocaleString("ko-KR")}
            {unit}
          </span>
        )}
      </h2>
      {empty ? (
        <p className="py-4 text-center text-sm text-muted">{emptyText}</p>
      ) : (
        <div className="flex items-end gap-px">
          {values.map((v, i) => (
            <div
              key={i}
              className="flex min-w-0 flex-1 flex-col items-center gap-1"
            >
              <div className="flex h-32 w-full flex-col items-center justify-end">
                {showValues && v > 0 && (
                  <span className="text-[11px] tabular-nums text-ink">
                    {v.toLocaleString("ko-KR")}
                  </span>
                )}
                <div
                  className="w-full max-w-7 rounded-t-sm"
                  style={{
                    height: `${(v / max) * 100}%`,
                    minHeight: v > 0 ? 2 : 0,
                    background: color,
                  }}
                />
              </div>
              <span className="h-4 text-[10px] tabular-nums text-muted">
                {labels[i]}
              </span>
              {subs && (
                <span className="h-4 text-[10px] tabular-nums text-muted">
                  {subs[i]}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
