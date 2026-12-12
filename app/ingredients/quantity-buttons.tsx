"use client";

import { useOptimistic, useTransition } from "react";
import { Minus, Plus } from "lucide-react";
import { changeIngredientQuantity } from "./actions";

// 재료 한 줄의 [−] 수량 [+] (S9). 누르면 바로 숫자를 바꿔 보여 주고, 서버가 저장한 값으로 다시 맞춘다
export function QuantityButtons({
  id,
  name,
  quantity,
  unit,
  empty,
}: {
  id: string;
  name: string;
  quantity: string;
  unit: string;
  empty: boolean;
}) {
  const [shown, setShown] = useOptimistic(Number(quantity));
  const [, startTransition] = useTransition();

  function change(delta: 1 | -1) {
    startTransition(async () => {
      setShown((q) => Math.max(0, Math.round((q + delta) * 100) / 100));
      const form = new FormData();
      form.set("id", id);
      form.set("delta", String(delta));
      await changeIngredientQuantity(form);
    });
  }

  return (
    <div className="flex shrink-0 items-center gap-1">
      <button
        type="button"
        onClick={() => change(-1)}
        disabled={shown <= 0}
        aria-label={`${name} 1 빼기`}
        className="flex size-11 items-center justify-center rounded-full border border-line bg-card text-ink active:bg-soft disabled:text-faint"
      >
        <Minus aria-hidden size={20} />
      </button>
      <span
        aria-live="polite"
        className={`min-w-16 text-center text-lg font-bold tabular-nums ${
          empty && shown <= 0 ? "text-faint" : ""
        }`}
      >
        {shown}
        <span className="ml-0.5 text-sm font-medium text-muted">{unit}</span>
      </span>
      <button
        type="button"
        onClick={() => change(1)}
        aria-label={`${name} 1 더하기`}
        className="flex size-11 items-center justify-center rounded-full border border-line bg-card text-ink active:bg-soft"
      >
        <Plus aria-hidden size={20} />
      </button>
    </div>
  );
}
