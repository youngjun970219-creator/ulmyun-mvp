import { BottomTabs } from "@/app/bottom-tabs";

// 하단 탭이 있는 화면 묶음 (S37·S39): 홈(/), 캘린더, 기록, 병원, 설정(/household)
export default function TabsLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      {children}
      <BottomTabs />
    </>
  );
}
