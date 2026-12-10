import { EmailCodeForm } from "@/app/email-code-form";
import { loginWithEmailCode } from "./actions";

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold">울면출동 로그인</h1>
      <p className="text-sm">
        이메일을 넣으면 숫자 코드를 메일로 보내 드려요. 비밀번호는 없어요.
      </p>
      <EmailCodeForm action={loginWithEmailCode} />
    </main>
  );
}
