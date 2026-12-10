"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, Users } from "lucide-react";

// 하단 탭 (S37 틀). 홈 · 우리 집부터. 기록·이유식·패턴 탭은 그 슬라이스(S26·S12·S31)에서 더한다
const TABS = [
  { href: "/", label: "홈", icon: House },
  { href: "/household", label: "우리 집", icon: Users },
] as const;

export function BottomTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="주요 화면"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto flex max-w-md">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href} className="flex-1">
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
        })}
      </ul>
    </nav>
  );
}
