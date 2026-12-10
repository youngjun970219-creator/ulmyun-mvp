"use client";

import { useRef, useState, useTransition } from "react";
import { Check, Copy, RefreshCw } from "lucide-react";
import { Card, ErrorText, Notice, buttonClass } from "@/components/ui";
import { rotateInvite, type RotateState } from "./actions";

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
    <Card title="초대 링크">
      <p className="text-sm leading-relaxed text-muted break-keep">
        함께 아이를 돌보는 사람에게 이 링크를 보내 주세요. 링크를 열고 이메일로 확인한 뒤 이름을 넣으면
        같은 집에 들어와요.
      </p>

      <label className="flex flex-col">
        <span className="sr-only">초대 링크 주소</span>
        <input
          ref={inputRef}
          readOnly
          value={link}
          onFocus={(e) => e.currentTarget.select()}
          className="min-h-11 w-full rounded-field border border-line bg-soft px-3 font-mono text-xs text-muted"
        />
      </label>

      <button type="button" onClick={copy} className={buttonClass.primary}>
        {copied ? (
          <>
            <Check aria-hidden size={20} className="mr-1" />
            복사했어요
          </>
        ) : (
          <>
            <Copy aria-hidden size={20} className="mr-1" />
            링크 복사
          </>
        )}
      </button>

      {result.status === "done" && !confirming && (
        <p role="status" className="text-sm font-medium break-keep">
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
          className={`${buttonClass.small} gap-1 self-start`}
        >
          <RefreshCw aria-hidden size={16} />
          새 링크 만들기
        </button>
      ) : (
        <Notice className="flex flex-col gap-3">
          <p>새 링크를 만들면 지금 링크는 더 쓸 수 없어요. 이미 들어온 사람은 그대로 있어요.</p>
          {result.status === "error" && <ErrorText>{result.message}</ErrorText>}
          <div className="flex gap-2">
            <button type="button" onClick={rotate} disabled={pending} className={buttonClass.primary}>
              {pending ? "만드는 중…" : "새로 만들기"}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={pending}
              className={buttonClass.secondary}
            >
              그만두기
            </button>
          </div>
        </Notice>
      )}
    </Card>
  );
}
