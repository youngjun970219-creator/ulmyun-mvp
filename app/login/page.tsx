import { EmailCodeForm } from "@/app/email-code-form";
import { Card, Page, PageTitle } from "@/components/ui";
import { loginWithEmailCode } from "./actions";

export default function LoginPage() {
  return (
    <Page className="justify-center">
      <PageTitle sub="이메일을 넣으면 숫자 코드를 메일로 보내 드려요. 비밀번호는 없어요.">
        울면출동 로그인
      </PageTitle>
      <Card>
        <EmailCodeForm action={loginWithEmailCode} />
      </Card>
    </Page>
  );
}
