// 아이 개월 수 (decisions.md Q28). 화면·추천·카드가 모두 이 함수 하나만 쓴다.
// - 한국 시간 오늘 날짜 기준 (today는 todayInKorea()로 받는다)
// - 생일의 "일"이 지나야 한 달이 찬다 (3/15생은 4/15에 1개월)
// - 그 달에 그 날짜가 없으면 그 달 말일에 찬다 (1/31생은 2/28·29에 1개월)
// - 교정 개월(일찍 태어난 아이)은 쓰지 않는다
// 날짜는 "YYYY-MM-DD". 형식이 틀리거나 생일이 오늘보다 뒤면 null

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function lastDayOfMonth(year: number, monthIndex: number) {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

// 생일에서 months개월이 차는 날 (UTC 밀리초)
function monthAnchor(by: number, bm: number, bd: number, months: number) {
  const index = bm - 1 + months;
  const year = by + Math.floor(index / 12);
  const monthIndex = index % 12;
  return Date.UTC(year, monthIndex, Math.min(bd, lastDayOfMonth(year, monthIndex)));
}

export function childAge(birthDate: string, today: string) {
  if (!DATE.test(birthDate) || !DATE.test(today) || birthDate > today) return null;
  const [by, bm, bd] = birthDate.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);

  let months = (ty - by) * 12 + (tm - bm);
  // 이번 달에 차는 날이 아직 안 왔으면 한 달 덜 찼다
  if (Date.UTC(ty, tm - 1, td) < monthAnchor(by, bm, bd, months)) months -= 1;

  const days = Math.round(
    (Date.UTC(ty, tm - 1, td) - monthAnchor(by, bm, bd, months)) / 86400000,
  );
  return { months, days };
}

// "7개월 12일"
export function ageText(birthDate: string, today: string) {
  const age = childAge(birthDate, today);
  return age ? `${age.months}개월 ${age.days}일` : null;
}

// 함께한 날 수 (D+). 태어난 날이 D+1 (docs/08 2-1, 12/9 사용자 결정). 생일이 오늘보다 뒤면 null
export function daysTogether(birthDate: string, today: string) {
  if (!DATE.test(birthDate) || !DATE.test(today) || birthDate > today) return null;
  const [by, bm, bd] = birthDate.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(by, bm - 1, bd)) / 86400000) + 1;
}

// 첫 화면 인사 문장·아이 선택 시트에 쓰는 짧은 나이: "18개월", 1개월이 안 되면 "12일"(D+ 날 수)
export function shortAgeText(birthDate: string, today: string) {
  const age = childAge(birthDate, today);
  if (!age) return null;
  return age.months >= 1 ? `${age.months}개월` : `${daysTogether(birthDate, today)}일`;
}
