"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";

export type RotateState =
  | { status: "idle" }
  | { status: "done" }
  | { status: "error"; message: string };

// 새 초대 링크 만들기. 이전 링크는 바로 쓸 수 없게 된다(S4, Q4)
export async function rotateInvite(): Promise<RotateState> {
  // 서버 동작에서도 로그인과 집을 다시 확인한다
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const supabase = await createClient();
  const { error } = await supabase.rpc("rotate_invite_token");
  if (error) {
    return { status: "error", message: "새 링크를 만들지 못했어요. 잠시 후 다시 눌러 주세요." };
  }

  // 화면에 새 링크가 바로 보이게 미리 받아 둔 화면을 지운다
  revalidatePath("/household");
  return { status: "done" };
}

// AI 하루 편지 켜기 · 끄기 (S30, Q14 · Q49). 집 단위 한 칸, 같은 집 구성원 누구나 (12/14 사용자 결정)
export async function setLetterEnabled(on: boolean): Promise<{ ok: boolean }> {
  const { user, member } = await getCurrentMember();
  if (!user || !member) return { ok: false };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_letter_enabled", { p_on: on === true });
  if (error) return { ok: false };

  revalidatePath("/household");
  revalidatePath("/feedback");
  return { ok: true };
}
