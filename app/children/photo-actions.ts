"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { CHILD_PHOTO_BUCKET, CHILD_PHOTO_MAX_BYTES } from "@/lib/child-photo";

export type PhotoResult = { ok: true } | { ok: false; message: string };

const FAILED = "사진을 저장하지 못했어요. 잠시 후 다시 해 주세요.";

// JPEG 파일은 FF D8 FF로 시작한다. 이름·종류 표시만 믿지 않고 내용도 본다
async function isJpeg(file: File) {
  const head = new Uint8Array(await file.slice(0, 3).arrayBuffer());
  return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
}

async function findChild(childId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("children")
    .select("id, household_id, photo_path")
    .eq("id", childId)
    .is("deleted_at", null)
    .maybeSingle();
  return { supabase, child: data };
}

// 사진 넣기·바꾸기 (S36). 화면에서 정사각형 512px JPEG로 줄여서 보낸다
export async function setChildPhoto(childId: string, formData: FormData): Promise<PhotoResult> {
  const { user, member } = await getCurrentMember();
  if (!user || !member) return { ok: false, message: FAILED };

  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "사진을 골라 주세요." };
  }
  if (file.size > CHILD_PHOTO_MAX_BYTES || !(await isJpeg(file))) {
    return { ok: false, message: "이 사진은 넣을 수 없어요. 다른 사진을 골라 주세요." };
  }

  const { supabase, child } = await findChild(childId);
  if (!child) return { ok: false, message: FAILED };

  const path = `${child.household_id}/${child.id}/${crypto.randomUUID()}.jpg`;
  const { error: uploadError } = await supabase.storage
    .from(CHILD_PHOTO_BUCKET)
    .upload(path, file, { contentType: "image/jpeg", upsert: false });
  if (uploadError) return { ok: false, message: FAILED };

  const { error: updateError } = await supabase
    .from("children")
    .update({ photo_path: path })
    .eq("id", child.id);
  if (updateError) {
    await supabase.storage.from(CHILD_PHOTO_BUCKET).remove([path]);
    return { ok: false, message: FAILED };
  }

  // 예전 사진은 바로 지운다
  if (child.photo_path) {
    await supabase.storage.from(CHILD_PHOTO_BUCKET).remove([child.photo_path]);
  }
  await supabase.rpc("log_event", {
    event_name: "child_photo_set",
    event_props: { child_id: child.id, action: child.photo_path ? "replaced" : "added" },
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

// 사진 지우기: 저장소에서도 바로 지운다
export async function removeChildPhoto(childId: string): Promise<PhotoResult> {
  const { user, member } = await getCurrentMember();
  if (!user || !member) return { ok: false, message: FAILED };

  const { supabase, child } = await findChild(childId);
  if (!child) return { ok: false, message: FAILED };
  if (!child.photo_path) return { ok: true };

  const { error } = await supabase
    .from("children")
    .update({ photo_path: null })
    .eq("id", child.id);
  if (error) return { ok: false, message: "사진을 지우지 못했어요. 잠시 후 다시 해 주세요." };

  await supabase.storage.from(CHILD_PHOTO_BUCKET).remove([child.photo_path]);
  await supabase.rpc("log_event", {
    event_name: "child_photo_set",
    event_props: { child_id: child.id, action: "removed" },
  });
  revalidatePath("/", "layout");
  return { ok: true };
}
