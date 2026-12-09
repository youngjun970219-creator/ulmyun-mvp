"use client";

import { useActionState } from "react";
import type { JoinEmailState } from "./actions";

// 초대받은 사람 1단계: 이메일로 본인 확인 (12/9 Q2). 메일 링크를 누르면 이 화면으로 돌아온다
export function JoinEmailForm({
  action,
  linkError,
}: {
  action: (prev: JoinEmailState, formData: FormData) => Promise<JoinEmailState>;
  linkError: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, { status: "idle" } as JoinEmailState);

  if (state.status === "sent") {
    return (
      <div role="status" className="rounded border p-4">
        <p className="font-semibold">메일을 보냈어요.</p>
        <p className="mt-1 text-sm">
          {state.email}로 온 메일의 링크를 <span className="font-semibold">이 브라우저에서</span> 눌러
          주세요. 이 화면으로 돌아와 이름을 넣고 들어가요.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <p className="text-sm">
        먼저 이메일로 본인 확인을 해 주세요. 비밀번호는 없어요. 휴대폰을 바꿔도 같은 이메일로 다시 들어올 수 있어요.
      </p>
      {linkError && (
        <p role="alert" className="rounded border border-red-400 p-3 text-sm">
          메일 링크가 맞지 않거나 시간이 지났어요. 메일을 다시 받아 주세요. (링크는 메일을 요청한
          브라우저에서 열어야 해요.)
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
        className="rounded bg-black px-4 py-3 text-lg text-white disabled:opacity-40 dark:bg-white dark:text-black"
      >
        {pending ? "보내는 중…" : "확인 메일 받기"}
      </button>
      {state.status === "error" && (
        <p role="alert" className="text-sm text-red-600">
          {state.message}
        </p>
      )}
    </form>
  );
}
