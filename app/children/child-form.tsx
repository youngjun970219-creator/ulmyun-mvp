"use client";

import Link from "next/link";
import { useActionState, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ALLERGENS } from "@/lib/allergens";
import { EATS } from "@/lib/eats";
import { ageText } from "@/lib/age";
import { callingName } from "@/lib/names";
import { saveChild, type ChildFormState } from "./actions";

type Child = {
  id: string;
  nickname: string;
  birth_date: string;
  allergy_status: string;
  allergies: string[] | null;
  allergy_other: string | null;
  eats: string[] | null;
};

const primaryButton =
  "rounded bg-black px-4 py-3 text-lg text-white disabled:opacity-40 dark:bg-white dark:text-black";

// 이름·생년월일·지금 먹는 것·알레르기 입력 상태. 추가(단계별)와 고치기(한 페이지)가 함께 쓴다
function useChildFields(child: Child | undefined, maxDate: string) {
  const [nickname, setNickname] = useState(child?.nickname ?? "");
  const [birthDate, setBirthDate] = useState(child?.birth_date ?? "");
  const [eats, setEats] = useState<string[]>(child?.eats ?? []);
  const [allergyStatus, setAllergyStatus] = useState(
    child?.allergy_status ?? "unknown",
  );
  // 이름 칸에 적는 대로 제목에 쓴다: 하준 → "하준이", 비어 있으면 "우리 아이"
  const name = callingName(nickname.trim()) || "우리 아이";
  // 생년월일 아래 "오늘 기준 7개월 12일" (Q28, lib/age.ts)
  const age = ageText(birthDate, maxDate);
  const birthInFuture = birthDate !== "" && birthDate > maxDate;
  return {
    nickname, setNickname, birthDate, setBirthDate, eats, setEats,
    allergyStatus, setAllergyStatus, name, age, birthInFuture,
  };
}
type Fields = ReturnType<typeof useChildFields>;

function NameAndBirthFields({ f, maxDate }: { f: Fields; maxDate: string }) {
  return (
    <>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">이름</span>
        <span className="text-sm">아이의 별명 또는 부르고 싶은 이름을 적어주세요.</span>
        <input
          name="nickname"
          type="text"
          required
          maxLength={20}
          value={f.nickname}
          onChange={(e) => f.setNickname(e.target.value)}
          autoComplete="off"
          className="rounded border px-3 py-3 text-lg"
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="font-semibold">생년월일</span>
        <input
          name="birth_date"
          type="date"
          required
          max={maxDate}
          value={f.birthDate}
          onChange={(e) => f.setBirthDate(e.target.value)}
          className="rounded border px-3 py-3 text-lg"
        />
        {f.age && <span className="text-sm">오늘 기준 {f.age}</span>}
        {f.birthInFuture && (
          <span role="alert" className="text-sm text-red-600">
            아직 오지 않은 날짜예요. 생년월일을 한 번 더 확인해 주세요.
          </span>
        )}
      </label>
    </>
  );
}

function EatsField({ f, showError }: { f: Fields; showError: boolean }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="font-semibold">지금 {f.name}는 무엇을 먹고 있나요?</legend>
      <p className="text-sm">
        먹고 있는 걸 모두 골라 주세요. 아이가 자라면서 바뀌면 언제든 고칠 수 있어요.
      </p>
      <div className="grid grid-cols-2 gap-2">
        {EATS.map((option) => (
          <label key={option.value} className="flex items-center gap-2">
            <input
              type="checkbox"
              name="eats"
              value={option.value}
              checked={f.eats.includes(option.value)}
              onChange={(e) =>
                f.setEats((prev) =>
                  e.target.checked
                    ? [...prev, option.value]
                    : prev.filter((v) => v !== option.value),
                )
              }
              className="size-5"
            />
            {option.label}
          </label>
        ))}
      </div>
      {showError && f.eats.length === 0 && (
        <p role="alert" className="text-sm text-red-600">
          하나 이상 골라 주세요. 가장 자주 먹는 것 하나만 골라도 괜찮아요.
        </p>
      )}
    </fieldset>
  );
}

