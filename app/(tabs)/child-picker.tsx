"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type PointerEvent,
  type ReactNode,
} from "react";
import { Baby, Check, ChevronDown, Plus, X } from "lucide-react";
import { selectChild } from "./actions";

export type PickerChild = { id: string; nickname: string; age: string | null };

// 사진이 없을 때 쓰는 기본 얼굴 (S36에서 아이 사진으로 바뀐다)
export function ChildAvatar({ size }: { size: number }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-full bg-coral-soft text-coral-dark"
    >
      <Baby size={Math.round(size * 0.58)} strokeWidth={2} />
    </span>
  );
}

// 첫 화면 맨 위 아이 이름 버튼 + 아이 선택 시트 + 고른 아이의 내용 (S35, docs/08 2-1·2-2)
// 아이마다 내용(panels)을 서버에서 미리 그려 두고, 고르면 화면은 바로 바꾼다.
// 기억(쿠키)과 테스트 숫자(child_switched)는 뒤에서 서버 동작으로 남긴다
export function ChildHome({
  childList,
  selectedId,
  panels,
}: {
  childList: PickerChild[];
  selectedId: string;
  panels: Record<string, ReactNode>;
}) {
  const [open, setOpen] = useState(false);
  const [currentId, setCurrentId] = useState(selectedId);
  // 서버가 다른 아이를 고른 상태로 다시 그리면(새 아이 추가 등) 그 아이로 맞춘다
  const [prevSelectedId, setPrevSelectedId] = useState(selectedId);
  if (selectedId !== prevSelectedId) {
    setPrevSelectedId(selectedId);
    setCurrentId(selectedId);
  }
  const [, startTransition] = useTransition();
  const selected = childList.find((c) => c.id === currentId) ?? childList[0];

  function choose(id: string) {
    setOpen(false);
    if (id === selected.id) return;
    setCurrentId(id);
    startTransition(async () => {
      await selectChild(id);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="flex min-h-12 items-center gap-2 self-start rounded-full border border-line bg-card py-1.5 pr-3 pl-1.5 shadow-card active:bg-soft"
      >
        <ChildAvatar size={36} />
        <span className="text-lg font-bold">{selected.nickname}</span>
        <ChevronDown aria-hidden size={20} className="text-muted" />
        <span className="sr-only">아이 바꾸기</span>
      </button>

      {open && (
        <Sheet onClose={() => setOpen(false)}>
          <ul className="flex flex-col overflow-hidden rounded-card bg-card shadow-card">
            {childList.map((child) => {
              const isSelected = child.id === selected.id;
              return (
                <li key={child.id} className="border-t border-line first:border-t-0">
                  <button
                    type="button"
                    onClick={() => choose(child.id)}
                    aria-current={isSelected ? "true" : undefined}
                    className="flex min-h-18 w-full items-center gap-3 px-4 py-3 text-left active:bg-soft "
                  >
                    <ChildAvatar size={44} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-lg font-bold">{child.nickname}</span>
                      {child.age && <span className="text-sm text-muted">{child.age}</span>}
                    </span>
                    {isSelected && (
                      <Check aria-label="지금 보는 아이" size={24} className="text-coral" />
                    )}
                  </button>
                </li>
              );
            })}
            <li className="border-t border-line">
              <Link
                href="/children/new"
                className="flex min-h-16 items-center gap-3 px-4 font-semibold text-muted active:bg-soft"
              >
                <span className="flex size-11 items-center justify-center rounded-full border border-dashed border-faint">
                  <Plus aria-hidden size={22} />
                </span>
                아이 추가
              </Link>
            </li>
          </ul>
        </Sheet>
      )}

      {panels[selected.id]}
    </>
  );
}

// 아래에서 올라오는 시트. ✕, 바깥 누르기, Esc, 손잡이를 아래로 끌기로 닫는다
function Sheet({ children, onClose }: { children: ReactNode; onClose: () => void }) {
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
        aria-labelledby="child-sheet-title"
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
          <h2 id="child-sheet-title" className="text-xl font-bold">
            아이 선택
          </h2>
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
