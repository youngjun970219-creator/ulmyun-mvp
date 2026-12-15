> **한 줄 요약:** 지금 웹은 디자인 값이 `app/globals.css` 한 곳에 모여 있다. 화면 98개 파일 중 하드코딩된 색은 4곳뿐이라, 디자인만 바꾸기 좋은 편이다. 다만 화면 7개는 같은 파일 안에서 DB를 직접 읽는다. 기록 시트 한 파일(1,737줄)에는 화면·시간 계산·폼 상태가 함께 있다. 리뉴얼 위험은 이 두 곳에 몰려 있다. 앱으로 감쌀 때는 웹 하단 탭·웹 푸시·새 창 링크 세 가지가 부딪힌다.

# 14. 지금 프론트엔드 구조 분석 · 인벤토리 · 네이티브/WebView 역할표

- 작성일: 2026-12-15 · 상태: **분석 완료 / 제안은 [제안]** · 근거: 2026-12-15 코드(`app/` `components/` `lib/` 98개 파일, 10,950줄)를 직접 읽음
- 범위: 분석과 설계만 한다. 코드·DB·RLS·마이그레이션·슬라이스 순서는 바꾸지 않는다. S30·S30a 진행 상태는 그대로 둔다
- 최종 구조 (12/15 사용자 결정): **Expo + React Native + WebView + 지금 Next.js + Supabase 하이브리드 앱**
- 함께 보는 문서
  - [15_design-system-plan.md](15_design-system-plan.md): 디자인 시스템 적용 계획
  - [16_renewal-slices.md](16_renewal-slices.md): DS·UI·MOB·NAT 슬라이스
  - [17_mobile-verification.md](17_mobile-verification.md): 모바일 전환 기술 검증 계획
  - [18_regression-checklist.md](18_regression-checklist.md): 기존 기능 회귀 체크리스트

---

## 1. 전체 구조 한눈에

| 층 | 위치 | 내용 |
|---|---|---|
| 화면 (서버 컴포넌트) | `app/**/page.tsx` | 대부분 서버에서 DB를 읽어 HTML을 만든다. `"use client"`는 23개 파일뿐 |
| 화면 (클라이언트 부품) | `app/**/*.tsx` 중 `"use client"` | 누르기·입력·시트·타이머 |
| 서버 액션 | `app/**/actions.ts` 13개 (`"use server"`) | 저장·고치기·지우기. 화면은 액션만 부르고 DB를 직접 쓰지 않는다 |
| 업무 규칙 | `lib/` 27개 | 개월 계산, 상태 4칸, 진료 신호, 편지, 푸시, 날짜 |
| 공용 부품 | `components/ui/index.tsx`, `components/sheet.tsx`, `components/care-signal-card.tsx` | S37에서 만든 기본 부품 |
| 디자인 값 | `app/globals.css` `@theme` | 색 11개, 글꼴 1개, 둥글기 2개, 그림자 1개 |
| 로그인 확인 | `proxy.ts` | 모든 요청 앞에서 Supabase 쿠키를 확인하고 갱신한다. 로그인 없이 여는 주소 5개 |
| 배경 작업 | `app/api/cron/letters/route.ts` | 밤 편지(S30), `CRON_SECRET`으로 막음 |

> 저장은 **서버 액션 → `lib/` → Supabase** 한 길로만 간다. 그래서 디자인을 바꿀 때 액션·`lib/`를 건드리지 않고 화면 파일만 고칠 수 있다. 이것이 리뉴얼에 가장 유리한 점이다.

---

## 2. 전체 페이지 목록 (주소 → 파일 → 슬라이스)

