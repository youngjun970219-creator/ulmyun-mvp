"use client";

import { useActionState, useEffect, useState } from "react";
import { withObject } from "@/lib/names";
import { feedFromCard, type FedState } from "./actions";

// 홈 준비된 이유식 줄의 [먹였어요] (S43). 한 번 누르면 바로 저장된다(지킬 것 2).
// 저장 뒤 화면 아래 한 줄 "소고기죽을 먹였어요". 되돌리기는 S44
// 0개가 되면 버튼 대신 회색 "다 먹었어요"(같은 자리에 남아 안내 한 줄이 끊기지 않게 한다)
export function FedButton({
  childId,
  foodId,
  done,
}: {
  childId: string;
  foodId: string;
  done: boolean;
}) {
  const [state, action, pending] = useActionState<FedState, FormData>(feedFromCard, {
    status: "idle",
  });
  const [shownAt, setShownAt] = useState<number | null>(null);

  // 결과가 올 때마다 3초 보여 준다
  const at = state.status === "idle" ? null : state.at;
  useEffect(() => {
    if (at === null) return;
    const show = setTimeout(() => setShownAt(at), 0);
    const hide = setTimeout(() => setShownAt(null), 3000);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [at]);

  return (
    <form action={action} className="shrink-0">
      <input type="hidden" name="child_id" value={childId} />
      <input type="hidden" name="food_id" value={foodId} />
      {done ? (
        <span className="inline-flex min-h-11 items-center px-1 text-base font-semibold text-faint">
          다 먹었어요
        </span>
      ) : (
        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-11 items-center justify-center rounded-field bg-coral px-4 text-base font-semibold text-on-action active:bg-coral-dark disabled:bg-faint"
        >
          {pending ? "저장 중…" : "먹였어요"}
        </button>
      )}
      {shownAt !== null && state.status !== "idle" && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-24 z-30 flex justify-center px-6"
        >
          <p
            className={`rounded-full px-5 py-3 font-medium text-on-action shadow-lg ${
              state.status === "ok" ? "bg-ink" : "bg-coral-dark"
            }`}
          >
            {state.status === "ok" ? `✓ ${withObject(state.name)} 먹였어요` : state.message}
          </p>
        </div>
      )}
    </form>
  );
}
