"use client";

import { useState, useTransition } from "react";
import { Camera } from "lucide-react";
import { checkClass } from "@/components/ui";
import { setPhotoConsent, setReceiptConsent } from "@/app/ingredients/photo/actions";

// 설정 › 앱 설정 › 재료 사진 인식 (S10b) · 영수증 글자 인식 (S10a, 12/20). Q14. 사람마다.
// 끄면 그 종류의 사진으로 담기만 꺼진다
const TEXT = {
  food: {
    title: "재료 사진 인식",
    body: "사진으로 담기에서 찍은 재료 사진을 Google Gemini(무료, 국외)로 보내 재료를 찾아요. Google이 서비스 개선에 쓰고 사람이 볼 수 있어요. 끄면 재료 사진으로 담기만 쓸 수 없어요.",
    label: "재료 사진 인식 동의",
  },
  receipt: {
    title: "영수증 글자 인식",
    body: "영수증 · 주문내역은 사진을 보내지 않아요. 휴대폰에서 읽고 카드 · 전화번호 등을 가린 글자만 Google Gemini(무료, 국외)로 보내 품목을 찾아요. Google이 서비스 개선에 쓰고 사람이 볼 수 있어요. 끄면 영수증으로 담기만 쓸 수 없어요.",
    label: "영수증 글자 인식 동의",
  },
} as const;

export function PhotoSetting({
  initial,
  kind = "food",
}: {
  initial: boolean;
  kind?: "food" | "receipt";
}) {
  const text = TEXT[kind];
  const [on, setOn] = useState(initial);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();

  function change(next: boolean) {
    setOn(next);
    setError(false);
    startTransition(async () => {
      const res = await (kind === "food" ? setPhotoConsent : setReceiptConsent)(next);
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
          <span className="text-lg font-semibold">{text.title}</span>
          <span className="text-sm leading-relaxed text-muted break-keep">
            {text.body}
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
          aria-label={text.label}
        />
      </label>
    </li>
  );
}
