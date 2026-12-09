"use client";

import { useEffect, useState } from "react";

// 서버 동작이 저장한 뒤 남긴 한 번짜리 쿠키(toast)를 읽어 화면 아래에 잠깐 띄운다.
// 읽자마자 쿠키를 지워서, 새로고침하거나 다시 들어와도 또 뜨지 않는다.
const TOAST_COOKIE = "toast";

export function SavedToast() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const found = document.cookie
      .split("; ")
      .find((part) => part.startsWith(`${TOAST_COOKIE}=`));
    if (!found) return;
    let text: string;
    try {
      text = decodeURIComponent(found.slice(TOAST_COOKIE.length + 1));
    } catch {
      return;
    }
    // 화면이 뜬 직후 보여 주면서 쿠키를 지우고, 3초 뒤 감춘다.
    // (개발 모드는 effect를 두 번 돌리므로 쿠키는 보여 줄 때 지운다)
    const show = setTimeout(() => {
      document.cookie = `${TOAST_COOKIE}=; path=/; max-age=0`;
      setMessage(text);
    }, 100);
    const hide = setTimeout(() => setMessage(null), 3100);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-6 flex justify-center px-6"
    >
      {message && (
        <p className="rounded-full bg-black px-5 py-3 text-white shadow-lg dark:bg-white dark:text-black">
          ✓ {message}
        </p>
      )}
    </div>
  );
}
