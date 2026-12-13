// 기록하기 시트 (S15 먹이기 칸 · S41a 시트 틀) 공통 값. 서버 동작과 화면이 같이 쓴다
export type FeedKind = "puree" | "meal" | "snack" | "breast" | "formula";
// 모유 쪽 (S16)
export type Side = "left" | "right";
export const SIDE_LABEL: Record<Side, string> = { left: "왼쪽", right: "오른쪽" };
export const TIMER_RUNNING_MESSAGE = "진행 중인 수유가 있어요";
// 분유 ml (S17). 1~1000 [가정]
export const FORMULA_ML_MIN = 1;
export const FORMULA_ML_MAX = 1000;

// 수유 "지금은" (S41b, 11 4-2): 먹는 중(시작 · 끝 따로) / 다 먹었어요(시작 · 끝 한 번에)
export type FeedMode = "ongoing" | "finished";
// 모유 쪽: [다 먹었어요]일 때만 양쪽
export type SideChoice = Side | "both";
export const SIDE_CHOICE_LABEL: Record<SideChoice, string> = {
  left: "왼쪽",
  right: "오른쪽",
  both: "양쪽",
};
// 먹은 시간: 5분 단위 5~120분, 처음 값 15분 [가정]
export const DURATION_STEPS = Array.from({ length: 24 }, (_, i) => (i + 1) * 5);
export const DURATION_DEFAULT = 15;
export const NO_ML_LABEL = "양 안 적음";

// records 표의 칸 제한과 같게 (S14 마이그레이션)
export const FEED_MENU_MAX = 40;
export const FEED_MEMO_MAX = 500;

// 시각 빠른 칩 (S41a, Q34). 휠로 고르면 "wheel"
export const TIME_CHIPS = [
  { key: "now", label: "지금", minutes: 0 },
  { key: "5", label: "5분 전", minutes: 5 },
  { key: "15", label: "15분 전", minutes: 15 },
  { key: "30", label: "30분 전", minutes: 30 },
  { key: "60", label: "1시간 전", minutes: 60 },
] as const;
export type TimeChip = (typeof TIME_CHIPS)[number]["key"] | "wheel";

// 미래 시각은 고를 수 없다 (Q12)
export const FUTURE_MESSAGE = "아직 오지 않은 시간은 고를 수 없어요";
