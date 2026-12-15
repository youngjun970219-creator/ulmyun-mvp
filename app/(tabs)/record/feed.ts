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

// 기저귀 (S20, Q22): 종류는 꼭, 색 · 상태는 대변 · 둘 다일 때 선택. 판정하지 않는다
export type DiaperType = "pee" | "poo" | "both";
export const DIAPER_TYPE_LABEL: Record<DiaperType, string> = { pee: "소변", poo: "대변", both: "둘 다" };
export type DiaperColor = "yellow" | "green" | "brown" | "other";
export const DIAPER_COLOR_LABEL: Record<DiaperColor, string> = {
  yellow: "노랑",
  green: "초록",
  brown: "갈색",
  other: "기타",
};
export type DiaperTexture = "loose" | "normal" | "hard";
export const DIAPER_TEXTURE_LABEL: Record<DiaperTexture, string> = {
  loose: "묽음",
  normal: "보통",
  hard: "단단함",
};
// 투약 (S23, Q22): 약 이름 · 양 · 단위. 약 추천 · 용량 안내 · 다음 투약 가능 시간은 없다
export type MedicineUnit = "ml" | "mg" | "tablet" | "packet" | "drop";
export const MEDICINE_UNIT_LABEL: Record<MedicineUnit, string> = {
  ml: "ml",
  mg: "mg",
  tablet: "정",
  packet: "포",
  drop: "방울",
};
// "해열제 4ml를" 처럼 단위 읽는 소리에 맞춘 조사
export const MEDICINE_UNIT_OBJECT: Record<MedicineUnit, string> = {
  ml: "를",
  mg: "을",
  tablet: "을",
  packet: "를",
  drop: "을",
};
export const MEDICINE_NAME_MAX = 20;
export const MEDICINE_AMOUNT_MAX = 1000;
// 버튼에 보이는 양: 4 / 2.5 (소수 둘째 자리까지)
export function medicineAmountText(amount: number) {
  return String(Math.round(amount * 100) / 100);
}
// "해열제 4ml" / "감기약 1포"
export function medicineLabel(m: { name: string; amount: number; unit: MedicineUnit }) {
  return `${m.name} ${medicineAmountText(m.amount)}${MEDICINE_UNIT_LABEL[m.unit]}`;
}

// 활동 (S25, Q22): 종류 + 걸린 시간(분, 선택)
export type ActivityType = "bath" | "play" | "tummy" | "walk" | "other";
export const ACTIVITY_TYPE_LABEL: Record<ActivityType, string> = {
  bath: "목욕",
  play: "놀이",
  tummy: "터미타임",
  walk: "산책·외출",
  other: "기타",
};
export const ACTIVITY_MINUTES_MAX = 720;
export const NOTE_MAX = 500;
// 체온 범위 (S30d). DB 함수 record_temperature와 같게 [가정: 체온계로 잴 수 있는 값을 넉넉히]
export const TEMP_MIN = 34;
export const TEMP_MAX = 43;
// 성장 범위 (S24). DB 함수 record_growth와 같게 [가정: 0~6세를 넉넉히]. 키 · 머리둘레는 소수 한 자리, 몸무게는 두 자리
export const GROWTH_RANGE = {
  height_cm: { min: 30, max: 130, step: 0.1, label: "키", unit: "cm" },
  weight_kg: { min: 1, max: 40, step: 0.01, label: "몸무게", unit: "kg" },
  head_cm: { min: 25, max: 60, step: 0.1, label: "머리둘레", unit: "cm" },
} as const;
export type GrowthField = keyof typeof GROWTH_RANGE;
export const GROWTH_FIELDS = Object.keys(GROWTH_RANGE) as GrowthField[];

// 기록 시트 종류 칩 (S41a 수유 · S22 잠 · S20 기저귀 · S23 약 · S25 활동 · 노트). 다른 종류는 각 슬라이스에서 더한다
export type SheetKind =
  | "feed"
  | "sleep"
  | "diaper"
  | "medicine"
  | "temperature"
  | "growth"
  | "activity"
  | "note";
export const SHEET_KIND_LABEL: Record<SheetKind, string> = {
  feed: "수유",
  sleep: "잠",
  diaper: "기저귀",
  medicine: "약",
  temperature: "체온",
  growth: "성장",
  activity: "활동",
  note: "노트",
};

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
