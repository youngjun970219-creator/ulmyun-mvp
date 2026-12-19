"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Sheet } from "@/components/sheet";
import { ErrorText, buttonClass, inputClass } from "@/components/ui";
import {
  INGREDIENT_NAME_MAX,
  INGREDIENT_UNIT_MAX,
  INGREDIENT_UNITS,
} from "@/lib/ingredients";
import { addIngredient, type IngredientFormState } from "../actions";

export type Candidate = { name: string; unit: string; count: number };
type Source = "search" | "frequent" | "typed";
type Picked = { name: string; unit: string; source: Source };

// 재료 담기 (S9b): 검색 칸 · 검색 결과 [담기] · "그대로 담기" · 자주 넣은 재료 [담기] → 수량·단위 시트
export function AddPicker({
  candidates,
  frequent,
}: {
  candidates: Candidate[];
  frequent: Candidate[];
}) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Picked | null>(null);
  const [state, action, pending] = useActionState<IngredientFormState, FormData>(
    addIngredient,
    { status: "idle" },
  );

  // 저장되면 시트를 닫고 검색 칸을 비운다. 이번에 담은 재료는 "담았어요" 화면(S9c)으로 넘긴다
  const [savedAt, setSavedAt] = useState(0);
  const [addedIds, setAddedIds] = useState<string[]>([]);
  if (state.status === "saved" && state.at !== savedAt) {
    setSavedAt(state.at);
    setPicked(null);
    setQuery("");
    if (!addedIds.includes(state.id)) setAddedIds([...addedIds, state.id].slice(-30));
  }

  const q = query.trim();
  const matches = q
    ? candidates.filter((c) => c.name.includes(q)).slice(0, 20)
    : [];
  const exact = candidates.some((c) => c.name === q);
  const lastUnit = frequent[0]?.unit ?? INGREDIENT_UNITS[0];

  return (
    <>
      {addedIds.length > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-card bg-coral-soft px-4 py-3">
          <span role="status" className="min-w-0 font-semibold text-coral-dark">
            {state.status === "saved" ? `✓ ${state.message}` : "담은 재료가 있어요"}
          </span>
          <Link
            href={`/ingredients/added?ids=${addedIds.join(",")}`}
            className="shrink-0 rounded-full bg-card px-4 py-2 font-semibold text-ink"
          >
            다 담았어요 · {addedIds.length}개
          </Link>
        </div>
      )}

      <label className="relative flex flex-col">
        <span className="sr-only">재료 이름 찾기</span>
        <Search
          aria-hidden
          size={20}
          className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-faint"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          maxLength={INGREDIENT_NAME_MAX}
          placeholder="재료 이름 (예: 애호박)"
          autoComplete="off"
          className={`${inputClass} pl-11`}
        />
      </label>

      {q && (
        <ul className="flex flex-col rounded-card bg-card px-4">
          {matches.map((c) => (
            <CandidateRow
              key={c.name}
              name={c.name}
              onPick={() => setPicked({ name: c.name, unit: c.unit, source: "search" })}
            />
          ))}
          {!exact && (
            <CandidateRow
              name={`'${q}' 그대로 담기`}
              onPick={() => setPicked({ name: q, unit: lastUnit, source: "typed" })}
            />
          )}
        </ul>
      )}

      {!q && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">자주 넣은 재료</h2>
          {frequent.length === 0 ? (
            <p className="rounded-card bg-card px-4 py-6 text-center text-muted">
              아직 넣은 재료가 없어요. 위에서 찾아 담아 주세요.
            </p>
          ) : (
            <ul className="flex flex-col rounded-card bg-card px-4">
              {frequent.map((c) => (
                <CandidateRow
                  key={c.name}
                  name={c.name}
                  onPick={() =>
                    setPicked({ name: c.name, unit: c.unit, source: "frequent" })
                  }
                />
              ))}
            </ul>
          )}
        </section>
      )}

      {picked && (
        <QuantitySheet
          key={`${picked.name}-${savedAt}`}
          picked={picked}
          action={action}
          pending={pending}
          error={state.status === "error" ? state.message : null}
          onClose={() => setPicked(null)}
        />
      )}
    </>
  );
}

function CandidateRow({ name, onPick }: { name: string; onPick: () => void }) {
  return (
    <li className="flex items-center gap-3 border-t border-line py-3 first:border-t-0">
      <span className="min-w-0 flex-1 truncate text-lg font-semibold">{name}</span>
      <button
        type="button"
        onClick={onPick}
        aria-label={name.endsWith("그대로 담기") ? name : `${name} 담기`}
        className="min-h-11 shrink-0 rounded-full border border-coral bg-coral-soft px-5 text-base font-semibold text-coral-dark active:bg-coral/20"
      >
        담기
      </button>
    </li>
  );
}

// 수량·단위 작은 시트: 기본 1, 단위는 지난번에 쓴 것
function QuantitySheet({
  picked,
  action,
  pending,
  error,
  onClose,
}: {
  picked: Picked;
  action: (formData: FormData) => void;
  pending: boolean;
  error: string | null;
  onClose: () => void;
}) {
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState(picked.unit);

  return (
    <Sheet title={`${picked.name} 담기`} onClose={onClose}>
      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="name" value={picked.name} />
        <input type="hidden" name="source" value={picked.source} />
        <div className="flex gap-3">
          <label className="flex w-28 shrink-0 flex-col gap-2">
            <span className="text-base font-semibold">수량</span>
            <input
              name="quantity"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              inputMode="decimal"
              autoComplete="off"
              required
              className={inputClass}
            />
          </label>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="text-base font-semibold" id="sheet-unit-label">
              단위
            </span>
            <div className="flex gap-2" role="group" aria-labelledby="sheet-unit-label">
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
          <span className="text-sm text-muted">다른 단위는 직접 써 주세요 (예: 봉, 컵)</span>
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
        {error && <ErrorText>{error}</ErrorText>}
        <button type="submit" disabled={pending} className={buttonClass.primary}>
          {pending ? "담는 중…" : "냉장고에 담기"}
        </button>
      </form>
    </Sheet>
  );
}
