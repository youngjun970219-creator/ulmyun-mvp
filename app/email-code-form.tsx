"use client";

import { useActionState } from "react";
import type { EmailCodeState } from "@/lib/email-code";
import { ErrorText, Field, Notice, buttonClass, inputClass } from "@/components/ui";

// 이메일 → 메일로 받은 숫자 코드 입력 (S1 로그인, S5 초대받은 사람 — 12/10 Q2)
export function EmailCodeForm({
  action,
}: {
  action: (prev: EmailCodeState, formData: FormData) => Promise<EmailCodeState>;
}) {
  const [state, formAction, pending] = useActionState(action, { status: "idle" } as EmailCodeState);

  if (state.status === "sent") {
    return (
      <div className="flex flex-col gap-4">
        <form action={formAction} className="flex flex-col gap-4">
          <Notice>
            <span role="status">
            <span className="font-semibold">{state.email}</span>로 숫자 코드를 보냈어요. 메일은 휴대폰
            메일 앱 등 어디서 열어도 괜찮아요. 코드는 1시간 안에 넣어 주세요. 메일이 안 보이면 스팸함도
            확인해 주세요.
            </span>
          </Notice>
          <input type="hidden" name="email" value={state.email} />
          <Field label="메일로 받은 코드">
            <input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9 ]*"
              maxLength={12}
              required
              autoFocus
              className={`${inputClass} text-center text-2xl font-semibold tracking-[0.3em]`}
            />
          </Field>
          <button
            type="submit"
            disabled={pending}
            className={buttonClass.primary}
          >
            {pending ? "확인하는 중…" : "확인"}
          </button>
          {state.message && <ErrorText>{state.message}</ErrorText>}
        </form>
        <form action={formAction} className="flex justify-center">
          <input type="hidden" name="email" value={state.email} />
          <input type="hidden" name="code" value="" />
          <input type="hidden" name="resend" value="1" />
          <button type="submit" disabled={pending} className={`${buttonClass.text} text-sm underline`}>
            메일이 안 왔어요 · 코드 다시 받기
          </button>
        </form>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label="이메일">
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          defaultValue={state.status === "error" ? state.email : undefined}
          placeholder="name@example.com"
          className={inputClass}
        />
      </Field>
      <button
        type="submit"
        disabled={pending}
        className={buttonClass.primary}
      >
        {pending ? "보내는 중…" : "코드 받기"}
      </button>
      {state.status === "error" && <ErrorText>{state.message}</ErrorText>}
    </form>
  );
}
