"use client";

import Link from "next/link";
import { type ReactNode } from "react";
import {
  Droplets,
  Milk,
  Moon,
  Pill,
  Ruler,
  type LucideIcon,
} from "lucide-react";
import { PhotoBox } from "@/app/children/photo-picker";
import type { ChildStatus, FeedStatus } from "@/lib/child-status";
import { MILK_KINDS } from "@/lib/milk-kinds";
import { useNow } from "@/lib/use-now";
import { agoText, durationText, elapsedText, sinceText } from "@/lib/elapsed";
import { pastDayWord } from "@/lib/korea-date";

// 홈 아이 카드 (S40, docs/11 3-2). 넘겨받는 사람이 묻지 않고 본다 (지킬 것 1)
// - 기록에 있는 사실만 쓴다. 기록이 없으면 "아직 없어요", 잠 기록이 없으면 배지를 숨긴다 (C10)
// - 지난 시간만 보여 준다. "다음 ~", 경고 색 없음 (지킬 것 3)
// - 오늘 기록이 없는 칸은 "오늘 아직 없어요", 마지막 기록은 작게 "마지막: 어제 16:03 (21시간 전)" (S75)
// - 지난 시간은 1분마다 화면에서 다시 센다(서버를 다시 부르지 않음)

const FEED_LABEL: Record<string, string> = {
  breast: "모유",
  formula: "분유",
  puree: "이유식",
  meal: "밥",
  snack: "간식",
};
const DIAPER_LABEL = { pee: "소변", poo: "대변", both: "소변·대변" } as const;

// 기록 버튼: 수유 · 잠(S22) · 기저귀(S20) · 성장(S24)은 이 아이로 기록하기 시트를 그 칸으로 연다.
// 기저귀 · 성장은 건강 정보에 동의한 사람에게만 보인다(Q14)
const RECORD_BUTTONS: {
  label: string;
  href: (childId: string) => string;
  icon: LucideIcon;
  health?: true;
}[] = [
  { label: "수유", href: (id) => `/record?child=${id}`, icon: Milk },
  { label: "잠", href: (id) => `/record?child=${id}&kind=sleep`, icon: Moon },
  { label: "기저귀", href: (id) => `/record?child=${id}&kind=diaper`, icon: Droplets, health: true },
  { label: "성장", href: (id) => `/record?child=${id}&kind=growth`, icon: Ruler, health: true },
];

