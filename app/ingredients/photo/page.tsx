import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { Card, Loading, Page, PageTitle, TextLink, buttonClass } from "@/components/ui";
import { agreePhotoConsent, agreeReceiptConsent } from "./actions";
import { PhotoPicker } from "./photo-picker";
import { ReceiptPicker } from "./receipt-picker";

// 사진으로 담기 (docs/19 C, Q14 · Q18)
// - 재료 사진(S10b, 기본): 사진을 Gemini로 보낸다
// - 영수증 · 주문내역(S10a, ?kind=receipt, 12/20 사용자 결정): 휴대폰이 읽고 가린 글자만 Gemini로, 사진은 안 보냄
// 동의는 종류마다 따로, 사람마다. 동의 전에는 찍는 화면이 열리지 않는다. 설정에서 끌 수 있다
type Kind = "food" | "receipt";

export default function PhotoPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string }>;
}) {
  return (
    <Page>
      <TextLink href="/ingredients/add" className="-ml-2 self-start no-underline">
        ← 재료 담기
      </TextLink>
      <Suspense fallback={<Loading />}>
        <PhotoContent searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

async function PhotoContent({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const { kind: raw } = await searchParams;
  const kind: Kind = raw === "receipt" ? "receipt" : "food";

  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const supabase = await createClient();
  const { data } = await supabase
    .from("members")
    .select("photo_ai_consent_at, receipt_ai_consent_at")
    .eq("user_id", user.id)
    .single<{ photo_ai_consent_at: string | null; receipt_ai_consent_at: string | null }>();

  const agreed = kind === "food" ? data?.photo_ai_consent_at : data?.receipt_ai_consent_at;

  return (
    <>
      <KindTabs kind={kind} />
      {!agreed ? (
        kind === "food" ? (
          <FoodConsent />
        ) : (
          <ReceiptConsent />
        )
      ) : kind === "food" ? (
        <>
          <PageTitle sub="찍은 사진에서 재료를 찾아 드려요. 넣기 전에 꼭 확인해요.">
            장 본 재료를 사진으로 담아요
          </PageTitle>
          <PhotoPicker />
        </>
      ) : (
        <>
          <PageTitle sub="영수증 · 주문내역에서 산 품목을 찾아 드려요. 넣기 전에 꼭 확인해요.">
            영수증으로 담아요
          </PageTitle>
          <ReceiptPicker />
        </>
      )}
    </>
  );
}

// 무엇을 찍는지 고르기 (S10a [가정]: 영수증은 휴대폰에서 글자를 먼저 읽어야 해서 찍기 전에 고른다)
function KindTabs({ kind }: { kind: Kind }) {
  const tab = (k: Kind, href: string, label: string) => (
    <Link
      href={href}
      replace
      aria-current={kind === k ? "page" : undefined}
      className={`flex min-h-12 flex-1 items-center justify-center rounded-full text-base font-semibold ${
        kind === k ? "bg-card text-ink shadow-sm" : "text-muted"
      }`}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label="찍을 것 고르기" className="flex gap-1 rounded-full bg-soft p-1">
      {tab("food", "/ingredients/photo", "재료 사진")}
      {tab("receipt", "/ingredients/photo?kind=receipt", "영수증 · 주문내역")}
    </nav>
  );
}

// 재료 사진 처음 한 번 동의 화면 (slices S10b 문구 그대로)
function FoodConsent() {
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

// 영수증 처음 한 번 동의 화면 (S10a, 12/20 사용자 결정 Q18 · Q14) [문구 제안]
function ReceiptConsent() {
  return (
    <>
      <PageTitle>영수증으로 담기 전에</PageTitle>
      <Card>
        <div className="flex flex-col gap-3 text-base leading-relaxed break-keep">
          <p>
            영수증 <b>사진은 보내지 않아요.</b> 휴대폰 안에서 글자를 읽고, 카드 · 승인 · 전화번호 같은
            숫자와 결제 · 주소 줄을 가린 뒤 <b>글자만 Google Gemini(무료)</b>로 보내 품목을 찾습니다.
            Google이 서비스 개선에 쓰고 사람이 볼 수 있어요.
          </p>
          <p>
            가게 이름처럼 가리지 못한 글자가 남을 수 있어요. 주문내역은 <b>받는 분 · 주소가 안 보이게</b>{" "}
            캡처해 주세요.
          </p>
          <p className="text-sm text-muted">
            영수증 사진은 위치 같은 사진 정보를 지우고 우리 집 사람만 볼 수 있게 보관해요. 동의는 설정 ›
            앱 설정에서 언제든 끌 수 있어요.
          </p>
        </div>
      </Card>
      <form action={agreeReceiptConsent}>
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