| 주소 | 파일 | 하는 일 | 슬라이스 | 하단 탭 | DB 직접 읽음 |
|---|---|---|---|---|---|
| `/` | `app/(tabs)/page.tsx` (313줄) | 홈: 오늘 머리, 아이 카드, 진료 신호, 준비된 이유식, 피드백 배너 | S14 S35 S40 S43 S29 S30d | O | **O** |
| `/calendar` | `app/(tabs)/calendar/page.tsx` | 준비 중 화면 | S39 (S45~ 예정) | O | X |
| `/hospital` | `app/(tabs)/hospital/page.tsx` | 준비 중 화면 | S39 (S52 예정) | O | X |
| `/household` | `app/(tabs)/household/page.tsx` | 설정: 아이 목록, 초대 링크, 편지 설정, 로그아웃 | S38 S4 S30 | O | **O** |
| `/record` | `app/(tabs)/record/page.tsx` | 기록하기 시트를 한 화면으로 (새로고침·직접 열기) | S41a | O | X (sheet-content가 읽음) |
| `/record` (가로채기) | `app/(tabs)/@sheet/(.)record/page.tsx` | 지금 화면 위에 기록하기 시트 | S41a | O | X |
| `/record/soon` | `app/(tabs)/record/soon/page.tsx` | 준비 중 화면 | S39 S40 | O | X |
| `/growth` | `app/(tabs)/growth/page.tsx` | 준비 중 화면 | S40 (S24 예정) | O | X |
| `/feedback` | `app/feedback/page.tsx` (243줄) | 하루 정리 + AI 편지 | S29 S30 S30d | X | **O** |
| `/foods` | `app/foods/page.tsx` | 준비된 이유식 목록·개수 | S12 S43 | X | **O** |
| `/foods/new` | `app/foods/new/page.tsx` | 만든 이유식 남기기 | S12 | X | X |
| `/ingredients` | `app/ingredients/page.tsx` | 냉장고 재료 | S9 | X | **O** |
| `/children/new` | `app/children/new/page.tsx` | 아이 추가 (3단계) | S3 | X | X |
| `/children/[id]/edit` | `app/children/[id]/edit/page.tsx` | 아이 고치기 | S38 | X | **O** |
| `/children/[id]/photo` | `route.ts` | 아이 사진 내려주기 (권한 확인) | S36 | — | O |
| `/notifications` | `app/notifications/page.tsx` | 알림 켜기·종류별 끄기 | S6 S7 | X | X |
| `/login` | `app/login/page.tsx` | 이메일 숫자 코드 로그인 | S1 | X | X |
| `/start` | `app/start/page.tsx` | 동의·집 만들기 | S2 | X | X |
| `/join/[token]` | `app/join/[token]/page.tsx` | 초대 링크로 들어오기 | S5 | X | **O** |
| `/privacy` | `app/privacy/page.tsx` | 개인정보 안내 | — | X | X |
| `/auth/callback` | `route.ts` | 로그인 돌아오기 | S2 | — | — |
| `/api/cron/letters` | `route.ts` | 밤 편지 만들기 | S30 | — | — |

- 화면 18개(준비 중 4개 포함), 화면 없는 주소 4개
- `(tabs)` 묶음 안의 화면만 하단 탭이 있다. 나머지는 탭 없는 단독 화면이다

---

## 3. 전체 컴포넌트 목록

### 3-1. 공용 부품 (리뉴얼 때 먼저 바꿀 곳)

