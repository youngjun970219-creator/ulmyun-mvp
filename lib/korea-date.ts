// 한국 시간 기준 오늘 날짜 "YYYY-MM-DD". 하루 = 한국 시간 0시~24시 (slices.md 공통 규칙)
// 요청 시점에만 부른다 (Cache Components: 미리 만드는 화면에서는 시간을 읽지 않는다).
export function todayInKorea() {
  return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// 한국 날짜 "YYYY-MM-DD"의 0시를 ISO 문자열로 (DB 비교용)
export function koreaDayStartIso(day: string) {
  return new Date(`${day}T00:00:00+09:00`).toISOString();
}

// 시각(밀리초)이 속한 한국 날짜 "YYYY-MM-DD". 화면에서 지금 시각과 견줄 때 쓴다 (S75)
export function koreaDayOf(ms: number) {
  return new Date(ms + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// 오늘이면 null, 하루 전이면 "어제", 그보다 전이면 "12월 15일" (S75)
export function pastDayWord(iso: string, now: number) {
  const day = koreaDayOf(new Date(iso).getTime());
  if (day >= koreaDayOf(now)) return null;
  if (day === koreaDayOf(now - 24 * 60 * 60 * 1000)) return "어제";
  const [, month, date] = day.split("-").map(Number);
  return `${month}월 ${date}일`;
}
