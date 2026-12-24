"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { BellRing, X } from "lucide-react";
import { ErrorText, buttonClass } from "@/components/ui";
import { closePushCard, isPushCardClosed, readPushStatus, turnOnPush } from "@/lib/push-client";

// 홈 알림 켜기 안내 (S72, Q10 "처음 들어올 때 안내"). 이 기기의 알림이 꺼져 있을 때만 보인다
// - 재촉하지 않는다: ✕로 닫으면 이 기기에서는 다시 나오지 않는다 [가정]. 설정에서 일부러 끈 기기도 같다. 그 뒤에는 종 아이콘이나 설정에서 켠다
// - 알림을 받을 수 없는 브라우저, 이미 켠 기기에서는 아무것도 그리지 않는다
type Shown = "off" | "ios-install" | "blocked" | "done";

export function PushCard({
  publicKey,
  savedEndpoints,
}: {
  publicKey: string;
  /** 서버에 저장된 내 기기 주소. 브라우저에만 남고 서버에는 없는 구독은 알림이 오지 않으므로 꺼진 것으로 본다 */
  savedEndpoints: string[];
}) {
  const [shown, setShown] = useState<Shown | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!publicKey || isPushCardClosed()) return;
    let cancelled = false;
    readPushStatus(publicKey)
      .then(({ status, sub }) => {
        if (cancelled || status === "unsupported") return;
        const on = status === "on" && sub !== null && savedEndpoints.includes(sub.endpoint);
        // 방금 켠 직후 홈이 새로 그려져도 "알림을 켰어요"를 남겨 둔다
        setShown((now) => (now === "done" ? now : on ? null : status === "on" ? "off" : status));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [publicKey, savedEndpoints]);

  // "알림을 켰어요"는 5초만. 홈은 다른 탭에 갔다 와도 화면 상태를 기억하므로 두면 계속 남는다
  useEffect(() => {
    if (shown !== "done") return;
    const hide = setTimeout(() => setShown(null), 5000);
    return () => clearTimeout(hide);
  }, [shown]);

  if (shown === null) return null;

  function close() {
    closePushCard();
    setShown(null);
  }

  function turnOn() {
    setError(null);
    startTransition(async () => {
      const result = await turnOnPush(publicKey, "home");
      setShown(result.status === "on" ? "done" : result.status);
      if (result.status === "off") setError(result.message);
    });
  }

  if (shown === "done") {
    return (
      <section role="status" className="flex items-center gap-3 rounded-card bg-card p-5 shadow-card">
        <BellRing aria-hidden size={24} className="shrink-0 text-coral" />
        <p className="font-semibold break-keep">알림을 켰어요. 같은 집 사람이 기록하면 바로 알려 드려요.</p>
      </section>
    );
  }

  return (
    <section aria-label="알림 켜기" className="flex flex-col gap-3 rounded-card bg-card p-5 shadow-card">
      <div className="flex items-start gap-3">
        <BellRing aria-hidden size={24} className="mt-0.5 shrink-0 text-coral" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="text-lg font-bold break-keep">묻지 않아도 알림이 와요</h2>
          <p className="text-sm text-muted break-keep">
            {shown === "off" && "이유식을 만들거나 먹였다고 남기면 이 기기로 바로 알려 드려요."}
            {shown === "ios-install" &&
              "아이폰은 울면출동을 홈 화면에 추가한 뒤, 그 아이콘으로 열어야 알림을 받을 수 있어요."}
            {shown === "blocked" && "지금은 이 기기에서 울면출동 알림이 막혀 있어요."}
          </p>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="알림 안내 닫기"
          className="-mt-2 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-muted active:bg-soft"
        >
          <X aria-hidden size={20} />
        </button>
      </div>
      {shown === "off" ? (
        <button type="button" onClick={turnOn} disabled={pending} className={buttonClass.primary}>
          {pending ? "켜는 중…" : "알림 켜기"}
        </button>
      ) : (
        <Link href="/notifications" className={buttonClass.secondary}>
          {shown === "ios-install" ? "추가하는 순서 보기" : "푸는 방법 보기"}
        </Link>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </section>
  );
}
