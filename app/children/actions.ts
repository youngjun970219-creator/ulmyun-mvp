"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { ALLERGEN_VALUES } from "@/lib/allergens";
import { todayInKorea } from "@/lib/korea-date";
import { EAT_VALUES } from "@/lib/eats";
import { callingName } from "@/lib/names";
import { SELECTED_CHILD_COOKIE, SELECTED_CHILD_MAX_AGE } from "@/lib/selected-child";
import { safeReturnPath } from "@/lib/return-to";

export type ChildFormState =
  | { status: "idle" }
  | { status: "error"; message: string };

const FUTURE_BIRTH = "아직 오지 않은 날짜예요. 생년월일을 한 번 더 확인해 주세요.";
const SAVE_FAILED = "저장하지 못했어요. 잠시 후 다시 눌러 주세요.";

// 아이 추가(child_id 없음)와 고치기(child_id 있음)를 함께 처리한다.
export async function saveChild(
  _prev: ChildFormState,
  formData: FormData,
): Promise<ChildFormState> {
  // 서버 동작에서도 로그인과 집을 다시 확인한다
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const childId = String(formData.get("child_id") ?? "") || null;

  const nickname = String(formData.get("nickname") ?? "").trim();
  if (nickname.length < 1 || nickname.length > 20) {
    return { status: "error", message: "이름은 1~20자로 적어 주세요." };
  }

  const birthDate = String(formData.get("birth_date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    return { status: "error", message: "생년월일을 골라 주세요." };
  }
  if (birthDate > todayInKorea()) {
    return { status: "error", message: FUTURE_BIRTH };
  }

  const eats = [
    ...new Set(
      formData
        .getAll("eats")
        .map(String)
        .filter((value) => EAT_VALUES.includes(value)),
    ),
  ];
  if (eats.length === 0) {
    return { status: "error", message: "지금 먹고 있는 걸 하나 이상 골라 주세요." };
  }

  const fields: Record<string, unknown> = {
    nickname,
    birth_date: birthDate,
    eats,
  };

  // 알레르기는 건강 정보에 동의한 사람만 넣고 고친다. 동의하지 않은 사람은 알레르기 칸을 건드리지 않는다
  if (member.health_consent) {
    // "나중에 추가하기"를 누르면 고른 것과 상관없이 "모름"으로 남긴다(고치기 화면에서 나중에 채운다)
    const later = formData.get("allergy_later") === "1";
    const status = formData.get("allergy_status");
    const allergyStatus =
      !later && (status === "yes" || status === "no") ? status : "unknown";
    const allergies =
      allergyStatus === "yes"
        ? formData
            .getAll("allergies")
            .map(String)
            .filter((value) => ALLERGEN_VALUES.includes(value))
        : [];
    const otherText = String(formData.get("allergy_other") ?? "").trim();
    const allergyOther =
      allergyStatus === "yes" && otherText ? otherText.slice(0, 50) : null;

    if (allergyStatus === "yes" && allergies.length === 0 && !allergyOther) {
      return {
        status: "error",
        message: "해당하는 알레르기를 골라 주시거나 기타 칸에 적어 주세요. 잘 모르겠다면 '나중에 추가하기'를 눌러도 괜찮아요.",
      };
    }

    fields.allergy_status = allergyStatus;
    fields.allergies = allergies;
    fields.allergy_other = allergyOther;
  }

  const supabase = await createClient();

  if (childId) {
    // 성별은 고치기 화면에만 있다 (S59). 고르지 않으면 비워 둔다
    const sex = formData.get("sex");
    fields.sex = sex === "male" || sex === "female" ? sex : null;
    const { data, error } = await supabase
      .from("children")
      .update(fields)
      .eq("id", childId)
      .is("deleted_at", null)
      .select("id");
    if (error?.code === "22008") return { status: "error", message: FUTURE_BIRTH };
    if (error || !data || data.length === 0) {
      return { status: "error", message: SAVE_FAILED };
    }
  } else {
    const { data, error } = await supabase
      .from("children")
      .insert({ ...fields, household_id: member.household_id, created_by: user.id })
      .select("id")
      .single();
    if (error?.code === "22008") return { status: "error", message: FUTURE_BIRTH };
    if (error || !data) {
      return { status: "error", message: SAVE_FAILED };
    }
    // 테스트 숫자. 기록이 실패해도 아이 추가는 그대로 둔다
    await supabase.rpc("log_event", {
      event_name: "child_added",
      event_props: { child_id: data.id },
    });
    // 새로 추가한 아이를 첫 화면에서 바로 보여 준다 (S35 [제안])
    (await cookies()).set(SELECTED_CHILD_COOKIE, data.id, {
      path: "/",
      maxAge: SELECTED_CHILD_MAX_AGE,
      sameSite: "lax",
      httpOnly: true,
    });
  }

  // 첫 화면에 저장 알림을 한 번 띄우기 위한 쿠키(app/saved-toast.tsx가 읽고 바로 지운다). 값은 Next가 알아서 인코딩한다
  const toast = childId
    ? `${nickname} 정보를 고쳤어요`
    : `${withObjectParticle(callingName(nickname))} 추가했어요`;
  (await cookies()).set("toast", toast, { path: "/", maxAge: 60, sameSite: "lax" });

  // 브라우저가 미리 받아 둔 화면(첫 화면, 고치기 화면)을 지운다.
  // 안 지우면 고친 뒤 다시 "고치기"를 눌렀을 때 예전 값(바꾸기 전 이름)이 보인다
  revalidatePath("/", "layout");
  // 고치기는 연 곳으로(설정 → 설정, 시트·첫 화면 → 첫 화면, S38). 아이 추가는 첫 화면에서 새 아이를 보여 준다
  redirect(childId ? safeReturnPath(formData.get("return_to")) : "/");
}

// 아이 순서를 앞 · 뒤로 한 자리 (S59). 같은 집인지는 move_child()가 다시 확인한다
export async function moveChild(
  _prev: ChildFormState,
  formData: FormData,
): Promise<ChildFormState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const direction = formData.get("direction");
  if (direction !== "up" && direction !== "down") return { status: "error", message: SAVE_FAILED };
  const supabase = await createClient();
  const { error } = await supabase.rpc("move_child", {
    p_child_id: String(formData.get("child_id") ?? ""),
    p_direction: direction,
  });
  if (error) return { status: "error", message: "순서를 바꾸지 못했어요. 잠시 후 다시 눌러 주세요." };
  revalidatePath("/", "layout");
  return { status: "idle" };
}

