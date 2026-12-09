// 한국 시간 기준 오늘 날짜 "YYYY-MM-DD". 하루 = 한국 시간 0시~24시 (slices.md 공통 규칙)
// 요청 시점에만 부른다 (Cache Components: 미리 만드는 화면에서는 시간을 읽지 않는다).
export function todayInKorea() {
  return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
