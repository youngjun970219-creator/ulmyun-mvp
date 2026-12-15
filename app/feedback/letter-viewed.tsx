"use client";

import { useEffect, useRef } from "react";
import { logLetterViewed } from "./actions";

// 편지 카드가 화면에 나타나면 아이 · 날짜마다 한 번 feedback_letter_viewed를 남긴다 (S30)
export function LetterViewed({ childId, date }: { childId: string; date: string }) {
  const sent = useRef<string | null>(null);
  useEffect(() => {
    const key = `${childId}:${date}`;
    if (sent.current === key) return;
    sent.current = key;
    logLetterViewed(childId, date).catch(() => {});
  }, [childId, date]);
  return null;
}