export function ChildCard({
  childId,
  nickname,
  photoUrl,
  ageLine,
  allergies,
  eatsPrompt,
  drinksMilk,
  status,
  statusFailed,
  serverNow,
  healthConsent,
}: {
  /** 건강 정보에 동의했는지 (S20): 아니면 [기저귀] 버튼을 숨긴다 */
  healthConsent: boolean;
  childId: string;
  nickname: string;
  photoUrl: string | null;
  /** "D+576 · 18개월" */
  ageLine: string;
  allergies: string | null;
  /** 지금 먹는 것이 비어 있으면 묻는 안내(Q25) */
  eatsPrompt: ReactNode;
  /** 모유 · 분유를 먹는 아이인지(지금 먹는 것). 아직 안 골랐으면 먹는 것으로 본다 [가정] */
  drinksMilk: boolean;
  status: ChildStatus;
  /** 기록을 읽지 못했으면 "아직 없어요" 대신 "불러오지 못했어요" (S71) */
  statusFailed: boolean;
  serverNow: number;
}) {
  const now = useNow(serverNow);
  const { feed, milk, diaper, sleep, medicine } = status;
  // 먹는 중에 간식을 남겨도 "수유 중" 배지가 사라지지 않게 마지막 수유로 본다 (S71)
  const milkRunning = milk && !milk.endedAt;
  const lastIsMilk = feed && MILK_KINDS.includes(feed.kind);
  // 마지막 먹이기가 이유식 · 밥 · 간식이면 마지막 수유를 따로 한 줄로 (S71)
  // "지금 먹는 것"에 모유 · 분유가 없어도 24시간 안에 수유했으면 보인다. 젖을 뗀 아이의 옛 수유만 숨긴다 [가정]
  const milkRecent = milk && now - new Date(milk.startedAt).getTime() < 24 * 60 * 60_000;
  const milkLine = feed && !lastIsMilk && (drinksMilk || milkRunning || milkRecent) ? milk : null;

  // 지난 날의 기록인지 (S75). 진행 중인 수유 · 잠은 어제 시작했어도 지금 일이다. 끝난 것은 끝난 시각으로 본다
  const feedPast =
    feed && !(lastIsMilk && !feed.endedAt) ? lastLine(feed.endedAt ?? feed.startedAt, now) : null;
  const diaperPast = diaper ? lastLine(diaper.at, now) : null;
  const sleepPast = sleep?.endedAt ? lastLine(sleep.endedAt, now) : null;
  const medicinePast = medicine ? lastLine(medicine.at, now) : null;
  const milkDay = milkLine?.endedAt ? pastDayWord(milkLine.endedAt, now) : null;

  // 상태 배지: 진행 중인 잠 → 진행 중인 수유 → 오늘 깬 잠. 그 밖에는 숨긴다
  const badge =
    sleep && !sleep.endedAt
      ? `자는 중 · ${sinceText(sleep.startedAt, now)}`
      : milkRunning
        ? `수유 중 · ${sinceText(milk.startedAt, now)}`
        : sleep?.endedAt && !sleepPast
          ? `깬 지 ${elapsedText(sleep.endedAt, now)}`
          : null;

  return (
    <section className="flex flex-col gap-4 rounded-card bg-card p-5 shadow-card">
      {/* 맨 윗줄: 사진 · 별명 · D+ · 개월, 오른쪽 위 상태 배지 (아이 바꾸기는 날짜 위, 12/13) */}
      <div className="flex items-start gap-3">
        <PhotoBox
          childId={childId}
          nickname={nickname}
          photoUrl={photoUrl}
          variant="avatar"
        />
        <div className="flex min-w-0 flex-1 flex-col pt-1">
          <h2 className="truncate text-xl font-bold">{nickname}</h2>
          <p className="text-sm font-medium text-muted">{ageLine}</p>
        </div>
        {/* 진행 중인 수유 배지를 누르면 기록 시트에서 [끝](누구나, S71) · [쪽 바꾸기](시작한 사람만) (S16, F3) */}
        {badge &&
          (milkRunning || (sleep && !sleep.endedAt) ? (
            <Link
              href={
                sleep && !sleep.endedAt
                  ? `/record?child=${childId}&kind=sleep`
                  : `/record?child=${childId}`
              }
              className="mt-1 shrink-0 rounded-full bg-coral-soft px-3 py-1 text-xs font-bold text-coral-dark active:bg-line"
            >
              {badge}
            </Link>
          ) : (
            <span className="mt-1 shrink-0 rounded-full bg-coral-soft px-3 py-1 text-xs font-bold text-coral-dark">
              {badge}
            </span>
          ))}
      </div>

      {allergies && (
        <p className="-mt-1 text-sm text-muted break-keep">
          알레르기: {allergies}
        </p>
      )}

      {/* 상태 4칸 (2×2): 큰 글씨는 지난 시간, 작은 글씨는 내용 */}
      <ul className="grid grid-cols-2 gap-2">
        <StatusCell
          icon={Milk}
          label="먹이기"
          href={`/record?child=${childId}`}
          big={
            feed
              ? feedAgo(feed, now)
              : null
          }
          small={feed ? (feedPast ? feedWhat(feed) : feedText(feed)) : null}
          past={feedPast}
          failed={statusFailed}
        />
        <StatusCell
          icon={Droplets}
          label="기저귀"
          big={diaper ? agoText(diaper.at, now) : null}
          small={
            diaper
              ? `${diaper.type ? DIAPER_LABEL[diaper.type] : "기저귀"}${diaper.by ? ` · ${diaper.by}` : ""}`
              : null
          }
          past={diaperPast}
          failed={statusFailed}
        />
        <StatusCell
          icon={Moon}
          label="잠"
          href={`/record?child=${childId}&kind=sleep`}
          big={
            sleep
              ? sleep.endedAt
                ? `깬 지 ${elapsedText(sleep.endedAt, now)}`
                : sinceText(sleep.startedAt, now)
              : null
          }
          small={
            // 끝난 잠: "13:10~14:30 · 오늘 2시간 10분" / 자는 중: "시작: 엄마" (S22). 다음 잠 예측은 쓰지 않는다
            sleep
              ? sleep.endedAt
                ? `${koreaTime(sleep.startedAt)}~${koreaTime(sleep.endedAt)}${sleepPast || !sleep.todayMinutes ? "" : ` · 오늘 ${durationText(sleep.todayMinutes)}`}`
                : `시작: ${sleep.by ?? "구성원"}`
              : null
          }
          past={sleepPast}
          failed={statusFailed}
        />
        <StatusCell
          icon={Pill}
          label="약"
          // 약 칸을 누르면 약 시트 (S23). 건강 정보에 동의한 사람만 남길 수 있어 그때만 잇는다
          href={healthConsent ? `/record?child=${childId}&kind=medicine` : undefined}
          big={medicine ? agoText(medicine.at, now) : null}
          small={medicine ? (medicine.name ?? "약") : null}
          past={medicinePast}
          failed={statusFailed}
        />
      </ul>

      {milkLine && (
        <Link
          href={`/record?child=${childId}`}
          className="-mt-2 flex min-h-12 flex-col justify-center gap-0.5 rounded-field border border-line px-3 py-2 active:bg-soft"
        >
          <span className="flex items-baseline justify-between gap-2">
            <span className="shrink-0 text-sm font-semibold text-muted">마지막 수유</span>
            <span className="font-bold">{feedAgo(milkLine, now)}</span>
          </span>
          <span className="text-xs break-keep text-muted">{milkDay && `${milkDay} `}{feedText(milkLine)}</span>
        </Link>
      )}

      {/* 기록 버튼 4개 */}
      <ul className={`grid gap-2 ${healthConsent ? "grid-cols-4" : "grid-cols-3"}`}>
        {RECORD_BUTTONS.filter((b) => healthConsent || !b.health).map(({ label, href, icon: Icon }) => (
          <li key={label}>
            <Link
              href={href(childId)}
              className="flex min-h-18 flex-col items-center justify-center gap-1 rounded-field bg-soft text-sm font-semibold text-ink active:bg-line"
            >
              <Icon aria-hidden size={24} className="text-coral" />
              {label}
            </Link>
          </li>
        ))}
      </ul>

      {eatsPrompt}
    </section>
  );
}

