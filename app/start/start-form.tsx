"use client";

import { useActionState, useState } from "react";
import { createHousehold, type StartState } from "./actions";

// 집 만들기(S2)
export function StartForm() {
  return (
    <ConsentNameForm
      action={createHousehold}
      submitLabel="집 만들기"
      pendingLabel="만드는 중…"
      nameExample="엄마"
    />
  );
}

// 1단계: 동의, 2단계: 표시 이름. 두 단계는 한 form이고, 체크한 값은 숨은 칸으로 함께 보낸다.
// 집 만들기(S2)와 초대 링크로 들어오기(S5)가 같은 동의 내용을 쓴다.
export function ConsentNameForm({
  action,
  submitLabel,
  pendingLabel,
  nameExample,
}: {
  action: (prev: StartState, formData: FormData) => Promise<StartState>;
  submitLabel: string;
  pendingLabel: string;
  nameExample: string;
}) {
  const [state, formAction, pending] = useActionState<StartState, FormData>(
    action,
    { status: "idle" },
  );
  const [step, setStep] = useState<"consent" | "name">("consent");
  const [consent, setConsent] = useState(false);
  const [health, setHealth] = useState(false);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {consent && <input type="hidden" name="consent" value="on" />}
      {health && <input type="hidden" name="health" value="on" />}

      {step === "consent" ? (
        <>
          <div className="flex flex-col gap-3 rounded border p-4 text-sm">
            <section>
              <h2 className="font-semibold">받는 것</h2>
              <p>
                이메일, 표시 이름, 아이 별명·생년월일, 먹이기·기저귀·수면 같은
                기록, 장 본 재료
              </p>
            </section>
            <section>
              <h2 className="font-semibold">받지 않는 것</h2>
              <p>실명, 전화번호, 주소</p>
            </section>
            <section>
              <h2 className="font-semibold">보관 기간</h2>
              <p>탈퇴하거나 요청할 때까지 보관해요. 요청하면 바로 지워요.</p>
            </section>
            <a
              href="/privacy"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              개인정보처리방침 보기
            </a>
          </div>

          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-1 size-5"
            />
            <span>
              <span className="font-semibold">[필수]</span> 위 내용을 읽었고
              동의해요.
            </span>
          </label>

          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={health}
              onChange={(e) => setHealth(e.target.checked)}
              className="mt-1 size-5"
            />
            <span>
              <span className="font-semibold">[선택]</span> 건강 정보를 받는 데
              동의해요. 알레르기, 투약, 체온, 성장, 기저귀(사진 포함) 기록이
              여기에 들어가요. 동의하지 않으면 그 기록만 쓸 수 없어요.
            </span>
          </label>

          <button
            type="button"
            disabled={!consent}
            onClick={() => setStep("name")}
            className="rounded bg-black px-4 py-3 text-lg text-white disabled:opacity-40 dark:bg-white dark:text-black"
          >
            다음
          </button>
        </>
      ) : (
        <>
          <label className="flex flex-col gap-1">
            <span className="font-semibold">표시 이름</span>
            <span className="text-sm">
              집 사람들에게 보이는 이름이에요. 예: {nameExample}
            </span>
            <input
              name="display_name"
              type="text"
              required
              maxLength={20}
              autoFocus
              autoComplete="off"
              className="rounded border px-3 py-3 text-lg"
            />
          </label>

          {state.status === "error" && (
            <p role="alert" className="text-sm text-red-600">
              {state.message}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="rounded bg-black px-4 py-3 text-lg text-white disabled:opacity-40 dark:bg-white dark:text-black"
          >
            {pending ? pendingLabel : submitLabel}
          </button>
          <button
            type="button"
            onClick={() => setStep("consent")}
            className="text-sm underline"
          >
            이전으로
          </button>
        </>
      )}
    </form>
  );
}
