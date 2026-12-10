import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// 이메일 숫자 코드 로그인 (12/10, decisions Q2).
// 메일 링크는 메일을 요청한 브라우저에서 열어야만 했다. 코드는 메일을 어디서 열든 이 화면에 입력하면 된다.

export type EmailCodeState =
  | { status: "idle" }
  | { status: "sent"; email: string; message?: string }
  | { status: "error"; message: string; email?: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_PATTERN = /^\d{6,10}$/;

// 한 폼에서 두 단계를 처리한다.
// - code가 없으면: 메일로 코드 보내기
// - code가 있으면: 코드 확인 → 로그인 → afterLogin이 정한 곳으로 이동
type SupabaseServer = Awaited<ReturnType<typeof createClient>>;

// 코드가 맞은 뒤 갈 곳을 정한다. 이동은 한 번만 한다
// (갈 곳에서 다시 다른 곳으로 보내면 화면이 "확인하는 중…"에 멈춘 적이 있다, 12/10).
export type AfterLogin = (ctx: {
  supabase: SupabaseServer;
  householdId: string | null;
}) => Promise<string>;

export async function handleEmailCode(
  formData: FormData,
  afterLogin: AfterLogin,
): Promise<EmailCodeState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!EMAIL_PATTERN.test(email)) {
    return { status: "error", message: "이메일 주소를 다시 확인해 주세요." };
  }

  const supabase = await createClient();
  const rawCode = formData.get("code");

  if (rawCode === null || formData.get("resend") === "1") {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true },
    });
    if (error) {
      const message =
        error.status === 429
          ? "메일을 너무 자주 보냈어요. 1분쯤 뒤에 다시 해 주세요."
          : "메일을 보내지 못했어요. 잠시 뒤에 다시 해 주세요.";
      return rawCode === null ? { status: "error", message } : { status: "sent", email, message };
    }
    return {
      status: "sent",
      email,
      message: rawCode === null ? undefined : "코드를 새로 보냈어요. 가장 최근 메일의 코드를 넣어 주세요.",
    };
  }

  const code = String(rawCode).replace(/\s/g, "");
  if (!CODE_PATTERN.test(code)) {
    return { status: "sent", email, message: "메일에 있는 숫자 코드를 그대로 넣어 주세요." };
  }

  const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
  if (error || !data.user) {
    return {
      status: "sent",
      email,
      message:
        error?.status === 429
          ? "너무 여러 번 시도했어요. 잠시 뒤에 다시 해 주세요."
          : "코드가 맞지 않거나 시간이 지났어요. 다시 확인하거나 코드를 새로 받아 주세요.",
    };
  }

  const { data: member } = await supabase
    .from("members")
    .select("household_id")
    .eq("user_id", data.user.id)
    .maybeSingle();
  const target = await afterLogin({ supabase, householdId: member?.household_id ?? null });

  revalidatePath("/", "layout");
  redirect(target);
}
