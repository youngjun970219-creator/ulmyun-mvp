"use client";

import { useActionState, useState, useTransition } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { ErrorText, buttonClass, inputClass } from "@/components/ui";
import { STORAGES, STORAGE_LABEL, type Storage } from "@/lib/ingredients";
import {
  setIngredientExpiry,
  setIngredientStorage,
  type ExpiryFormState,
} from "../actions";

// 담았어요 화면의 한 줄 (S9c): 이름 · 수량 · 위치 칩 · [기한 적기 ›]
export function AddedRow({
  id,
  name,
  amount,
  storage,
  expiresOn,
  expiryLabel,
}: {
  id: string;
  name: string;
  amount: string;
  storage: Storage;
  expiresOn: string | null;
  expiryLabel: string | null;
}) {
  const [openDate, setOpenDate] = useState(false);
  const [moving, startMove] = useTransition();
  const [state, action, pending] = useActionState<ExpiryFormState, FormData>(
    async (prev, formData) => {
      const result = await setIngredientExpiry(prev, formData);
      if (result.status === "idle") setOpenDate(false);
      return result;
    },
    { status: "idle" },
  );

  function move(to: Storage) {
    if (to === storage) return;
    startMove(async () => {
      const form = new FormData();
      form.set("id", id);
      form.set("storage", to);
      await setIngredientStorage(form);
    });
  }

  return (
    <li className="flex flex-col gap-3 border-t border-line py-4 first:border-t-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-lg font-bold">{name}</span>
        <span className="shrink-0 text-sm text-muted">{amount}</span>
      </div>

      <div className="flex gap-2" role="group" aria-label={`${name} 보관 위치`}>
        {STORAGES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => move(s)}
            disabled={moving}
            aria-pressed={storage === s}
            className={`min-h-11 flex-1 rounded-full border text-base font-semibold ${
              storage === s
                ? "border-coral bg-coral-soft text-coral-dark"
                : "border-line bg-card text-ink active:bg-soft"
            }`}
          >
            {STORAGE_LABEL[s]}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setOpenDate((v) => !v)}
        aria-expanded={openDate}
        className="flex min-h-11 items-center justify-between rounded-field border border-line px-4 text-base font-semibold text-ink"
      >
        <span>{expiryLabel ?? "기한 적기"}</span>
        {openDate ? (
          <ChevronDown aria-hidden size={18} className="text-faint" />
        ) : (
          <ChevronRight aria-hidden size={18} className="text-faint" />
        )}
      </button>

      {openDate && (
        <form action={action} className="flex flex-col gap-2">
          <input type="hidden" name="id" value={id} />
          <label className="flex flex-col gap-2">
            <span className="text-sm text-muted">{name} 소비기한</span>
            <input
              type="date"
              name="expires_on"
              defaultValue={expiresOn ?? ""}
              className={inputClass}
            />
          </label>
          {state.status === "error" && <ErrorText>{state.message}</ErrorText>}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pending}
              className={`${buttonClass.secondary} flex-1`}
            >
              기한 저장
            </button>
            {expiresOn && (
              <button
                type="submit"
                name="clear"
                value="1"
                disabled={pending}
                className={`${buttonClass.secondary} flex-1`}
              >
                기한 지우기
              </button>
            )}
          </div>
        </form>
      )}
    </li>
  );
}
