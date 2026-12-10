import { Suspense } from "react";
import { Card, Loading, Page, PageTitle } from "@/components/ui";
import { redirect } from "next/navigation";
import { getCurrentMember } from "@/lib/household";
import { todayInKorea } from "@/lib/korea-date";
import { NewChildWizard } from "../child-form";

export default function NewChildPage() {
  return (
    <Page>
      <PageTitle>아이 추가</PageTitle>
      <Suspense fallback={<Loading />}>
        <NewChildContent />
      </Suspense>
    </Page>
  );
}

async function NewChildContent() {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  return (
    <Card>
      <NewChildWizard showAllergy={member.health_consent} maxDate={todayInKorea()} />
    </Card>
  );
}
