"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { Bell, Check, ChevronDown, Pencil, Plus } from "lucide-react";
import { Sheet } from "@/components/sheet";
import { ChildAvatar } from "@/app/children/child-avatar";
import { selectChild } from "./actions";

export type PickerChild = {
  id: string;
  nickname: string;
  age: string | null;
  photoUrl: string | null;
};

// 홈 맨 위 아이 바꾸기 버튼(날짜 위) + 아이 선택 시트 + 고른 아이의 내용 (S35, S40 12/13 사용자 결정)
// 시트의 아이 줄: 줄을 누르면 그 아이로 바뀌고, 오른쪽 연필은 그 아이 고치기 화면을 연다 (S38, Q30)
// 아이마다 내용(panels)을 서버에서 미리 그려 두고, 고르면 화면은 바로 바꾼다.
// 기억(쿠키)과 테스트 숫자(child_switched)는 뒤에서 서버 동작으로 남긴다
export function ChildHome({
  childList,
  selectedId,
  header,
  panels,
}: {
  childList: PickerChild[];
  selectedId: string;
  /** 아이 바꾸기 버튼 바로 아래에 둘 머리(날짜 · "오늘") */
  header: ReactNode;
  /** 아이마다 서버에서 미리 그린 내용(아이 카드) */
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
      {/* 맨 위 줄: 왼쪽 아이 바꾸기, 오른쪽 알림 종 (12/13 사용자 결정). 아이가 1명이면 ▾ 없이 이름만 */}
      <div className="flex items-center justify-between gap-3">
        {childList.length > 1 ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            className="flex min-h-11 min-w-0 items-center gap-2 rounded-full bg-card py-1 pr-3 pl-1 shadow-card active:bg-soft"
          >
            <ChildAvatar size={32} photoUrl={selected.photoUrl} />
            <span className="max-w-48 truncate text-base font-bold">
              {selected.nickname}
            </span>
            <ChevronDown
              aria-hidden
              size={20}
              className="shrink-0 text-muted"
            />
            <span className="sr-only">아이 바꾸기</span>
          </button>
        ) : (
          <span className="flex min-h-11 min-w-0 items-center gap-2 rounded-full bg-card py-1 pr-4 pl-1 shadow-card">
            <ChildAvatar size={32} photoUrl={selected.photoUrl} />
            <span className="max-w-48 truncate text-base font-bold">
              {selected.nickname}
            </span>
          </span>
        )}
        {/* 받은 알림 목록은 아직 없다. 지금은 알림 설정(S6)을 연다 */}
        <Link
          href="/notifications"
          aria-label="알림 설정"
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink active:bg-soft"
        >
          <Bell aria-hidden size={24} />
        </Link>
      </div>

      {header}

      {open && (
        <Sheet title="아이 선택" onClose={() => setOpen(false)}>
          <ul className="flex flex-col overflow-hidden rounded-card bg-card shadow-card">
            {childList.map((child) => {
              const isSelected = child.id === selected.id;
              return (
                <li
                  key={child.id}
                  className="flex items-center border-t border-line first:border-t-0"
                >
                  <button
                    type="button"
                    onClick={() => choose(child.id)}
                    aria-current={isSelected ? "true" : undefined}
                    className="flex min-h-18 min-w-0 flex-1 items-center gap-3 py-3 pr-2 pl-4 text-left active:bg-soft"
                  >
                    <ChildAvatar size={44} photoUrl={child.photoUrl} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-lg font-bold">
                        {child.nickname}
                      </span>
                      {child.age && (
                        <span className="text-sm text-muted">{child.age}</span>
                      )}
                    </span>
                    {isSelected && (
                      <Check
                        aria-label="지금 보는 아이"
                        size={24}
                        className="text-coral"
                      />
                    )}
                  </button>
                  {/* 저장하면 첫 화면으로 돌아온다. 옮기기 전에 시트를 닫는다(돌아왔을 때 열려 있지 않게) */}
                  <Link
                    href={`/children/${child.id}/edit`}
                    onClick={() => setOpen(false)}
                    aria-label={`${child.nickname} 정보 고치기`}
                    className="mr-2 flex size-12 shrink-0 items-center justify-center rounded-full text-muted active:bg-soft"
                  >
                    <Pencil aria-hidden size={20} />
                  </Link>
                </li>
              );
            })}
            <li className="border-t border-line">
              <Link
                href="/children/new"
                onClick={() => setOpen(false)}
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
