import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

// 울면출동 공용 부품 (S37). 화면마다 모양을 새로 정하지 말고 이것을 쓴다.
// 버튼 모양은 class 문자열로도 내보낸다(폼 안의 <button>, <Link>에 같은 모양을 주려고).

export const buttonClass = {
  primary:
    "inline-flex min-h-13 w-full items-center justify-center rounded-field bg-coral px-5 text-lg font-semibold text-on-action transition-colors active:bg-coral-dark disabled:bg-faint",
  secondary:
    "inline-flex min-h-13 w-full items-center justify-center rounded-field border border-line bg-card px-5 text-lg font-semibold text-ink transition-colors active:bg-soft disabled:text-faint",
  small:
    "inline-flex min-h-11 items-center justify-center rounded-field border border-line bg-card px-4 text-base font-medium text-ink active:bg-soft disabled:text-faint",
  text: "inline-flex min-h-11 items-center justify-center px-2 text-base font-medium text-muted underline-offset-4 active:text-ink",
};

export const inputClass =
  "min-h-13 w-full rounded-field border border-line bg-card px-4 text-lg text-ink placeholder:text-faint focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral-soft";

// 체크박스·라디오: 코랄 색, 누르기 쉬운 크기
export const checkClass = "size-5 shrink-0 accent-coral";

// 화면 바깥 틀: 휴대폰 폭에 맞춘 가운데 기둥. withTabs면 하단 탭 높이만큼 아래를 비운다
export function Page({
  children,
  withTabs = false,
  className = "",
}: {
  children: ReactNode;
  withTabs?: boolean;
  className?: string;
}) {
  return (
    <main
      className={`mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-6 ${
        withTabs ? "pb-28" : "pb-10"
      } ${className}`}
    >
      {children}
    </main>
  );
}

// 화면 제목 + (선택) 설명
export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <header className="flex flex-col gap-2 pt-2">
      <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight break-keep">{children}</h1>
      {sub && <p className="text-base leading-relaxed text-muted break-keep">{sub}</p>}
    </header>
  );
}

// 흰 카드
export function Card({
  children,
  title,
  className = "",
  ...rest
}: ComponentProps<"section"> & { title?: ReactNode }) {
  return (
    <section
      className={`flex flex-col gap-3 rounded-card bg-card p-5 shadow-card ${className}`}
      {...rest}
    >
      {title && <h2 className="text-lg font-bold">{title}</h2>}
      {children}
    </section>
  );
}

// 옅은 안내 상자
export function Notice({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-field bg-soft px-4 py-3 text-sm leading-relaxed break-keep ${className}`}>
      {children}
    </div>
  );
}

// 입력 칸 묶음: 이름 + (선택) 설명 + 칸
export function Field({
  label,
  hint,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-base font-semibold">{label}</span>
      {hint && <span className="-mt-1 text-sm text-muted break-keep">{hint}</span>}
      {children}
    </label>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm font-medium text-danger break-keep">
      {children}
    </p>
  );
}

// 뒤로 가기 같은 작은 글자 링크
export function TextLink({ className = "", ...rest }: ComponentProps<typeof Link>) {
  return <Link className={`${buttonClass.text} ${className}`} {...rest} />;
}

export function Loading() {
  return <p className="py-10 text-center text-muted">불러오는 중…</p>;
}
