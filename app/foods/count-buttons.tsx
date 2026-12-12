"use client";

import { useOptimistic, useTransition } from "react";
import { Minus, Plus } from "lucide-react";
import { changePreparedFoodCount } from "./actions";

// 준비된 이유식 한 줄의 [−] N개 [+] (S12). 누르면 바로 숫자를 바꿔 보여 주고, 서버 값으로 다시 맞춘다.
// 0개가 되면 목록에서 빠진다 (Q7)
export function CountButtons({
  id,
  name,
  count,
}: {
  id: string;
  name: string;
  count: number;
}) {
  const [shown, setShown] = useOptimistic(count);
  const [, startTransition] = useTransition();

  function change(delta: 1 | -1) {
    startTransition(async () => {
      setShown((c) => Math.max(0, c + delta));
      const form = new FormData();
      form.set("id", id);
      form.set("delta", String(delta));
      await changePreparedFoodCount(form);
    });
  }

  return (
    <div className="flex shrink-0 items-center gap-1">
      <button
        type="button"
        onClick={() => change(-1)}
        disabled={shown <= 0}
        aria-label={`${name} 1개 빼기`}
        className="flex size-11 items-center justify-center rounded-full border border-line bg-card text-ink active:bg-soft disabled:text-faint"
      >
        <Minus aria-hidden size={20} />
      </button>
      <span
        aria-live="polite"
        className="min-w-14 text-center text-lg font-bold tabular-nums"
      >
        {shown}
        <span className="ml-0.5 text-sm font-medium text-muted">개</span>
      </span>
      <button
        type="button"
        onClick={() => change(1)}
        aria-label={`${name} 1개 더하기`}
        className="flex size-11 items-center justify-center rounded-full border border-line bg-card text-ink active:bg-soft"
      >
        <Plus aria-hidden size={20} />
      </button>
    </div>
  );
}
