// 기록 한 줄 글 (S26 오늘 기록 목록 · 기록 고치기 화면). 기록에 있는 사실만 쓴다. 판정 · 평가 글은 없다
import {
  ACTIVITY_TYPE_LABEL,
  DIAPER_COLOR_LABEL,
  DIAPER_TEXTURE_LABEL,
  DIAPER_TYPE_LABEL,
  MEDICINE_UNIT_LABEL,
  SIDE_LABEL,
  medicineAmountText,
  type ActivityType,
  type DiaperColor,
  type DiaperTexture,
  type DiaperType,
  type MedicineUnit,
} from "@/app/(tabs)/record/feed";

export type RecordRow = {
  id: string;
  child_id: string | null;
  kind: string;
  started_at: string;
  ended_at: string | null;
  menu: string | null;
  memo: string | null;
  detail: Record<string, unknown> | null;
  prepared_food_id: string | null;
  created_by: string;
  edited_by: string | null;
  edited_at: string | null;
};

export const RECORD_COLUMNS =
  "id, child_id, kind, started_at, ended_at, menu, memo, detail, prepared_food_id, created_by, edited_by, edited_at";

export const KIND_NAME: Record<string, string> = {
  breast: "모유 수유",
  formula: "분유",
  pump: "유축",
  puree: "이유식",
  meal: "밥",
  snack: "간식",
  diaper: "기저귀",
  sleep: "잠",
  activity: "활동",
  medicine: "약",
  temperature: "체온",
  growth: "성장",
  note: "노트",
};

// 기저귀 · 약 · 체온 · 성장: 건강 정보에 동의한 사람만 본다(Q14)
export const HEALTH_KINDS = ["diaper", "medicine", "temperature", "growth"];
// 먹이기 기록: 기록하기 시트의 고치기 모드로 고친다(S42)
export const FEED_KINDS = ["breast", "formula", "puree", "meal", "snack"];

const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v !== "" ? Number(v) : null);
const str = (v: unknown) => (typeof v === "string" && v ? v : null);

// "이유식 · 소고기죽", "기저귀 · 대변(노랑 · 묽음)", "체온 37.8℃"
export function recordSummary(r: Pick<RecordRow, "kind" | "menu" | "memo" | "detail" | "ended_at">): string {
  const d = r.detail ?? {};
  const name = KIND_NAME[r.kind] ?? r.kind;
  switch (r.kind) {
    case "breast": {
      const sides = Array.isArray(d.sides)
        ? d.sides
            .map((s) => (s && typeof s === "object" ? (s as { side?: string }).side : null))
            .filter((s): s is "left" | "right" => s === "left" || s === "right")
        : [];
      return `${name}${sides.length ? ` (${sides.map((s) => SIDE_LABEL[s]).join("→")})` : ""}${r.ended_at ? "" : " · 진행 중"}`;
    }
    case "formula": {
      const ml = num(d.ml);
      return `${name}${ml ? ` ${ml}ml` : ""}${r.ended_at ? "" : " · 진행 중"}`;
    }
    case "puree":
    case "meal":
    case "snack":
      return r.menu ? `${name} · ${r.menu}` : name;
    case "diaper": {
      const type = str(d.type) as DiaperType | null;
      const extra = [
        str(d.color) && DIAPER_COLOR_LABEL[d.color as DiaperColor],
        str(d.texture) && DIAPER_TEXTURE_LABEL[d.texture as DiaperTexture],
        d.blood === true && "피 보임",
      ].filter(Boolean);
      return `${name}${type ? ` · ${DIAPER_TYPE_LABEL[type]}` : ""}${extra.length ? ` (${extra.join(" · ")})` : ""}`;
    }
    case "sleep":
      return r.ended_at ? name : `${name} · 자는 중`;
    case "medicine": {
      const amount = num(d.amount);
      const unit = str(d.unit) as MedicineUnit | null;
      return `${name} · ${str(d.name) ?? ""}${amount && unit ? ` ${medicineAmountText(amount)}${MEDICINE_UNIT_LABEL[unit]}` : ""}`;
    }
    case "temperature": {
      const c = num(d.celsius);
      return c ? `${name} ${c.toFixed(1)}℃` : name;
    }
    case "growth": {
      const parts = [
        num(d.height_cm) && `키 ${num(d.height_cm)}cm`,
        num(d.weight_kg) && `몸무게 ${num(d.weight_kg)}kg`,
        num(d.head_cm) && `머리둘레 ${num(d.head_cm)}cm`,
      ].filter(Boolean);
      return `${name} · ${parts.join(" · ")}`;
    }
    case "activity": {
      const type = str(d.type) as ActivityType | null;
      const minutes = num(d.minutes);
      return `${name}${type ? ` · ${ACTIVITY_TYPE_LABEL[type]}` : ""}${minutes ? ` · ${minutes}분` : ""}`;
    }
    case "note":
      return `${name} · ${r.memo ?? ""}`;
    default:
      return name;
  }
}

// "오후 2:05" (한국 시간). 서버의 Intl은 "PM"으로 나올 때가 있어 직접 만든다
const clock = {
  format(date: Date) {
    const [h, m] = koreaLocalMinute(date.toISOString()).slice(11).split(":").map(Number);
    return `${h >= 12 ? "오후" : "오전"} ${h % 12 || 12}:${String(m).padStart(2, "0")}`;
  },
};

// "오후 2:00" / "오후 2:00~오후 2:15"
export function recordTimeText(r: Pick<RecordRow, "kind" | "started_at" | "ended_at">) {
  const start = clock.format(new Date(r.started_at));
  if (r.ended_at && ["breast", "formula", "pump", "sleep"].includes(r.kind)) {
    return `${start}~${clock.format(new Date(r.ended_at))}`;
  }
  return start;
}

// 한국 시간 "YYYY-MM-DDTHH:mm" (시각 입력 칸 값)
export function koreaLocalMinute(iso: string) {
  return new Date(new Date(iso).getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

// 한국 날짜 "YYYY-MM-DD"
export function koreaDayOfIso(iso: string) {
  return koreaLocalMinute(iso).slice(0, 10);
}
