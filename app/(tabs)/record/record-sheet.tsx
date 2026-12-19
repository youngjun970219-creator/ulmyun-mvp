"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  ChevronDown,
  Cookie,
  CookingPot,
  Droplets,
  Milk,
  PenLine,
  Pill,
  Plus,
  Ruler,
  Soup,
  Thermometer,
} from "lucide-react";
import { Sheet } from "@/components/sheet";
import { Card, ErrorText, Field, Loading, buttonClass, inputClass } from "@/components/ui";
import { callingName, withSubject } from "@/lib/names";
import { sinceText } from "@/lib/elapsed";
import { useNow } from "@/lib/use-now";
import {
  chooseDuplicateEdit,
  editFeed,
  endTimer,
  endSleep,
  recordDiaper,
  recordFeed,
  recordActivity,
  recordGrowth,
  recordMedicine,
  recordNote,
  recordTemperature,
  startSleep,
  switchSide,
  type DiaperFormState,
  type FeedFormState,
  type MedicineFormState,
  type SimpleFormState,
  type TimerActionState,
} from "./actions";
import {
  ACTIVITY_MINUTES_MAX,
  ACTIVITY_TYPE_LABEL,
  NOTE_MAX,
  GROWTH_FIELDS,
  GROWTH_RANGE,
  type GrowthField,
  TEMP_MAX,
  TEMP_MIN,
  type ActivityType,
  DIAPER_COLOR_LABEL,
  DIAPER_TEXTURE_LABEL,
  DIAPER_TYPE_LABEL,
  DURATION_DEFAULT,
  type DiaperColor,
  type DiaperTexture,
  type DiaperType,
  MEDICINE_AMOUNT_MAX,
  MEDICINE_NAME_MAX,
  MEDICINE_UNIT_LABEL,
  medicineAmountText,
  medicineLabel,
  type MedicineUnit,
  SHEET_KIND_LABEL,
  type SheetKind,
  DURATION_STEPS,
  FEED_MEMO_MAX,
  FEED_MENU_MAX,
  NO_ML_LABEL,
  SIDE_CHOICE_LABEL,
  type FeedMode,
  type SideChoice,
  FORMULA_ML_MAX,
  FORMULA_ML_MIN,
  FUTURE_MESSAGE,
  SIDE_LABEL,
  TIME_CHIPS,
  TIMER_RUNNING_MESSAGE,
  type FeedKind,
  type Side,
  type TimeChip,
} from "./feed";

export type SheetKid = { id: string; nickname: string };
export type SheetFood = { id: string; name: string; count: number };
// 고칠 먹이기 기록 (S42 고치기 모드)
export type SheetEdit = {
  id: string;
  childId: string;
  kind: FeedKind;
  startedAt: string;
  endedAt: string | null;
  menu: string | null;
  memo: string | null;
  ml: number | null;
  sides: Side[];
  /** 준비된 이유식에서 고른 기록: 이름 대신 다른 준비된 이유식을 고른다 (S26) */
  withFood: boolean;
  foodId: string | null;
  /** 오늘 기록 목록(S26)에서 열었으면 저장 뒤 그 목록으로 */
  backToday: boolean;
  /** 남긴 사람 이름(내가 남겼으면 null) */
  by: string | null;
  mine: boolean;
};

// 진행 중인 먹이기 타이머 (S16 모유, S17 분유)
export type SheetTimer = {
  id: string;
  kind: string;
  startedAt: string;
  sides: Side[];
  /** 내가 시작했으면 [쪽 바꾸기] [끝]이 보인다 */
  mine: boolean;
  by: string | null;
  /** 분유: 이 아이의 지난 분유 ml. [끝]의 ml 칸 기본값 (S17) */
  lastMl: number | null;
};

// 진행 중인 잠 (S22). [깼어요]는 누구나
export type SheetSleep = {
  id: string;
  startedAt: string;
  mine: boolean;
  by: string | null;
};

// 이 집에서 쓴 약 (S23): 약 이름마다 가장 최근의 양 · 단위. 누르면 그대로 저장된다
export type SheetMedicine = { name: string; amount: number; unit: MedicineUnit };

// 기록하기 시트 (S41a, 11 4-1): ✕ · "기록하기" · 아이 이름 / 종류 칩 / 종류별 칸 / 시각 / [저장].
// 가운데 + · 홈 수유 버튼 · 홈 먹이기 칸이 연다. 종류 칩은 만든 종류만 보인다(지금은 수유 = S15 이유식·밥·간식)
export function RecordSheet({
  kids,
  initialChildId,
  foods,
  timers,
  sleeps,
  medicines,
  editing,
  editMissing,
  serverNow,
  mode,
  healthConsent,
  initialKind,
}: {
  healthConsent: boolean;
  initialKind: SheetKind;
  sleeps: Record<string, SheetSleep>;
  medicines: SheetMedicine[];
  editing: SheetEdit | null;
  editMissing: boolean;
  kids: SheetKid[];
  initialChildId: string | null;
  foods: SheetFood[];
  timers: Record<string, SheetTimer>;
  serverNow: number;
  // modal: 다른 화면 위에 뜬 시트(뒤로 가기로 닫음) / page: /record를 바로 연 경우(홈으로 닫음)
  mode: "modal" | "page";
}) {
  const router = useRouter();
  const [childId, setChildId] = useState(initialChildId);
  const [kidListOpen, setKidListOpen] = useState(false);
  // 이 기기에 남겨 둔 "마지막으로 고른 칸"은 브라우저에서만 읽을 수 있다
  const onClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const child = kids.find((k) => k.id === childId) ?? null;
  const [sheetKind, setSheetKind] = useState<SheetKind>(initialKind);

  const close = () => (mode === "modal" ? router.back() : router.replace("/"));

  return (
    <Sheet
      title={editing || editMissing ? "기록 고치기" : "기록하기"}
      onClose={close}
      titleAside={
        !editing && !editMissing && kids.length > 1 && child ? (
          <button
            type="button"
            aria-expanded={kidListOpen}
            onClick={() => setKidListOpen((v) => !v)}
            className="flex min-h-11 min-w-0 items-center gap-1 rounded-full bg-soft px-3 text-base font-semibold active:bg-line"
          >
            <span className="truncate">{child.nickname}</span>
            <ChevronDown aria-hidden size={18} className="shrink-0" />
            <span className="sr-only">아이 바꾸기</span>
          </button>
        ) : null
      }
    >
      {kidListOpen && (
        <div role="group" aria-label="기록할 아이" className="flex flex-wrap gap-2">
          {kids.map((k) => (
            <button
              key={k.id}
              type="button"
              aria-pressed={k.id === childId}
              onClick={() => {
                setChildId(k.id);
                setKidListOpen(false);
              }}
              className={`${buttonClass.small} ${k.id === childId ? "border-coral bg-coral-soft" : ""}`}
            >
              {k.nickname}
            </button>
          ))}
        </div>
      )}

      {editMissing ? (
        <Card className="items-center gap-2 py-8 text-center">
          <p className="text-lg font-semibold break-keep">기록을 찾을 수 없어요</p>
          <p className="text-sm text-muted break-keep">지워졌거나 우리 집 기록이 아니에요.</p>
        </Card>
      ) : editing && onClient ? (
        <EditFeedBody key={editing.id} record={editing} child={child} foods={foods} />
      ) : !child ? (
        <Card className="items-center gap-4 py-8 text-center">
          <p className="text-lg font-semibold break-keep">아이를 먼저 추가해 주세요</p>
          <Link href="/children/new" className={buttonClass.primary}>
            아이 추가
          </Link>
        </Card>
      ) : !onClient ? (
        <Loading />
      ) : (
        <>
          {/* 종류 칩: 수유(S41a) · 잠(S22) · 기저귀(S20) · 약(S23) · 체온(S30d) · 성장(S24) · 활동 · 노트(S25). 기저귀 · 약 · 체온 · 성장은 건강 정보 동의한 사람만 */}
          {/* shrink-0: 시트 내용이 길어도 칩 줄이 눌려 사라지지 않게 (S23) */}
          <div role="group" aria-label="기록 종류" className="-mx-5 flex shrink-0 gap-2 overflow-x-auto px-5">
            {(
              [
                "feed",
                "sleep",
                ...(healthConsent ? (["diaper", "medicine", "temperature", "growth"] as const) : []),
                "activity",
                "note",
              ] as SheetKind[]
            ).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={sheetKind === k}
                onClick={() => setSheetKind(k)}
                className={chipClass(sheetKind === k)}
              >
                {SHEET_KIND_LABEL[k]}
              </button>
            ))}
          </div>
          {sheetKind === "sleep" ? (
            <SleepSheetBody
              key={child.id}
              child={child}
              sleep={sleeps[child.id] ?? null}
              timer={timers[child.id] ?? null}
              serverNow={serverNow}
            />
          ) : sheetKind === "diaper" && healthConsent ? (
            <DiaperSheetBody key={child.id} child={child} />
          ) : sheetKind === "medicine" && healthConsent ? (
            <MedicineSheetBody key={child.id} child={child} medicines={medicines} />
          ) : sheetKind === "temperature" && healthConsent ? (
            <TemperatureSheetBody key={child.id} child={child} />
          ) : sheetKind === "growth" && healthConsent ? (
            <GrowthSheetBody key={child.id} child={child} />
          ) : sheetKind === "activity" ? (
            <ActivitySheetBody key={child.id} child={child} />
          ) : sheetKind === "note" ? (
            <NoteSheetBody key={child.id} child={child} />
          ) : (
            // 아이를 바꾸면 그 아이의 "마지막으로 고른 칸"으로 다시 시작한다
            <FeedSheetBody
              key={child.id}
              child={child}
              foods={foods}
              timer={timers[child.id] ?? null}
              sleeping={Boolean(sleeps[child.id])}
              serverNow={serverNow}
            />
          )}
        </>
      )}
    </Sheet>
  );
}

