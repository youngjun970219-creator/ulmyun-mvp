// 준비된 이유식(S12) 공용 값
export const FOOD_NAME_MAX = 30;
export const FOOD_COUNT_MAX = 999;

// "12/13"
export function madeOnText(date: string) {
  const [, m, d] = date.split("-").map(Number);
  return `${m}/${d}`;
}
