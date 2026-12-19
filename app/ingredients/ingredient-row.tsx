"use client";

import { useActionState, useState, useTransition } from "react";
import { ChevronDown, ChevronRight, Carrot } from "lucide-react";
import { ErrorText, buttonClass, inputClass } from "@/components/ui";
import {
  STORAGES,
  STORAGE_LABEL,
  withObjectParticle,
  type Storage,
} from "@/lib/ingredients";
import {
  deleteIngredient,
  setIngredientExpiry,
  setIngredientStorage,
  type ExpiryFormState,
} from "./actions";
import { QuantityButtons } from "./quantity-buttons";

// 냉장고 재료 한 줄 (S9a). 누르면 수량 · 위치 · 기한 · 지우기가 펼쳐진다.
// 기한 글자는 사실만 보여 주고 경고 색은 쓰지 않는다 (Q7 12/15)
export function IngredientRow({
  id,
  name,
  quantity,
  unit,
  empty,
  storage,
  expiresOn,
  addedText,
  expiryLabel,
}: {
  id: string;
  name: string;
  quantity: string;
  unit: string;
  empty: boolean;
  storage: Storage;
  expiresOn: string | null;
  addedText: string;
  expiryLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [moving, startMove] = useTransition();
  const [deleting, startDelete] = useTransition();
  const [expiryState, expiryAction, expiryPending] = useActionState<
    ExpiryFormState,
    FormData
  >(setIngredientExpiry, { status: "idle" });

  function move(to: Storage) {
    if (to === storage) return;
    startMove(async () => {
      const form = new FormData();
      form.set("id", id);
      form.set("storage", to);
      await setIngredientStorage(form);
    });
  }

  function remove() {
    startDelete(async () => {
      const form = new FormData();
      form.set("id", id);
      await deleteIngredient(form);
    });
  }

  return (
    <li className="border-t border-line first:border-t-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-1 py-3 text-left"
      >
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-soft text-muted"
        >
          <Carrot size={20} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={`truncate text-lg font-bold ${empty ? "text-faint" : ""}`}>
            {name}
          </span>
          <span className="text-sm text-muted">
            {addedText} · {quantity}
            {unit}
          </span>
        </span>
        <span className="shrink-0 text-sm font-semibold text-muted">{expiryLabel}</span>
        {open ? (
          <ChevronDown aria-hidden size={18} className="shrink-0 text-faint" />
        ) : (
          <ChevronRight aria-hidden size={18} className="shrink-0 text-faint" />
        )}
      </button>

      {open && (
        <div className="flex flex-col gap-4 px-1 pb-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-base font-semibold">수량</span>
            <QuantityButtons
              id={id}
              name={name}
              quantity={quantity}
              unit={unit}
              empty={empty}
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-base font-semibold" id={`place-${id}`}>
              보관 위치
            </span>
            <div className="flex gap-2" role="group" aria-labelledby={`place-${id}`}>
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
          </div>

          <form action={expiryAction} className="flex flex-col gap-2">
            <input type="hidden" name="id" value={id} />
            <label className="flex flex-col gap-2">
              <span className="text-base font-semibold">소비기한 (알면 적어 주세요)</span>
              <input
                type="date"
                name="expires_on"
                defaultValue={expiresOn ?? ""}
                className={inputClass}
              />
            </label>
            {expiryState.status === "error" && <ErrorText>{expiryState.message}</ErrorText>}
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={expiryPending}
                className={`${buttonClass.secondary} flex-1`}
              >
                기한 저장
              </button>
              {expiresOn && (
                <button
                  type="submit"
                  name="clear"
                  value="1"
                  disabled={expiryPending}
                  className={`${buttonClass.secondary} flex-1`}
                >
                  기한 지우기
                </button>
              )}
            </div>
          </form>

          {confirmDelete ? (
            <div className="flex flex-col gap-3 rounded-card border border-line bg-card p-4">
              <p className="font-semibold">
                {withObjectParticle(name)} 냉장고에서 지울까요?
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className={`${buttonClass.secondary} flex-1`}
                >
                  그만두기
                </button>
                <button
                  type="button"
                  onClick={remove}
                  disabled={deleting}
                  className={`${buttonClass.primary} flex-1`}
                >
                  지우기
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className={buttonClass.text}
            >
              이 재료 지우기
            </button>
          )}
        </div>
      )}
    </li>
  );
}
