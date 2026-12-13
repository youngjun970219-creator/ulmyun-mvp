import { Suspense } from "react";
import { Page } from "@/components/ui";
import { RecordSheetContent } from "./sheet-content";

// /record를 바로 열거나 새로고침했을 때 (S41a): 같은 기록하기 시트를 한 화면으로 띄운다.
// 다른 화면에서 가운데 + 를 누르면 @sheet/(.)record가 가로채서 그 화면 위에 시트를 띄운다
export default function RecordPage({
  searchParams,
}: {
  searchParams: Promise<{ child?: string }>;
}) {
  return (
    <Page withTabs>
      <Suspense fallback={null}>
        <RecordSheetContent searchParams={searchParams} mode="page" />
      </Suspense>
    </Page>
  );
}
