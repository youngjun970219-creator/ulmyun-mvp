import { CalendarDays } from "lucide-react";
import { ComingSoon } from "../coming-soon";

// 캘린더 탭 (S39). 월 달력·일정·사진일기는 S50~S54에서 만든다
export default function CalendarPage() {
  return (
    <ComingSoon
      icon={CalendarDays}
      title="캘린더는 곧 열려요"
      sub="달력에서 날짜별 기록과 일정을 보게 될 거예요."
    />
  );
}
