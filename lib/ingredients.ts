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

// 보관 위치 (S9a). 기본은 냉장
export const STORAGES = ["fridge", "freezer", "room"] as const;
export type Storage = (typeof STORAGES)[number];
export const STORAGE_LABEL: Record<Storage, string> = {
  fridge: "냉장",
  freezer: "냉동",
  room: "실온",
};
export function isStorage(value: unknown): value is Storage {
  return typeof value === "string" && (STORAGES as readonly string[]).includes(value);
}

// "YYYY-MM-DD" 두 날짜 사이 날 수 (b − a)
export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

// 넣은 날 (S9a): "오늘 넣음" / "넣은 지 3일"
export function addedAgoText(addedOn: string, today: string) {
  const n = daysBetween(addedOn, today);
  return n <= 0 ? "오늘 넣음" : `넣은 지 ${n}일`;
}

// 사람이 적은 소비기한을 사실로만 (S9a, Q7 12/15). 앱이 기한을 정하거나 경고하지 않는다
export function expiryText(expiresOn: string | null, today: string) {
  if (!expiresOn) return "기한 없음";
  const n = daysBetween(today, expiresOn);
  if (n > 0) return `기한까지 ${n}일`;
  if (n === 0) return "오늘까지";
  return "기한이 지났어요";
}

// "당근을" / "두부를": 마지막 글자 받침에 맞는 목적격 조사
export function withObjectParticle(word: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return `${word}을(를)`;
  return `${word}${code % 28 ? "을" : "를"}`;
}
