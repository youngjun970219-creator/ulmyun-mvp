import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentMember } from "@/lib/household";
import { Loading, Page, PageTitle } from "@/components/ui";
import { StartForm } from "./start-form";

// 집이 없는 사람이 동의하고 집을 만드는 곳 (S2). 이미 집이 있으면 첫 화면으로 보낸다.
export default function StartPage() {
  return (
    <Page>
      <PageTitle sub="함께 아이를 돌볼 집을 만들어요.">시작하기</PageTitle>
      <Suspense fallback={<Loading />}>
        <StartContent />
      </Suspense>
    </Page>
  );
}

async function StartContent() {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (member) redirect("/");

  return <StartForm />;
}
