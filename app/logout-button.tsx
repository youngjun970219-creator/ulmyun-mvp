"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Sheet } from "@/components/sheet";
import { buttonClass } from "@/components/ui";
import { logout } from "./logout-action";

// 설정 맨 아래 로그아웃 (S38, Q30). 누르면 확인을 한 번 거친다
export function LogoutButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="mt-auto flex justify-center pt-4">
        <button type="button" onClick={() => setOpen(true)} className={buttonClass.text}>
          로그아웃
        </button>
      </div>

      {open && (
        <Sheet title="로그아웃" onClose={() => setOpen(false)}>
          <p className="text-center text-lg font-bold">로그아웃할까요?</p>
          <form action={logout} className="flex flex-col gap-2">
            <SubmitButton />
            <button type="button" onClick={() => setOpen(false)} className={buttonClass.secondary}>
              취소
            </button>
          </form>
        </Sheet>
      )}
    </>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClass.primary}>
      {pending ? "로그아웃하는 중…" : "로그아웃"}
    </button>
  );
}
