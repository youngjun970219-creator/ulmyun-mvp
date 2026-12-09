import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { todayInKorea } from "@/lib/korea-date";
import { ChildForm } from "../../child-form";

export default function EditChildPage(props: PageProps<"/children/[id]/edit">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">아이 정보 고치기</h1>
      <Suspense fallback={<p>불러오는 중…</p>}>
        <EditChildContent params={props.params} />
      </Suspense>
    </main>
  );
}

async function EditChildContent({
  params,
}: {
  params: PageProps<"/children/[id]/edit">["params"];
}) {
  const { id } = await params;
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  // 행 단위 보안 때문에 다른 집 아이는 읽히지 않는다 → 없는 화면으로 처리
  const supabase = await createClient();
  const { data: child } = await supabase
    .from("children")
    .select("id, nickname, birth_date, allergy_status, allergies, allergy_other, eats")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!child) notFound();

  return (
    <ChildForm
      child={child}
      showAllergy={member.health_consent}
      maxDate={todayInKorea()}
    />
  );
}
