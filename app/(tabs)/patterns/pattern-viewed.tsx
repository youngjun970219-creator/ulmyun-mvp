"use client";

import { useEffect } from "react";
import { logFeedingGraphOpened, logPatternViewed } from "./actions";

// 화면을 열 때(기간을 바꿀 때도) 이벤트를 남긴다 (S55a 생활 패턴 · S32 그래프)
export function PatternViewed(props: { event: "life" } | { event: "feeding"; range: number }) {
  const range = props.event === "feeding" ? props.range : null;
  useEffect(() => {
    const log = range === null ? logPatternViewed("life") : logFeedingGraphOpened(range);
    log.catch(() => {});
  }, [range]);
  return null;
}