// later: 아이 추가 단계에서만 설명 아래에 "나중에 추가하기" 버튼을 둔다
function AllergyField({
  f,
  child,
  later,
}: {
  f: Fields;
  child?: Child;
  later?: ReactNode;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="font-semibold">{f.name} 알레르기 체크</legend>
      <p className="text-sm">
        병원에서 들었거나 직접 확인한 알레르기가 있다면 알려 주세요. 확실하지 않으면
        &lsquo;모름&rsquo;을 골라도 괜찮아요.
      </p>
      {later}
      <div className="flex gap-4">
        {[
          { value: "yes", label: "있음" },
          { value: "no", label: "없음" },
          { value: "unknown", label: "모름" },
        ].map((option) => (
          <label key={option.value} className="flex items-center gap-1">
            <input
              type="radio"
              name="allergy_status"
              value={option.value}
              checked={f.allergyStatus === option.value}
              onChange={() => f.setAllergyStatus(option.value)}
              className="size-5"
            />
            {option.label}
          </label>
        ))}
      </div>

      {f.allergyStatus === "yes" && (
        <div className="flex flex-col gap-2 rounded border p-3">
          <p className="text-sm">해당하는 걸 모두 골라 주세요.</p>
          <div className="grid grid-cols-2 gap-2">
            {ALLERGENS.map((allergen) => (
              <label key={allergen.value} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  name="allergies"
                  value={allergen.value}
                  defaultChecked={child?.allergies?.includes(allergen.value)}
                  className="size-5"
                />
                {allergen.label}
              </label>
            ))}
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-sm">목록에 없다면 직접 적어 주세요 (선택)</span>
            <input
              name="allergy_other"
              type="text"
              maxLength={50}
              defaultValue={child?.allergy_other ?? ""}
              autoComplete="off"
              className="rounded border px-3 py-2"
            />
          </label>
        </div>
      )}
    </fieldset>
  );
}

function ServerError({ state }: { state: ChildFormState }) {
  if (state.status !== "error") return null;
  return (
    <p role="alert" className="text-sm text-red-600">
      {state.message}
    </p>
  );
}

const STEP_LABELS = ["이름·생일", "먹는 것", "알레르기"];