// 아이 지우기 (S59, Q40): 숨김 표시만 한다. 기록 · 사진은 DB에 남고 화면에서만 사라진다
export async function deleteChild(
  _prev: ChildFormState,
  formData: FormData,
): Promise<ChildFormState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const childId = String(formData.get("child_id") ?? "");
  const supabase = await createClient();
  const { data: child } = await supabase
    .from("children")
    .select("nickname")
    .eq("id", childId)
    .maybeSingle<{ nickname: string }>();
  const { data: deleted, error } = await supabase.rpc("delete_child", { p_child_id: childId });
  if (error || !deleted) {
    return { status: "error", message: "지우지 못했어요. 잠시 후 다시 눌러 주세요." };
  }
  // 테스트 숫자. 실패해도 지우기는 그대로 둔다
  await supabase.rpc("log_event", {
    event_name: "child_deleted",
    event_props: { child_id: childId },
  });
  (await cookies()).set("toast", `${child?.nickname ?? "아이"} 정보를 지웠어요`, {
    path: "/",
    maxAge: 60,
    sameSite: "lax",
  });
  revalidatePath("/", "layout");
  redirect(safeReturnPath(formData.get("return_to")));
}

// 하준이 → 하준이를, 서아 → 서아를. 받침 있는 한글로 끝나면 "을", 한글이 아니면 "을(를)"
function withObjectParticle(name: string) {
  const code = name.charCodeAt(name.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return `${name}을(를)`;
  return (code - 0xac00) % 28 === 0 ? `${name}를` : `${name}을`;
}
