"use client";

import { useRef, useState, useTransition } from "react";
import { Camera, ImageOff, Plus } from "lucide-react";
import { Sheet } from "@/components/sheet";
import { ErrorText, buttonClass } from "@/components/ui";
import { CHILD_PHOTO_SIZE } from "@/lib/child-photo";
import { removeChildPhoto, setChildPhoto } from "./photo-actions";
import { ChildAvatar } from "./child-avatar";

// 고른 사진을 가운데 정사각형으로 잘라 한 변 512px JPEG로 줄인다 (휴대폰 안에서. 원본은 보내지 않는다)
async function squareJpeg(file: File) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const side = Math.min(bitmap.width, bitmap.height);
  const out = Math.min(CHILD_PHOTO_SIZE, side);
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    out,
    out,
  );
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.85),
  );
  if (!blob) throw new Error("toBlob");
  return blob;
}

// 사진 고르기·올리기·지우기 상태. 첫 화면 사진 상자와 고치기 화면이 함께 쓴다
function usePhoto(childId: string) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function pick() {
    setError(null);
    inputRef.current?.click();
  }

  function onFile(file: File | undefined) {
    if (!file) return;
    startTransition(async () => {
      let blob: Blob;
      try {
        blob = await squareJpeg(file);
      } catch {
        setError("이 사진은 열 수 없어요. 다른 사진을 골라 주세요.");
        return;
      }
      const formData = new FormData();
      formData.set("photo", new File([blob], "photo.jpg", { type: "image/jpeg" }));
      const result = await setChildPhoto(childId, formData);
      if (!result.ok) setError(result.message);
    });
  }

  function remove(onDone?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await removeChildPhoto(childId);
      if (!result.ok) setError(result.message);
      else onDone?.();
    });
  }

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept="image/*"
      className="hidden"
      onChange={(e) => {
        onFile(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );

  return { pick, remove, error, pending, input };
}

// 첫 화면 오른쪽 사진 상자 (S36). 없으면 점선 +, 있으면 사진. 누르면 고르기 / 바꾸기·지우기
export function PhotoBox({
  childId,
  nickname,
  photoUrl,
  variant = "box",
}: {
  childId: string;
  nickname: string;
  photoUrl: string | null;
  /** box: 네모 사진 상자(S36) / avatar: 홈 아이 카드의 동그라미 + 카메라 배지(S40) */
  variant?: "box" | "avatar";
}) {
  const photo = usePhoto(childId);
  const [menu, setMenu] = useState<"closed" | "open" | "confirm">("closed");

  return (
    <div className={`flex shrink-0 flex-col gap-1 ${variant === "box" ? "items-end" : "items-start"}`}>
      <button
        type="button"
        onClick={() => (photoUrl ? setMenu("open") : photo.pick())}
        disabled={photo.pending}
        aria-label={photoUrl ? `${nickname} 사진 바꾸기·지우기` : `${nickname} 사진 넣기`}
        className={
          variant === "avatar"
            ? "relative flex size-16 shrink-0 items-center justify-center rounded-full active:opacity-80"
            : `relative flex size-22 items-center justify-center overflow-hidden rounded-card ${
                photoUrl ? "bg-soft shadow-card" : "border-2 border-dashed border-faint text-faint active:bg-soft"
              }`
        }
      >
        {variant === "avatar" ? (
          <>
            <ChildAvatar size={64} photoUrl={photoUrl} />
            <span className="absolute -right-0.5 -bottom-0.5 flex size-6 items-center justify-center rounded-full border-2 border-card bg-ink text-on-action">
              <Camera aria-hidden size={12} strokeWidth={2.4} />
            </span>
          </>
        ) : photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl} alt="" className="size-full object-cover" />
        ) : (
          <Plus aria-hidden size={30} />
        )}
        {photo.pending && (
          <span
            className={`absolute inset-0 flex items-center justify-center bg-card/80 text-xs font-semibold text-muted ${
              variant === "avatar" ? "rounded-full" : ""
            }`}
          >
            저장 중…
          </span>
        )}
      </button>
      {photo.input}
      {photo.error && (
        <span className="max-w-40 text-right">
          <ErrorText>{photo.error}</ErrorText>
        </span>
      )}

      {menu !== "closed" && (
        <Sheet title={`${nickname} 사진`} onClose={() => setMenu("closed")}>
          {menu === "open" ? (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMenu("closed");
                  photo.pick();
                }}
                className={`${buttonClass.secondary} gap-2`}
              >
                <Camera aria-hidden size={20} />
                사진 바꾸기
              </button>
              <button
                type="button"
                onClick={() => setMenu("confirm")}
                className={`${buttonClass.secondary} gap-2 text-danger`}
              >
                <ImageOff aria-hidden size={20} />
                사진 지우기
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="break-keep">사진을 지우면 저장된 사진도 바로 지워지고 되돌릴 수 없어요.</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => photo.remove(() => setMenu("closed"))}
                  disabled={photo.pending}
                  className={buttonClass.primary}
                >
                  {photo.pending ? "지우는 중…" : "지우기"}
                </button>
                <button
                  type="button"
                  onClick={() => setMenu("closed")}
                  disabled={photo.pending}
                  className={buttonClass.secondary}
                >
                  그만두기
                </button>
              </div>
            </div>
          )}
        </Sheet>
      )}
    </div>
  );
}

// 아이 정보 고치기 화면의 사진 칸 (S36). 바로 저장된다(아래 "저장" 버튼과 따로)
export function PhotoField({
  childId,
  photoUrl,
}: {
  childId: string;
  photoUrl: string | null;
}) {
  const photo = usePhoto(childId);
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="flex flex-col gap-2">
      <span className="text-base font-semibold">사진 (선택)</span>
      <div className="flex items-center gap-4">
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl} alt="" className="size-20 rounded-card bg-soft object-cover" />
        ) : (
          <span className="flex size-20 items-center justify-center rounded-card border-2 border-dashed border-faint text-faint">
            <Plus aria-hidden size={26} />
          </span>
        )}
        <div className="flex flex-col items-start gap-2">
          <button
            type="button"
            onClick={photo.pick}
            disabled={photo.pending}
            className={buttonClass.small}
          >
            {photo.pending ? "저장 중…" : photoUrl ? "사진 바꾸기" : "사진 넣기"}
          </button>
          {photoUrl && !confirming && (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              disabled={photo.pending}
              className={`${buttonClass.text} text-sm text-danger`}
            >
              사진 지우기
            </button>
          )}
        </div>
      </div>
      {confirming && (
        <div className="flex flex-col gap-2 rounded-field bg-soft p-4 text-sm">
          <p className="break-keep">사진을 지우면 저장된 사진도 바로 지워지고 되돌릴 수 없어요.</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => photo.remove(() => setConfirming(false))}
              disabled={photo.pending}
              className={buttonClass.small}
            >
              지우기
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className={buttonClass.small}
            >
              그만두기
            </button>
          </div>
        </div>
      )}
      {photo.input}
      {photo.error && <ErrorText>{photo.error}</ErrorText>}
      <span className="text-sm text-muted break-keep">
        넣을 때만 받고, 같은 집 사람만 볼 수 있어요. 사진은 바로 저장돼요.
      </span>
    </div>
  );
}