// 단계 표시: 번호 동그라미 + 이름. 지금 단계는 진하게, 끝낸 단계는 ✓이고 누르면 그 단계로 돌아간다
function Stepper({
  labels,
  current,
  onBack,
}: {
  labels: string[];
  current: number;
  onBack: (step: number) => void;
}) {
  return (
    <ol className="flex items-center" aria-label={`${labels.length}단계 중 ${current}단계`}>
      {labels.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        const circle = (
          <span
            className={`flex size-7 shrink-0 items-center justify-center rounded-full border text-sm ${
              done || active
                ? "border-black bg-black text-white dark:border-white dark:bg-white dark:text-black"
                : "border-gray-300 text-gray-400"
            }`}
          >
            {done ? "✓" : n}
          </span>
        );
        const text = (
          <span
            className={`text-xs ${active ? "font-semibold" : done ? "" : "text-gray-400"}`}
          >
            {label}
          </span>
        );
        return (
          <li
            key={label}
            aria-current={active ? "step" : undefined}
            className="flex flex-1 items-center last:flex-none"
          >
            {done ? (
              <button
                type="button"
                onClick={() => onBack(n)}
                className="flex flex-col items-center gap-1"
              >
                {circle}
                {text}
              </button>
            ) : (
              <span className="flex flex-col items-center gap-1">
                {circle}
                {text}
              </span>
            )}
            {n < labels.length && (
              <span
                aria-hidden
                className={`mx-2 mb-5 h-px flex-1 ${done ? "bg-black dark:bg-white" : "bg-gray-300"}`}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

// 아이 추가: 단계별 (① 이름·생년월일 → ② 지금 먹는 것 → ③ 알레르기)
// 건강 정보에 동의하지 않은 사람은 ③이 없고 ②에서 저장한다.
// 모든 칸은 한 form 안에 있고, 지금 단계가 아닌 칸은 숨기기만 한다(값은 그대로 함께 보낸다).
export function NewChildWizard({
  showAllergy,
  maxDate,
}: {
  showAllergy: boolean;
  maxDate: string;
}) {
  const [state, formAction, pending] = useActionState<ChildFormState, FormData>(
    saveChild,
    { status: "idle" },
  );
  const f = useChildFields(undefined, maxDate);
  const lastStep = showAllergy ? 3 : 2;
  const [step, setStep] = useState(1);
  const [eatsTried, setEatsTried] = useState(false);
  const laterRef = useRef<HTMLInputElement>(null);

  const step1Done = f.nickname.trim().length > 0 && f.birthDate !== "" && !f.birthInFuture;
  const step2Done = f.eats.length > 0;

  function goNext() {
    if (step === 1 && step1Done) setStep(2);
    if (step === 2) {
      setEatsTried(true);
      if (step2Done && step < lastStep) setStep(3);
    }
  }

  // 마지막 단계가 아니면 보내지 않고 다음 단계로 (이름 칸에서 엔터를 눌러도 여기로 온다)
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    if (step < lastStep) {
      e.preventDefault();
      goNext();
      return;
    }
    if (!step1Done || !step2Done) {
      e.preventDefault();
      setEatsTried(true);
      setStep(!step1Done ? 1 : 2);
    }
  }

  return (
    <form action={formAction} onSubmit={onSubmit} className="flex flex-col gap-5">
      <Stepper
        labels={STEP_LABELS.slice(0, lastStep)}
        current={step}
        onBack={(to) => setStep(to)}
      />

      <div className={step === 1 ? "flex flex-col gap-5" : "hidden"}>
        <p className="text-sm">이름과 생년월일만 있으면 바로 시작할 수 있어요.</p>
        <NameAndBirthFields f={f} maxDate={maxDate} />
      </div>
      <div className={step === 2 ? "flex flex-col gap-5" : "hidden"}>
        <EatsField f={f} showError={eatsTried} />
      </div>
      {showAllergy && (
        <div className={step === 3 ? "flex flex-col gap-5" : "hidden"}>
          <AllergyField
            f={f}
            later={
              <div className="flex flex-col items-start gap-1 rounded bg-gray-100 p-3 text-sm dark:bg-gray-800">
                <span>아직 잘 모르겠다면 지금 비워 두고 나중에 채워도 돼요.</span>
                {/* 일반 버튼으로 둔다: 제출 버튼이면 기타 칸에서 엔터를 쳤을 때
                    "저장"보다 먼저 있는 이 버튼이 눌린 것으로 처리된다 */}
                <input ref={laterRef} type="hidden" name="allergy_later" defaultValue="" />
                <button
                  type="button"
                  onClick={(e) => {
                    // 제출하는 그 순간에만 "1"을 넣고 바로 되돌린다(값은 제출 때 이미 담긴다)
                    if (!laterRef.current) return;
                    laterRef.current.value = "1";
                    e.currentTarget.form?.requestSubmit();
                    laterRef.current.value = "";
                  }}
                  disabled={pending}
                  className="font-semibold underline disabled:opacity-40"
                >
                  나중에 추가하기
                </button>
              </div>
            }
          />
        </div>
      )}

      {step === lastStep && <ServerError state={state} />}

      {/* key를 달리해 "다음"과 "저장"을 다른 버튼으로 만든다. 같은 버튼을 재사용하면
          "다음"을 누른 그 클릭이 바뀐 "저장" 버튼의 제출로 이어질 수 있다 */}
      {step < lastStep ? (
        <button
          key="next"
          type="button"
          onClick={goNext}
          disabled={step === 1 && !step1Done}
          className={primaryButton}
        >
          다음
        </button>
      ) : (
        <button key="save" type="submit" disabled={pending} className={primaryButton}>
          {pending ? "저장하는 중…" : "저장"}
        </button>
      )}

      {step > 1 ? (
        <button
          type="button"
          onClick={() => setStep(step - 1)}
          className="text-center text-sm underline"
        >
          이전
        </button>
      ) : (
        <Link href="/" className="text-center text-sm underline">
          취소
        </Link>
      )}
    </form>
  );
}

// 아이 정보 고치기: 한 페이지에서 모두 보고 고친다.
// showAllergy: 건강 정보에 동의한 사람에게만 알레르기 칸을 보여 준다.
export function ChildForm({
  child,
  showAllergy,
  maxDate,
}: {
  child: Child;
  showAllergy: boolean;
  maxDate: string;
}) {
  const [state, formAction, pending] = useActionState<ChildFormState, FormData>(
    saveChild,
    { status: "idle" },
  );
  const f = useChildFields(child, maxDate);
  const [eatsTried, setEatsTried] = useState(false);

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        // 지금 먹는 것을 하나도 안 골랐으면 보내지 않는다 (서버에서도 다시 확인)
        if (f.eats.length === 0) {
          e.preventDefault();
          setEatsTried(true);
        }
      }}
      className="flex flex-col gap-5"
    >
      <input type="hidden" name="child_id" value={child.id} />
      <NameAndBirthFields f={f} maxDate={maxDate} />
      <EatsField f={f} showError={eatsTried} />
      {showAllergy && <AllergyField f={f} child={child} />}
      <ServerError state={state} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "저장하는 중…" : "저장"}
      </button>
      <Link href="/" className="text-center text-sm underline">
        취소
      </Link>
    </form>
  );
}