// <form action>은 보낸 뒤 칸을 모두 비운다(React 19). 같은 기록 알림 · 오류 뒤에도 고른 시각 · 메뉴 · 메모가
// 그대로 남아야 하므로 직접 보낸다. 누른 버튼의 이름 · 값(confirm_duplicate)도 함께 보낸다
function submitKeepingFields(
  e: React.FormEvent<HTMLFormElement>,
  action: (formData: FormData) => void,
) {
  e.preventDefault();
  const submitter = (e.nativeEvent as SubmitEvent).submitter;
  const formData = new FormData(e.currentTarget, submitter);
  startTransition(() => action(formData));
}

function noopSubscribe() {
  return () => {};
}

// ── 먹이기 칸 (S15에서 옮김) ─────────────────────────────

type Choice =
  | { type: "food"; food: SheetFood }
  | { type: "meal" }
  | { type: "snack" }
  | { type: "custom" }
  | { type: "breast"; side: SideChoice }
  | { type: "formula" };
type Remembered =
  | { type: "food"; foodId: string }
  | { type: "meal" }
  | { type: "snack" }
  | { type: "breast"; side: SideChoice; mode?: FeedMode }
  | { type: "formula"; mode?: FeedMode };

const KIND_LABEL: Record<FeedKind, string> = {
  puree: "이유식",
  meal: "밥",
  snack: "간식",
  breast: "모유",
  formula: "분유",
};
const memoryKey = (childId: string) => `ulmyun:last-feed:${childId}`;

// 마지막으로 고른 칸 (이 기기 · 아이마다) [가정]. 그 이유식이 다 떨어졌으면 고르지 않은 채로 연다.
// 직접 쓰기는 메뉴를 다시 적어야 해서 남기지 않는다
// 수유 "지금은"도 함께 기억한다 (S41b). 없으면 먹는 중
function readMode(childId: string): FeedMode {
  try {
    const saved = JSON.parse(localStorage.getItem(memoryKey(childId)) ?? "null") as Remembered | null;
    return saved && (saved.type === "breast" || saved.type === "formula") && saved.mode === "finished"
      ? "finished"
      : "ongoing";
  } catch {
    return "ongoing";
  }
}

function readMemory(childId: string, foods: SheetFood[]): Choice | null {
  try {
    const saved = JSON.parse(localStorage.getItem(memoryKey(childId)) ?? "null") as Remembered | null;
    if (!saved) return null;
    if (saved.type === "food") {
      const food = foods.find((f) => f.id === saved.foodId);
      return food ? { type: "food", food } : null;
    }
    if (saved.type === "breast") {
      return saved.side === "left" || saved.side === "right" || saved.side === "both"
        ? { type: "breast", side: saved.side }
        : null;
    }
    return saved.type === "meal" || saved.type === "snack" || saved.type === "formula"
      ? { type: saved.type }
      : null;
  } catch {
    return null;
  }
}

function writeMemory(childId: string, choice: Choice, mode: FeedMode) {
  try {
    if (choice.type === "custom") return;
    const value: Remembered =
      choice.type === "food"
        ? { type: "food", foodId: choice.food.id }
        : choice.type === "breast"
          ? { type: "breast", side: choice.side, mode }
          : choice.type === "formula"
            ? { type: "formula", mode }
            : { type: choice.type };
    localStorage.setItem(memoryKey(childId), JSON.stringify(value));
  } catch {
    // 저장 공간을 못 쓰는 브라우저면 기억하지 않는다
  }
}

const tileClass = (selected: boolean) =>
  `flex min-h-18 flex-col items-start justify-center gap-0.5 rounded-field border px-4 py-3 text-left transition-colors active:bg-soft ${
    selected ? "border-coral bg-coral-soft ring-2 ring-coral" : "border-line bg-card"
  }`;

const chipClass = (selected: boolean) =>
  `inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border px-4 text-base font-semibold transition-colors ${
    selected ? "border-coral bg-coral text-on-action" : "border-line bg-card text-ink active:bg-soft"
  }`;

