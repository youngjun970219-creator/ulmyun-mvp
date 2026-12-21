import Link from "next/link";
import { CalendarDays, ChartNoAxesColumn, ChevronRight } from "lucide-react";
import { ComingSoon } from "../coming-soon";

// 캘린더 탭 (S39). 월 달력·일정·사진일기는 S45 · S51 · S54에서 만든다
// 12/21 사용자 결정: S45 바로가기 4칸 전까지 [생활 패턴] 바로가기 하나만 먼저 둔다 (S55a)
export default function CalendarPage() {
  return (
    <ComingSoon
      icon={CalendarDays}
      title="캘린더는 곧 열려요"
      sub="달력에서 날짜별 기록과 일정을 보게 될 거예요."
      extra={
        <Link
          href="/patterns"
          className="flex items-center gap-3 rounded-card bg-card px-4 py-4 shadow-card active:bg-soft"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-coral-soft text-coral">
            <ChartNoAxesColumn aria-hidden size={22} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-semibold">생활 패턴</span>
            <span className="text-sm text-muted break-keep">최근 7일 기록 모아보기</span>
          </span>
          <ChevronRight aria-hidden size={18} className="shrink-0 text-faint" />
        </Link>
      }
    />
  );
}
