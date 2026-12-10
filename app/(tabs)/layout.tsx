import { BottomTabs } from "@/app/bottom-tabs";

// 하단 탭이 있는 화면 묶음 (S37): 첫 화면(/), 우리 집(/household). 주소는 그대로다
export default function TabsLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      {children}
      <BottomTabs />
    </>
  );
}
