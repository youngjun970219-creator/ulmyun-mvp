> **한 줄 요약:** 디자인 리뉴얼과 앱 전환을 S 슬라이스와 따로 세는 네 묶음(DS 디자인 시스템 · UI 화면 · MOB 앱 기반 · NAT 네이티브 기능)으로 나눴다. 슬라이스마다 어떤 S 기능과 이어지는지 적었다. 기존 S 순서와 S30·S30a 진행 상태는 바꾸지 않는다.

# 16. 디자인 리뉴얼 · 앱 전환 슬라이스 목록

- 작성일: 2026-12-15 · 상태: **[제안]** (사용자 승인 전. 승인되면 slices.md에 연결 줄만 더한다)
- 근거: [14](14_frontend-architecture.md) 코드 분석, [15](15_design-system-plan.md) 디자인 시스템, [17](17_mobile-verification.md) 기술 검증
- 규칙
  - 슬라이스 하나는 2시간 안에 끝나는 크기. 커밋 하나 + 표식 `slice/DS1`처럼 (12/13 규칙과 같은 방식)
  - 시작 전·끝낼 때 [12_slice-checklist.md](12_slice-checklist.md)를 따르고, 끝낼 때 [18 회귀 체크리스트](18_regression-checklist.md)의 해당 줄을 돈다
  - **DS·MOB은 화면 모양을 바꾸지 않는다.** UI만 새 디자인을 입힌다
  - DB가 바뀌는 슬라이스(NAT1·NAT3)는 사용자 확인 뒤에만 만든다
  - S30(구현 방 진행 중)이 끝나기 전에는 S30 파일(`app/feedback/*`, `lib/daily-letter.ts`, `lib/letter-batch.ts`, `household/letter-setting.tsx`)을 건드리는 슬라이스를 시작하지 않는다

---

## 한눈에 보기

