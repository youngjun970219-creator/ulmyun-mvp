// 이유식·밥·간식 기록 (S15) 공통 값. 서버 동작과 화면이 같이 쓴다
export type FeedKind = "puree" | "meal" | "snack";

// records 표의 칸 제한과 같게 (S14 마이그레이션)
export const FEED_MENU_MAX = 40;
export const FEED_MEMO_MAX = 500;
