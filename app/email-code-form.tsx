"use client";

import { useActionState } from "react";
import type { EmailCodeState } from "@/lib/email-code";

// 이메일 → 메일로 받은 숫자 코드 입력 (S1 로그인, S5 초대받은 사람 — 12/10 Q2)
export function EmailCodeForm({
  action,
}: {
  action: (prev: EmailCodeState, formData: FormData) => Promise<EmailCodeState>;
}) {
  const [state, formAction, pending] = useActionState(action, { status: "idle" } as EmailCodeState);

  if (state.status === "sent") {
    return (
      <div className="flex flex-col gap-3">
        <form action={formAction} className="flex flex-col gap-3">
          <p role="status" className="rounded border p-3 text-sm">
            <span className="font-semibold">{state.email}</span>로 숫자 코드를 보냈어요. 메일은 휴대폰
            메일 앱 등 어디서 열어도 괜찮아요. 코드는 1시간 안에 넣어 주세요. 메일이 안 보이면 스팸함도
            확인해 주세요.
          </p>
          <input type="hidden" name="email" value={state.email} />
          <label className="flex flex-col gap-1">
            <span>메일로 받은 코드</span>
            <input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9 ]*"
              maxLength={12}
              required
              autoFocus
              className="rounded border px-3 py-3 text-center text-2xl tracking-widest"
            />
          </label>
          <button
            type="submit"
            disabled={pending}
            className="rounded bg-black px-4 py-3 text-lg text-white disabled:opacity-40 dark:bg-white dark:text-black"
          >
            {pending ? "확인하는 중…" : "확인"}
          </button>
          {state.message && (
            <p role="alert" className="text-sm text-red-600">
              {state.message}
            </p>
          )}
        </form>
        <form action={formAction}>
          <input type="hidden" name="email" value={state.email} />
          <input type="hidden" name="code" value="" />
          <input type="hidden" name="resend" value="1" />
          <button type="submit" disabled={pending} className="text-sm underline disabled:opacity-40">
            메일이 안 왔어요 · 코드 다시 받기
          </button>
        </form>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span>이메일</span>
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          defaultValue={state.status === "error" ? state.email : undefined}
          className="rounded border px-3 py-3 text-lg"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded bg-black px-4 py-3 text-lg text-white disabled:opacity-40 dark:bg-white dark:text-black"
      >
        {pending ? "보내는 중…" : "코드 받기"}
      </button>
      {state.status === "error" && (
        <p role="alert" className="text-sm text-red-600">
          {state.message}
        </p>
      )}
    </form>
  );
}