function FeedSheetBody({
  child,
  foods,
  timer,
  sleeping,
  serverNow,
}: {
  child: SheetKid;
  foods: SheetFood[];
  timer: SheetTimer | null;
  /** 자는 중 (S22): [먹는 중]으로 시작하면 잠이 그 시각에 끝난다 */
  sleeping: boolean;
  serverNow: number;
}) {
  const [state, action, pending] = useActionState<FeedFormState, FormData>(recordFeed, {
    status: "idle",
  });
  const [choice, setChoice] = useState<Choice | null>(() => readMemory(child.id, foods));
  const [customKind, setCustomKind] = useState<FeedKind>("puree");
  const time = useTimePicker();
  // 수유 "지금은" (S41b): 먹는 중 / 다 먹었어요. 같은 아이에게 먹는 중이 있으면 다 먹었어요만 (Q22)
  const [pickedMode, setPickedMode] = useState<FeedMode>(() => readMode(child.id));
  const mode: FeedMode = timer ? "finished" : pickedMode;
  const [duration, setDuration] = useState(DURATION_DEFAULT);
  const feeding = choice?.type === "breast" || choice?.type === "formula";
  const finished = feeding && mode === "finished";
  const pickMode = (next: FeedMode) => {
    setPickedMode(next);
    // 양쪽은 다 먹었어요에서만. 먹는 중은 한쪽으로 시작해 [쪽 바꾸기]
    if (next === "ongoing" && choice?.type === "breast" && choice.side === "both") {
      setChoice({ type: "breast", side: "left" });
    }
  };

  const kind: FeedKind | null = !choice
    ? null
    : choice.type === "food"
      ? "puree"
      : choice.type === "custom"
        ? customKind
        : choice.type;
  // 같은 기록 알림 (S42): 저장 뒤 고른 것을 바꾸면 알림을 접는다(바뀐 내용은 다시 [저장]해서 새로 묻는다)
  const router = useRouter();
  const [changes, setChanges] = useState(0);
  const [submittedAt, setSubmittedAt] = useState(-1);
  const [opening, startOpening] = useTransition();
  const duplicate = state.status === "duplicate" && changes === submittedAt ? state : null;


  return (
    <>
    {timer && <RunningTimer timer={timer} serverNow={serverNow} />}
    <form
      onSubmit={(e) => {
        if (choice) writeMemory(child.id, choice, mode);
        setSubmittedAt(changes);
        submitKeepingFields(e, action);
      }}
      onChange={() => setChanges((n) => n + 1)}
      onClickCapture={(e) => {
        const button = (e.target as HTMLElement).closest("button");
        if (button?.type === "button" && !button.dataset.duplicate) setChanges((n) => n + 1);
      }}
      className="flex flex-col gap-5"
    >
      <input type="hidden" name="child_id" value={child.id} />
      <input type="hidden" name="kind" value={kind ?? ""} />
      <input type="hidden" name="food_id" value={choice?.type === "food" ? choice.food.id : ""} />
      <input type="hidden" name="custom" value={choice?.type === "custom" ? "1" : ""} />
      <input type="hidden" name="side" value={choice?.type === "breast" ? choice.side : ""} />
      <input type="hidden" name="mode" value={feeding ? mode : ""} />
      <input type="hidden" name="duration" value={finished ? duration : ""} />
      <input type="hidden" name="time_chip" value={time.chip} />
      <input type="hidden" name="at" value={time.chip === "wheel" ? time.atLocal : ""} />

      <section aria-label={`${callingName(child.nickname)} 먹인 것`} className="flex flex-col gap-3">
        {/* 모유 (S16) · 분유 (S17): 먹는 중이면 시작만, 다 먹었어요면 시작 · 끝을 한 번에 (S41b) */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            aria-pressed={choice?.type === "breast"}
            onClick={() =>
              setChoice({ type: "breast", side: choice?.type === "breast" ? choice.side : "left" })
            }
            className={tileClass(choice?.type === "breast")}
          >
            <span className="flex items-center gap-1.5 text-lg font-semibold">
              <Milk aria-hidden size={18} className="text-coral" />
              모유
            </span>
            <span className="text-sm text-muted">왼쪽 · 오른쪽 · 양쪽</span>
          </button>
          <button
            type="button"
            aria-pressed={choice?.type === "formula"}
            onClick={() => setChoice({ type: "formula" })}
            className={tileClass(choice?.type === "formula")}
          >
            <span className="flex items-center gap-1.5 text-lg font-semibold">
              <Milk aria-hidden size={18} className="text-coral" />
              분유
            </span>
            <span className="text-sm text-muted">ml</span>
          </button>
        </div>

        {feeding && (
          <FeedingFields
            choice={choice}
            setSide={(side) => setChoice({ type: "breast", side })}
            mode={mode}
            pickMode={pickMode}
            running={Boolean(timer)}
            sleeping={sleeping}
            duration={duration}
            setDuration={setDuration}
            endMs={time.shownMs}
          />
        )}

        <div className="grid grid-cols-2 gap-3">
          {foods.map((food) => {
            const selected = choice?.type === "food" && choice.food.id === food.id;
            return (
              <button
                key={food.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setChoice({ type: "food", food })}
                className={tileClass(selected)}
              >
                <span className="flex items-center gap-1.5 text-lg font-semibold break-keep">
                  <CookingPot aria-hidden size={18} className="shrink-0 text-coral" />
                  {food.name}
                </span>
                <span className="text-sm text-muted">남은 {food.count}개</span>
              </button>
            );
          })}
          <button
            type="button"
            aria-pressed={choice?.type === "meal"}
            onClick={() => setChoice({ type: "meal" })}
            className={tileClass(choice?.type === "meal")}
          >
            <span className="flex items-center gap-1.5 text-lg font-semibold">
              <Soup aria-hidden size={18} className="text-coral" />밥
            </span>
          </button>
          <button
            type="button"
            aria-pressed={choice?.type === "snack"}
            onClick={() => setChoice({ type: "snack" })}
            className={tileClass(choice?.type === "snack")}
          >
            <span className="flex items-center gap-1.5 text-lg font-semibold">
              <Cookie aria-hidden size={18} className="text-coral" />
              간식
            </span>
          </button>
          <button
            type="button"
            aria-pressed={choice?.type === "custom"}
            onClick={() => setChoice({ type: "custom" })}
            className={tileClass(choice?.type === "custom")}
          >
            <span className="flex items-center gap-1.5 text-lg font-semibold">
              <PenLine aria-hidden size={18} className="text-coral" />
              직접 쓰기
            </span>
          </button>
        </div>
        {foods.length === 0 && (
          <p className="text-sm text-muted break-keep">
            준비된 이유식이 없어요. 밥·간식이나 직접 쓰기로 남길 수 있어요.
          </p>
        )}

        {choice && (
          <p className="text-base font-semibold break-keep">
            {choice.type === "food"
              ? `${choice.food.name} · 남은 ${choice.food.count}개에서 1개 줄어요`
              : choice.type === "breast"
                ? finished
                  ? `모유 ${SIDE_CHOICE_LABEL[choice.side]} · 다 먹은 기록으로 남겨요`
                  : `모유 ${SIDE_CHOICE_LABEL[choice.side]} · 먹는 중으로 시작해요`
                : choice.type === "formula"
                  ? finished
                    ? "분유 · 다 먹은 기록으로 남겨요"
                    : "분유 · 먹는 중으로 시작해요. 끝낼 때 양을 적어요"
                : choice.type === "custom"
                ? "직접 쓰기"
                : KIND_LABEL[choice.type]}
          </p>
        )}

        {choice?.type === "custom" && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-base font-medium">종류</legend>
            <div className="grid grid-cols-3 gap-2">
              {(["puree", "meal", "snack"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={customKind === k}
                  onClick={() => setCustomKind(k)}
                  className={`${buttonClass.small} ${
                    customKind === k ? "border-coral bg-coral-soft text-ink" : ""
                  }`}
                >
                  {KIND_LABEL[k]}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {choice && choice.type !== "food" && choice.type !== "breast" && choice.type !== "formula" && (
          <Field label={choice.type === "custom" ? "메뉴" : "메뉴 (선택)"}>
            <input
              key={choice.type}
              name="menu"
              maxLength={FEED_MENU_MAX}
              placeholder={
                choice.type === "snack" ? "예: 바나나" : choice.type === "meal" ? "예: 진밥" : "예: 소고기죽"
              }
              autoComplete="off"
              required={choice.type === "custom"}
              className={inputClass}
            />
          </Field>
        )}
      </section>

      <TimeSection time={time} label={finished ? "다 먹은 시각" : "시각"} />

      <Field label="메모 (선택)">
        <textarea
          name="memo"
          rows={2}
          maxLength={FEED_MEMO_MAX}
          placeholder="예: 반만 먹었어요"
          className={`${inputClass} py-3`}
        />
      </Field>

      {/* [저장]은 시트 맨 아래에 붙어 있어 스크롤하지 않아도 누를 수 있다 (+ → [저장] 2번, 지킬 것 2) */}
      <div className="sticky bottom-0 -mx-5 -mb-6 flex flex-col gap-2 bg-cream px-5 pt-3 pb-6">
        {state.status === "error" && <ErrorText>{state.message}</ErrorText>}
        {duplicate ? (
          <div role="alert" className="flex flex-col gap-3 rounded-field border border-line bg-card p-4">
            <p className="text-base font-semibold break-keep">{duplicate.message}</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="submit"
                name="confirm_duplicate"
                value="1"
                data-duplicate="1"
                disabled={pending || opening}
                className={buttonClass.secondary}
              >
                {pending ? "저장 중…" : "따로 저장"}
              </button>
              <button
                type="button"
                data-duplicate="1"
                disabled={pending || opening}
                onClick={() =>
                  startOpening(async () => {
                    await chooseDuplicateEdit(duplicate.recordId, duplicate.kind);
                    router.replace(`/record?edit=${duplicate.recordId}`);
                  })
                }
                className={buttonClass.primary}
              >
                {opening ? "여는 중…" : "그 기록 고치기"}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="submit"
            disabled={pending || !choice || time.future}
            className={buttonClass.primary}
          >
            {pending ? "저장 중…" : "저장"}
          </button>
        )}
      </div>
    </form>
    </>
  );
}

// ── 잠 칸 (S22, 11 4-2) ─────────────────────────────
// 자는 중이 아니면: 잠든 시각 → [수면 시작] (홈 [잠] → [수면 시작] = 2번).
// 자는 중이면: "자는 중 · 1시간 20분째 · 시작: 엄마" + [깼어요](누구나).
// 수유 중이면: "수유를 먼저 끝낼까요?" + 진행 중인 수유(내가 시작했으면 [끝], 끝내면 시트에 남는다)
function SleepSheetBody({
  child,
  sleep,
  timer,
  serverNow,
}: {
  child: SheetKid;
  sleep: SheetSleep | null;
  timer: SheetTimer | null;
  serverNow: number;
}) {
  const now = useNow(serverNow);
  const [startState, startAction, starting] = useActionState<TimerActionState, FormData>(startSleep, {
    status: "idle",
  });
  const [endState, endAction, ending] = useActionState<TimerActionState, FormData>(endSleep, {
    status: "idle",
  });
  const time = useTimePicker();

  if (sleep) {
    return (
      <Card className="gap-3">
        <p className="text-lg font-bold break-keep">자는 중 · {sinceText(sleep.startedAt, now)}</p>
        <p className="text-sm text-muted break-keep">
          시작: {sleep.mine ? "나" : (sleep.by ?? "다른 사람")}
        </p>
        <form action={endAction}>
          <input type="hidden" name="record_id" value={sleep.id} />
          <button type="submit" disabled={ending} className={buttonClass.primary}>
            {ending ? "저장 중…" : "깼어요"}
          </button>
        </form>
        {endState.status === "error" && <ErrorText>{endState.message}</ErrorText>}
      </Card>
    );
  }

  return (
    <>
    {/* 진행 중인 수유 카드는 안에 폼이 있어 아래 폼 밖에 둔다 */}
    {timer && (
      <section aria-label="진행 중인 수유" className="flex flex-col gap-3">
        <p role="status" className="text-base font-semibold break-keep">
          수유를 먼저 끝낼까요?
        </p>
        <RunningTimer timer={timer} serverNow={serverNow} stay />
      </section>
    )}
    <form onSubmit={(e) => submitKeepingFields(e, startAction)} className="flex flex-col gap-5">
      <input type="hidden" name="child_id" value={child.id} />
      <input type="hidden" name="time_chip" value={time.chip} />
      <input type="hidden" name="at" value={time.chip === "wheel" ? time.atLocal : ""} />

      <TimeSection time={time} label="잠든 시각" />

      <Field label="메모 (선택)">
        <textarea name="memo" rows={2} maxLength={FEED_MEMO_MAX} className={`${inputClass} py-3`} />
      </Field>

      <div className="sticky bottom-0 -mx-5 -mb-6 flex flex-col gap-2 bg-cream px-5 pt-3 pb-6">
        {startState.status === "error" && <ErrorText>{startState.message}</ErrorText>}
        <button
          type="submit"
          disabled={starting || time.future || Boolean(timer)}
          className={buttonClass.primary}
        >
          {starting ? "저장 중…" : "수면 시작"}
        </button>
      </div>
    </form>
    </>
  );
}

// ── 기저귀 칸 (S20, 11 4-2) ─────────────────────────────
// [소변] [대변] [둘 다] → (대변 · 둘 다) 색 · 상태 선택 → 시각 → [저장]. 판정 글은 쓰지 않는다
// 탭: 홈 [기저귀] → [소변] → [저장] = 3번 (지킬 것 2)
function DiaperSheetBody({ child }: { child: SheetKid }) {
  const [state, action, pending] = useActionState<DiaperFormState, FormData>(recordDiaper, {
    status: "idle",
  });
  const [type, setType] = useState<DiaperType | null>(null);
  const [color, setColor] = useState<DiaperColor | null>(null);
  const [texture, setTexture] = useState<DiaperTexture | null>(null);
  const [blood, setBlood] = useState(false);
  const time = useTimePicker();
  const withDetail = type === "poo" || type === "both";

  return (
    <form onSubmit={(e) => submitKeepingFields(e, action)} className="flex flex-col gap-5">
      <input type="hidden" name="child_id" value={child.id} />
      <input type="hidden" name="type" value={type ?? ""} />
      <input type="hidden" name="color" value={withDetail && color ? color : ""} />
      <input type="hidden" name="texture" value={withDetail && texture ? texture : ""} />
      <input type="hidden" name="blood" value={withDetail && blood ? "1" : ""} />
      <input type="hidden" name="time_chip" value={time.chip} />
      <input type="hidden" name="at" value={time.chip === "wheel" ? time.atLocal : ""} />

      <section aria-label={`${callingName(child.nickname)} 기저귀`} className="flex flex-col gap-3">
        <div className="grid grid-cols-3 gap-3">
          {(["pee", "poo", "both"] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={type === t}
              onClick={() => setType(t)}
              className={`${tileClass(type === t)} items-center`}
            >
              <span className="flex items-center gap-1.5 text-lg font-semibold">
                <Droplets aria-hidden size={18} className="text-coral" />
                {DIAPER_TYPE_LABEL[t]}
              </span>
            </button>
          ))}
        </div>

        {withDetail && (
          <div className="flex flex-col gap-4 rounded-field border border-line bg-card p-4">
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-base font-medium">색 (선택)</legend>
              <div className="grid grid-cols-4 gap-2">
                {(Object.keys(DIAPER_COLOR_LABEL) as DiaperColor[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={color === c}
                    onClick={() => setColor(color === c ? null : c)}
                    className={chipClass(color === c)}
                  >
                    {DIAPER_COLOR_LABEL[c]}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-base font-medium">상태 (선택)</legend>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(DIAPER_TEXTURE_LABEL) as DiaperTexture[]).map((x) => (
                  <button
                    key={x}
                    type="button"
                    aria-pressed={texture === x}
                    onClick={() => setTexture(texture === x ? null : x)}
                    className={chipClass(texture === x)}
                  >
                    {DIAPER_TEXTURE_LABEL[x]}
                  </button>
                ))}
              </div>
              <p className="text-sm text-muted break-keep">다시 누르면 고른 것이 풀려요.</p>
            </fieldset>
            {/* S30d: 피 · 점액 (선택). 고르면 홈에 진료 안내 카드가 보인다. 판정 글은 쓰지 않는다 */}
            <button
              type="button"
              aria-pressed={blood}
              onClick={() => setBlood(!blood)}
              className={chipClass(blood)}
            >
              피·점액이 보여요
            </button>
          </div>
        )}
      </section>

      <TimeSection time={time} />

      <Field label="메모 (선택)">
        <textarea name="memo" rows={2} maxLength={FEED_MEMO_MAX} className={`${inputClass} py-3`} />
      </Field>

      <div className="sticky bottom-0 -mx-5 -mb-6 flex flex-col gap-2 bg-cream px-5 pt-3 pb-6">
        {state.status === "error" && <ErrorText>{state.message}</ErrorText>}
        <button type="submit" disabled={pending || !type || time.future} className={buttonClass.primary}>
          {pending ? "저장 중…" : "저장"}
        </button>
      </div>
    </form>
  );
}

// ── 활동 (S25, Q22): 종류 하나 → (선택) 걸린 시간 → 시각 → [저장]. 가운데 + → [활동] → [목욕] → [저장] ─────
function ActivitySheetBody({ child }: { child: SheetKid }) {
  const [state, action, pending] = useActionState<SimpleFormState, FormData>(recordActivity, {
    status: "idle",
  });
  const [type, setType] = useState<ActivityType | null>(null);
  const time = useTimePicker();

  return (
    <form onSubmit={(e) => submitKeepingFields(e, action)} className="flex flex-col gap-5">
      <input type="hidden" name="child_id" value={child.id} />
      <input type="hidden" name="type" value={type ?? ""} />
      <input type="hidden" name="time_chip" value={time.chip} />
      <input type="hidden" name="at" value={time.chip === "wheel" ? time.atLocal : ""} />

      <section aria-label={`${callingName(child.nickname)} 활동`} className="grid grid-cols-3 gap-3">
        {(Object.keys(ACTIVITY_TYPE_LABEL) as ActivityType[]).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={type === t}
            onClick={() => setType(t)}
            className={`${tileClass(type === t)} items-center`}
          >
            <span className="text-lg font-semibold break-keep">{ACTIVITY_TYPE_LABEL[t]}</span>
          </button>
        ))}
      </section>

      <Field label="걸린 시간 (선택)" hint="분으로 적어요. 비워 두면 시간 없이 남아요.">
        <span className="flex items-center gap-2">
          <input
            name="minutes"
            type="number"
            inputMode="numeric"
            min={1}
            max={ACTIVITY_MINUTES_MAX}
            step={1}
            placeholder="예: 15"
            className={inputClass}
          />
          <span className="shrink-0 text-lg">분</span>
        </span>
      </Field>

      <TimeSection time={time} />

      <Field label="메모 (선택)">
        <textarea name="memo" rows={2} maxLength={FEED_MEMO_MAX} className={`${inputClass} py-3`} />
      </Field>

      <div className="sticky bottom-0 -mx-5 -mb-6 flex flex-col gap-2 bg-cream px-5 pt-3 pb-6">
        {state.status === "error" && <ErrorText>{state.message}</ErrorText>}
        <button type="submit" disabled={pending || !type || time.future} className={buttonClass.primary}>
          {pending ? "저장 중…" : "저장"}
        </button>
      </div>
    </form>
  );
}

// ── 체온 (S30d, Q51): °C 숫자 → 시각 → [저장]. 잰 곳은 받지 않는다. 판정 글(열 · 정상)은 쓰지 않는다 ─────
// 탭: 가운데 + → [체온] → 숫자 입력 → [저장]
function TemperatureSheetBody({ child }: { child: SheetKid }) {
  const [state, action, pending] = useActionState<SimpleFormState, FormData>(recordTemperature, {
    status: "idle",
  });
  const [celsius, setCelsius] = useState("");
  const time = useTimePicker();
  const value = Number(celsius.replace(",", "."));
  const valid = celsius.trim() !== "" && Number.isFinite(value) && value >= TEMP_MIN && value <= TEMP_MAX;

  return (
    <form onSubmit={(e) => submitKeepingFields(e, action)} className="flex flex-col gap-5">
      <input type="hidden" name="child_id" value={child.id} />
      <input type="hidden" name="time_chip" value={time.chip} />
      <input type="hidden" name="at" value={time.chip === "wheel" ? time.atLocal : ""} />

      <Field label={`${callingName(child.nickname)} 체온`} hint="소수 한 자리까지 적어요.">
        <span className="flex items-center gap-2">
          <Thermometer aria-hidden size={22} className="shrink-0 text-coral" />
          <input
            name="celsius"
            type="number"
            inputMode="decimal"
            min={TEMP_MIN}
            max={TEMP_MAX}
            step={0.1}
            placeholder="예: 37.5"
            value={celsius}
            onChange={(e) => setCelsius(e.target.value)}
            className={inputClass}
          />
          <span className="shrink-0 text-lg">℃</span>
        </span>
      </Field>

      <TimeSection time={time} />

      <Field label="메모 (선택)">
        <textarea name="memo" rows={2} maxLength={FEED_MEMO_MAX} className={`${inputClass} py-3`} />
      </Field>

      <div className="sticky bottom-0 -mx-5 -mb-6 flex flex-col gap-2 bg-cream px-5 pt-3 pb-6">
        {state.status === "error" && <ErrorText>{state.message}</ErrorText>}
        <button type="submit" disabled={pending || !valid || time.future} className={buttonClass.primary}>
          {pending ? "저장 중…" : "저장"}
        </button>
      </div>
    </form>
  );
}

// ── 성장 (S24): 키 · 몸무게 · 머리둘레 중 잰 것만 → 시각 → [저장]. 판정 글(정상 · 작아요)은 쓰지 않는다 ─────
// 탭: 홈 [성장] → 숫자 하나 입력 → [저장]
function GrowthSheetBody({ child }: { child: SheetKid }) {
  const [state, action, pending] = useActionState<SimpleFormState, FormData>(recordGrowth, {
    status: "idle",
  });
  const [values, setValues] = useState<Record<GrowthField, string>>({
    height_cm: "",
    weight_kg: "",
    head_cm: "",
  });
  const time = useTimePicker();
  const filled = GROWTH_FIELDS.filter((f) => values[f].trim() !== "");
  const valid =
    filled.length > 0 &&
    filled.every((f) => {
      const n = Number(values[f].replace(",", "."));
      return Number.isFinite(n) && n >= GROWTH_RANGE[f].min && n <= GROWTH_RANGE[f].max;
    });

  return (
    <form onSubmit={(e) => submitKeepingFields(e, action)} className="flex flex-col gap-5">
      <input type="hidden" name="child_id" value={child.id} />
      <input type="hidden" name="time_chip" value={time.chip} />
      <input type="hidden" name="at" value={time.chip === "wheel" ? time.atLocal : ""} />

      <p className="flex items-center gap-2 text-sm leading-relaxed text-muted break-keep">
        <Ruler aria-hidden size={20} className="shrink-0 text-coral" />
        잰 것만 적어요. 하나만 적어도 저장돼요.
      </p>

      {GROWTH_FIELDS.map((f) => {
        const r = GROWTH_RANGE[f];
        return (
          <Field key={f} label={`${r.label} (선택)`}>
            <span className="flex items-center gap-2">
              <input
                name={f}
                type="number"
                inputMode="decimal"
                min={r.min}
                max={r.max}
                step={r.step}
                aria-label={`${r.label} ${r.unit}`}
                value={values[f]}
                onChange={(e) => setValues((v) => ({ ...v, [f]: e.target.value }))}
                className={inputClass}
              />
              <span className="w-8 shrink-0 text-lg">{r.unit}</span>
            </span>
          </Field>
        );
      })}

      <TimeSection time={time} />

      <Field label="메모 (선택)">
        <textarea name="memo" rows={2} maxLength={FEED_MEMO_MAX} className={`${inputClass} py-3`} />
      </Field>

      <div className="sticky bottom-0 -mx-5 -mb-6 flex flex-col gap-2 bg-cream px-5 pt-3 pb-6">
        {state.status === "error" && <ErrorText>{state.message}</ErrorText>}
        <button type="submit" disabled={pending || !valid || time.future} className={buttonClass.primary}>
          {pending ? "저장 중…" : "저장"}
        </button>
      </div>
    </form>
  );
}

// ── 노트 (S25, Q22): 글 → 시각 → [저장]. 글은 알림에 넣지 않는다 ─────
function NoteSheetBody({ child }: { child: SheetKid }) {
  const [state, action, pending] = useActionState<SimpleFormState, FormData>(recordNote, {
    status: "idle",
  });
  const [text, setText] = useState("");
  const time = useTimePicker();

  return (
    <form onSubmit={(e) => submitKeepingFields(e, action)} className="flex flex-col gap-5">
      <input type="hidden" name="child_id" value={child.id} />
      <input type="hidden" name="time_chip" value={time.chip} />
      <input type="hidden" name="at" value={time.chip === "wheel" ? time.atLocal : ""} />

      <Field label={`${callingName(child.nickname)} 노트`}>
        <textarea
          name="text"
          rows={5}
          maxLength={NOTE_MAX}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="남기고 싶은 일을 적어요"
          className={`${inputClass} py-3`}
        />
        <span className="self-end text-sm text-muted tabular-nums">
          {text.length}/{NOTE_MAX}
        </span>
      </Field>

      <TimeSection time={time} />

      <div className="sticky bottom-0 -mx-5 -mb-6 flex flex-col gap-2 bg-cream px-5 pt-3 pb-6">
        {state.status === "error" && <ErrorText>{state.message}</ErrorText>}
        <button
          type="submit"
          disabled={pending || !text.trim() || time.future}
          className={buttonClass.primary}
        >
          {pending ? "저장 중…" : "저장"}
        </button>
      </div>
    </form>
  );
}

// ── 투약 (S23, Q22) ─────────────────────────────
// 약 버튼을 누르면 바로 저장(① 기록 ② 약 ③ [해열제 4ml] = 3번). 양을 바꿀 때만 [고치기].
// 약 추천 · 용량 안내 · 다음 투약 가능 시간은 없다
type MedicineDraft = { via: "new" | "edit"; name: string; amount: string; unit: MedicineUnit };
const NEW_MEDICINE: MedicineDraft = { via: "new", name: "", amount: "", unit: "ml" };

function MedicineSheetBody({ child, medicines }: { child: SheetKid; medicines: SheetMedicine[] }) {
  const [state, action, pending] = useActionState<MedicineFormState, FormData>(recordMedicine, {
    status: "idle",
  });
  const time = useTimePicker();
  // 쓴 약이 없으면 처음부터 [새 약] 칸을 연다
  const [draft, setDraft] = useState<MedicineDraft | null>(medicines.length === 0 ? NEW_MEDICINE : null);
  const [pressed, setPressed] = useState<string | null>(null);
  const blocked = pending || time.future;

  const timeFields = (fd: FormData) => {
    fd.set("child_id", child.id);
    fd.set("time_chip", time.chip);
    fd.set("at", time.chip === "wheel" ? time.atLocal : "");
  };

  // 약 버튼: 지난번 양 · 단위 그대로 바로 저장
  const saveButton = (m: SheetMedicine) => {
    const fd = new FormData();
    timeFields(fd);
    fd.set("name", m.name);
    fd.set("amount", String(m.amount));
    fd.set("unit", m.unit);
    fd.set("via", "button");
    setPressed(m.name);
    startTransition(() => action(fd));
  };

  const amountNumber = Number(draft?.amount ?? "");
  const draftReady =
    draft !== null &&
    draft.name.trim().length > 0 &&
    draft.amount.trim().length > 0 &&
    Number.isFinite(amountNumber) &&
    amountNumber > 0;

  return (
    <div className="flex flex-col gap-5">
      {medicines.length > 0 && (
        <section aria-label={`${callingName(child.nickname)} 투약`} className="flex flex-col gap-3">
          <ul className="flex flex-col gap-2">
            {medicines.map((m) => (
              <li key={m.name} className="flex gap-2">
                <button
                  type="button"
                  disabled={blocked}
                  onClick={() => saveButton(m)}
                  className="flex min-h-18 min-w-0 flex-1 items-center gap-2 rounded-field border border-line bg-card px-4 py-3 text-left transition-colors active:bg-soft disabled:text-faint"
                >
                  <Pill aria-hidden size={20} className="shrink-0 text-coral" />
                  <span className="truncate text-lg font-semibold">
                    {pending && pressed === m.name ? "저장 중…" : medicineLabel(m)}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    setDraft({
                      via: "edit",
                      name: m.name,
                      amount: medicineAmountText(m.amount),
                      unit: m.unit,
                    })
                  }
                  className={`${buttonClass.small} shrink-0`}
                >
                  고치기
                </button>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted break-keep">약 버튼을 누르면 아래 시각으로 바로 저장돼요.</p>
          {!draft && (
            <button
              type="button"
              disabled={pending}
              onClick={() => setDraft(NEW_MEDICINE)}
              className={`${buttonClass.secondary} gap-1.5`}
            >
              <Plus aria-hidden size={18} />새 약
            </button>
          )}
          {!draft && state.status === "error" && <ErrorText>{state.message}</ErrorText>}
        </section>
      )}

      {draft && (
        <form
          onSubmit={(e) => submitKeepingFields(e, action)}
          className="flex flex-col gap-4 rounded-field border border-line bg-card p-4"
        >
          <input type="hidden" name="child_id" value={child.id} />
          <input type="hidden" name="unit" value={draft.unit} />
          <input type="hidden" name="via" value={draft.via} />
          <input type="hidden" name="time_chip" value={time.chip} />
          <input type="hidden" name="at" value={time.chip === "wheel" ? time.atLocal : ""} />

          <div className="flex items-center justify-between gap-2">
            <p className="text-lg font-semibold">{draft.via === "edit" ? "양 고치기" : "새 약"}</p>
            {medicines.length > 0 && (
              <button type="button" onClick={() => setDraft(null)} className={buttonClass.small}>
                닫기
              </button>
            )}
          </div>

          <Field label="약 이름">
            <input
              name="name"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              maxLength={MEDICINE_NAME_MAX}
              placeholder="예: 해열제"
              className={inputClass}
            />
          </Field>
          <Field label="양">
            <input
              name="amount"
              value={draft.amount}
              onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
              type="number"
              inputMode="decimal"
              min={0.01}
              max={MEDICINE_AMOUNT_MAX}
              step={0.01}
              placeholder="예: 4"
              className={inputClass}
            />
          </Field>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-base font-medium">단위</legend>
            <div className="grid grid-cols-5 gap-2">
              {(Object.keys(MEDICINE_UNIT_LABEL) as MedicineUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  aria-pressed={draft.unit === u}
                  onClick={() => setDraft({ ...draft, unit: u })}
                  className={chipClass(draft.unit === u)}
                >
                  {MEDICINE_UNIT_LABEL[u]}
                </button>
              ))}
            </div>
          </fieldset>
          <Field label="메모 (선택)">
            <textarea name="memo" rows={2} maxLength={FEED_MEMO_MAX} className={`${inputClass} py-3`} />
          </Field>

          {state.status === "error" && <ErrorText>{state.message}</ErrorText>}
          <button type="submit" disabled={blocked || !draftReady} className={buttonClass.primary}>
            {pending ? "저장 중…" : "저장"}
          </button>
        </form>
      )}

      <TimeSection time={time} label="먹인 시각" />
    </div>
  );
}

// ── 수유 "지금은" · 쪽 · 먹은 시간 · ml (S41b, 11 4-2) ─────────────────────────────
function FeedingFields({
  choice,
  setSide,
  mode,
  pickMode,
  running,
  sleeping,
  duration,
  setDuration,
  endMs,
}: {
  choice: Choice;
  setSide: (side: SideChoice) => void;
  mode: FeedMode;
  pickMode: (mode: FeedMode) => void;
  running: boolean;
  sleeping: boolean;
  duration: number;
  setDuration: (minutes: number) => void;
  endMs: number;
}) {
  const finished = mode === "finished";
  const startMs = endMs - duration * 60_000;
  return (
    <div className="flex flex-col gap-4 rounded-field border border-line bg-card p-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-base font-medium">지금은</legend>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={!finished}
            disabled={running}
            onClick={() => pickMode("ongoing")}
            className={`${chipClass(!finished)} disabled:opacity-50`}
          >
            먹는 중
          </button>
          <button
            type="button"
            aria-pressed={finished}
            onClick={() => pickMode("finished")}
            className={chipClass(finished)}
          >
            다 먹었어요
          </button>
        </div>
        {running && (
          <p role="status" className="text-sm font-semibold text-muted break-keep">
            {TIMER_RUNNING_MESSAGE}. 다 먹은 기록은 남길 수 있어요
          </p>
        )}
        {sleeping && !finished && (
          <p role="status" className="text-sm font-semibold text-muted break-keep">
            자는 중이에요. 먹는 중으로 시작하면 잠이 그 시각에 끝나요.
          </p>
        )}
      </fieldset>

      {choice.type === "breast" && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-base font-medium">쪽</legend>
          <div className="grid grid-cols-3 gap-2">
            {(["left", "right", "both"] as const).map((side) => (
              <button
                key={side}
                type="button"
                aria-pressed={choice.side === side}
                disabled={side === "both" && !finished}
                onClick={() => setSide(side)}
                className={`${chipClass(choice.side === side)} disabled:opacity-50`}
              >
                {SIDE_CHOICE_LABEL[side]}
              </button>
            ))}
          </div>
          {!finished && (
            <p className="text-sm text-muted break-keep">먹는 중에는 [쪽 바꾸기]로 바꿔요.</p>
          )}
        </fieldset>
      )}

      {finished && (
        <Field label="먹은 시간">
          <select
            aria-label="먹은 시간"
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
            className={selectClass}
          >
            {DURATION_STEPS.map((m) => (
              <option key={m} value={m}>
                {m}분
              </option>
            ))}
          </select>
          <span className="text-base text-muted" aria-live="polite">
            {clockLabel(startMs)} ~ {clockLabel(endMs)}
          </span>
        </Field>
      )}

      {choice.type === "formula" && finished && (
        <Field label="먹인 양 (ml, 선택)">
          <input
            name="ml"
            type="number"
            inputMode="numeric"
            min={FORMULA_ML_MIN}
            max={FORMULA_ML_MAX}
            placeholder={`비우면 "${NO_ML_LABEL}"`}
            className={inputClass}
          />
        </Field>
      )}
    </div>
  );
}

// "오후 1:50" (한국 시간)
function clockLabel(ms: number) {
  const { h, m } = kstParts(ms);
  return `${h >= 12 ? "오후" : "오전"} ${h % 12 || 12}:${pad(m)}`;
}

// ── 먹이기 기록 고치기 (S42, Q48 · Q11) ─────────────────────────────
// 기록하기 시트의 고치기 모드. 종류 · 아이 · 준비된 이유식은 그대로 두고 시각 · 메뉴 · ml · 메모만 고친다.
// 종류 바꾸기 · 지우기는 S26 · S21. 고쳐도 알림은 보내지 않는다 [가정]
function EditFeedBody({
  record,
  child,
  foods,
}: {
  record: SheetEdit;
  child: SheetKid | null;
  foods: SheetFood[];
}) {
  // S26: 준비된 이유식에서 고른 기록은 다른 준비된 이유식으로 바꿀 수 있다(원래 것 +1, 새것 -1)
  const [foodId, setFoodId] = useState(record.foodId);
  const otherFoods = foods.filter((f) => f.id !== record.foodId);
  const [state, action, pending] = useActionState<TimerActionState, FormData>(editFeed, {
    status: "idle",
  });
  const startMs = new Date(record.startedAt).getTime();
  const endMs = new Date(record.endedAt ?? record.startedAt).getTime();
  const start = useTimePicker(startMs);
  const end = useTimePicker(endMs);
  // 휠은 분까지만 고른다. 시각을 건드리지 않았으면 원래 시각(초까지)을 그대로 보낸다
  const [startLocal] = useState(() => localMinute(startMs));
  const [endLocal] = useState(() => localMinute(endMs));
  const keepStart = start.chip === "wheel" && start.atLocal === startLocal;
  const keepEnd = end.chip === "wheel" && end.atLocal === endLocal;
  const timer = record.kind === "breast" || record.kind === "formula";
  const ended = timer && record.endedAt !== null;
  const editableMenu = !timer && !record.withFood;
  const what =
    record.kind === "breast"
      ? `모유 수유${record.sides.length ? `(${record.sides.map((s) => SIDE_LABEL[s]).join("→")})` : ""}`
      : record.kind === "formula"
        ? "분유"
        : record.withFood && record.menu
          ? `${KIND_LABEL[record.kind]} · ${record.menu}`
          : KIND_LABEL[record.kind];

  return (
    <form onSubmit={(e) => submitKeepingFields(e, action)} className="flex flex-col gap-5">
      <input type="hidden" name="record_id" value={record.id} />
      {record.backToday && <input type="hidden" name="back" value="today" />}
      <input type="hidden" name="time_chip" value={start.chip} />
      <input type="hidden" name="at" value={start.chip === "wheel" ? start.atLocal : ""} />
      <input type="hidden" name="keep_start" value={keepStart ? record.startedAt : ""} />
      {ended && (
        <>
          <input type="hidden" name="has_end" value="1" />
          <input type="hidden" name="keep_end" value={keepEnd ? (record.endedAt ?? "") : ""} />
          <input type="hidden" name="end_chip" value={end.chip} />
          <input type="hidden" name="end_at" value={end.chip === "wheel" ? end.atLocal : ""} />
        </>
      )}

      <Card className="gap-1">
        <p className="text-lg font-bold break-keep">
          {child ? `${callingName(child.nickname)} · ` : ""}
          {what}
          {timer && !ended ? " · 진행 중" : ""}
        </p>
        <p className="text-sm text-muted break-keep">
          {record.mine ? "내가" : withSubject(record.by ?? "다른 사람")} 남겼어요
        </p>
      </Card>

      {record.withFood && record.foodId && (
        <div className="flex flex-col gap-2">
          <span className="text-base font-semibold">먹인 이유식</span>
          <input type="hidden" name="prepared_food_id" value={foodId ?? ""} />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFoodId(record.foodId)}
              aria-pressed={foodId === record.foodId}
              className={`${buttonClass.small} ${foodId === record.foodId ? "border-coral bg-coral-soft" : ""}`}
            >
              {record.menu ?? "지금 이유식"}
            </button>
            {otherFoods.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFoodId(f.id)}
                aria-pressed={foodId === f.id}
                className={`${buttonClass.small} ${foodId === f.id ? "border-coral bg-coral-soft" : ""}`}
              >
                {f.name} · 남은 {f.count}개
              </button>
            ))}
          </div>
          <p className="text-sm text-muted break-keep">
            다른 이유식으로 바꾸면 원래 이유식은 1개 돌아오고, 고른 이유식이 1개 줄어요.
          </p>
        </div>
      )}

      {editableMenu && (
        <Field label="메뉴 (선택)">
          <input
            name="menu"
            maxLength={FEED_MENU_MAX}
            defaultValue={record.menu ?? ""}
            autoComplete="off"
            className={inputClass}
          />
        </Field>
      )}

      {record.kind === "formula" && ended && (
        <Field label="먹인 양 (ml)">
          <input
            name="ml"
            type="number"
            inputMode="numeric"
            min={FORMULA_ML_MIN}
            max={FORMULA_ML_MAX}
            step={1}
            required
            defaultValue={record.ml ?? ""}
            className={inputClass}
          />
        </Field>
      )}

      <TimeSection time={start} label={timer ? "시작한 시각" : "먹인 시각"} />
      {ended && <TimeSection time={end} label="끝난 시각" />}

      <Field label="메모 (선택)">
        <textarea
          name="memo"
          rows={2}
          maxLength={FEED_MEMO_MAX}
          defaultValue={record.memo ?? ""}
          className={`${inputClass} py-3`}
        />
      </Field>

      <div className="sticky bottom-0 -mx-5 -mb-6 flex flex-col gap-2 bg-cream px-5 pt-3 pb-6">
        {state.status === "error" && <ErrorText>{state.message}</ErrorText>}
        <button
          type="submit"
          disabled={pending || start.future || (ended && end.future)}
          className={buttonClass.primary}
        >
          {pending ? "저장 중…" : "저장"}
        </button>
      </div>
    </form>
  );
}

