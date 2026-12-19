"use client";

import { useActionState, useState } from "react";
import { ErrorText, buttonClass, checkClass, inputClass } from "@/components/ui";
import { quantityText } from "@/lib/ingredients";
import { savePhotoScan, type SaveScanState } from "../actions";

type Item = { id: string; name: string; quantity: number; unit: string };

// 후보 목록: 줄마다 체크(기본 켜짐) · 이름 · 수량 · 단위. 꺼 둔 줄은 흐리게
export function ScanReview({
  scanId,
  items,
  photoUrl,
}: {
  scanId: string;
  items: Item[];
  photoUrl: string | null;
}) {
  const [state, action, pending] = useActionState<SaveScanState, FormData>(savePhotoScan, {
    status: "idle",
  });
  const [on, setOn] = useState<Record<string, boolean>>(
    () => Object.fromEntries(items.map((i) => [i.id, true])),
  );
  const count = Object.values(on).filter(Boolean).length;

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="scan_id" value={scanId} />

      {photoUrl && (
        // 우리 집만 보는 사진(10분짜리 주소). 크기를 몰라 next/image 대신 img
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photoUrl}
          alt="방금 찍은 재료 사진"
          className="max-h-56 w-full rounded-card bg-soft object-contain"
        />
      )}

      <ul className="flex flex-col rounded-card bg-card px-4">
        {items.map((item) => {
          const checked = on[item.id] ?? true;
          return (
            <li
              key={item.id}
              className={`flex flex-col gap-2 border-t border-line py-4 first:border-t-0 ${
                checked ? "" : "opacity-50"
              }`}
            >
              <input type="hidden" name="item_id" value={item.id} />
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  name={`checked_${item.id}`}
                  checked={checked}
                  onChange={(e) => setOn({ ...on, [item.id]: e.target.checked })}
                  className={checkClass}
                  aria-label={`${item.name} 넣기`}
                />
                <input
                  name={`name_${item.id}`}
                  defaultValue={item.name}
                  maxLength={30}
                  aria-label="재료 이름"
                  className={`${inputClass} min-h-11 text-base`}
                />
              </label>
              <div className="flex gap-2 pl-8">
                <input
                  name={`quantity_${item.id}`}
                  defaultValue={quantityText(item.quantity)}
                  inputMode="decimal"
                  aria-label={`${item.name} 수량`}
                  className={`${inputClass} min-h-11 w-24 text-base`}
                />
                <input
                  name={`unit_${item.id}`}
                  defaultValue={item.unit}
                  maxLength={10}
                  aria-label={`${item.name} 단위`}
                  className={`${inputClass} min-h-11 w-24 text-base`}
                />
              </div>
            </li>
          );
        })}
      </ul>

      {state.status === "error" && <ErrorText>{state.message}</ErrorText>}

      <button type="submit" disabled={pending || count === 0} className={buttonClass.primary}>
        {pending ? "넣는 중..." : `냉장고에 넣기 · ${count}개`}
      </button>
    </form>
  );
}