| # | 슬라이스 | 묶음 | 화면 변화 | DB | 이어지는 S | 먼저 끝낼 것 |
|---|---|---|---|---|---|---|
| DS1 | 토큰 원본 파일과 생성 스크립트, `app/tokens.css` | DS | 없음 | 없음 | S37 | — |
| DS2 | 하드코딩 값 4곳을 토큰으로 | DS | 없음 | 없음 | S30d S39 S37 | DS1 |
| DS3 | 글자·간격·누르기 크기 뜻 토큰 | DS | 없음 | 없음 | S37 | DS1 |
| DS4 | 반복 모양 부품 6종(StickyActions·SectionTitle·ListRow·IconButton·Toast·Card inset) | DS | 없음 | 없음 | S41a S38 S36 | DS3 |
| DS5 | 기록 시트 로직 빼기(시각·기억·타이머) | DS | 없음 | 없음 | S15~S25 S41a S41b S42 | — |
| DS6 | 화면 7개 조회를 `lib/`로 | DS | 없음 | 없음 | S14 S38 S29 S12 S9 S5 | S30 끝 (`/feedback`) |
| DS7 | 새 디자인 값 넣기(사용자 시안) | DS | **있음 (전체 색·글자)** | 없음 | S37 | DS1~DS3, 시안 |
| UI1 | 웹 하단 탭 | UI | 있음 | 없음 | S39 | DS7 |
| UI2 | 홈 머리·아이 선택 | UI | 있음 | 없음 | S35 S38 | DS7 |
| UI3 | 홈 아이 카드(상태 4칸·배지·기록 버튼) | UI | 있음 | 없음 | S40 S14 S41b | DS7 DS4 |
| UI4 | 홈 준비된 이유식 카드·진료 신호 카드 | UI | 있음 | 없음 | S43 S12 S30d | DS7 |
| UI5 | 기록 시트 틀·종류 칩·시각 칩·같은 기록 알림 | UI | 있음 | 없음 | S41a S42 | DS5 DS7 |
| UI6 | 기록 시트 먹이기 본문 | UI | 있음 | 없음 | S15 S16 S17 S41b | UI5 |
| UI7 | 기록 시트 수면·기저귀·투약·활동·체온·노트 본문 | UI | 있음 | 없음 | S20 S22 S23 S25 S24 | UI5 |
| UI8 | 설정·초대 링크 | UI | 있음 | 없음 | S38 S4 | DS7 |
| UI9 | 아이 추가·고치기·사진 | UI | 있음 | 없음 | S3 S36 S38 | DS7 |
| UI10 | 하루 정리·AI 편지 | UI | 있음 | 없음 | S29 S30 S30d | **S30 끝** |
| UI11 | 이유식·재료 목록과 입력 | UI | 있음 | 없음 | S12 S9 S9a~S9e S10a S10b S43 | DS7 |
| UI12 | 로그인·집 만들기·초대로 들어오기 | UI | 있음 | 없음 | S1 S2 S5 | DS7 |
| UI13 | 알림 설정 | UI | 있음 | 없음 | S6 S7 | DS7 |
| UI14 | 준비 중 화면 4개 | UI | 있음 | 없음 | S39 S40 | DS7 |
| MOB0 | 기술 확인: Expo 개발 빌드 + WebView로 실제 사이트 열기·로그인 유지 | MOB | — | 없음 | S1 | — |
| MOB1 | Expo 프로젝트 만들기(`mobile/`), 앱 이름·아이콘·스플래시 | MOB | — | 없음 | S6 (아이콘) | MOB0 통과 |
| MOB2 | 앱 모드 표시 + 웹 하단 탭·탭 여백 숨김 | MOB | 앱에서만 | 없음 | S39 S37 | MOB1 |
| MOB3 | 네이티브 하단 탭 5칸 + 가운데 + 로 시트 열기 | MOB | 앱에서만 | 없음 | S39 S41a | MOB2 |
| MOB4 | 네이티브 상단 헤더·화면 쌓기·뒤로가기 제스처·안드로이드 뒤로 | MOB | 앱에서만 | 없음 | S38 (`return-to`) | MOB3 |
| MOB5 | Safe Area·스플래시·흰 화면 막기·당겨서 새로고침 | MOB | 앱에서만 | 없음 | S37 | MOB3 |
| MOB6 | 브리지 v1(메시지 6종)과 외부 링크·사진 권한 | MOB | 앱에서만 | 없음 | S36 S30d | MOB3 |
| MOB7 | 오프라인·오류 화면, 앱 버전 표시 | MOB | 앱에서만 | 없음 | — | MOB5 |
| NAT1 | 네이티브 푸시 기기 등록 (**기기 토큰 표**) | NAT | 앱에서만 | **있음** | S6 S7 | MOB6, 사용자 확인 |
| NAT2 | `notifyHousehold()`가 웹 푸시·앱 푸시 둘 다 보내기 | NAT | — | 없음 | S6 S12 S15~S25 | NAT1 |
| NAT3 | 위젯 전용 열쇠 발급·끄기·기록 API (**열쇠 표**) + S27 버튼 고르기 | NAT | 설정에 한 줄 | **있음** | S27 S28 | MOB6, 사용자 확인 |
| NAT4 | 아이폰 위젯 보기 (마지막 기록·준비된 이유식) | NAT | 위젯 | 없음 | S28 S14 | NAT3 |
| NAT5 | 아이폰 위젯 버튼 한 번 기록 (iOS 17+) | NAT | 위젯 | 없음 | S28 S15~S22 | NAT4 |
| NAT6 | 실시간 활동: 진행 중 수유·수면 (지난 시간만) | NAT | 잠금 화면 | 없음 | S61 S16 S22 | NAT2 |
| NAT7 | 안드로이드 위젯 보기 | NAT | 위젯 | 없음 | S28 | NAT4 |
| NAT8 | 안드로이드 위젯 버튼 한 번 기록 | NAT | 위젯 | 없음 | S28 | NAT7 |

