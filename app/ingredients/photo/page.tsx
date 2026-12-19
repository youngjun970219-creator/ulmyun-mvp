import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { Card, Loading, Page, PageTitle, TextLink, buttonClass } from "@/components/ui";
import { agreePhotoConsent } from "./actions";
import { PhotoPicker } from "./photo-picker";

// 사진으로 담기: 냉장고 재료 사진 (S10b, docs/19 C, 12/19 Q14 · Q18)
// 동의 전에는 찍는 화면이 열리지 않는다. 동의는 사람마다, 설정에서 끌 수 있다
export default function PhotoPage() {
  return (
    <Page>
      <TextLink href="/ingredients/add" className="-ml-2 self-start no-underline">
        ← 재료 담기
      </TextLink>
      <Suspense fallback={<Loading />}>
        <PhotoContent />
      </Suspense>
    </Page>
  );
}

async function PhotoContent() {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const supabase = await createClient();
  const { data } = await supabase
    .from("members")
    .select("photo_ai_consent_at")
    .eq("user_id", user.id)
    .single<{ photo_ai_consent_at: string | null }>();

  if (!data?.photo_ai_consent_at) return <Consent />;

  return (
    <>
      <PageTitle sub="찍은 사진에서 재료를 찾아 드려요. 넣기 전에 꼭 확인해요.">
        장 본 재료를 사진으로 담아요
      </PageTitle>
      <PhotoPicker />
    </>
  );
}

// 처음 한 번 동의 화면 (slices S10b 문구 그대로)
function Consent() {
  return (
    <>
      <PageTitle>사진으로 담기 전에</PageTitle>
      <Card>
        <div className="flex flex-col gap-3 text-base leading-relaxed break-keep">
          <p>
            사진은 <b>Google Gemini(무료)</b>로 보내 재료를 찾습니다. Google이 서비스 개선에 쓰고
            사람이 볼 수 있어요.
          </p>
          <p>
            <b>사람 · 영수증 · 서류가 나오지 않게</b> 찍어 주세요.
          </p>
          <p className="text-sm text-muted">
            보내기 전에 위치 같은 사진 정보는 지우고, 아이 이름이나 집 정보는 보내지 않아요. 사진은
            우리 집 사람만 볼 수 있게 보관해요. 동의는 설정 › 앱 설정에서 언제든 끌 수 있어요.
          </p>
        </div>
      </Card>
      <form action={agreePhotoConsent}>
        <button type="submit" className={buttonClass.primary}>
          동의하고 찍기
        </button>
      </form>
      <Link href="/ingredients/add" className={buttonClass.secondary}>
        직접 담기
      </Link>
    </>
  );
}
