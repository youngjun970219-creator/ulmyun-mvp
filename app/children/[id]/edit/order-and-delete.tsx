"use client";

import { useActionState, useState } from "react";
import { Card, buttonClass } from "@/components/ui";
import { deleteChild, moveChild, type ChildFormState } from "../../actions";

const IDLE: ChildFormState = { status: "idle" };

// 아이 순서 (S59). 누르면 바로 바뀐다. 아래 저장 버튼과는 따로다
export function ChildOrder({
  childId,
  orderName,
  isFirst,
  isLast,
}: {
  childId: string;
  orderName: string;
  isFirst: boolean;
  isLast: boolean;
}) {
  const [state, action, pending] = useActionState<ChildFormState, FormData>(moveChild, IDLE);
  return (
    <Card title="순서">
      <p aria-live="polite" className="-mt-1 text-sm text-muted break-keep">
        지금 {orderName}예요. 아이를 고르는 곳에 이 순서로 보여요.
      </p>
      <form action={action} className="flex gap-2">
        <input type="hidden" name="child_id" value={childId} />
        <button
          type="submit"
          name="direction"
          value="up"
          disabled={pending || isFirst}
          className={`${buttonClass.small} flex-1`}
        >
          앞 순서로
        </button>
        <button
          type="submit"
          name="direction"
          value="down"
          disabled={pending || isLast}
          className={`${buttonClass.small} flex-1`}
        >
          뒤 순서로
        </button>
      </form>
      {state.status === "error" && (
        <p role="alert" className="text-sm font-medium text-danger">
          {state.message}
        </p>
      )}
    </Card>
  );
}

// [삭제] → 확인 한 번 (Q40). 화면에서만 숨기고 기록 · 사진은 DB에 남는다
export function DeleteChild({
  childId,
  nickname,
  returnTo,
}: {
  childId: string;
  nickname: string;
  returnTo: string;
}) {
  const [state, action, pending] = useActionState<ChildFormState, FormData>(deleteChild, IDLE);
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className={buttonClass.secondary}>
        삭제
      </button>
    );
  }
  return (
    <Card>
      <p className="font-semibold break-keep">{nickname}의 기록이 모두 화면에서 사라져요</p>
      <p className="text-sm text-muted break-keep">
        함께 돌보는 사람들 화면에서도 사라져요. 준비된 이유식은 그대로 있어요.
      </p>
      <form action={action} className="flex gap-2">
        <input type="hidden" name="child_id" value={childId} />
        <input type="hidden" name="return_to" value={returnTo} />
        <button
          type="button"
          onClick={() => setAsking(false)}
          disabled={pending}
          className={`${buttonClass.secondary} flex-1`}
        >
          그만두기
        </button>
        <button type="submit" disabled={pending} className={`${buttonClass.primary} flex-1`}>
          {pending ? "지우는 중…" : "삭제"}
        </button>
      </form>
      {state.status === "error" && (
        <p role="alert" className="text-sm font-medium text-danger">
          {state.message}
        </p>
      )}
    </Card>
  );
}
