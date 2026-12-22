"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { buttonClass } from "@/components/ui";

// "불러오지 못했어요" (S71): 읽기에 실패한 것을 "아직 없어요"로 보여 주지 않는다. 경고 색은 쓰지 않는다

export function ReloadButton({ onReload }: { onReload?: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => (onReload ? onReload() : router.refresh()))}
      className={`${buttonClass.small} shrink-0`}
    >
      {pending ? "불러오는 중…" : "다시 불러오기"}
    </button>
  );
}

export function LoadFailed({ onReload }: { onReload?: () => void }) {
  return (
    <section
      role="alert"
      className="flex flex-col items-center gap-3 rounded-card bg-card px-5 py-8 text-center shadow-card"
    >
      <p className="text-lg font-semibold">불러오지 못했어요</p>
      <p className="text-sm text-muted break-keep">
        남긴 기록은 그대로 있어요. 인터넷 연결을 확인하고 다시 불러와 주세요.
      </p>
      <ReloadButton onReload={onReload} />
    </section>
  );
}
