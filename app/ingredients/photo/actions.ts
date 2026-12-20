"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { readIngredientPhoto, readReceiptText, reencodePhoto } from "@/lib/photo-ai";
import { maskReceiptText } from "@/lib/receipt-text";
import {
  INGREDIENT_NAME_MAX,
  INGREDIENT_QUANTITY_MAX,
  INGREDIENT_UNIT_MAX,
} from "@/lib/ingredients";

// 사진 인식 동의 (S10b, Q14). 사람마다. 설정에서 끄면 사진 담기만 꺼진다
export async function setPhotoConsent(on: boolean): Promise<{ ok: boolean }> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_photo_consent", { p_on: on });
  if (error) return { ok: false };
  refresh();
  return { ok: true };
}

export async function agreePhotoConsent() {
  const res = await setPhotoConsent(true);
  if (res.ok) redirect("/ingredients/photo");
}

// 영수증 글자 인식 동의 (S10a, 12/20). 재료 사진 동의와 따로, 사람마다
export async function setReceiptConsent(on: boolean): Promise<{ ok: boolean }> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_receipt_consent", { p_on: on });
  if (error) return { ok: false };
  refresh();
  return { ok: true };
}

export async function agreeReceiptConsent() {
  const res = await setReceiptConsent(true);
  if (res.ok) redirect("/ingredients/photo?kind=receipt");
}

export type ScanState =
  | { status: "idle" }
  | { status: "failed"; at: number } // 재료를 찾지 못함
  | { status: "limit"; at: number } // Gemini 무료 등급이 막힘(429)
  | { status: "error"; message: string; at: number };

// 원본 사진 크기 한도 (휴대폰이 먼저 줄여 보내지만, 못 줄였을 때를 위해) — next.config의 bodySizeLimit보다 작게
const MAX_UPLOAD = 5 * 1024 * 1024;

// 사진 한 장 읽기: 다시 저장(사진 정보 지움) → 비공개 저장소 → Gemini → 후보만 남김. 냉장고는 건드리지 않는다
export async function scanPhoto(_prev: ScanState, formData: FormData): Promise<ScanState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) {
    return { status: "error", message: "사진을 골라 주세요.", at: Date.now() };
  }
  if (file.size > MAX_UPLOAD || !file.type.startsWith("image/")) {
    return { status: "error", message: "이 사진은 읽을 수 없어요. 다른 사진을 골라 주세요.", at: Date.now() };
  }

  let jpeg: Buffer;
  try {
    jpeg = await reencodePhoto(await file.arrayBuffer());
  } catch {
    return { status: "error", message: "이 사진은 읽을 수 없어요. 다른 사진을 골라 주세요.", at: Date.now() };
  }

  const supabase = await createClient();
  const { data: scan, error: startError } = await supabase
    .rpc("start_photo_scan", { p_kind: "food" })
    .single<{ id: string; photo_path: string }>();
  if (startError || !scan) {
    if (startError?.message.includes("photo_consent_required")) redirect("/ingredients/photo");
    return { status: "error", message: "잠시 후 다시 해 주세요.", at: Date.now() };
  }

  const { error: uploadError } = await supabase.storage
    .from("photo-scans")
    .upload(scan.photo_path, jpeg, { contentType: "image/jpeg", upsert: false });

  const read = uploadError ? ({ status: "error" } as const) : await readIngredientPhoto(jpeg);
  const items = read.status === "ok" ? read.items : [];
  const { data: found } = await supabase.rpc("finish_photo_scan", {
    p_scan: scan.id,
    p_items: items,
  });

  await logScan(supabase, "food", read.status === "ok" ? (items.length ? "ok" : "none") : read.status, items.length);

  if (read.status === "limit") return { status: "limit", at: Date.now() };
  if (!found) return { status: "failed", at: Date.now() };
  redirect(`/ingredients/photo/${scan.id}`);
}

async function logScan(
  supabase: Awaited<ReturnType<typeof createClient>>,
  kind: string,
  result: string,
  found: number,
) {
  await supabase.rpc("log_event", {
    event_name: "photo_scanned",
    event_props: { kind, result, found },
  });
}

