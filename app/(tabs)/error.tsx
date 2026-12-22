"use client";

import { Page } from "@/components/ui";
import { LoadFailed } from "@/components/load-failed";

// 하단 탭이 있는 화면을 읽다 실패했을 때 (S71). 탭은 그대로 두어 다른 화면으로 갈 수 있다
export default function TabsLoadError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Page withTabs>
      <LoadFailed onReload={retry} />
    </Page>
  );
}
