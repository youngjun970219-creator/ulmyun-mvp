"use client";

import { useEffect } from "react";
import { logPatternViewed } from "./actions";

// 화면을 열 때 한 번 이벤트를 남긴다 (S55a)
export function PatternViewed() {
  useEffect(() => {
    logPatternViewed("life").catch(() => {});
  }, []);
  return null;
}
