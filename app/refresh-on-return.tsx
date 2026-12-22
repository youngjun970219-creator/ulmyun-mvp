"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

// 다른 앱에 갔다가 돌아오면 새로 불러온다 (S71): 상대가 그사이 남긴 기록이 바로 보이게.
// 화면만 다시 그리므로 적던 칸 · 스크롤은 그대로다.
// 인터넷이 끊긴 채 router.refresh()를 부르면 브라우저 오류 화면으로 넘어가 버린다.
// 그래서 작은 파일로 연결을 먼저 확인하고, 안 되면 보던 화면을 두고 한 줄로 알린다
const PROBE = "/icon-192.png";
const RETRY_MS = 1500;

async function reachable() {
  try {
    await fetch(`${PROBE}?t=${Date.now()}`, {
      method: "HEAD",
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    return true;
  } catch {
    return false;
  }
}

export function RefreshOnReturn() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);

  const reload = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    // 휴대폰을 켠 직후에는 연결이 잠깐 늦을 수 있어 한 번 더 확인한다
    let ok = await reachable();
    if (!ok) {
      await new Promise((r) => setTimeout(r, RETRY_MS));
      ok = await reachable();
    }
    busy.current = false;
    setFailed(!ok);
    if (ok) router.refresh();
  }, [router]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void reload();
    };
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) void reload();
    };
    const onOnline = () => void reload();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onShow);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onShow);
      window.removeEventListener("online", onOnline);
    };
  }, [reload]);

  if (!failed) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-50 mx-auto flex w-full max-w-md items-center gap-3 bg-card px-5 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-2 shadow-card"
    >
      <p className="min-w-0 flex-1 text-sm font-medium break-keep">
        새 기록을 불러오지 못했어요. 지금 보이는 것은 아까 불러온 기록이에요.
      </p>
      <button
        type="button"
        onClick={() => void reload()}
        className="min-h-11 shrink-0 rounded-field border border-line px-3 text-sm font-semibold active:bg-soft"
      >
        다시 불러오기
      </button>
    </div>
  );
}
