import Link from "next/link";

// 기록 모아보기 탭 줄 (S55a · S32). 요약 탭은 S55b에서 더한다
const TABS = [
  { id: "life", name: "생활 패턴", href: "/patterns" },
  { id: "graph", name: "그래프", href: "/patterns/graph" },
] as const;

export function PatternTabs({ active, childId }: { active: "life" | "graph"; childId: string }) {
  return (
    <nav className="flex gap-4 border-b border-line" aria-label="기록 모아보기 탭">
      {TABS.map((t) => (
        <Link
          key={t.id}
          href={`${t.href}?child=${childId}`}
          aria-current={t.id === active ? "page" : undefined}
          className={`px-1 pb-2 ${t.id === active ? "border-b-2 border-coral font-semibold" : "text-muted"}`}
        >
          {t.name}
        </Link>
      ))}
    </nav>
  );
}
