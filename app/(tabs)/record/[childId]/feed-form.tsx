"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Cookie, CookingPot, PenLine, Soup } from "lucide-react";
import { Card, ErrorText, Field, buttonClass, inputClass } from "@/components/ui";
import { recordFeed, type FeedFormState } from "../actions";
import { FEED_MEMO_MAX, FEED_MENU_MAX, type FeedKind } from "../feed";

type Food = { id: string; name: string; count: number };
// 고른 것: 준비된 이유식 하나 / 밥 / 간식 / 직접 쓰기
type Choice =
  | { type: "food"; food: Food }
  | { type: "meal" }
  | { type: "snack" }
  | { type: "custom" };

const KIND_LABEL: Record<FeedKind, string> = { puree: "이유식", meal: "밥", snack: "간식" };

// 한국 시간 "YYYY-MM-DDTHH:mm" (시각 칸 기본값·최댓값)
function koreaNowLocal() {
  return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

const tileClass = (selected: boolean) =>
  `flex min-h-20 flex-col items-start justify-center gap-0.5 rounded-field border px-4 py-3 text-left transition-colors active:bg-soft ${
    selected ? "border-coral bg-coral-soft ring-2 ring-coral" : "border-line bg-card"
  }`;

export function FeedForm({
  childId,
  foods,
  from,
}: {
  childId: string;
  foods: Food[];
  from: "home" | "tab";
}) {
  const [state, action, pending] = useActionState<FeedFormState, FormData>(recordFeed, {
    status: "idle",
  });
  const [choice, setChoice] = useState<Choice | null>(null);
  const [customKind, setCustomKind] = useState<FeedKind>("puree");
  // 시각: 바꾸지 않으면 저장하는 순간의 "지금"으로 남긴다(서버로 비워 보냄)
  const [now, setNow] = useState("");
  const [at, setAt] = useState("");
  const saveRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const tick = () => setNow(koreaNowLocal());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  function pick(next: Choice) {
    setChoice(next);
    // 한 손으로 이어서 누를 수 있게 [저장]을 하단 탭 위로 올린다 (탭 3번 안, 지킬 것 2)
    requestAnimationFrame(() =>
      saveRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
    );
  }

  const kind: FeedKind | null = !choice
    ? null
    : choice.type === "food"
      ? "puree"
      : choice.type === "custom"
        ? customKind
        : choice.type;

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="child_id" value={childId} />
      <input type="hidden" name="from" value={from} />
      <input type="hidden" name="kind" value={kind ?? ""} />
      <input type="hidden" name="food_id" value={choice?.type === "food" ? choice.food.id : ""} />
      <input type="hidden" name="custom" value={choice?.type === "custom" ? "1" : ""} />
      <input type="hidden" name="at" value={at} />

      <section aria-labelledby="feed-title" className="flex flex-col gap-3">
        <h2 id="feed-title" className="text-lg font-bold">
          먹이기
        </h2>
        <div className="grid grid-cols-2 gap-3">
          {foods.map((food) => {
            const selected = choice?.type === "food" && choice.food.id === food.id;
            return (
              <button
                key={food.id}
                type="button"
                aria-pressed={selected}
                onClick={() => pick({ type: "food", food })}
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
            onClick={() => pick({ type: "meal" })}
            className={tileClass(choice?.type === "meal")}
          >
            <span className="flex items-center gap-1.5 text-lg font-semibold">
              <Soup aria-hidden size={18} className="text-coral" />밥
            </span>
          </button>
          <button
            type="button"
            aria-pressed={choice?.type === "snack"}
            onClick={() => pick({ type: "snack" })}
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
            onClick={() => pick({ type: "custom" })}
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
      </section>

      <div>
        {choice && (
          <Card className="gap-5">
            <p className="text-lg font-semibold break-keep">
              {choice.type === "food"
                ? `${choice.food.name} · 남은 ${choice.food.count}개에서 1개 줄어요`
                : choice.type === "custom"
                  ? "직접 쓰기"
                  : KIND_LABEL[choice.type]}
            </p>

            {choice.type === "custom" && (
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

            {choice.type !== "food" && (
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

            <Field label="먹인 시각" hint={at ? undefined : "바꾸지 않으면 저장하는 지금 시각으로 남아요"}>
              <input
                type="datetime-local"
                value={at || now}
                max={now || undefined}
                onChange={(e) => setAt(e.target.value)}
                className={inputClass}
              />
            </Field>

            <Field label="메모 (선택)">
              <textarea
                name="memo"
                rows={2}
                maxLength={FEED_MEMO_MAX}
                placeholder="예: 반만 먹었어요"
                className={`${inputClass} py-3`}
              />
            </Field>

            {state.status === "error" && <ErrorText>{state.message}</ErrorText>}

            <button
              ref={saveRef}
              type="submit"
              disabled={pending}
              className={`${buttonClass.primary} scroll-mb-32`}
            >
              {pending ? "저장 중…" : "저장"}
            </button>
          </Card>
        )}
      </div>
    </form>
  );
}
