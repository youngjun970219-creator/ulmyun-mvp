"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, House, Plus, Settings, Stethoscope, type LucideIcon } from "lucide-react";

// 하단 탭 (S39, docs/11 2장): 홈 · 캘린더 · (가운데 큰 원) + 기록 · 병원 · 설정
// 가운데 + 는 /record → 지금 고른 아이의 기록 화면으로 간다 (S15, Q47). S41a에서 기록하기 시트로 바꾼다
type Tab = { href: string; label: string; icon: LucideIcon };

const LEFT: Tab[] = [
  { href: "/", label: "홈", icon: House },
  { href: "/calendar", label: "캘린더", icon: CalendarDays },
];
const RIGHT: Tab[] = [
  { href: "/hospital", label: "병원", icon: Stethoscope },
  // 설정 화면 주소는 /household 그대로 (S38)
  { href: "/household", label: "설정", icon: Settings },
];
const RECORD_HREF = "/record";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function BottomTabs() {
  return <BottomTabsView pathname={usePathname()} />;
}

// 주소를 읽기 전(Suspense 대기 중)에도 같은 모양을 보여 준다. 아이 번호가 들어간 주소(/record/[childId])는
// 미리 그릴 수 없어서, 레이아웃이 BottomTabs를 Suspense로 감싸고 이것을 먼저 보여 준다 (S15)
export function BottomTabsView({ pathname }: { pathname: string }) {
  const recordActive = isActive(pathname, RECORD_HREF);

  return (
    <nav
      aria-label="주요 화면"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {LEFT.map((tab) => (
          <TabItem key={tab.href} tab={tab} active={isActive(pathname, tab.href)} />
        ))}

        {/* 가운데 큰 원: 탭 위로 솟게 해서 엄지가 닿기 쉽게 한다 [가정] */}
        <li className="flex justify-center">
          <Link
            href={RECORD_HREF}
            aria-label="기록하기"
            aria-current={recordActive ? "page" : undefined}
            className="-mt-7 flex flex-col items-center gap-1 text-xs font-semibold text-ink"
          >
            <span
              className={`flex size-16 items-center justify-center rounded-full bg-coral text-white shadow-[0_6px_16px_rgb(238_111_87/0.35)] ring-4 transition-colors active:bg-coral-dark ${
                recordActive ? "ring-coral-soft" : "ring-card"
              }`}
            >
              <Plus aria-hidden size={34} strokeWidth={2.6} />
            </span>
            기록
          </Link>
        </li>

        {RIGHT.map((tab) => (
          <TabItem key={tab.href} tab={tab} active={isActive(pathname, tab.href)} />
        ))}
      </ul>
    </nav>
  );
}

function TabItem({ tab: { href, label, icon: Icon }, active }: { tab: Tab; active: boolean }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${
          active ? "text-ink" : "text-faint"
        }`}
      >
        <Icon aria-hidden size={26} strokeWidth={active ? 2.4 : 2} />
        {label}
      </Link>
    </li>
  );
}
