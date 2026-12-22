"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";

// 기록 모아보기를 열었을 때 (S55a, 이벤트 pattern_viewed). 탭: life(생활 패턴)
export async function logPatternViewed(tab: "life") {
  if (tab !== "life") return;
  const { user, member } = await getCurrentMember();
  if (!user || !member) return;
  const supabase = await createClient();
  await supabase.rpc("log_event", { event_name: "pattern_viewed", event_props: { tab } });
}

// 그래프를 열었을 때 (이벤트 pattern_opened). feeding(S32) · sleep_diaper(S33)
export async function logGraphOpened(graph: "feeding" | "sleep_diaper", range: number) {
  if (graph !== "feeding" && graph !== "sleep_diaper") return;
  if (range !== 7 && range !== 30) return;
  const { user, member } = await getCurrentMember();
  if (!user || !member) return;
  const supabase = await createClient();
  await supabase.rpc("log_event", {
    event_name: "pattern_opened",
    event_props: { graph, range },
  });
}
