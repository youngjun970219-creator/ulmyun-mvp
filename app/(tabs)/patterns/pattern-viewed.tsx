"use client";

import { useEffect } from "react";
import { logGraphOpened, logPatternViewed } from "./actions";

// 화면을 열 때(그래프 종류 · 기간을 바꿀 때도) 이벤트를 남긴다 (S55a 생활 패턴 · S32 · S33 그래프)
export function PatternViewed(
  props: { event: "life" } | { event: "feeding" | "sleep_diaper"; range: number },
) {
  const { event } = props;
  const range = props.event === "life" ? 0 : props.range;
  useEffect(() => {
    const log = event === "life" ? logPatternViewed("life") : logGraphOpened(event, range);
    log.catch(() => {});
  }, [event, range]);
  return null;
}
