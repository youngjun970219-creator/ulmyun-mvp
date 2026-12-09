import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentMember } from "@/lib/household";
import { todayInKorea } from "@/lib/korea-date";
import { NewChildWizard } from "../child-form";

export default function NewChildPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">아이 추가</h1>
      <Suspense fallback={<p>불러오는 중…</p>}>
        <NewChildContent />
      </Suspense>
    </main>
  );
}

async function NewChildContent() {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  return (
    <NewChildWizard showAllergy={member.health_consent} maxDate={todayInKorea()} />
  );
}
