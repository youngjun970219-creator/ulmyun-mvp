// 냉장고 재료(S9) 공용 값

export const INGREDIENT_UNITS = ["개", "g", "팩"] as const;
export const INGREDIENT_NAME_MAX = 30;
export const INGREDIENT_UNIT_MAX = 10;
export const INGREDIENT_QUANTITY_MAX = 99999;

// 2 / 1.5 / 300 (소수 둘째 자리까지, 끝의 0은 지운다)
export function quantityText(value: number | string) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0";
  return String(Math.round(n * 100) / 100);
}