| 부품 | 파일 | 쓰는 파일 수 | 비고 |
|---|---|---|---|
| `Page` | components/ui | 16 | 가운데 기둥 `max-w-md`, 탭 있으면 아래 `pb-28` |
| `PageTitle` | components/ui | 13 | 제목 `text-[1.75rem]` (임의 값) |
| `Card` | components/ui | 17 | 흰 카드, `rounded-card` `shadow-card` |
| `Notice` | components/ui | 5 | 옅은 안내 상자 |
| `Field` | components/ui | 5 | 이름 + 설명 + 칸 |
| `ErrorText` | components/ui | 9 | 오류 글자 |
| `TextLink` | components/ui | 6 | 작은 글자 링크 |
| `Loading` | components/ui | 14 | "불러오는 중…" |
| `buttonClass` (primary·secondary·small·text) | components/ui | 15 | 버튼 모양 문자열 |
| `inputClass` / `checkClass` | components/ui | 7 / 4 | 입력 칸·체크 |
| `Sheet` | components/sheet.tsx | 5 | 아래에서 올라오는 시트. 끌어서 닫기, Safe Area 아래 여백 |
| `CareSignalCard` | components/care-signal-card.tsx | 3 | 진료 신호 카드(S30d). **하드코딩 색 `bg-[#fdeaea]`** |
| `ChildAvatar` | app/children/child-avatar.tsx | 4 | 아이 사진 동그라미. 크기는 인라인 `style` |
| `SavedToast` | app/saved-toast.tsx | 4 | 저장 알림 띠 |
| `ComingSoon` | app/(tabs)/coming-soon.tsx | 4 | 준비 중 화면 |
| `BottomTabs` | app/bottom-tabs.tsx | 1 (탭 레이아웃) | 웹 하단 탭 5칸. **앱에서는 네이티브 탭과 겹친다** |
| `LogoutButton` | app/logout-button.tsx | 1 | 로그아웃 확인 |

### 3-2. 화면 전용 부품

