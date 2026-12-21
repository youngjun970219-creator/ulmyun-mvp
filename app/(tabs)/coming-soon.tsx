import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { getCurrentMember } from "@/lib/household";
import { Card, Loading, Page, buttonClass } from "@/components/ui";

// 아직 만들지 않은 탭 화면 (S39): 캘린더·병원·기록하기. 그 슬라이스에서 실제 화면으로 바꾼다
// 권한은 다른 탭 화면과 같다: 로그인은 proxy.ts가, 집에 들어왔는지는 여기서 확인한다
export function ComingSoon({
  icon: Icon,
  title,
  sub,
  extra,
}: {
  icon: LucideIcon;
  title: string;
  sub: string;
  /** 안내 카드 위에 먼저 보일 것 (캘린더의 임시 바로가기, S55a) */
  extra?: React.ReactNode;
}) {
  return (
    <Page withTabs>
      <Suspense fallback={<Loading />}>
        <MemberOnly>
          {extra}
          <Card className="mt-10 items-center gap-4 py-10 text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-coral-soft text-coral">
              <Icon aria-hidden size={32} strokeWidth={2.2} />
            </span>
            <h1 className="text-2xl font-bold tracking-tight break-keep">{title}</h1>
            <p className="text-base leading-relaxed text-muted break-keep">{sub}</p>
            <Link href="/" className={`${buttonClass.primary} mt-2`}>
              홈으로
            </Link>
          </Card>
        </MemberOnly>
      </Suspense>
    </Page>
  );
}

async function MemberOnly({ children }: { children: React.ReactNode }) {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");
  return <>{children}</>;
}
