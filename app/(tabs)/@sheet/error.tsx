"use client";

import { useRouter } from "next/navigation";
import { Sheet } from "@/components/sheet";
import { LoadFailed } from "@/components/load-failed";

// 기록하기 시트를 읽다 실패했을 때 (S71): 시트 자리에서 알리고, 닫으면 보던 화면으로 돌아간다
export default function SheetLoadError({ retry }: { error: unknown; retry: () => void }) {
  const router = useRouter();
  return (
    <Sheet title="기록하기" onClose={() => router.back()}>
      <LoadFailed onReload={retry} />
    </Sheet>
  );
}
