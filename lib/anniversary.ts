// 기념일 카드 (S58, decisions Q44 · docs/11 3-4)
// - 기념일 = 100일마다(D+100, D+200 …, 태어난 날이 D+1, Q29) + 생일(첫 생일, 두 번째 생일 …)
// - 2월 29일생의 생일은 평년에 2월 28일 (Q28과 같은 방식)
// - 오늘(한국 날짜)을 포함해 지난 기념일 중 가장 최근 것 하나만 고른다. 다음 기념일 전날까지 그대로 보인다
// - 앞날("D-25", "생일까지 ○일")은 세지 않는다 (지킬 것 3, C1)
// - 100일 기념일과 생일이 같은 날이면 생일을 보여 준다 [가정]
import { daysTogether } from "@/lib/age";

export type Anniversary = {
  date: string; // "YYYY-MM-DD"
  today: boolean;
  text: string; // "오늘 600일이에요" · "12월 1일에 600일이었어요"
};

const DAY = 86400000;

function toUtc(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUtc(ms: number) {
  return new Date(ms).toISOString().slice(0, 10);
}

function lastDayOfMonth(year: number, monthIndex: number) {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

// n번째 생일 날짜. 그 해에 그 날짜가 없으면(2월 29일) 그 달 말일
function birthdayOf(birthDate: string, n: number) {
  const [by, bm, bd] = birthDate.split("-").map(Number);
  const year = by + n;
  return fromUtc(Date.UTC(year, bm - 1, Math.min(bd, lastDayOfMonth(year, bm - 1))));
}

const ORDINALS = ["첫", "두 번째", "세 번째", "네 번째", "다섯 번째", "여섯 번째", "일곱 번째", "여덟 번째", "아홉 번째", "열 번째"];

function birthdayName(n: number) {
  return `${ORDINALS[n - 1] ?? `${n}번째`} 생일`;
}

function monthDay(date: string) {
  const [, m, d] = date.split("-").map(Number);
  return `${m}월 ${d}일`;
}

export function latestAnniversary(birthDate: string, today: string): Anniversary | null {
  const dDay = daysTogether(birthDate, today);
  if (!dDay) return null;

  // 가장 최근 100일 단위: D+(100k)인 날 = 태어난 날 + (100k - 1)일
  const hundreds = Math.floor(dDay / 100);
  const dayMark =
    hundreds >= 1
      ? { date: fromUtc(toUtc(birthDate) + (hundreds * 100 - 1) * DAY), name: `${hundreds * 100}일` }
      : null;

  // 가장 최근 생일 (오늘 포함)
  let years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  if (years >= 1 && birthdayOf(birthDate, years) > today) years -= 1;
  const birthday = years >= 1 ? { date: birthdayOf(birthDate, years), name: birthdayName(years) } : null;

  const pick =
    dayMark && birthday ? (birthday.date >= dayMark.date ? birthday : dayMark) : (birthday ?? dayMark);
  if (!pick) return null;

  const isToday = pick.date === today;
  return {
    date: pick.date,
    today: isToday,
    text: isToday ? `오늘 ${pick.name}이에요` : `${monthDay(pick.date)}에 ${pick.name}이었어요`,
  };
}
