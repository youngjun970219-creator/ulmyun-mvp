import { Suspense } from "react";
import { RefreshOnReturn } from "@/app/refresh-on-return";
import { BottomTabs, BottomTabsView } from "@/app/bottom-tabs";

// 하단 탭이 있는 화면 묶음 (S37·S39): 홈(/), 캘린더, 기록, 병원, 설정(/household)
// 하단 탭은 주소를 읽어 고른 탭을 표시하므로 Suspense로 감싼다(S15)
// sheet: 가운데 + 로 여는 기록하기 시트 자리 (S41a, @sheet/(.)record)
export default function TabsLayout({ children, sheet }: LayoutProps<"/">) {
  return (
    <>
      <RefreshOnReturn />
      {children}
      <Suspense fallback={null}>{sheet}</Suspense>
      <Suspense fallback={<BottomTabsView pathname="" />}>
        <BottomTabs />
      </Suspense>
    </>
  );
}
