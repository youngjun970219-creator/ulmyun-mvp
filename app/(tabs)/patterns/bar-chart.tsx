// 날짜별 막대 그래프 하나 (S32 · S33). 값이 있는 날만 막대. 평균선 · 색 판정 없음
// 막대 자리 128px(h-32) 중 숫자 줄 16px를 뺀 높이. 숫자가 막대를 눌러 비율이 틀어지지 않게 px로 정한다
const BAR_MAX = 112;

export type BarSeries = { name: string; color: string; values: number[] };

const plain = (v: number) => v.toLocaleString("ko-KR");

export function BarChart({
  title,
  series,
  subs,
  labels,
  showValues,
  valueText = plain,
  maxText,
  emptyText = "이 기간에 남긴 기록이 없어요",
}: {
  title: string;
  /** 하나면 막대 하나, 둘이면 날마다 나란히 두고 범례를 보인다 */
  series: BarSeries[];
  /** 막대 아래 작은 글(예: 모유 횟수) */
  subs?: string[];
  labels: string[];
  /** 막대 위에 숫자를 쓸지 (7일 그래프만) */
  showValues: boolean;
  /** 막대 위 숫자 모양 */
  valueText?: (v: number) => string;
  /** 오른쪽 위 "가장 많은 날 ~" 모양. 막대가 하나일 때만 쓴다 */
  maxText?: (v: number) => string;
  /** 그릴 값이 하나도 없을 때의 글 */
  emptyText?: string;
}) {
  const max = Math.max(...series.flatMap((s) => s.values), 0);
  const empty = max === 0;
  return (
    <section className="flex flex-col gap-3 rounded-card bg-card p-5 shadow-card">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-bold">{title}</h2>
        {!empty && series.length === 1 && maxText && (
          <span className="text-xs text-muted">가장 많은 날 {maxText(max)}</span>
        )}
        {!empty && series.length > 1 && (
          <ul className="flex gap-3 text-xs text-muted">
            {series.map((s) => (
              <li key={s.name} className="flex items-center gap-1">
                <span aria-hidden className="size-2.5 rounded-full" style={{ background: s.color }} />
                {s.name}
              </li>
            ))}
          </ul>
        )}
      </div>
      {empty ? (
        <p className="py-4 text-center text-sm text-muted">{emptyText}</p>
      ) : (
        <div className="flex items-end gap-px">
          {labels.map((label, i) => (
            <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <div className="flex h-32 w-full items-end justify-center gap-px">
                {series.map((s) => {
                  const v = s.values[i];
                  return (
                    <div key={s.name} className="flex min-w-0 max-w-7 flex-1 flex-col items-center">
                      {showValues && v > 0 && (
                        <span className="text-[11px] leading-4 whitespace-nowrap tabular-nums text-ink">
                          {valueText(v)}
                        </span>
                      )}
                      <div
                        data-bar={v}
                        className="w-full rounded-t-sm"
                        style={{ height: v > 0 ? Math.max(2, (v / max) * BAR_MAX) : 0, background: s.color }}
                      />
                    </div>
                  );
                })}
              </div>
              <span className="h-4 text-[10px] tabular-nums text-muted">{label}</span>
              {subs && <span className="h-4 text-[10px] tabular-nums text-muted">{subs[i]}</span>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
