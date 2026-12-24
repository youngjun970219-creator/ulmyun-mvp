"use client";

import { useEffect, useState, useTransition } from "react";
import { BellOff, BellRing, Share, SquarePlus } from "lucide-react";
import { Card, ErrorText, Notice, buttonClass } from "@/components/ui";
import { closePushCard, readPushStatus, registerWorker, turnOnPush, type PushStatus } from "@/lib/push-client";
import { removePushSubscription, savePushSubscription, sendTestPush } from "./actions";

type Status = "checking" | PushStatus;

// 알림 켜기 화면의 상태별 내용 (S6, slices.md)
export function PushSettings({ publicKey }: { publicKey: string }) {
  const [status, setStatus] = useState<Status>("checking");
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { status: next, sub } = await readPushStatus(publicKey);
      // 서버에 있는 구독과 맞춰 둔다(다른 계정으로 로그인했던 기기 등)
      if (sub) await savePushSubscription(sub.toJSON(), navigator.userAgent, null);
      if (!cancelled) setStatus(next);
    })().catch(() => {
      if (!cancelled) setStatus("unsupported");
    });
    return () => {
      cancelled = true;
    };
  }, [publicKey]);

  function turnOn() {
    setMessage(null);
    startTransition(async () => {
      const result = await turnOnPush(publicKey, "settings");
      setStatus(result.status);
      if (result.status === "off") setMessage({ kind: "error", text: result.message });
    });
  }

  // 이 기기 알림 끄기: 브라우저 구독을 풀고 서버에서도 지운다. 브라우저 허용 설정은 그대로 둔다
  function turnOff() {
    setMessage(null);
    startTransition(async () => {
      try {
        const registration = await registerWorker();
        const sub = await registration.pushManager.getSubscription();
        if (sub) {
          const result = await removePushSubscription(sub.endpoint);
          if (!result.ok) {
            setMessage({ kind: "error", text: "알림을 끄지 못했어요. 잠시 후 다시 눌러 주세요." });
            return;
          }
          await sub.unsubscribe();
        }
        closePushCard();
        setStatus("off");
        setMessage({ kind: "ok", text: "이 기기 알림을 껐어요. 다른 기기는 그대로예요." });
      } catch {
        setMessage({ kind: "error", text: "알림을 끄지 못했어요. 잠시 후 다시 눌러 주세요." });
      }
    });
  }

  function sendTest() {
    setMessage(null);
    startTransition(async () => {
      const result = await sendTestPush();
      setMessage(
        result.ok
          ? { kind: "ok", text: "시험 알림을 보냈어요. 몇 초 안에 이 기기에 떠요." }
          : { kind: "error", text: "시험 알림을 보내지 못했어요. [알림 켜기]를 다시 눌러 주세요." },
      );
      if (!result.ok) setStatus("off");
    });
  }

  if (status === "checking") {
    return <p className="py-6 text-center text-muted">알림 상태를 확인하는 중…</p>;
  }

  if (status === "ios-install") {
    return (
      <Card title="아이폰은 홈 화면에 추가해야 알림을 받아요">
        <ol className="flex flex-col gap-3 text-base">
          <li className="flex items-start gap-3">
            <Step n={1} />
            <span className="break-keep">
              사파리 아래쪽 <Share aria-label="공유" size={18} className="inline align-text-bottom" />{" "}
              <b>공유</b> 버튼을 눌러요.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <Step n={2} />
            <span className="break-keep">
              <SquarePlus aria-hidden size={18} className="inline align-text-bottom" />{" "}
              <b>홈 화면에 추가</b>를 눌러요.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <Step n={3} />
            <span className="break-keep">
              홈 화면의 <b>울면출동</b> 아이콘으로 열고, 다시 이 화면(설정 → 알림)에 와요.
            </span>
          </li>
        </ol>
        <p className="text-sm text-muted break-keep">iOS 16.4 이상에서만 받을 수 있어요.</p>
      </Card>
    );
  }

  if (status === "unsupported") {
    return (
      <Notice>
        이 브라우저에서는 알림을 받을 수 없어요. 휴대폰의 크롬이나 사파리 최신 버전에서 열어 주세요.
      </Notice>
    );
  }

  if (status === "blocked") {
    return (
      <Card title="알림이 막혀 있어요">
        <span className="flex items-center gap-2 text-muted">
          <BellOff aria-hidden size={20} />
          이 기기에서 울면출동 알림을 막아 두었어요.
        </span>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-base break-keep">
          <li>
            <b>아이폰:</b> 설정 → 알림 → 울면출동 → 알림 허용을 켜요.
          </li>
          <li>
            <b>안드로이드 크롬:</b> 주소창 옆 자물쇠(또는 ⋮ → 설정 → 사이트 설정) → 알림 → 허용을 골라요.
          </li>
          <li>
            <b>컴퓨터 크롬:</b> 주소창 왼쪽 아이콘 → 알림 → 허용을 골라요.
          </li>
        </ul>
        <p className="text-sm text-muted break-keep">허용한 뒤 이 화면을 새로 고쳐 주세요.</p>
      </Card>
    );
  }

  return (
    <Card>
      {status === "on" ? (
        <>
          <p className="flex items-center gap-2 text-lg font-bold">
            <BellRing aria-hidden size={24} className="text-coral" />
            알림이 켜져 있어요
          </p>
          <p className="text-sm text-muted break-keep">
            같은 집 사람이 기록을 남기면 이 기기로 알려 드려요. 기기마다 따로 켜야 해요.
          </p>
          <button type="button" onClick={sendTest} disabled={pending} className={buttonClass.secondary}>
            {pending ? "보내는 중…" : "나에게 시험 알림 보내기"}
          </button>
          <button type="button" onClick={turnOff} disabled={pending} className={buttonClass.text}>
            이 기기 알림 끄기
          </button>
        </>
      ) : (
        <>
          <p className="text-lg font-bold">알림이 꺼져 있어요</p>
          <p className="text-sm text-muted break-keep">
            켜면 브라우저가 알림을 허용할지 물어요. <b>허용</b>을 눌러 주세요.
          </p>
          <button
            type="button"
            onClick={turnOn}
            disabled={pending || !publicKey}
            className={buttonClass.primary}
          >
            {pending ? "켜는 중…" : "알림 켜기"}
          </button>
        </>
      )}
      {message &&
        (message.kind === "ok" ? (
          <p role="status" className="text-sm font-medium break-keep">
            {message.text}
          </p>
        ) : (
          <ErrorText>{message.text}</ErrorText>
        ))}
    </Card>
  );
}

function Step({ n }: { n: number }) {
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-coral text-sm font-bold text-on-action">
      {n}
    </span>
  );
}
