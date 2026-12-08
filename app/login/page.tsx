import { Suspense } from "react";
import { LoginForm } from "./login-form";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold">울면출동 로그인</h1>
      <p className="text-sm">
        이메일을 넣으면 로그인 링크를 메일로 보내 드려요. 비밀번호는 없어요.
      </p>
      <Suspense fallback={<p>불러오는 중…</p>}>
        <LoginFormWithError searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function LoginFormWithError({
  searchParams,
}: {
  searchParams: PageProps<"/login">["searchParams"];
}) {
  const params = await searchParams;
  return <LoginForm linkError={params.error === "link"} />;
}
