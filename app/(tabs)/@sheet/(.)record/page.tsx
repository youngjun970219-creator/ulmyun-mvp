import { Suspense } from "react";
import { RecordSheetContent } from "../../record/sheet-content";

// 가운데 + · 홈 수유 버튼으로 /record에 오면 지금 화면 위에 기록하기 시트를 띄운다 (S41a, 가로채기 주소)
export default function RecordSheetModal({
  searchParams,
}: {
  searchParams: Promise<{ child?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <RecordSheetContent searchParams={searchParams} mode="modal" />
    </Suspense>
  );
}
