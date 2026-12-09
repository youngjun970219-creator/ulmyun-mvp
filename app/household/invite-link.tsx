"use client";

import { useRef, useState, useTransition } from "react";
import { rotateInvite, type RotateState } from "./actions";

const button =
  "rounded border px-4 py-3 text-base disabled:opacity-40";
const primary =
  "rounded bg-black px-4 py-3 text-base text-white disabled:opacity-40 dark:bg-white dark:text-black";

// 초대 링크 보기·복사·새로 만들기 (S4)
export function InviteLink({ link }: { link: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<RotateState>({ status: "idle" });
  const [pending, startTransition] = useTransition();

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // 복사 권한이 없는 브라우저: 칸을 골라 두어 직접 복사할 수 있게 한다
      inputRef.current?.select();
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function rotate() {
    startTransition(async () => {
      const next = await rotateInvite();
      setResult(next);
      if (next.status === "done") {
        setConfirming(false);
        setCopied(false);
      }
    });
  }

  return (
    <section className="flex flex-col gap-3 rounded border p-4">
      <h2 className="text-lg font-semibold">초대 링크</h2>
      <p className="text-sm">
        함께 아이를 돌보는 사람에게 이 링크를 보내 주세요. 링크를 열고 이름만 넣으면 같은 집에 들어와요.
      </p>

      <label className="flex flex-col gap-1 text-sm">
        <span className="sr-only">초대 링크 주소</span>
        <input
          ref={inputRef}
          readOnly
          value={link}
          onFocus={(e) => e.currentTarget.select()}
          className="rounded border px-3 py-2 font-mono text-xs"
        />
      </label>

      <button type="button" onClick={copy} className={primary}>
        {copied ? "✓ 복사했어요" : "복사"}
      </button>

      {result.status === "done" && !confirming && (
        <p role="status" className="text-sm">
          새 링크를 만들었어요. 이전 링크로는 이제 들어올 수 없어요.
        </p>
      )}

      {!confirming ? (
        <button
          type="button"
          onClick={() => {
            setConfirming(true);
            setResult({ status: "idle" });
          }}
          className={`${button} self-start text-sm`}
        >
          새 링크 만들기
        </button>
      ) : (
        <div className="flex flex-col gap-3 rounded bg-gray-100 p-3 text-sm dark:bg-gray-800">
          <p>
            새 링크를 만들면 지금 링크는 더 쓸 수 없어요. 이미 들어온 사람은 그대로 있어요.
          </p>
          {result.status === "error" && (
            <p role="alert" className="text-red-600">
              {result.message}
            </p>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={rotate} disabled={pending} className={primary}>
              {pending ? "만드는 중…" : "새로 만들기"}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={pending}
              className={button}
            >
              그만두기
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
