"use client";

import { Page } from "@/components/ui";
import { LoadFailed } from "@/components/load-failed";

// 화면을 읽다 실패했을 때 (S71): "아직 없어요"나 빈 화면 대신 사실대로 알린다
export default function LoadError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Page>
      <LoadFailed onReload={retry} />
    </Page>
  );
}
