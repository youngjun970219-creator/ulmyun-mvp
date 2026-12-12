"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ErrorText, buttonClass, inputClass } from "@/components/ui";
import {
  INGREDIENT_NAME_MAX,
  INGREDIENT_UNIT_MAX,
  INGREDIENT_UNITS,
} from "@/lib/ingredients";
import { addIngredient, type IngredientFormState } from "./actions";

// 재료 넣기 칸 (S9): 자주 쓰는 재료 버튼 · 이름 · 수량 · 단위(빠른 칩 + 직접 쓰기)
export function IngredientForm({
  frequent,
}: {
  frequent: { name: string; unit: string }[];
}) {
  const [state, action, pending] = useActionState<
    IngredientFormState,
    FormData
  >(addIngredient, {
    status: "idle",
  });
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState<string>(INGREDIENT_UNITS[0]);
  const quantityRef = useRef<HTMLInputElement>(null);

  // 저장되면 칸을 비운다(단위는 그대로)
  const [savedAt, setSavedAt] = useState(0);
  if (state.status === "saved" && state.at !== savedAt) {
    setSavedAt(state.at);
    setName("");
    setQuantity("");
  }

  // 자주 쓰는 재료를 고르면 수량 칸으로 바로 간다
  const [focusQuantity, setFocusQuantity] = useState(0);
  useEffect(() => {
    if (focusQuantity) quantityRef.current?.focus();
  }, [focusQuantity]);

  return (
    <form action={action} className="flex flex-col gap-4">
      {frequent.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-muted">
            자주 쓰는 재료
          </span>
          <div className="flex flex-wrap gap-2">
            {frequent.map((f) => (
              <button
                key={f.name}
                type="button"
                onClick={() => {
                  setName(f.name);
                  setUnit(f.unit);
                  setFocusQuantity((n) => n + 1);
                }}
                aria-pressed={name === f.name}
                className={`min-h-11 rounded-full border px-4 text-base font-semibold ${
                  name === f.name
                    ? "border-coral bg-coral-soft text-coral-dark"
                    : "border-line bg-card text-ink active:bg-soft"
                }`}
              >
                {f.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <label className="flex flex-col gap-2">
        <span className="text-base font-semibold">이름</span>
        <input
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={INGREDIENT_NAME_MAX}
          placeholder="예: 단호박"
          autoComplete="off"
          required
          className={inputClass}
        />
      </label>

      <div className="flex gap-3">
        <label className="flex w-28 shrink-0 flex-col gap-2">
          <span className="text-base font-semibold">수량</span>
          <input
            ref={quantityRef}
            name="quantity"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            inputMode="decimal"
            placeholder="2"
            autoComplete="off"
            required
            className={inputClass}
          />
        </label>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <span className="text-base font-semibold" id="unit-label">
            단위
          </span>
          <div className="flex gap-2" role="group" aria-labelledby="unit-label">
            {INGREDIENT_UNITS.map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                aria-pressed={unit === u}
                className={`min-h-13 flex-1 rounded-field border text-lg font-semibold ${
                  unit === u
                    ? "border-coral bg-coral-soft text-coral-dark"
                    : "border-line bg-card text-ink active:bg-soft"
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>
      </div>

      <label className="flex flex-col gap-2">
        <span className="text-sm text-muted">
          다른 단위는 직접 써 주세요 (예: 봉, 컵)
        </span>
        <input
          name="unit"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          maxLength={INGREDIENT_UNIT_MAX}
          aria-label="단위 직접 쓰기"
          autoComplete="off"
          required
          className={inputClass}
        />
      </label>

      {state.status === "error" && <ErrorText>{state.message}</ErrorText>}
      {state.status === "saved" && (
        <p role="status" className="text-sm font-semibold text-coral-dark">
          ✓ {state.message}
        </p>
      )}

      <button type="submit" disabled={pending} className={buttonClass.primary}>
        {pending ? "저장 중…" : "저장"}
      </button>
    </form>
  );
}