| 부품 | 파일 (줄 수) | 슬라이스 | 화면·로직 섞임 |
|---|---|---|---|
| `RecordSheet` + 종류별 본문 9개 | app/(tabs)/record/record-sheet.tsx (**1,737**) | S15~S26 S30d S41a S41b S42 | **높음**: 시각 계산(KST), `localStorage` 기억, 타이머, 폼 상태가 한 파일 |
| `RecordSheetContent` | record/sheet-content.tsx (234) | S41a S42 | 중간: 서버에서 아이·약·이유식 읽기 |
| `ChildCard` | app/(tabs)/child-card.tsx (297) | S40 S41b | 중간: 상태 4칸 표시 + 진행 중 타이머 |
| `ChildPicker` | app/(tabs)/child-picker.tsx (160) | S35 S38 | 낮음 |
| `FedButton` | app/(tabs)/fed-button.tsx (70) | S43 S44 | 낮음 |
| `HomeOpened` | app/(tabs)/home-opened.tsx | S14 | 낮음 (열람 기록만) |
| `InviteLink` | household/invite-link.tsx (110) | S4 | 낮음 (`navigator.clipboard`) |
| `LetterSetting` | household/letter-setting.tsx | S30 | 낮음 |
| `ChildForm` | app/children/child-form.tsx (450) | S3 S38 | 중간: 3단계 스테퍼 상태 |
| `PhotoPicker` | app/children/photo-picker.tsx (280) | S36 | 중간: 파일 선택·자르기 |
| `Letter` / `LetterViewed` / `Opened` | app/feedback/*.tsx | S29 S30 | 낮음 |
| `FoodForm` / `CountButtons` | app/foods/** | S12 | 낮음 |
| `IngredientForm` / `QuantityButtons` | app/ingredients/** | S9 | 낮음 |
| `StartForm` / `EmailCodeForm` | app/start, app/email-code-form.tsx | S1 S2 S5 | 낮음 |
| `PushSettings` | app/notifications/push-settings.tsx (277) | S6 S7 | **웹 전용**: Service Worker·`Notification`·기기 판별 |

---

## 4. UI와 업무 로직이 얼마나 붙어 있나

| 정도 | 어디 | 근거 | 리뉴얼 때 |
|---|---|---|---|
| 낮음 (좋음) | 저장 전체 | 모든 저장이 `actions.ts` → `lib/` 한 길. 클라이언트 부품 16개가 액션만 import | 화면만 바꿔도 저장은 그대로 |
| 중간 | 화면 7개가 DB를 직접 읽음 | `/`, `/household`, `/feedback`, `/foods`, `/ingredients`, `/children/[id]/edit`, `/join/[token]`의 `page.tsx`가 `createClient()`·`.from()`을 부름 | 화면 마크업을 바꿀 때 조회 코드도 같은 파일에서 움직인다. **조회만 `lib/`로 빼면 안전하다** [제안] |
| 높음 | 기록 시트 | `record-sheet.tsx` 1,737줄에 KST 시간 계산(1545줄~), 마지막 선택 기억(`localStorage`, 328줄~), 진행 중 타이머(1442줄~), 시간 휠(1581줄~), 종류별 폼 9개가 함께 있다 | 리뉴얼 전 **표시와 로직을 나눠야** 하는 1순위 [제안] |
| 높음 | 홈 | `page.tsx` 313줄이 조회 + 머리 + 아이 패널 + 준비된 이유식 카드 + 배너를 모두 그린다 | 조회를 `lib/`로 빼고 카드별로 파일을 나누면 안전 [제안] |

---

## 5. 하드코딩된 디자인 값

전체 98개 파일을 찾았다. **디자인 값은 거의 다 `@theme` 이름(`bg-cream`, `text-ink`, `bg-coral` 등)으로 쓴다.**

| 종류 | 위치 | 값 | 처리 [제안] |
|---|---|---|---|
| 색 | components/care-signal-card.tsx:16 | `bg-[#fdeaea]` | 토큰 `--color-danger-soft`로 |
| 그림자 색 | app/bottom-tabs.tsx:53 | `shadow-[0_6px_16px_rgb(238_111_87/0.35)]` | 토큰 `--shadow-fab`로 |
| 테마 색 | app/layout.tsx:22, app/manifest.ts:12~13 | `#faf6f1` (3곳) | 토큰 값을 읽어 쓰기 (앱 상태바 색과 같이) |
| 글자 크기 | components/ui `PageTitle` 등 2곳 | `text-[1.75rem]` | 글자 토큰 `title`로 |
| 둥글기 | components/sheet.tsx | `rounded-t-[1.75rem]` | 토큰 `--radius-sheet`로 |
| 자간 | 1곳 | `tracking-[0.3em]` | 그대로 두거나 토큰으로 |
| 높이 | components/sheet.tsx | `max-h-[85vh]` | 그대로 (레이아웃 값) |
| Safe Area | bottom-tabs·sheet | `env(safe-area-inset-bottom)` 2곳 | **앱에서는 네이티브가 맡는다** (6장) |
| 인라인 style | child-avatar.tsx 2곳, sheet.tsx 1곳 | 크기·끌기 위치 | 그대로 (값이 바뀌는 것) |
| 기본 팔레트 | `text-white` 8곳 | 코랄 위 흰 글자 | 토큰 `--color-on-coral`로 [제안] |

**글자 크기 사용 분포:** `text-sm` 80 · `text-base` 43 · `text-lg` 41 · `text-xs` 11 · `text-xl` 2 · `text-2xl` 2. 크기에 뜻 이름(제목·본문·보조)이 없어서, 새 디자인이 "본문 16px"처럼 오면 80곳을 하나씩 고쳐야 한다. → [15 문서](15_design-system-plan.md) 2장

---

## 6. 중복된 부분

| 반복 | 횟수 | 위치 예 | 처리 [제안] |
|---|---|---|---|
| 아래 고정 버튼 줄 `sticky bottom-0 -mx-5 -mb-6 … bg-cream` | **7** | 기록 시트 본문들 | 부품 `StickyActions` |
| 섹션 머리 `flex items-center gap-1.5 text-lg font-semibold` | 6 | 기록 시트·홈 | 부품 `SectionTitle` |
| 44px 동그라미 아이콘 버튼 `size-11 rounded-full border …` | 4 (+점선 2) | 아이 선택·사진 | 부품 `IconButton` |
| 옅은 칩 버튼 `min-h-12 rounded-field bg-soft …` | 3 | 기록 시트 | `buttonClass.chip` |
| 칸 묶음 상자 `rounded-field border border-line bg-card p-4` | 3 | 기록 시트 | `Card` 변형 `inset` |
| 목록 줄 구분 `border-t border-line first:border-t-0` | 3 | 설정·목록 | 부품 `ListRow` |
| 보조 글자 `text-sm leading-relaxed text-muted break-keep` 류 | 10+ | 곳곳 | 글자 토큰 `caption` |
| 시각 계산 | 2 | `lib/korea-date.ts`와 `record-sheet.tsx` 1545줄 `KST_MS` | 하나로 합치기 (로직 정리, 화면 영향 없음) |
| 토스트 위치 `pointer-events-none fixed inset-x-0 bottom-24 …` | 2 | saved-toast 등 | `SavedToast` 하나로 |

> 같은 모양을 각 화면에 문자열로 복사해 둔 곳이 많다. 리뉴얼 전에 부품으로 묶으면 새 디자인을 **한 곳에서** 바꿀 수 있다. 이때 보이는 모양은 바꾸지 않는다.

---

## 7. 지금 디자인 토큰 구조

```
app/globals.css  @theme (Tailwind v4)
├─ 색 11: cream card line soft ink muted faint coral coral-dark coral-soft danger
├─ 글꼴 1: --font-sans = Pretendard 가변 (app/fonts, OFL)
├─ 둥글기 2: --radius-card 20px, --radius-field 14px
└─ 그림자 1: --shadow-card
```

- 좋은 점: 한 곳에서만 정하고 화면은 이름으로 쓴다(S37 규칙). 밝은 화면만 쓴다
- 비어 있는 것
  - 뜻 이름 없는 글자 크기
  - 간격 단계 (`gap-5` `px-5`를 직접 씀)
  - 상태 색 (진료 신호 옅은 빨강, 성공)
  - 앱(React Native)이 읽을 수 있는 형태
  - 다크 모드 (지금 쓰지 않음, 규칙상 밝은 화면만)

---

## 8. 라우팅과 내비게이션 구조

| 항목 | 지금 | 앱으로 감쌀 때 |
|---|---|---|
| 탭 묶음 | `app/(tabs)/layout.tsx`가 `BottomTabs`(웹)를 화면 아래에 고정 | 네이티브 탭 바가 대신한다. **웹 탭을 앱에서만 숨겨야 한다** |
| 가운데 + | `/record`로 이동 → `@sheet/(.)record` 가로채기로 지금 화면 위에 시트 | 네이티브 + 버튼이 WebView에 "시트 열기"를 보낸다. 같은 가로채기를 쓰려면 **WebView 안에서 화면을 다시 불러오지 않고 이동**해야 한다 ([17](17_mobile-verification.md) V4) |
| 화면 이동 | `<Link>` 대부분, 서버 `redirect()` 70곳, `router.replace` 2곳, `router.back` 1곳, `revalidatePath` 9곳 | 서버 redirect는 WebView 안에서 그대로 돈다. 네이티브 스택으로 옮길 주소를 정해야 한다 |
| 뒤로 가기 | 브라우저 뒤로 가기, `TextLink`의 "‹ 돌아가기" | 아이폰 가장자리 밀기, 안드로이드 뒤로 버튼과 웹 기록이 부딪힐 수 있다 |
| 돌아갈 곳 | `lib/return-to.ts` (`?from=settings`) | 그대로 쓸 수 있다 |
| 로그인 | `proxy.ts`가 쿠키 확인, 없으면 `/login`으로 | WebView 안에서 같은 쿠키로 돈다. 쿠키가 사라지는 문제가 있다는 보고가 있어 시험한다 ([17](17_mobile-verification.md) V2·V3) |

---

## 9. 웹에서만 되는 기능 (앱에서 부딪히는 곳)

| 기능 | 파일 | 앱(WKWebView)에서 | 처리 |
|---|---|---|---|
| 웹 푸시 (Service Worker, `Notification`) | push-settings.tsx, public/sw.js, lib/push.ts | **아이폰 앱 WebView에서는 웹 푸시가 안 된다.** Apple 엔지니어 답변, [포럼](https://developer.apple.com/forums/thread/760767) | 앱은 네이티브 푸시(APNs·FCM). `notifyHousehold()`가 두 길로 보내게 고친다. **새 표(기기 토큰)가 필요해 DB 변경** → NAT 슬라이스, 사용자 확인 뒤 |
| 홈 화면에 추가 안내 | manifest.ts, layout.tsx `appleWebApp` | 앱에서는 필요 없음 | 앱에서는 안내를 숨긴다 |
| 새 창 링크 `target="_blank"` | feedback/letter.tsx, start-form.tsx, care-signal-card.tsx (출처 원문 링크) | WebView에서 새 창이 안 열릴 수 있다 | 외부 주소는 시스템 브라우저로 연다 (브리지) |
| 사진 고르기 `type="file"` | photo-picker.tsx | 열리지만 카메라·사진 권한 문구가 앱 설정에 있어야 한다 | Expo 설정에 권한 문구 |
| 복사 `navigator.clipboard` | invite-link.tsx | 대체로 된다 [확인 필요] | 시험 |
| 마지막 선택 기억 `localStorage` | record-sheet.tsx | 앱을 지웠다 켜도 대체로 남는다 [확인 필요] | 시험 |

---

## 10. 네이티브와 WebView 역할표 (12/15 사용자 결정 + [제안] 세부)

| 영역 | 맡는 쪽 | 지금 웹 파일 | 앱에서 웹은 | 연결 방법 [제안] |
|---|---|---|---|---|
| 하단 탭 (홈·캘린더·+기록·병원·설정) | **네이티브** | app/bottom-tabs.tsx | 숨김 (브라우저에서는 그대로) | 탭을 누르면 해당 주소를 연다 |
| 가운데 + 기록 | **네이티브 버튼** → WebView 시트 | bottom-tabs, @sheet | 시트는 웹 그대로 | `openRecordSheet(childId?)` 메시지 |
| 상단 내비게이션 (제목·뒤로) | **네이티브** | 각 화면 `PageTitle`, `TextLink ‹` | 앱에서는 웹 제목·돌아가기 줄을 숨길지 정한다 [확인 필요] | 웹이 `setTitle`을 보낸다 |
| 화면 전환·뒤로가기 제스처 | **네이티브** | `<Link>`, redirect | 이동은 웹에서 일어난다 | 어떤 주소를 새 네이티브 화면으로 띄울지 표로 정한다 (17 V5·V6) |
| Safe Area (노치·홈 막대) | **네이티브** | `env(safe-area-inset-bottom)` 2곳, `pb-28` | 앱에서는 탭 여백을 없앤다 | `<html data-shell="app">`일 때만 바꾼다 |
| 위젯 (아이폰 먼저) | **네이티브** | 없음 (S27 버튼 고르기는 웹) | — | 위젯 전용 열쇠로 서버 API 호출 (S28) |
| 실시간 활동 (진행 중 수유·수면 타이머) | **네이티브** | child-card 진행 중 배지 | — | 시작·끝 기록 때 서버가 알림. **지난 시간만, 예측 없음 (Q33)** |
| 푸시 알림 | **네이티브** | lib/push.ts `notifyHousehold()` | 웹 푸시 설정 화면은 앱에서 "앱 알림 설정"으로 | 기기 토큰 등록 메시지 |
| 시작 화면·로딩 | **네이티브** (스플래시) | `Loading` | 첫 화면이 그려지면 스플래시를 닫는다 | `pageReady` 메시지 |
| 홈·기록·이유식·재료 | **WebView** | app/(tabs), foods, ingredients | 그대로 | — |
| 설정·아이 정보·초대 | **WebView** | household, children, join | 그대로 | 초대 링크는 앱이 열리게 (유니버설 링크) [확인 필요] |
| 하루 정리·AI 편지 | **WebView** | feedback | 그대로 | — |
| 로그인 (이메일 숫자 코드) | **WebView** | login, email-code-form | 그대로 (쿠키 로그인) | 앱 쪽 별도 로그인 없음 |
| 알림 설정 화면 | **WebView 화면 + 네이티브 권한** | notifications | 앱에서는 웹 푸시 대신 네이티브 권한 요청 | `requestPushPermission` 메시지 |

---

## 11. 디자인 리뉴얼 준비 판정

| 질문 | 판정 | 근거 |
|---|---|---|
| UI만 바꿀 수 있는 구조인가 | **대부분 예** | 저장이 액션·`lib/`로 나뉘어 있고, 색·둥글기가 토큰이다 |
| 어디가 막히나 | 기록 시트, 홈, DB를 직접 읽는 화면 7개 | 4장 |
| 먼저 빼야 할 로직 | ① 기록 시트의 시각 계산·기억·타이머 ② 홈·설정·피드백의 조회 | 화면 변경과 섞이면 회귀 위험이 크다 |
| 토큰이 충분한가 | 색은 충분, 글자·간격·상태 색은 부족 | 5·7장 |
| 앱과 디자인을 나눠 쓸 수 있나 | 지금은 CSS에만 있어 네이티브가 못 읽는다 | 15 문서 3장 |

---

## 12. 코드 변경이 필요한 항목 (따로 분류)

> 이 문서는 아무것도 바꾸지 않는다. 아래는 구현 방이 할 일 후보다. **화면 모양은 바꾸지 않는 것**(리뉴얼 준비)과 **새 디자인을 입히는 것**(리뉴얼)을 나눴다.

| # | 항목 | 종류 | 화면 변화 | DB 변경 | 슬라이스 |
|---|---|---|---|---|---|
| C1 | 토큰 원본 파일 만들고 `globals.css`·RN이 같은 값을 읽게 | 디자인 구조 | 없음 | 없음 | DS1 |
| C2 | 하드코딩 값 4곳 토큰으로 | 디자인 구조 | 없음 | 없음 | DS2 |
| C3 | 글자 뜻 토큰(제목·본문·보조) | 디자인 구조 | 없음 | 없음 | DS3 |
| C4 | 반복 모양 부품으로 묶기 (StickyActions 등 6종) | 부품 정리 | 없음 | 없음 | DS4 |
| C5 | 기록 시트 로직 빼기 (시각·기억·타이머 → `lib/`·훅) | 로직 분리 | 없음 | 없음 | DS5 |
| C6 | 홈 등 7개 화면 조회를 `lib/`로 | 로직 분리 | 없음 | 없음 | DS6 |
| C7 | 앱 모드 표시(`data-shell="app"`)와 웹 탭·Safe Area 숨김 | 앱 준비 | 브라우저 없음 / 앱만 | 없음 | MOB2 |
| C8 | 새 Expo 프로젝트 (`mobile/` 폴더) | 새 프로젝트 | — | 없음 | MOB1 |
| C9 | 네이티브 푸시 + `notifyHousehold()` 두 길 | 기능 | — | **있음 (기기 토큰 표)** | NAT1·NAT2 |
| C10 | 위젯 전용 열쇠 API | 기능 | — | **있음 (열쇠 표, S27 `widget_buttons`)** | NAT3 |
| C11 | 새 디자인 입히기 (화면별) | 리뉴얼 | **있음** | 없음 | UI1~UI14 |

- DB 변경이 있는 C9·C10은 이번 작업 범위(분석·설계) 밖이다. 사용자가 슬라이스를 승인한 뒤 구현 방이 마이그레이션으로 만든다
