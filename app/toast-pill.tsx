// 화면 아래에 잠깐 뜨는 저장 안내. 둘째 줄은 누구에게 알림을 보냈는지 (S73)
export function ToastPill({
  line,
  second,
  error = false,
}: {
  line: string;
  second?: string | null;
  error?: boolean;
}) {
  return (
    <div className={`rounded-3xl px-5 py-3 text-center font-medium text-on-action shadow-lg ${error ? "bg-coral-dark" : "bg-ink"}`}>
      <p className="break-keep">{error ? line : `✓ ${line}`}</p>
      {second && <p className="text-sm font-normal break-keep">{second}</p>}
    </div>
  );
}

// 두 줄이면 읽을 시간을 조금 더 준다
export function toastTime(second?: string | null) {
  return second ? 4500 : 3000;
}
