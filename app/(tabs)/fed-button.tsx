"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import { withObject } from "@/lib/names";
import { ToastPill, toastTime } from "@/app/toast-pill";
import { Sheet } from "@/components/sheet";
import { buttonClass } from "@/components/ui";
import { dropDuplicateFeed, feedFromCard, type FedState } from "./actions";

// 홈 준비된 이유식 줄의 [먹였어요] (S43). 한 번 누르면 바로 저장된다(지킬 것 2).
// 저장 뒤 화면 아래 한 줄 "소고기죽을 먹였어요". 되돌리기는 S44
// 다른 사람이 2분 안에 남긴 이유식이 있으면 저장하지 않고 먼저 알려 준다 (S71)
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
  // 겹침 안내는 답을 고를 때까지 둔다. 닫으면 그 안내만 접는다
  const [closedAt, setClosedAt] = useState<number | null>(null);
  const duplicate = state.status === "duplicate" && state.at !== closedAt ? state : null;
  const duplicateAt = duplicate?.at ?? null;
  const duplicateId = duplicate?.recordId ?? null;
  const drop = useCallback(() => {
    if (duplicateAt === null || duplicateId === null) return;
    setClosedAt(duplicateAt);
    dropDuplicateFeed(duplicateId).catch(() => {});
  }, [duplicateAt, duplicateId]);

  // 결과가 올 때마다 3초(두 줄이면 4.5초) 보여 준다
  const notice = state.status === "ok" ? state.notice : null;
  const at = state.status === "idle" ? null : state.at;
  useEffect(() => {
    if (at === null) return;
    const show = setTimeout(() => setShownAt(at), 0);
    const hide = setTimeout(() => setShownAt(null), toastTime(notice));
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [at, notice]);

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
      {duplicate && (
        <Sheet title="먼저 확인해 주세요" onClose={drop}>
          <p className="text-lg font-semibold break-keep">{duplicate.message}</p>
          <p className="-mt-2 text-sm text-muted break-keep">
            따로 저장하면 기록이 하나 더 남고, 남은 개수도 1개 더 줄어요.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={pending} onClick={drop} className={buttonClass.secondary}>
              그만두기
            </button>
            <button
              type="submit"
              name="confirm_duplicate"
              value="1"
              disabled={pending}
              className={buttonClass.primary}
            >
              {pending ? "저장 중…" : "따로 저장"}
            </button>
          </div>
        </Sheet>
      )}
      {shownAt !== null && (state.status === "ok" || state.status === "error") && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-24 z-30 flex justify-center px-6"
        >
          <ToastPill
            line={state.status === "ok" ? `${withObject(state.name)} 먹였어요` : state.message}
            second={notice}
            error={state.status === "error"}
          />
        </div>
      )}
    </form>
  );
}
