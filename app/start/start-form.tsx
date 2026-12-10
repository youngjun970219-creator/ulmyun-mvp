"use client";

import { useActionState, useState } from "react";
import { Card, ErrorText, Field, buttonClass, checkClass, inputClass } from "@/components/ui";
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
          <Card className="text-sm leading-relaxed break-keep">
            <section>
              <h2 className="mb-1 text-base font-bold">받는 것</h2>
              <p>
                이메일, 표시 이름, 아이 별명·생년월일, 아이 사진(넣을 때만),
                먹이기·기저귀·수면 같은 기록, 장 본 재료
              </p>
            </section>
            <section>
              <h2 className="mb-1 text-base font-bold">받지 않는 것</h2>
              <p>실명, 전화번호, 주소</p>
            </section>
            <section>
              <h2 className="mb-1 text-base font-bold">보관 기간</h2>
              <p>탈퇴하거나 요청할 때까지 보관해요. 요청하면 바로 지워요.</p>
            </section>
            <a
              href="/privacy"
              target="_blank"
              rel="noreferrer"
              className="self-start font-semibold text-coral-dark underline underline-offset-4"
            >
              개인정보처리방침 보기
            </a>
          </Card>

          <label className="flex items-start gap-3 rounded-card bg-card p-4 shadow-card break-keep">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className={`${checkClass} mt-0.5`}
            />
            <span>
              <span className="font-bold text-coral-dark">[필수]</span> 위 내용을 읽었고
              동의해요.
            </span>
          </label>

          <label className="flex items-start gap-3 rounded-card bg-card p-4 text-sm leading-relaxed shadow-card break-keep">
            <input
              type="checkbox"
              checked={health}
              onChange={(e) => setHealth(e.target.checked)}
              className={`${checkClass} mt-0.5`}
            />
            <span>
              <span className="font-bold text-muted">[선택]</span> 건강 정보를 받는 데
              동의해요. 알레르기, 투약, 체온, 성장, 기저귀(사진 포함) 기록이
              여기에 들어가요. 동의하지 않으면 그 기록만 쓸 수 없어요.
            </span>
          </label>

          <button
            type="button"
            disabled={!consent}
            onClick={() => setStep("name")}
            className={buttonClass.primary}
          >
            다음
          </button>
        </>
      ) : (
        <>
          <Field label="표시 이름" hint={`집 사람들에게 보이는 이름이에요. 예: ${nameExample}`}>
            <input
              name="display_name"
              type="text"
              required
              maxLength={20}
              autoFocus
              autoComplete="off"
              className={inputClass}
            />
          </Field>

          {state.status === "error" && <ErrorText>{state.message}</ErrorText>}

          <button
            type="submit"
            disabled={pending}
            className={buttonClass.primary}
          >
            {pending ? pendingLabel : submitLabel}
          </button>
          <button
            type="button"
            onClick={() => setStep("consent")}
            className={buttonClass.text}
          >
            이전으로
          </button>
        </>
      )}
    </form>
  );
}
