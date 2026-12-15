> **한 줄 요약:** 새 디자인을 입히기 전에, 지금 값은 그대로 둔 채 토큰을 세 층(기본 값 → 뜻 이름 → 부품)으로 나누고, 웹과 앱이 **같은 원본 파일 하나**를 읽게 한다. 그러면 새 디자인이 와도 원본 값만 바꾸고 화면은 이름으로 따라온다. 이 문서는 새 색이나 새 스타일을 만들지 않는다.

# 15. 디자인 시스템 적용 계획

- 작성일: 2026-12-15 · 상태: **[제안]** (사용자 승인 전) · 근거: [14_frontend-architecture.md](14_frontend-architecture.md) 5·6·7장
- 지킬 것
  - 지금 디자인을 임의로 바꾸지 않는다. DS 슬라이스는 **화면이 한 픽셀도 달라지지 않는 것**이 완료 조건이다
  - 새 디자인 값은 사용자가 리뉴얼 시안으로 정한다. 이 문서는 그 값을 넣을 **자리**만 만든다
  - 밝은 화면만 쓴다 (S37 규칙 유지)
  - 레퍼런스 앱의 아이콘·캐릭터·색·문구는 쓰지 않는다 (CLAUDE.md)

---

## 1. 토큰 세 층

| 층 | 뜻 | 예 (지금 값 그대로) | 누가 쓰나 |
|---|---|---|---|
| 1. 기본 값 (primitive) | 색·크기의 실제 값 | `coral-500 = #ee6f57`, `cream-50 = #faf6f1` | 2층만 쓴다. 화면은 직접 쓰지 않는다 |
| 2. 뜻 이름 (semantic) | 쓰는 자리 이름 | `bg.screen = cream-50`, `action.primary = coral-500`, `text.body = ink` | 화면·부품 |
| 3. 부품 (component) | 부품 하나의 값 | `button.primary.height = 52px`, `card.radius = radius.card` | 부품 파일 안에서만 |

> 지금 `@theme`의 11색은 이름이 이미 뜻에 가깝다(`cream`=화면 배경, `card`=카드). 그래서 **1층을 새로 만들고, 지금 이름은 2층으로 남겨** 화면 코드를 바꾸지 않는다 [제안].

### 1-1. 지금 값 → 2층 이름 대응 (값 변화 없음)

| 지금 이름 | 값 | 2층 뜻 | 비고 |
|---|---|---|---|
| `cream` | #faf6f1 | `bg.screen` | 앱 상태바·스플래시 색도 이 값 |
| `card` | #ffffff | `bg.card` | |
| `line` | #efe8df | `border.default` | |
| `soft` | #f4eee6 | `bg.subtle` | |
| `ink` | #1f1d1b | `text.primary` | |
| `muted` | #8a8580 | `text.secondary` | |
| `faint` | #b9b3ac | `text.disabled` | |
| `coral` | #ee6f57 | `action.primary` | |
| `coral-dark` | #d9583f | `action.primary.pressed` | |
| `coral-soft` | #fdebe6 | `action.primary.subtle` | |
| `danger` | #d93b3b | `status.danger` | |
| (하드코딩) | #fdeaea | `status.danger.subtle` | care-signal-card |
| (하드코딩) | rgb(238 111 87 / .35) | `shadow.fab` | 가운데 + 버튼 |
| (하드코딩) | white | `text.onAction` | 코랄 위 글자 8곳 |

### 1-2. 새로 이름만 붙이는 것 (값은 지금 쓰는 그대로)

| 종류 | 2층 이름 | 지금 쓰는 값 | 근거 |
|---|---|---|---|
| 글자 | `type.title` | 1.75rem bold, leading-tight | PageTitle |
| | `type.heading` | text-xl bold | Sheet 제목 |
| | `type.section` | text-lg semibold/bold | 섹션 머리 6곳 |
| | `type.body` | text-base | 43곳 |
| | `type.bodyLarge` | text-lg | 입력 칸·버튼 |
| | `type.caption` | text-sm leading-relaxed | 80곳 |
| | `type.micro` | text-xs | 탭 이름 등 11곳 |
| 간격 | `space.screenX` | 1.25rem (px-5) | Page |
| | `space.stack` | 1.25rem (gap-5) | Page |
| | `space.tabBarReserve` | 7rem (pb-28) | 탭 있는 화면 아래. **앱에서는 0** |
| 둥글기 | `radius.card` / `radius.field` / `radius.sheet` / `radius.pill` | 20px / 14px / 28px / 9999px | sheet `rounded-t-[1.75rem]` 포함 |
| 누르기 크기 | `hit.min` / `hit.button` / `hit.tab` | 44px / 52px / 64px | `min-h-11` `min-h-13` `min-h-16` |
| 그림자 | `shadow.card` / `shadow.fab` | 지금 값 | |

---

## 2. 글자 토큰을 넣는 방법