// 한국 시간 "YYYY-MM-DDTHH:mm" (휠이 보내는 꼴과 같게)
function localMinute(ms: number) {
  const p = kstParts(ms);
  return `${p.day}T${pad(p.h)}:${pad(p.m)}`;
}

// ── 진행 중인 수유 (S16, F3): "모유 수유 중 · 12분째 · 지금 왼쪽" ─────────────────
// [쪽 바꾸기] [끝]은 시작한 사람에게만 보인다(Q21-3). 다른 사람은 표시만 본다. 언제 끝내라는 말은 없다 (지킬 것 3)
// stay: 잠 칸(S22)에서 끝내면 시트에 남는다
function RunningTimer({
  timer,
  serverNow,
  stay = false,
}: {
  timer: SheetTimer;
  serverNow: number;
  stay?: boolean;
}) {
  const now = useNow(serverNow);
  const [switchState, switchAction, switching] = useActionState<TimerActionState, FormData>(
    switchSide,
    { status: "idle" },
  );
  const [endState, endAction, ending] = useActionState<TimerActionState, FormData>(endTimer, {
    status: "idle",
  });
  // 분유는 [끝]을 누르면 ml 칸이 열린다 (S17). 지난번 ml가 기본값
  const [askMl, setAskMl] = useState(false);
  const formula = timer.kind === "formula";
  const current = timer.sides[timer.sides.length - 1];
  const label = formula ? "분유" : "모유 수유";
  const error =
    (endState.status === "error" && endState.message) ||
    (switchState.status === "error" && switchState.message) ||
    null;

  return (
    <Card className="gap-3">
      <p className="text-lg font-bold break-keep">
        {label} 중 · {sinceText(timer.startedAt, now)}
        {current ? ` · 지금 ${SIDE_LABEL[current]}` : ""}
      </p>
      <p className="text-sm text-muted break-keep">
        {timer.mine ? "내가" : withSubject(timer.by ?? "다른 사람")} 시작했어요
        {timer.sides.length > 1 ? ` · ${timer.sides.map((s) => SIDE_LABEL[s]).join("→")}` : ""}
      </p>
      {timer.mine && formula && askMl ? (
        <form action={endAction} className="flex flex-col gap-3">
          <input type="hidden" name="record_id" value={timer.id} />
          {stay && <input type="hidden" name="stay" value="1" />}
          <Field label="먹인 양 (ml)">
            <input
              name="ml"
              type="number"
              inputMode="numeric"
              min={FORMULA_ML_MIN}
              max={FORMULA_ML_MAX}
              step={1}
              required
              autoFocus
              defaultValue={timer.lastMl ?? ""}
              placeholder="예: 120"
              className={inputClass}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={ending}
              onClick={() => setAskMl(false)}
              className={buttonClass.secondary}
            >
              취소
            </button>
            <button type="submit" disabled={ending} className={buttonClass.primary}>
              {ending ? "저장 중…" : "저장"}
            </button>
          </div>
        </form>
      ) : timer.mine && formula ? (
        <button type="button" onClick={() => setAskMl(true)} className={buttonClass.primary}>
          끝
        </button>
      ) : timer.mine ? (
        <div className="grid grid-cols-2 gap-2">
          <form action={switchAction}>
            <input type="hidden" name="record_id" value={timer.id} />
            <button type="submit" disabled={switching || ending} className={buttonClass.secondary}>
              {switching ? "바꾸는 중…" : "쪽 바꾸기"}
            </button>
          </form>
          <form action={endAction}>
            <input type="hidden" name="record_id" value={timer.id} />
            {stay && <input type="hidden" name="stay" value="1" />}
            <button type="submit" disabled={switching || ending} className={buttonClass.primary}>
              {ending ? "끝내는 중…" : "끝"}
            </button>
          </form>
        </div>
      ) : (
        <p className="text-sm text-muted break-keep">
          {formula ? "끝은 시작한 사람이 눌러요." : "쪽 바꾸기·끝은 시작한 사람이 눌러요."}
        </p>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </Card>
  );
}

// ── 시각: 빠른 칩 + 휠(날짜 · 오전/오후 · 시 · 분) + 달력 (S41a) ─────────────────────
// 모두 한국 시간으로 계산한다(Q12). 휠은 휴대폰 기본 선택 상자(아이폰에서는 휠로 뜬다) [가정]

const KST_MS = 9 * 60 * 60 * 1000;
const pad = (n: number) => String(n).padStart(2, "0");

function kstParts(ms: number) {
  const d = new Date(ms + KST_MS);
  return { day: d.toISOString().slice(0, 10), h: d.getUTCHours(), m: d.getUTCMinutes() };
}
function kstMs(day: string, h: number, m: number) {
  return new Date(`${day}T${pad(h)}:${pad(m)}:00+09:00`).getTime();
}
function addDays(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function dayLabel(day: string, today: string) {
  if (day === today) return "오늘";
  if (day === addDays(today, -1)) return "어제";
  const [, mm, dd] = day.split("-").map(Number);
  return `${mm}월 ${dd}일`;
}
function agoLabel(ms: number, now: number) {
  const min = Math.max(0, Math.floor((now - ms) / 60_000));
  if (min < 1) return "지금";
  if (min < 60) return `${min}분 전`;
  if (min < 24 * 60) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m ? `${h}시간 ${m}분 전` : `${h}시간 전`;
  }
  return `${Math.floor(min / (24 * 60))}일 전`;
}

type Wheel = { day: string; h: number; m: number };

// initialMs: 고치기 모드(S42)에서 그 기록의 시각으로 시작한다
function useTimePicker(initialMs?: number) {
  const [now, setNow] = useState(() => Date.now());
  const [chip, setChip] = useState<TimeChip>(initialMs === undefined ? "now" : "wheel");
  const [wheel, setWheel] = useState<Wheel | null>(() =>
    initialMs === undefined ? null : kstParts(initialMs),
  );

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  // 칩을 골랐으면 휠은 "지금에서 N분 전"을 보여 준다
  const quick = TIME_CHIPS.find((c) => c.key === chip);
  const shown: Wheel =
    chip === "wheel" && wheel ? wheel : kstParts(now - (quick?.minutes ?? 0) * 60_000);
  const shownMs = kstMs(shown.day, shown.h, shown.m);
  const future = shownMs > now + 60_000;

  return {
    now,
    chip,
    shown,
    shownMs,
    future,
    today: kstParts(now).day,
    atLocal: `${shown.day}T${pad(shown.h)}:${pad(shown.m)}`,
    pickChip(next: TimeChip) {
      setNow(Date.now());
      setChip(next);
    },
    // 휠에서 한 칸을 바꾸면 지금 보이는 시각에서 출발해 "wheel"로 바뀐다
    change(patch: Partial<Wheel>) {
      setWheel({ ...shown, ...patch });
      setChip("wheel");
    },
  };
}

type TimePicker = ReturnType<typeof useTimePicker>;

const selectClass =
  "min-h-13 min-w-0 flex-1 appearance-none rounded-field border border-line bg-card px-3 text-center text-lg text-ink focus:border-coral focus:outline-none disabled:text-faint";

function TimeSection({ time, label = "시각" }: { time: TimePicker; label?: string }) {
  const { now, today, shown, chip } = time;
  const dateRef = useRef<HTMLInputElement>(null);
  const isFuture = (w: Wheel) => kstMs(w.day, w.h, w.m) > now + 60_000;

  // 날짜: 오늘부터 6일 전까지. 달력에서 더 앞 날을 고르면 그 날을 더한다
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  if (!days.includes(shown.day)) days.push(shown.day);

  const pm = shown.h >= 12;
  const hour12 = shown.h % 12 || 12;
  const to24 = (h12: number, isPm: boolean) => (h12 % 12) + (isPm ? 12 : 0);

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 text-base font-medium">{label}</legend>

      <div className="-mx-5 flex gap-2 overflow-x-auto px-5">
        {TIME_CHIPS.map((c) => (
          <button
            key={c.key}
            type="button"
            aria-pressed={chip === c.key}
            onClick={() => time.pickChip(c.key)}
            className={chipClass(chip === c.key)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <select
          aria-label="날짜"
          value={shown.day}
          onChange={(e) => time.change({ day: e.target.value })}
          className={selectClass}
        >
          {days.map((d) => (
            <option key={d} value={d}>
              {dayLabel(d, today)}
            </option>
          ))}
        </select>
        <select
          aria-label="오전 오후"
          value={pm ? "pm" : "am"}
          onChange={(e) => time.change({ h: to24(hour12, e.target.value === "pm") })}
          className={selectClass}
        >
          {(["am", "pm"] as const).map((v) => (
            <option
              key={v}
              value={v}
              disabled={isFuture({ ...shown, h: to24(hour12, v === "pm"), m: 0 })}
            >
              {v === "am" ? "오전" : "오후"}
            </option>
          ))}
        </select>
        <select
          aria-label="시"
          value={hour12}
          onChange={(e) => time.change({ h: to24(Number(e.target.value), pm) })}
          className={selectClass}
        >
          {Array.from({ length: 12 }, (_, i) => i + 1).map((h12) => (
            <option key={h12} value={h12} disabled={isFuture({ ...shown, h: to24(h12, pm), m: 0 })}>
              {h12}시
            </option>
          ))}
        </select>
        <select
          aria-label="분"
          value={shown.m}
          onChange={(e) => time.change({ m: Number(e.target.value) })}
          className={selectClass}
        >
          {Array.from({ length: 60 }, (_, m) => m).map((m) => (
            <option key={m} value={m} disabled={isFuture({ ...shown, m })}>
              {pad(m)}분
            </option>
          ))}
        </select>
        {/* [달력]: 7일보다 앞 날을 고를 때. 오늘 뒤 날짜는 고를 수 없다 */}
        <label className="relative flex size-13 shrink-0 items-center justify-center rounded-field border border-line bg-card active:bg-soft">
          <CalendarDays aria-hidden size={22} />
          <span className="sr-only">달력에서 날짜 고르기</span>
          <input
            ref={dateRef}
            type="date"
            max={today}
            value={shown.day}
            onChange={(e) => e.target.value && time.change({ day: e.target.value })}
            onClick={() => dateRef.current?.showPicker?.()}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>

      {time.future ? (
        <p role="alert" className="text-base font-semibold text-coral-dark break-keep">
          {FUTURE_MESSAGE}
        </p>
      ) : (
        <p className="text-base text-muted" aria-live="polite">
          {dayLabel(shown.day, today)} {pm ? "오후" : "오전"} {hour12}:{pad(shown.m)} ·{" "}
          {agoLabel(time.shownMs, now)}
        </p>
      )}
    </fieldset>
  );
}
