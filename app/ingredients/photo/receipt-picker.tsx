"use client";

import { startTransition, useActionState, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Camera, ImageIcon, Loader2 } from "lucide-react";
import { Card, ErrorText, buttonClass } from "@/components/ui";
import { maskReceiptText } from "@/lib/receipt-text";
import { scanReceipt, type ScanState } from "./actions";
import { shrink, toCanvas } from "./shrink";

// 글자 읽기용 그림 크기 (올리는 사진보다 크게 읽어야 작은 글자가 보인다) [가정]
const OCR_SIDE = 2400;

type Reading =
  | { step: "idle" }
  | { step: "prepare" } // 처음 한 번 글자 읽기 파일 받기
  | { step: "read"; percent: number };

// 영수증 · 주문내역 (S10a, 12/20 사용자 결정 Q18): 휴대폰 안에서 글자를 읽고(tesseract.js) 가린 뒤
// 글자와 사진을 서버로 보낸다. 서버는 글자만 Gemini로 보내고, 사진은 우리 저장소에만 둔다
export function ReceiptPicker() {
  const [state, action, pending] = useActionState<ScanState, FormData>(scanReceipt, {
    status: "idle",
  });
  const [preparing, startPreparing] = useTransition();
  const [reading, setReading] = useState<Reading>({ step: "idle" });
  const [localError, setLocalError] = useState<"none" | "photo" | "ocr" | null>(null);
  const albumRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setLocalError(null);
    startPreparing(async () => {
      const [canvas, small] = await Promise.all([toCanvas(file, OCR_SIDE), shrink(file)]);
      if (!canvas || !small) {
        setLocalError("photo");
        return;
      }
      let text: string;
      try {
        setReading({ step: "prepare" });
        text = await readText(canvas, (r) => setReading(r));
      } catch {
        setReading({ step: "idle" });
        setLocalError("ocr");
        return;
      }
      setReading({ step: "idle" });
      const lines = maskReceiptText(text);
      if (lines.length === 0) {
        setLocalError("none");
        return;
      }
      const form = new FormData();
      form.set("photo", small, "photo.jpg");
      form.set("text", lines.join("\n"));
      // await 뒤에는 다시 전환 안에서 보내야 한다 (React useActionState)
      startTransition(() => action(form));
    });
  }

  if (pending || preparing) {
    const ocr = reading.step !== "idle";
    return (
      <Card>
        <div role="status" className="flex flex-col items-center gap-3 py-8 text-center break-keep">
          <Loader2 aria-hidden size={32} className="animate-spin text-coral" />
          <p className="text-lg font-semibold">
            {reading.step === "prepare"
              ? "글자 읽기를 준비하는 중이에요"
              : reading.step === "read"
                ? `영수증 글자를 읽는 중이에요 · ${reading.percent}%`
                : "품목을 찾는 중이에요"}
          </p>
          <p className="text-sm text-muted">
            {ocr ? "휴대폰 안에서 읽어요. 처음 한 번은 조금 오래 걸려요." : "조금만 기다려 주세요."}
          </p>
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

  if (state.status === "failed" || localError === "none") {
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

  const errorText =
    localError === "photo"
      ? "이 사진은 읽을 수 없어요. 다른 사진을 골라 주세요."
      : localError === "ocr"
        ? "글자를 읽지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요."
        : state.status === "error"
          ? state.message
          : null;

  return (
    <>
      {inputs}
      {/* 찍기 전 팁 3줄 (체크 없음, docs/19 F4). 둘째 · 셋째 줄은 [가정] */}
      <Card title="이렇게 찍어 주세요">
        <ul className="flex list-disc flex-col gap-1 pl-5 text-base leading-relaxed break-keep">
          <li>상품 목록이 다 보이게</li>
          <li>구겨진 곳은 펴고 밝은 곳에서</li>
          <li>주문내역은 받는 분 · 주소가 안 보이게 캡처</li>
        </ul>
      </Card>
      {errorText && <ErrorText>{errorText}</ErrorText>}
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

// 휴대폰 안 글자 읽기 (한국어 + 영어). 읽기 파일은 처음 한 번 받아 브라우저에 보관된다.
// 받는 것은 프로그램과 글자 파일뿐이고, 사진과 읽은 글자는 여기서 밖으로 나가지 않는다
async function readText(
  canvas: HTMLCanvasElement,
  onProgress: (r: Reading) => void,
): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(["kor", "eng"], 1, {
    logger: (m) => {
      if (m.status === "recognizing text") {
        onProgress({ step: "read", percent: Math.round(m.progress * 100) });
      }
    },
  });
  try {
    // 줄 나눔은 기본값(한 덩어리 글자, PSM 6). 12/20 시험에서 자동(PSM 3)은 상품 줄을 거의 놓쳤다
    const { data } = await worker.recognize(canvas);
    return data.text ?? "";
  } finally {
    await worker.terminate();
  }
}
