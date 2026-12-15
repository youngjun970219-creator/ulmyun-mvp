"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";

// 테스트 숫자 feedback_opened (S29, Q13): 하루 피드백 화면이 열렸을 때 한 번
export async function logFeedbackOpened(date: string, isToday: boolean, records: number) {
  const { user, member } = await getCurrentMember();
  if (!user || !member) return;
  const supabase = await createClient();
  await supabase.rpc("log_event", {
    event_name: "feedback_opened",
    event_props: { date, is_today: isToday, records },
  });
}

// 테스트 숫자 feedback_letter_viewed (S30): 편지 카드가 보였을 때 한 번
export async function logLetterViewed(childId: string, date: string) {
  const { user, member } = await getCurrentMember();
  if (!user || !member) return;
  const supabase = await createClient();
  await supabase.rpc("log_event", {
    event_name: "feedback_letter_viewed",
    event_props: { child_id: childId, date },
  });
}
