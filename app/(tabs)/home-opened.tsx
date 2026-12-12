"use client";

import { useEffect, useRef } from "react";
import { logHomeOpened } from "./actions";

// 홈이 화면에 나타날 때 한 번 home_opened를 남긴다 (S14).
// 개발 모드에서 효과가 두 번 돌거나, 저장 뒤 숫자가 바뀌어 다시 돌아도 한 번만 부르게 ref로 막는다
export function HomeOpened({
  childCount,
  foods,
}: {
  childCount: number;
  foods: number;
}) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    logHomeOpened(childCount, foods).catch(() => {});
  }, [childCount, foods]);
  return null;
}
