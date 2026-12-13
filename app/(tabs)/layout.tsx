import { Suspense } from "react";
import { BottomTabs, BottomTabsView } from "@/app/bottom-tabs";

// 하단 탭이 있는 화면 묶음 (S37·S39): 홈(/), 캘린더, 기록, 병원, 설정(/household)
// 하단 탭은 주소를 읽어 고른 탭을 표시하므로 Suspense로 감싼다(기록 화면 주소에 아이 번호가 들어간다, S15)
export default function TabsLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      {children}
      <Suspense fallback={<BottomTabsView pathname="" />}>
        <BottomTabs />
      </Suspense>
    </>
  );
}
