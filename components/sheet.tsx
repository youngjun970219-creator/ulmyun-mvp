"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { X } from "lucide-react";

// 아래에서 올라오는 시트. ✕, 바깥 누르기, Esc, 손잡이를 아래로 끌기로 닫는다
export function Sheet({
  title,
  titleAside,
  children,
  onClose,
}: {
  title: string;
  // 제목 옆에 붙는 것 (기록하기 시트의 아이 이름 버튼, S41a)
  titleAside?: ReactNode;
  children: ReactNode;
  onClose: () => void;
}) {
  const [dragY, setDragY] = useState(0);
  const startY = useRef<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    startY.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (startY.current === null) return;
    setDragY(Math.max(0, e.clientY - startY.current));
  }
  function onPointerUp() {
    if (dragY > 80) onClose();
    startY.current = null;
    setDragY(0);
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <button
        type="button"
        aria-label="닫기"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-ink/40"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ transform: `translateY(${dragY}px)` }}
        className="relative flex max-h-[85vh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-[1.75rem] bg-cream px-5 pt-2 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
      >
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="flex touch-none justify-center py-2"
        >
          <span aria-hidden className="h-1.5 w-10 rounded-full bg-faint" />
        </div>
        <div className="flex items-center justify-between">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="shrink-0 text-xl font-bold">{title}</h2>
            {titleAside}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="flex size-11 items-center justify-center rounded-full text-ink active:bg-soft"
          >
            <X aria-hidden size={26} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
