"use client";

import { useEffect, useState } from "react";

// 서버가 그린 시각에서 시작해, 화면이 뜬 뒤 1분마다 지금 시각으로 다시 그린다 (S40 아이 카드 · S16 기록 시트)
export function useNow(serverNow: number) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}
