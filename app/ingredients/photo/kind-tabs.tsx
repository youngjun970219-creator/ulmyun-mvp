"use client";

import { useState, type ReactNode } from "react";

// [재료 사진] [영수증 · 주문내역] 칸 (S10a)
// 두 화면을 서버가 처음에 함께 만들어 두고, 누르면 서버를 거치지 않고 바로 바꾼다.
// (처음에는 칸마다 주소를 바꿔 서버에서 다시 받아서, 누른 뒤 2초쯤 아무 반응이 없었다 · 12/20)
// 주소(?kind=receipt)도 같이 바꿔 새로고침해도 같은 칸이 열린다.
type Kind = "food" | "receipt";

export function KindTabs({
  initial,
  food,
  receipt,
}: {
  initial: Kind;
  food: ReactNode;
  receipt: ReactNode;
}) {
  const [kind, setKind] = useState<Kind>(initial);

  function pick(next: Kind) {
    if (next === kind) return;
    setKind(next);
    window.history.replaceState(
      null,
      "",
      next === "receipt" ? "/ingredients/photo?kind=receipt" : "/ingredients/photo",
    );
  }

  const tab = (k: Kind, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={kind === k}
      onClick={() => pick(k)}
      className={`flex min-h-12 flex-1 touch-manipulation items-center justify-center rounded-full text-base font-semibold ${
        kind === k ? "bg-card text-ink shadow-sm" : "text-muted"
      }`}
    >
      {label}
    </button>
  );

  return (
    <>
      <div role="tablist" aria-label="찍을 것 고르기" className="flex gap-1 rounded-full bg-soft p-1">
        {tab("food", "재료 사진")}
        {tab("receipt", "영수증 · 주문내역")}
      </div>
      {kind === "food" ? food : receipt}
    </>
  );
}
