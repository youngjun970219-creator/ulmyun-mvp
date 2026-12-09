// 아이가 지금 먹는 것 (decisions.md Q5, 12/9). 여러 개 고른다
export const EATS = [
  { value: "breast", label: "모유" },
  { value: "formula", label: "분유" },
  { value: "solids", label: "이유식" },
  { value: "family", label: "밥·유아식" },
] as const;

export const EAT_VALUES: readonly string[] = EATS.map((e) => e.value);
