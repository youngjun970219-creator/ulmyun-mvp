"use client";

import { useState, useTransition } from "react";
import { Camera } from "lucide-react";
import { checkClass } from "@/components/ui";
import { setPhotoConsent } from "@/app/ingredients/photo/actions";

// 설정 › 앱 설정 › 재료 사진 인식 (S10b, Q14). 사람마다. 끄면 사진으로 담기만 꺼진다
export function PhotoSetting({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();

  function change(next: boolean) {
    setOn(next);
    setError(false);
    startTransition(async () => {
      const res = await setPhotoConsent(next);
      if (!res.ok) {
        setOn(!next);
        setError(true);
      }
    });
  }

  return (
    <li className="border-t border-line px-5 py-3 first:border-t-0">
      <label className="flex items-start gap-3">
        <Camera aria-hidden size={22} className="mt-0.5 shrink-0 text-coral" />
        <span className="flex flex-1 flex-col gap-1">
          <span className="text-lg font-semibold">재료 사진 인식</span>
          <span className="text-sm leading-relaxed text-muted break-keep">
            사진으로 담기에서 찍은 재료 사진을 Google Gemini(무료, 국외)로 보내 재료를 찾아요. Google이
            서비스 개선에 쓰고 사람이 볼 수 있어요. 끄면 사진으로 담기만 쓸 수 없어요.
          </span>
          {error && (
            <span role="alert" className="text-sm text-danger">
              바꾸지 못했어요. 잠시 후 다시 눌러 주세요.
            </span>
          )}
        </span>
        <input
          type="checkbox"
          checked={on}
          disabled={pending}
          onChange={(e) => change(e.target.checked)}
          className={`${checkClass} mt-1`}
          aria-label="재료 사진 인식 동의"
        />
      </label>
    </li>
  );
}
