"use client";

import { useActionState } from "react";
import { sendLoginLink, type LoginState } from "./actions";

const initialState: LoginState = { status: "idle" };

export function LoginForm({ linkError }: { linkError: boolean }) {
  const [state, formAction, pending] = useActionState(
    sendLoginLink,
    initialState,
  );

  if (state.status === "sent") {
    return (
      <div className="rounded border p-4">
        <p className="font-semibold">메일을 보냈어요.</p>
        <p className="mt-1 text-sm">
          {state.email}로 온 메일의 링크를 이 브라우저에서 눌러 주세요.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-3">
      {linkError && (
        <p className="rounded border border-red-400 p-3 text-sm">
          로그인 링크가 맞지 않거나 시간이 지났어요. 메일을 다시 받아 주세요.
          (링크는 메일을 요청한 브라우저에서 열어야 해요.)
        </p>
      )}
      <label className="flex flex-col gap-1">
        <span>이메일</span>
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          className="rounded border px-3 py-3 text-lg"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded bg-black px-4 py-3 text-lg text-white disabled:opacity-50"
      >
        {pending ? "보내는 중…" : "로그인 링크 받기"}
      </button>
      {state.status === "error" && (
        <p className="text-sm text-red-600">{state.message}</p>
      )}
    </form>
  );
}
