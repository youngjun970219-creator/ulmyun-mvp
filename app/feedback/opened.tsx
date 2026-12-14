"use client";

import { useEffect, useRef } from "react";
import { logFeedbackOpened } from "./actions";

// 하루 피드백이 화면에 나타날 때 날짜마다 한 번 feedback_opened를 남긴다 (S29)
export function FeedbackOpened({
  date,
  isToday,
  records,
}: {
  date: string;
  isToday: boolean;
  records: number;
}) {
  const sent = useRef<string | null>(null);
  useEffect(() => {
    if (sent.current === date) return;
    sent.current = date;
    logFeedbackOpened(date, isToday, records).catch(() => {});
  }, [date, isToday, records]);
  return null;
}