// 먹이기 큰 글씨: 진행 중 "12분째" / 끝난 수유 "끝난 지 20분" / 이유식 · 밥 · 간식 "20분 전"
function feedAgo(feed: FeedStatus, now: number) {
  if (feed.endedAt) return `끝난 지 ${elapsedText(feed.endedAt, now)}`;
  return MILK_KINDS.includes(feed.kind)
    ? sinceText(feed.startedAt, now)
    : agoText(feed.startedAt, now);
}

// 지난 날의 마지막 기록: "어제 16:03" · "21시간 전". 그보다 전이면 날짜만 "12월 15일". 오늘 것이면 null (S75)
type PastLine = { when: string; ago: string };
function lastLine(iso: string, now: number): PastLine | null {
  const day = pastDayWord(iso, now);
  return day ? { when: day === "어제" ? `${day} ${koreaTime(iso)}` : day, ago: agoText(iso, now) } : null;
}

const SIDE_WORD = { left: "왼쪽", right: "오른쪽" } as const;

// 한국 시간 "14:00"
function koreaTime(iso: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

// 먹이기 작은 글씨: "분유 160ml · 아빠 · 오늘 3회 480ml" / 이유식·밥·간식은 메뉴 이름. 남긴 사람은 S14
// 모유(S16): 진행 중 "모유 수유 중 · 왼쪽 · 엄마", 끝 "14:00~14:20 모유 수유(왼쪽→오른쪽) · 엄마"
// 분유(S17): 진행 중 "분유 중 · 아빠", 끝 "15:10~15:25 분유 120ml · 아빠"
// [다 먹었어요](S41b): ml을 비우면 "분유 · 양 안 적음"(0ml로 보이지 않게), 모유 양쪽은 "모유 수유(양쪽)"
function feedText(feed: FeedStatus) {
  if (feed.kind === "formula") {
    const by = feed.by ? ` · ${feed.by}` : "";
    if (!feed.endedAt) return `분유 중${by}`;
    return `${koreaTime(feed.startedAt)}~${koreaTime(feed.endedAt)} 분유${
      feed.ml ? ` ${feed.ml}ml` : " · 양 안 적음"
    }${by}`;
  }
  if (feed.kind === "breast") {
    const sides = feed.sides.map((s) => SIDE_WORD[s]);
    const by = feed.by ? ` · ${feed.by}` : "";
    if (!feed.endedAt) {
      return `모유 수유 중${sides.length ? ` · ${sides[sides.length - 1]}` : ""}${by}`;
    }
    return `${koreaTime(feed.startedAt)}~${koreaTime(feed.endedAt)} 모유 수유${
      feed.both ? "(양쪽)" : sides.length ? `(${sides.join("→")})` : ""
    }${by}`;
  }
  const name = feed.menu ?? FEED_LABEL[feed.kind];
  const today = feed.todayCount
    ? ` · 오늘 ${feed.todayCount}회${feed.todayMl ? ` ${feed.todayMl}ml` : ""}`
    : "";
  const by = feed.by ? ` · ${feed.by}` : "";
  return `${name}${by}${today}`;
}

// 지난 날의 먹이기: 시각은 윗줄에 있으니 내용만. "오트밀 · 엄마" / "분유 120ml · 아빠" (S75)
function feedWhat(feed: FeedStatus) {
  const by = feed.by ? ` · ${feed.by}` : "";
  const name = MILK_KINDS.includes(feed.kind) ? FEED_LABEL[feed.kind] : (feed.menu ?? FEED_LABEL[feed.kind]);
  return `${name}${feed.kind === "formula" && feed.ml ? ` ${feed.ml}ml` : ""}${by}`;
}

// href가 있으면 칸을 눌러 그 종류의 기록하기 시트를 연다 (S41a: 먹이기. 기저귀·잠·약은 그 종류를 만드는 슬라이스에서)
function StatusCell({
  icon: Icon,
  label,
  big,
  small,
  past = null,
  href,
  failed,
}: {
  icon: LucideIcon;
  label: string;
  big: string | null;
  small: string | null;
  /** 마지막 기록이 지난 날 것이면: 큰 글씨 대신 "오늘 아직 없어요" 아래에 작게 (S75) */
  past?: PastLine | null;
  href?: string;
  /** 읽지 못한 칸은 "아직 없어요"가 아니다 (S71) */
  failed: boolean;
}) {
  const body = (
    <>
      <span className="flex items-center gap-1.5 text-sm font-semibold text-muted">
        <Icon aria-hidden size={16} />
        {label}
      </span>
      {past ? (
        <>
          <span className="text-base leading-tight font-semibold break-keep text-faint">오늘 아직 없어요</span>
          <span className="text-xs break-keep text-muted">
            <span className="inline-block">마지막: {past.when}</span>{" "}
            <span className="inline-block">({past.ago})</span>
            {small && <span className="line-clamp-1">{small}</span>}
          </span>
        </>
      ) : big ? (
        <>
          <span className="text-lg leading-tight font-bold">{big}</span>
          {small && (
            <span className="line-clamp-2 text-xs break-keep text-muted">{small}</span>
          )}
        </>
      ) : (
        <span className="text-base font-semibold break-keep text-faint">
          {failed ? "불러오지 못했어요" : "아직 없어요"}
        </span>
      )}
    </>
  );
  const box = "flex min-h-24 flex-col gap-1 rounded-field border border-line px-3 py-3";
  return (
    <li className={href ? "flex" : box}>
      {href ? (
        <Link href={href} className={`${box} w-full min-w-0 active:bg-soft`}>
          {body}
        </Link>
      ) : (
        body
      )}
    </li>
  );
}
