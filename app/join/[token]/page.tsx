import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { ConsentNameForm } from "@/app/start/start-form";
import { joinHousehold, sendJoinLink } from "./actions";
import { JoinEmailForm } from "./join-email-form";
import { OTHER_HOUSEHOLD } from "./messages";

// 초대 링크로 들어오기 (S5). 로그인하지 않아도 열린다(proxy.ts PUBLIC_PATHS).
export default function JoinPage(props: PageProps<"/join/[token]">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 p-6">
      <Suspense fallback={<p>불러오는 중…</p>}>
        <JoinContent params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function JoinContent({
  params,
  searchParams,
}: {
  params: PageProps<"/join/[token]">["params"];
  searchParams: PageProps<"/join/[token]">["searchParams"];
}) {
  const { token } = await params;
  const { error } = await searchParams;

  // 링크가 맞으면 집 만든 사람의 이름만 받는다. 집의 다른 정보는 들어온 뒤에만 보인다
  const supabase = await createClient();
  const { data: ownerName } = await supabase.rpc("invite_info", { p_token: token });
  if (!ownerName) return <Notice title="쓸 수 없는 링크예요" body="집 구성원에게 새 링크를 받아 주세요." />;

  const { user, member } = await getCurrentMember();
  if (user && member) {
    const { data: myHousehold } = await supabase
      .from("households")
      .select("invite_token")
      .eq("id", member.household_id)
      .single();
    // 이미 이 집 구성원이면 첫 화면으로
    if (myHousehold?.invite_token === token) redirect("/");
    return <Notice title={OTHER_HOUSEHOLD} body="한 사람은 집 하나에만 들어갈 수 있어요." home />;
  }

  // 1단계: 로그인 전이면 이메일로 본인 확인부터 (12/9 Q2: 익명 로그인 쓰지 않음)
  if (!user || user.is_anonymous) {
    return (
      <>
        <h1 className="text-2xl font-semibold">{ownerName}의 집에 들어가요</h1>
        <JoinEmailForm action={sendJoinLink.bind(null, token)} linkError={error === "link"} />
      </>
    );
  }

  // 2단계: 이메일로 로그인됨 → 동의하고 이름 넣기
  return (
    <>
      <h1 className="text-2xl font-semibold">{ownerName}의 집에 들어가요</h1>
      <p className="text-sm">
        이메일 확인이 끝났어요({user.email}). 동의하고 이름을 넣으면 들어가요.
      </p>
      <ConsentNameForm
        action={joinHousehold.bind(null, token)}
        submitLabel="들어가기"
        pendingLabel="들어가는 중…"
        nameExample="아빠, 할머니"
      />
    </>
  );
}

function Notice({ title, body, home }: { title: string; body: string; home?: boolean }) {
  return (
    <section className="flex flex-col gap-3">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p>{body}</p>
      {home && (
        <Link href="/" className="self-start underline">
          첫 화면으로
        </Link>
      )}
    </section>
  );
}