**권장 순서 [제안]:** DS1 → DS2 → DS3 → DS4 → DS5 →(시안)→ DS7 → UI1~UI9·UI11~UI14 → (S30 뒤) DS6·UI10. 앱은 MOB0을 DS와 **나란히** 먼저 해 본다. 통과하면 MOB1~MOB7 → NAT1~NAT8.

> **12/15 냉장고 ([19](../docs/19_fridge-ingredients-photo.md), 사용자 결정 "지금"):** S9a~S9e · S10a · S10b는 S30 뒤 남은 DS·UI보다 먼저 만든다. 지금 토큰(DS1~DS3)과 지금 화면 모양으로 만들고, 새 디자인은 UI11이 입힌다. 레퍼런스의 캐릭터·색·문구는 쓰지 않는다.

---

## DS · 디자인 시스템

### DS1. 토큰 원본 파일
- **할 일:** `design-tokens/tokens.json`에 지금 `@theme` 값을 그대로 옮기고, `node design-tokens/build.mjs`가 `app/tokens.css`를 만든다. `globals.css`는 `@import`만 한다
- **파일:** app/globals.css, (새) design-tokens/*, (새) app/tokens.css
- **완료 조건:** 바꾸기 전·뒤 `/`, `/record`, `/household`, `/feedback` 390px 캡처가 같다. `npm run build` 통과
- **이어지는 S:** S37
- **상태:** [기반] 완료 (12/15) 사용자 행동이 없는 토큰 자리 만들기라 [기반]. **확인함:** `next build` 통과 · 만들어진 CSS가 바꾸기 전과 **바이트까지 같다**(같은 파일 이름 `3jdw34h_mo0dn.css`) · `/` `/record` `/household` `/feedback?date=2026-12-14` 캡처 전·뒤 같음. **고친 것:** Tailwind가 `design-tokens/`의 낱말 `shadow`를 클래스로 읽어 `.shadow` 규칙이 하나 생겨서 `globals.css`에 `@source not "../design-tokens"`를 더했다
- 점검: ①⚠️(기반) ②⚠️(기반, DB·권한 없음) ③✅ ④✅ ⑤✅ ⑥✅

### DS2. 하드코딩 값 4곳
- **할 일:** `bg-[#fdeaea]` → `bg-danger-subtle`, 가운데 + 그림자 → `shadow-fab`, `#faf6f1` 3곳 → 토큰 값, `text-white` 8곳 → `text-on-action`
- **파일:** components/care-signal-card.tsx, app/bottom-tabs.tsx, app/layout.tsx, app/manifest.ts, `text-white` 8곳
- **완료 조건:** 6장의 찾기 명령으로 화면 파일에 `#`색 0개. 진료 신호 카드·가운데 + 캡처가 같다
- **이어지는 S:** S30d S39 S37
- **상태:** [기반] 완료 (12/15) **확인함:** 찾기 명령(`#색 · rgb( · text-white · shadow-[ · bg-[`)으로 `app` `components` `lib` 화면 파일에 0개 · 브라우저 계산값이 바꾸기 전과 같다(가운데 + 글자 `rgb(255,255,255)`·그림자 `rgba(238,111,87,0.35) 0 6px 16px`, 응급 카드 배경 `rgb(253,234,234)`, `theme-color`·manifest `#faf6f1`) · 홈 캡처 같음 · `next build` 통과. **문서와 다른 점:** 흰 글자는 8곳이 아니라 9곳이라 모두 `text-on-action`으로 바꿨다. `themeColor`·manifest는 CSS를 못 써서 `build.mjs`가 `lib/design-tokens.ts`(색 값)도 만들게 했다
- 점검: ①⚠️(기반) ②⚠️(기반, DB·권한 없음) ③✅ ④✅ ⑤✅(경고 색은 진료 신호 카드에만) ⑥✅

### DS3. 뜻 토큰 (글자·간격·누르기 크기)
- **할 일:** [15](15_design-system-plan.md) 1-2 표의 이름을 `@theme`에 더한다. 화면은 아직 바꾸지 않는다(이름만 생김)
- **완료 조건:** `text-caption` 등이 빌드에 생긴다. 화면 캡처가 같다
- **상태:** [기반] 완료 (12/15) 이름 22개: 글자 7(`title` `heading` `section` `body` `body-large` `caption` `micro`, 줄 높이 포함) · 간격 3(`screen-x` `stack` `tab-bar-reserve`) · 누르는 크기 3(`hit-min` `hit-button` `hit-tab`) · 둥글기 2(`sheet` `pill`). 값은 지금 화면이 쓰는 값 그대로. **확인함:** `next build` 통과 · 화면에 CSS 변수(`--text-caption` 등)가 생긴다(`@theme static`이라 아직 안 쓰는 이름도 늘 만든다. `text-caption` 같은 클래스는 화면이 쓰는 순간 생긴다) · `/` `/record` `/household` `/feedback` 캡처 같음 · 가운데 + 계산값 같음. **더한 것:** `globals.css`에서 `docs` `reports` `research_notes`를 클래스 찾기에서 뺐다. 문서 속 낱말 때문에 생기던 안 쓰는 규칙 6개(`.text-white` `.shadow` 옛 `bg-[#fdeaea]` 등)가 빠졌고, 화면 파일에서 쓰는 곳 0개를 확인했다. 글자 굵기는 쓰는 곳마다 달라 토큰에 넣지 않았다 [가정]
- 점검: ①⚠️(기반) ②⚠️(기반, DB·권한 없음) ③✅ ④✅ ⑤✅ ⑥✅

### DS4. 반복 부품 6종
- **할 일:** [14](14_frontend-architecture.md) 6장의 복사된 모양을 부품으로 바꾼다
- **파일:** components/ui/index.tsx, record-sheet.tsx(7곳), child-picker.tsx, photo-picker.tsx, household/page.tsx, saved-toast.tsx
- **완료 조건:** 바꾼 곳 캡처가 같다. 기록 시트에서 먹이기·기저귀·수면 저장이 된다 (18 R-S15·R-S20·R-S22)
- **주의:** 기록 시트가 커서 2시간을 넘기면 DS4a(시트 밖)·DS4b(시트 안)로 나눈다

### DS5. 기록 시트 로직 빼기
- **할 일:** `record-sheet.tsx`의 KST 계산(1545줄~)을 `lib/korea-date.ts`로 합치고, 마지막 선택 기억(328줄~)·시간 휠(1581줄~)·진행 중 타이머(1442줄~)를 `lib/` 또는 훅 파일로 옮긴다. 표시 코드는 남긴다
- **완료 조건:** 화면이 같다. 18의 기록 시트 줄 전체(R-S15~R-S25, R-S41a·b, R-S42) 통과. 파일이 1,000줄 아래 [가정]
- **이어지는 S:** S15~S25 S41a S41b S42

### DS6. 화면 조회를 `lib/`로
- **할 일:** `/`, `/household`, `/foods`, `/ingredients`, `/children/[id]/edit`, `/join/[token]`, `/feedback`의 Supabase 조회를 `lib/load-*.ts`로 옮긴다. RLS·쿼리 내용은 그대로
- **완료 조건:** 각 화면이 같은 내용을 보인다. 다른 집 계정으로 0줄(권한 그대로)
- **주의:** `/feedback`은 S30이 끝난 뒤

### DS7. 새 디자인 값 넣기
- **할 일:** 사용자 시안의 값을 `tokens.json`에만 넣고 생성한다
- **완료 조건:** 사용자가 캡처를 보고 승인. 판정 색 규칙(Q33) 위반 없음
- **주의:** 시안이 없으면 시작하지 않는다. 시안에 없는 값은 지금 값을 둔다

---

## UI · 화면 디자인 리뉴얼

모든 UI 슬라이스의 공통 조건
- `actions.ts`·`lib/`·`supabase/`를 고치지 않는다
- 해당 화면의 18 회귀 줄을 모두 통과한다
- 390px 웹 + (MOB2 뒤라면) 앱 WebView에서 캡처한다
- 문구는 바꾸지 않는다. 문구가 바뀌면 그 슬라이스에서 사용자에게 묻는다

| # | 고칠 파일 | 회귀 줄 (18 문서) |
|---|---|---|
| UI1 | app/bottom-tabs.tsx | R-S39 |
| UI2 | app/(tabs)/page.tsx (TodayHeader), child-picker.tsx | R-S35 R-S38 |
| UI3 | app/(tabs)/child-card.tsx | R-S14 R-S40 R-S41b R-S16 R-S22 |
| UI4 | app/(tabs)/page.tsx (PreparedFoodsCard), fed-button.tsx, components/care-signal-card.tsx | R-S43 R-S30d |
| UI5 | record-sheet.tsx 틀 부분, components/sheet.tsx, sheet-content.tsx | R-S41a R-S42 |
| UI6 | record-sheet.tsx FeedSheetBody·FeedingFields·RunningTimer·EditFeedBody | R-S15 R-S16 R-S17 R-S41b |
| UI7 | record-sheet.tsx Sleep·Diaper·Medicine·Activity·Temperature·Note | R-S20 R-S22 R-S23 R-S25 R-S30d |
| UI8 | household/page.tsx, invite-link.tsx, logout-button.tsx | R-S4 R-S38 |
| UI9 | children/child-form.tsx, photo-picker.tsx, child-avatar.tsx | R-S3 R-S36 R-S38 |
| UI10 | feedback/page.tsx, letter.tsx, household/letter-setting.tsx | R-S29 R-S30 |
| UI11 | foods/**, ingredients/** | R-S9 R-S9a~R-S10b R-S12 |
| UI12 | login, start, join, email-code-form.tsx | R-S1 R-S2 R-S5 |
| UI13 | notifications/** | R-S6 |
| UI14 | coming-soon.tsx | R-S39 |

---

## MOB · 모바일 앱 기반

### MOB0. 기술 확인 (만들기 전 시험)
- **할 일:** [17](17_mobile-verification.md)의 V1~V7을 Expo 개발 빌드 하나로 시험한다. 결과는 17 문서에 적는다
- **완료 조건:** V1·V2·V3 통과 (실제 사이트가 열리고, 숫자 코드 로그인이 앱을 껐다 켜도 남는다). 실패하면 MOB1을 시작하지 않고 사용자에게 보고한다

### MOB1. Expo 프로젝트
- **할 일:** 저장소 안 `mobile/` 폴더에 Expo 앱(`expo-router`, `react-native-webview`). 앱 이름 "울면출동", 아이콘은 `public/icon-512.png` 재사용
- **완료 조건:** 아이폰 시뮬레이터와 실제 아이폰에서 앱이 열리고 홈이 보인다
- **주의:** Vercel 배포에 `mobile/`이 섞이지 않게 한다 [확인 필요]. 비밀 키는 `.env`·EAS secret에만

### MOB2. 앱 모드
- **할 일:** 앱이 WebView에 표시(예: 사용자 에이전트 끝에 `UlmyunApp/1`)를 붙이면, 웹이 `<html data-shell="app">`을 달고 `BottomTabs`와 `pb-28`, 홈 화면 추가 안내를 숨긴다
- **완료 조건:** 브라우저 화면은 그대로, 앱에서는 웹 탭이 없다
- **이어지는 S:** S39 S6

### MOB3. 네이티브 하단 탭
- **할 일:** 홈·캘린더·(+)·병원·설정. +는 브리지 `openRecordSheet`
- **완료 조건:** 18 R-S39와 R-S41a를 앱에서 통과

### MOB4. 헤더·쌓기·뒤로
- **할 일:** 17 V5·V6 결과대로 "새 화면으로 쌓을 주소" 표를 정하고 구현. 안드로이드 뒤로 버튼은 웹 기록 → 탭 홈 → 앱 닫기 순
- **완료 조건:** 설정 → 아이 고치기 → 가장자리 밀기로 설정에 돌아온다 (`?from=settings` 유지)

### MOB5. Safe Area·스플래시
- **완료 조건:** 노치·홈 막대 기기에서 겹침 없음. 앱을 켤 때 흰 화면 없이 스플래시 → 홈

### MOB6. 브리지 v1
- **메시지 [제안]:**
  - 웹 → 앱: `pageReady`, `setTitle`, `openExternal(url)`, `recordSaved(kind)`
  - 앱 → 웹: `navigate(path)`, `openRecordSheet(childId?)`
- **규칙:** 메시지는 우리 사이트 주소에서 온 것만 받는다. 브리지로 비밀 키·쿠키를 넘기지 않는다
- **완료 조건:** 출처 원문 링크가 시스템 브라우저로 열린다. 사진 고르기가 카메라·앨범 모두 된다

### MOB7. 오프라인·오류
- **완료 조건:** 비행기 모드에서 앱을 열면 "연결을 확인해 주세요"와 [다시 시도]가 보인다

---

## NAT · 네이티브 기능

### NAT1. 네이티브 푸시 등록 (DB 변경)
- **할 일:** `expo-notifications`로 기기 토큰을 받아 새 표(예: `push_devices`: member, platform, token)에 저장
- **완료 조건:** 앱에서 알림 켜기 → 시험 알림 받음
- **주의:** 마이그레이션 + 되돌리기 SQL. **사용자 확인 뒤**

### NAT2. 알림 두 길
- **할 일:** `lib/push.ts`의 `notifyHousehold()` 안에서 웹 구독과 앱 기기 모두에 보낸다. 부르는 쪽(`feed-after-save.ts` 등)은 그대로
- **완료 조건:** 브라우저 사용자와 앱 사용자가 같은 기록 알림을 받는다 (18 R-S6·R-S12·R-S15)

### NAT3. 위젯 전용 열쇠 (DB 변경)
- **할 일:** 12/15 사용자 결정. 앱에서 위젯을 켜면 서버가 **이 집·이 사람·기록만** 되는 열쇠를 만들어 휴대폰 안전 저장소(App Group 키체인)에 둔다. DB에는 열쇠의 해시만 둔다. 설정에서 끄면 바로 못 쓴다. S27 `widget_buttons` 표와 버튼 고르기 화면도 함께
- **API [제안]:** `GET /api/widget/summary`(마지막 기록·준비된 이유식), `POST /api/widget/record`(S15~S22와 같은 서버 함수 → `notifyHousehold`)
- **완료 조건:** 열쇠로 다른 집 아이 기록이 안 된다. 끈 열쇠는 401. 기록하면 상대에게 알림
- **주의:** 마이그레이션 + 되돌리기 SQL. **사용자 확인 뒤**

### NAT4~NAT5. 아이폰 위젯
- **할 일:** `expo-widgets`(SDK 56부터 안정판, [Expo 문서](https://docs.expo.dev/versions/latest/sdk/widgets/)). NAT4는 보기만, NAT5는 iOS 17 버튼 기록
- **완료 조건 (S28과 같음):** 위젯 [기저귀 소변]을 누르면 앱을 열지 않아도 첫 화면에 기록이 보이고 상대에게 알림이 온다

### NAT6. 실시간 활동
- **할 일:** 진행 중 수유·수면을 잠금 화면에 "수유 중 · 12분째"로 보인다. 끝을 누르면 사라진다
- **지킬 것:** 지난 시간만. "다음 수유" 같은 예측 없음 (Q33). 재촉 문구 없음
- **이어지는 S:** S61

### NAT7~NAT8. 안드로이드 위젯
- **할 일:** `expo-widgets`의 Android(`enableAndroid`, SDK 59 문서) 또는 `react-native-android-widget` 중 17 V10 결과로 고른다
- **완료 조건:** NAT4·NAT5와 같은 조건을 안드로이드폰에서
