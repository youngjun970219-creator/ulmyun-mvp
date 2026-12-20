// 알림 종류 (S7, slices.md). 화면(브라우저)과 서버가 같이 쓴다
// DB push_prefs.kind 검사 목록과 같아야 한다 (supabase/migrations/…_s7_push_prefs.sql · …_s9e_expiry_push.sql)
// defaultOn: 설정 줄이 없을 때. 기록 알림은 켜짐, 재료 기한(S9e)은 사람이 켠 것만이라 꺼짐

export const PUSH_KINDS = [
  { kind: "puree_meal", label: "이유식 · 밥 · 간식" },
  { kind: "breast", label: "모유" },
  { kind: "formula", label: "분유" },
  { kind: "pump", label: "유축" },
  { kind: "diaper", label: "기저귀" },
  { kind: "sleep", label: "수면" },
  { kind: "activity", label: "활동" },
  { kind: "medicine", label: "투약" },
  { kind: "temperature", label: "체온" },
  { kind: "growth", label: "성장" },
  { kind: "note", label: "노트" },
  { kind: "food_prepared", label: "이유식 준비" },
  {
    kind: "ingredient_expiry",
    label: "재료 기한",
    hint: "적어 두신 기한 하루 전 아침에 한 번 알려 드려요",
  },
] as const satisfies readonly { kind: string; label: string; hint?: string }[];

export type PushKind = (typeof PUSH_KINDS)[number]["kind"];

// 줄이 없을 때 켜짐인지
export function defaultOn(kind: PushKind) {
  return kind !== "ingredient_expiry";
}

export function isPushKind(value: unknown): value is PushKind {
  return PUSH_KINDS.some((k) => k.kind === value);
}