- Tailwind v4 `@theme`에 `--text-title`, `--text-caption`처럼 **새 이름을 더한다.** 기존 `text-sm` 등은 지우지 않는다
- 화면을 바꿀 때 `text-sm leading-relaxed text-muted` 묶음을 `text-caption text-secondary`로 바꾼다. 같은 값이라 화면은 그대로다
- 새 디자인에서 "보조 글자 13px"가 오면 `--text-caption` 한 줄만 바꾼다

---

## 3. 웹과 앱이 토큰을 함께 쓰는 구조 [제안]

```
design-tokens/tokens.json          ← 원본 하나 (사람이 고치는 곳)
   │  node design-tokens/build.mjs  (생성 스크립트, 패키지 추가 없이)
   ├─▶ app/tokens.css              @theme { --color-… --text-… --radius-… }
   │     └─ app/globals.css 가 @import 한다 (지금 @theme 블록을 옮김)
   └─▶ mobile/theme/tokens.ts      export const tokens = { color: {…}, radius: {…} }
         └─ 네이티브 탭 바·헤더·스플래시·위젯이 읽는다
```

| 결정 | 제안 | 이유 |
|---|---|---|
| 원본 형식 | JSON | 웹(CSS)·앱(TS)·위젯(Swift 색 자산) 어디로든 바꾸기 쉽다 |
| 생성 도구 | 작은 Node 스크립트 | Style Dictionary 같은 새 패키지를 들이지 않는다 (스택 변경 최소). 토큰이 30개 안팎이라 충분하다 [가정] |
| 생성 파일 | 커밋한다 | Vercel 빌드에 스크립트 단계를 더하지 않는다 |
| 글꼴 | 웹: `next/font/local`, 앱: `expo-font`로 **같은 `PretendardVariable.woff2`** | OFL 라이선스라 앱에 같이 넣을 수 있다 (app/fonts/Pretendard-LICENSE.txt). 위젯 글꼴은 [확인 필요] |
| 아이콘 | 웹: `lucide-react`, 앱: `lucide-react-native` [확인 필요] | 같은 아이콘 이름을 쓴다 |
| 위젯(Swift)·Android 위젯 색 | `tokens.ts`에서 값 복사, 또는 생성 스크립트가 색 자산 생성 | 위젯은 JS를 못 읽는 경우가 있다 [확인 필요, 17 V10] |

> 앱 쪽 토큰 파일은 **MOB1(Expo 프로젝트 생성) 뒤**에 생긴다. 그 전에는 웹 쪽(`app/tokens.css`)만 만든다.

---

## 4. 부품 층 계획 (모양은 지금 그대로)

| 부품 | 지금 | 할 일 [제안] | 14 문서 근거 |
|---|---|---|---|
| `Button` | `buttonClass` 문자열 4종 | 문자열은 남기고, 같은 값으로 `chip`·`icon` 변형 추가 | 6장 칩 3곳, 아이콘 버튼 4곳 |
| `Card` | 1종 | `inset` 변형 (`rounded-field border p-4`) | 6장 3곳 |
| `StickyActions` | 없음 (7곳 복사) | 새 부품 | 6장 |
| `SectionTitle` | 없음 (6곳 복사) | 새 부품 | 6장 |
| `ListRow` | 없음 (3곳 복사) | 새 부품 | 6장 |
| `IconButton` | 없음 (4+2곳 복사) | 새 부품 (실선·점선) | 6장 |
| `Toast` | `SavedToast` + 1곳 복사 | 하나로 | 6장 |
| `StatusBadge` | child-card 안 | 꺼내기 (진행 중 "수유 중 · 0분째") | 실시간 활동과 같은 모양을 쓰려면 |
| `Sheet` | 있음 | Safe Area 여백을 앱 모드에서 네이티브 값으로 | 14 9·10장 |

---

## 5. 리뉴얼 작업 순서 (오늘 저녁부터)

1. **DS1~DS4** (화면 변화 없음): 토큰 원본 → 하드코딩 4곳 → 글자 뜻 토큰 → 반복 부품. 끝날 때마다 화면 캡처를 이전과 비교한다
2. **사용자 시안 받기**: 새 색·글자·둥글기·간격 값을 받아 `tokens.json`에만 넣는다 (DS7)
3. **UI1~UI14**: 화면마다 새 레이아웃을 입힌다. 액션·`lib/`는 건드리지 않는다
4. 앱 작업(MOB·NAT)은 DS1이 끝나면 따로 시작할 수 있다

## 6. 지킬 규칙 (리뉴얼 동안) [제안]

- 화면 파일에 `#`색, `rgb()`, `text-[…]` 같은 임의 값을 새로 쓰지 않는다. 슬라이스를 끝내기 전에 찾기로 확인한다 (`grep -rnE '#[0-9a-fA-F]{6}|text-\[' app components`)
- 새 부품은 `components/ui/`에 둔다
- UI 슬라이스는 `actions.ts`·`lib/`·`supabase/`를 고치지 않는다. 고쳐야 하면 멈추고 묻는다
- 판정·예측 문구 규칙(Q33·Q49·Q51)은 디자인을 바꿔도 그대로다. 경고 색(빨강 배경)은 진료 신호 카드에만 쓴다
