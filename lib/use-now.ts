"use client";

import { useEffect, useState } from "react";

// 서버가 그린 시각에서 시작해, 화면이 뜬 뒤 1분마다 지금 시각으로 다시 그린다 (S40 아이 카드 · S16 기록 시트)
// 새로 불러왔거나(serverNow가 바뀜) 다른 앱에 갔다 돌아오면 1분을 기다리지 않고 바로 맞춘다 (S71)
export function useNow(serverNow: number) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [serverNow]);
  return now;
}
