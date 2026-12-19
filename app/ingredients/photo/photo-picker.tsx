"use client";

import { startTransition, useActionState, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Camera, ImageIcon, Loader2 } from "lucide-react";
import { Card, ErrorText, buttonClass } from "@/components/ui";
import { scanPhoto, type ScanState } from "./actions";

// 긴 변 1,568px (서버도 같은 크기로 다시 저장한다)
const MAX_SIDE = 1568;

// 안내 · 고르기 · 읽는 중 · 실패 · Gemini가 막힘 (S10b). 성공하면 서버가 확인 화면으로 보낸다
export function PhotoPicker() {
  const [state, action, pending] = useActionState<ScanState, FormData>(scanPhoto, {
    status: "idle",
  });
  const [preparing, startPreparing] = useTransition();
  const albumRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [prepError, setPrepError] = useState(false);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPrepError(false);
    startPreparing(async () => {
      const small = await shrink(file);
      if (!small) {
        setPrepError(true);
        return;
      }
      const form = new FormData();
      form.set("photo", small, "photo.jpg");
      // await 뒤에는 다시 전환 안에서 보내야 한다 (React useActionState)
      startTransition(() => action(form));
    });
  }

  const busy = pending || preparing;

  if (busy) {
    return (
      <Card>
        <div role="status" className="flex flex-col items-center gap-3 py-8 text-center">
          <Loader2 aria-hidden size={32} className="animate-spin text-coral" />
          <p className="text-lg font-semibold">사진에서 재료를 찾는 중이에요</p>
          <p className="text-sm text-muted">조금만 기다려 주세요.</p>
        </div>
      </Card>
    );
  }

  if (state.status === "limit") {
    return (
      <>
        <Card>
          <p role="status" className="py-4 text-center text-lg font-semibold break-keep">
            지금은 사진으로 담기가 어려워요. 직접 담아 주세요
          </p>
        </Card>
        <Link href="/ingredients/add" className={buttonClass.primary}>
          직접 담기
        </Link>
      </>
    );
  }

  const inputs = (
    <>
      <input ref={albumRef} type="file" accept="image/*" hidden onChange={onPick} />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={onPick}
      />
    </>
  );

  if (state.status === "failed") {
    return (
      <>
        {inputs}
        <Card>
          <p role="status" className="py-4 text-center text-lg font-semibold">
            사진에서 재료를 찾지 못했어요
          </p>
        </Card>
        <button type="button" onClick={() => cameraRef.current?.click()} className={buttonClass.primary}>
          다시 찍기
        </button>
        <Link href="/ingredients/add" className={buttonClass.secondary}>
          직접 담기
        </Link>
      </>
    );
  }

  return (
    <>
      {inputs}
      {/* 찍기 전 팁 3줄 (체크 없음, docs/19 F4). 영수증은 사진으로 보내지 않으므로 첫 줄을 바꿈 [가정] */}
      <Card title="이렇게 찍어 주세요">
        <ul className="flex list-disc flex-col gap-1 pl-5 text-base leading-relaxed break-keep">
          <li>사람 · 영수증 · 서류가 나오지 않게</li>
          <li>렌즈를 닦고 흔들리지 않게</li>
          <li>재료는 이름표가 보이게</li>
        </ul>
      </Card>
      {(state.status === "error" || prepError) && (
        <ErrorText>
          {state.status === "error" ? state.message : "이 사진은 읽을 수 없어요. 다른 사진을 골라 주세요."}
        </ErrorText>
      )}
      <button type="button" onClick={() => albumRef.current?.click()} className={buttonClass.secondary}>
        <ImageIcon aria-hidden size={20} className="mr-2" /> 앨범에서 고르기
      </button>
      <button type="button" onClick={() => cameraRef.current?.click()} className={buttonClass.primary}>
        <Camera aria-hidden size={20} className="mr-2" /> 사진 찍기
      </button>
      <Link href="/ingredients/add" className={`${buttonClass.text} self-center`}>
        직접 담기
      </Link>
    </>
  );
}

// 휴대폰에서 먼저 줄여 보낸다 (올리는 시간 줄이기). 못 줄이면 5MB 이하 원본을 그대로 보낸다. 서버가 다시 저장해 사진 정보를 지운다
async function shrink(file: File): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.9),
    );
    if (blob) return blob;
  } catch {
    // 아래로
  }
  return file.size <= 5 * 1024 * 1024 ? file : null;
}