// 영수증 · 주문내역 한 장 (S10a, 12/20 사용자 결정 Q18): 사진은 Gemini로 보내지 않는다.
// 휴대폰이 읽고 가린 글자를 서버가 한 번 더 가린 뒤 글자만 Gemini로 → 후보만 남김. 사진은 다시 저장해(사진 정보 지움)
// 우리 비공개 저장소에만 둔다 (Q18 사진 저장). 냉장고는 건드리지 않는다
export async function scanReceipt(_prev: ScanState, formData: FormData): Promise<ScanState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) {
    return { status: "error", message: "사진을 골라 주세요.", at: Date.now() };
  }
  if (file.size > MAX_UPLOAD || !file.type.startsWith("image/")) {
    return { status: "error", message: "이 사진은 읽을 수 없어요. 다른 사진을 골라 주세요.", at: Date.now() };
  }
  // 휴대폰이 이미 가렸지만 서버도 같은 규칙으로 한 번 더 (가린 뒤 남은 글자만 보낸다)
  const lines = maskReceiptText(String(formData.get("text") ?? "").slice(0, 20_000));

  let jpeg: Buffer;
  try {
    jpeg = await reencodePhoto(await file.arrayBuffer());
  } catch {
    return { status: "error", message: "이 사진은 읽을 수 없어요. 다른 사진을 골라 주세요.", at: Date.now() };
  }

  const supabase = await createClient();
  // 동의를 먼저 본다: 동의 전에는 글자를 Gemini로 보내지 않는다 (start_photo_scan도 한 번 더 막는다)
  const { data: me } = await supabase
    .from("members")
    .select("receipt_ai_consent_at")
    .eq("user_id", user.id)
    .single<{ receipt_ai_consent_at: string | null }>();
  if (!me?.receipt_ai_consent_at) redirect("/ingredients/photo?kind=receipt");

  const read = await readReceiptText(lines);
  if (read.status === "limit") {
    await logScan(supabase, "receipt", "limit", 0);
    return { status: "limit", at: Date.now() };
  }
  const kind = read.status === "ok" ? read.kind : "receipt";
  const items = read.status === "ok" ? read.items : [];

  const { data: scan, error: startError } = await supabase
    .rpc("start_photo_scan", { p_kind: kind })
    .single<{ id: string; photo_path: string }>();
  if (startError || !scan) {
    if (startError?.message.includes("receipt_consent_required")) redirect("/ingredients/photo?kind=receipt");
    return { status: "error", message: "잠시 후 다시 해 주세요.", at: Date.now() };
  }

  const { error: uploadError } = await supabase.storage
    .from("photo-scans")
    .upload(scan.photo_path, jpeg, { contentType: "image/jpeg", upsert: false });
  const { data: found } = await supabase.rpc("finish_photo_scan", {
    p_scan: scan.id,
    p_items: uploadError ? [] : items,
  });

  await logScan(
    supabase,
    kind,
    uploadError || read.status === "error" ? "error" : items.length ? "ok" : "none",
    uploadError ? 0 : items.length,
  );

  if (!found) return { status: "failed", at: Date.now() };
  redirect(`/ingredients/photo/${scan.id}`);
}

export type SaveScanState = { status: "idle" } | { status: "error"; message: string };

type SentItem = { id: string; name: string; quantity: number; unit: string; checked: boolean };

// 확인 화면의 [냉장고에 넣기]: 켜 둔 품목만 냉장고에 (Q18). 저장 뒤 담았어요 화면(S9c)
export async function savePhotoScan(
  _prev: SaveScanState,
  formData: FormData,
): Promise<SaveScanState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const scanId = String(formData.get("scan_id") ?? "");
  const ids = formData.getAll("item_id").map(String);
  const sent: SentItem[] = ids.map((id) => ({
    id,
    name: String(formData.get(`name_${id}`) ?? "").trim(),
    quantity: Number(String(formData.get(`quantity_${id}`) ?? "").trim()),
    unit: String(formData.get(`unit_${id}`) ?? "").trim(),
    checked: formData.get(`checked_${id}`) === "on",
  }));

  const checked = sent.filter((i) => i.checked);
  if (checked.length === 0) {
    return { status: "error", message: "켜 둔 품목이 없어요. 넣을 품목을 켜 주세요." };
  }
  for (const i of checked) {
    if (i.name.length < 1 || i.name.length > INGREDIENT_NAME_MAX) {
      return { status: "error", message: `재료 이름은 1~${INGREDIENT_NAME_MAX}자로 적어 주세요.` };
    }
    if (!Number.isFinite(i.quantity) || i.quantity <= 0 || i.quantity > INGREDIENT_QUANTITY_MAX) {
      return { status: "error", message: `${i.name}의 수량은 0보다 큰 숫자로 적어 주세요.` };
    }
    if (i.unit.length < 1 || i.unit.length > INGREDIENT_UNIT_MAX) {
      return { status: "error", message: `${i.name}의 단위를 적어 주세요. (예: 개, g, 팩)` };
    }
  }
  // 꺼 둔 품목은 고친 값이 비어 있어도 된다 (저장하지 않으니 AI 값 그대로 둠)
  const payload = sent.map((i) =>
    i.checked
      ? { ...i, quantity: Math.round(i.quantity * 100) / 100 }
      : { id: i.id, checked: false },
  );

  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("save_photo_scan", { p_scan: scanId, p_items: payload })
    .single<{ ingredient_ids: string[]; saved: number; unchecked: number; edited: number }>();
  if (error || !data) {
    if (error?.message.includes("scan_not_ready")) redirect("/ingredients");
    return { status: "error", message: "저장하지 못했어요. 잠시 후 다시 눌러 주세요." };
  }

  // 사람이 끄거나 고친 품목 수 (Q13). 종류는 스캔 줄에서 (같은 집만 보임)
  const { data: scanRow } = await supabase
    .from("photo_scans")
    .select("kind")
    .eq("id", scanId)
    .maybeSingle<{ kind: string }>();
  await supabase.rpc("log_event", {
    event_name: "photo_saved",
    event_props: {
      kind: scanRow?.kind ?? "food",
      saved: data.saved,
      unchecked: data.unchecked,
      edited: data.edited,
    },
  });

  refresh();
  redirect(`/ingredients/added?ids=${[...new Set(data.ingredient_ids)].join(",")}`);
}
