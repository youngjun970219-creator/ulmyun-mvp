"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ErrorText, Field, buttonClass, inputClass } from "@/components/ui";
import { FOOD_COUNT_MAX, FOOD_NAME_MAX } from "@/lib/prepared-foods";
import { savePreparedFood, type FoodFormState } from "../actions";

export function FoodForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState<FoodFormState, FormData>(
    savePreparedFood,
    {
      status: "idle",
    },
  );

  return (
    <form action={action} className="flex flex-col gap-5">
      <Field label="이름">
        <input
          name="name"
          maxLength={FOOD_NAME_MAX}
          placeholder="예: 단호박죽"
          autoComplete="off"
          required
          className={inputClass}
        />
      </Field>
      <Field label="개수" hint="1개 = 한 번 먹일 분량 (큐브 1개, 통 1개)">
        <input
          name="count"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={String(FOOD_COUNT_MAX).length}
          placeholder="6"
          autoComplete="off"
          required
          className={inputClass}
        />
      </Field>
      <Field label="만든 날짜">
        <input
          name="made_on"
          type="date"
          defaultValue={today}
          max={today}
          required
          className={inputClass}
        />
      </Field>

      {state.status === "error" && <ErrorText>{state.message}</ErrorText>}

      <div className="flex flex-col gap-2">
        <button
          type="submit"
          disabled={pending}
          className={buttonClass.primary}
        >
          {pending ? "저장 중…" : "저장"}
        </button>
        <Link href="/foods" className={buttonClass.secondary}>
          취소
        </Link>
      </div>
    </form>
  );
}
