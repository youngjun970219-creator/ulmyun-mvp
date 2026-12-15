> **한 줄 요약:** Expo + WebView 하이브리드는 지금 Next.js 서버 기능(서버 컴포넌트·서버 액션·쿠키 로그인)을 그대로 쓸 수 있다고 본다 **[가정, MOB0에서 확인]**. 확인된 막힘은 두 가지다. 아이폰 앱 WebView에서는 웹 푸시가 안 되고, WebView 쿠키가 가끔 사라진다는 보고가 있다. 이 문서는 만들기 전에 실제 아이폰·안드로이드폰에서 시험할 항목 13개와 통과 기준을 정한다.

# 17. 모바일 전환 기술 검증 계획

- 작성일: 2026-12-15 · 상태: **계획** (아직 시험 안 함. 결과 칸은 MOB0에서 채운다)
- 최종 구조: Expo + React Native + `react-native-webview` + 지금 Next.js(Vercel) + Supabase (12/15 사용자 결정)
- 시험 기기: 사용자의 실제 아이폰, 실제 안드로이드폰 (12/15 답). Apple 개발자 계정은 **없음** → V12

---

## 1. 지금 알고 있는 것 (근거)

| 내용 | 확인 정도 | 근거 |
|---|---|---|
| 아이폰 앱의 WKWebView 안에서는 웹 푸시가 안 된다. 네이티브 푸시는 쓸 수 있다 | Apple 엔지니어 답변 | [Apple 포럼 760767](https://developer.apple.com/forums/thread/760767) |
| 웹 푸시는 홈 화면에 추가한 웹 앱(iOS 16.4+)에서만 된다 (지금 S6 방식) | WebKit 공식 | [WebKit 블로그](https://webkit.org/?p=13878) |
| `expo-widgets`로 아이폰 위젯과 실시간 활동을 만든다. SDK 56부터 안정판. Expo Go에서는 안 되고 개발 빌드가 필요 | Expo 공식 | [Expo widgets 문서](https://docs.expo.dev/versions/latest/sdk/widgets/), [Expo 블로그](https://expo.dev/blog/ios-widgets-and-live-activities-in-expo) |
| SDK 59 문서는 `expo-widgets`의 Android 위젯(`enableAndroid`, Jetpack Compose 일부)을 적고 있다 | Expo 공식, 세부 미확인 | [SDK 59 widgets](https://docs.expo.dev/versions/v59.0.0/sdk/widgets/) |
| 다른 길: `react-native-android-widget`(Expo 설정 플러그인 있음, 화면을 그림으로 그려 위젯에 보임) | 라이브러리 문서 | [등록 안내](https://saleksovski.github.io/react-native-android-widget/docs/tutorial/register-widget-expo) |
| WKWebView 쿠키가 가끔 서버로 안 가거나 늦게 맞춰진다는 보고 (iOS 15~18) | 개발자 보고, 공식 해결 없음 | [Apple 포럼 782064](https://developer.apple.com/forums/thread/782064), [react-native-webview 이슈](https://lightrun.com/answers/react-native-webview-react-native-webview-ios-cookies-regardless-of-sharedcookiesenabled-value-nswk-cookies-unreliably-synced) |
| 웹을 그대로 감싼 앱은 애플 심사 4.2(최소 기능)로 반려될 수 있다. 네이티브 기능을 더해도 반려된 사례가 있다 | 개발자 보고 | [Apple 포럼 835422](https://developer.apple.com/forums/thread/835422), [mobiloud 정리](https://www.mobiloud.com/blog/app-store-review-guidelines-webview-wrapper) |

> 우리 구조는 탭·헤더·위젯·실시간 활동·푸시를 네이티브로 둔다. 그래서 "웹을 그대로 감싼 앱"보다는 4.2 위험이 낮다고 본다 **[가정]**. 출시 전에 따로 확인한다(V13).

---

## 2. 시험 항목

| # | 확인할 것 | 방법 | 통과 기준 | 기기 | 결과 |
|---|---|---|---|---|---|
| V1 | WebView에서 실제 사이트(Vercel)가 열리고 서버 컴포넌트·서버 액션이 돈다 | 개발 빌드에서 홈 열기 → 기록 시트로 기저귀 저장 | 홈이 보이고 저장된 기록이 홈에 보인다 | 아이폰 | |
| V2 | 숫자 코드 로그인이 WebView 안에서 되고 유지된다 | `/login` → 메일 코드 입력 → 앱 완전히 끄기 → 다시 켜기. 하루 뒤 다시 켜기 | 다시 켜도 `/login`으로 안 간다. 하루 뒤(토큰 갱신 뒤)에도 유지 | 아이폰·안드로이드 | |
| V3 | 쿠키가 사라지는 문제가 우리에게 생기나 | 앱 끄고 켜기 20번, 화면 이동 50번 | 로그인 풀림 0번. 1번이라도 생기면 대책(쿠키를 앱 저장소에 백업)을 사용자에게 보고 | 아이폰 | |
| V4 | 가운데 +의 가로채기 시트(`@sheet/(.)record`)가 앱에서 시트로 뜬다 | 네이티브 +에서 브리지 `navigate('/record')`를 웹의 화면 이동(`router.push`)으로 부르기 | 지금 화면 위에 시트가 뜬다(한 화면으로 다시 열리지 않음) | 아이폰 | |
| V5 | 탭을 바꿔도 화면 상태·스크롤이 남는다 | 두 구조를 비교: (가) WebView 하나 + 탭은 주소만 바꿈 / (나) 탭마다 WebView | 홈 스크롤 → 설정 → 홈에서 스크롤 위치 유지. 메모리·속도 비교 기록 | 아이폰 | |
| V6 | 뒤로가기 제스처와 웹 기록이 부딪히지 않는다 | 설정 → 아이 고치기 → 가장자리 밀기. 안드로이드 뒤로 버튼 | 한 번에 한 화면만 뒤로. 앱이 갑자기 닫히지 않는다 | 둘 다 | |
| V7 | 흰 화면이 안 보인다 | 스플래시를 `pageReady` 메시지까지 유지, WebView 배경을 `cream`으로 | 켤 때·탭 바꿀 때 흰 번쩍임 없음. 첫 화면까지 시간 기록 | 둘 다 | |
| V8 | 사진 고르기 (`type="file"`) | 아이 사진 넣기 (S36) | 카메라·앨범 둘 다 되고 저장된다 | 둘 다 | |
| V9 | 웹 푸시가 앱 WebView에서 안 되는 것 확인 | 앱에서 `/notifications` 열기 | `Notification`이 없음을 확인 → NAT1로 간다 | 아이폰 | |
| V10 | 위젯 방법 확정 | 지금 Expo SDK에서 `expo-widgets` 아이폰 위젯 + 안드로이드 지원 범위, 위젯에서 네트워크로 기록 보내기(iOS 17 버튼) | 아이폰 위젯에 시험 숫자가 보이고 버튼이 서버를 부른다. 안드로이드 방법(expo-widgets / react-native-android-widget) 하나로 정함 | 둘 다 | |
| V11 | 안드로이드 WebView 쿠키·파일·뒤로 | V2·V6·V8을 안드로이드에서 | 같은 기준 | 안드로이드 | |
| V12 | Apple 개발자 계정 없이 어디까지 되나 | 무료 Apple ID로 Xcode에서 실제 아이폰 설치. 위젯에 필요한 App Group이 무료 계정에서 되는지 | **[확인 필요]** 안 되면 NAT4 전에 유료 가입 필요(사용자 결정). TestFlight·스토어는 유료 가입이 필요 | 아이폰 | |
| V13 | 애플 심사 4.2 위험 | 출시 전, 네이티브 기능 목록(탭·위젯·실시간 활동·푸시)으로 심사 메모 준비 | 반려되면 대응안을 사용자에게 보고 | — | |

---

## 3. 구조 결정이 필요한 것 (시험 결과로 정한다)

| 질문 | 후보 | 기본 제안 | 정하는 시험 |
|---|---|---|---|
| WebView를 몇 개 두나 | (가) 하나 / (나) 탭마다 / (다) 탭마다 + 깊은 화면은 새로 쌓음 | (나)에서 시작 [가정] | V5 |
| 어떤 주소를 네이티브 화면으로 쌓나 | 모든 이동 / 탭 밖 화면만 (`/children/*`, `/foods/*`, `/ingredients`, `/feedback`, `/notifications`) | 탭 밖 화면만 [제안] | V6 |
| 웹 제목 줄·"‹ 돌아가기"를 앱에서 숨기나 | 숨김 / 유지 | 네이티브 헤더가 있으면 숨김 [제안] | V6 + 사용자 확인 |
| 쿠키 대책 | 없음 / 앱 저장소 백업 후 다시 넣기 | V3 결과에 따라 | V3 |
| 안드로이드 위젯 | expo-widgets / react-native-android-widget | V10 | V10 |

---

## 4. Next.js 서버 기능 유지

| 기능 | WebView에서 | 이유 |
|---|---|---|
| 서버 컴포넌트·서버 액션 | 그대로 [가정] | 보통 HTTP 요청이다. 앱은 브라우저 역할만 한다 |
| `proxy.ts` 로그인 확인·토큰 갱신 | 그대로 [가정] | 쿠키를 읽고 쓴다. V2·V3에서 확인 |
| Vercel Cron (밤 편지) | 영향 없음 | 서버 쪽 |
| 웹 푸시 (S6) | **브라우저·홈 화면 웹 앱에서는 그대로, 앱 WebView에서는 안 됨** | 1장 |
| `revalidatePath`·`redirect` | 그대로 | 서버 쪽 |

> 앱이 배포된 주소를 불러오므로 웹을 고치면 앱 업데이트 없이 바로 반영된다. 반대로 인터넷이 없으면 앱이 아무것도 못 보인다 → MOB7

## 5. 하지 않는 것

- 지금 웹 화면을 React Native로 다시 만들기 (12/15 결정: 기능 화면은 WebView)
- 오프라인 기록 저장 (이번 범위 밖)
- 앱 안 로그인 화면을 네이티브로 따로 만들기
