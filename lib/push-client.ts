// 이 기기의 알림 상태를 보고 켜는 일 (S6에서 만들고, S72에서 설정 화면과 홈이 같이 쓰게 옮김). 브라우저에서만 부른다
import { savePushSubscription } from "@/app/notifications/actions";

export type PushStatus = "unsupported" | "ios-install" | "blocked" | "off" | "on";
export type PushFrom = "settings" | "home";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = window.atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function isIOS() {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    // 아이패드는 데스크톱처럼 보이기도 한다
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

// 기기에 남은 구독이 지금 알림 키로 만든 것인지 (키를 바꾸면 예전 구독은 알림을 못 받는다)
function madeWithKey(sub: PushSubscription, publicKey: string) {
  const key = sub.options.applicationServerKey;
  if (!key) return false;
  const a = new Uint8Array(key);
  const b = urlBase64ToUint8Array(publicKey);
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

export async function registerWorker() {
  return navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
}

// 지금 상태. 켜져 있으면 이 기기의 구독도 돌려준다
export async function readPushStatus(
  publicKey: string,
): Promise<{ status: PushStatus; sub: PushSubscription | null }> {
  const supported =
    "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (!supported) {
    // 아이폰은 홈 화면에 추가한 앱으로 열어야 알림 기능이 생긴다
    return { status: isIOS() && !isStandalone() ? "ios-install" : "unsupported", sub: null };
  }
  if (Notification.permission === "denied") return { status: "blocked", sub: null };
  if (Notification.permission !== "granted") return { status: "off", sub: null };

  const registration = await registerWorker();
  const sub = await registration.pushManager.getSubscription();
  if (sub && !madeWithKey(sub, publicKey)) {
    await sub.unsubscribe();
    return { status: "off", sub: null };
  }
  return sub ? { status: "on", sub } : { status: "off", sub: null };
}

const FAILED = "알림을 켜지 못했어요. 잠시 후 다시 눌러 주세요.";

// 허용을 묻고 이 기기를 알림 받는 기기로 저장한다. 꼭 버튼을 눌렀을 때 부른다(브라우저 규칙)
export async function turnOnPush(
  publicKey: string,
  from: PushFrom,
): Promise<{ status: "on" | "blocked" } | { status: "off"; message: string }> {
  try {
    const permission = await Notification.requestPermission();
    if (permission === "denied") return { status: "blocked" };
    if (permission !== "granted") {
      // 허용 창을 닫았거나, 브라우저가 창 대신 주소창에 작은 아이콘만 보여 준 경우
      return {
        status: "off",
        message:
          "허용 창이 닫혔거나 뜨지 않았어요. 주소창 왼쪽(또는 오른쪽)의 종 모양·사이트 정보 아이콘을 눌러 알림을 '허용'으로 바꾼 뒤 [알림 켜기]를 다시 눌러 주세요.",
      };
    }
    const registration = await registerWorker();
    await navigator.serviceWorker.ready;
    const old = await registration.pushManager.getSubscription();
    const keep = old && madeWithKey(old, publicKey) ? old : null;
    if (old && !keep) await old.unsubscribe();
    const sub =
      keep ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      }));
    const result = await savePushSubscription(sub.toJSON(), navigator.userAgent, from);
    return result.ok ? { status: "on" } : { status: "off", message: FAILED };
  } catch {
    return { status: "off", message: FAILED };
  }
}

// 홈 알림 켜기 안내(S72)를 이 기기에서 다시 보이지 않게 한다: ✕로 닫았거나 설정에서 일부러 껐을 때
const CARD_CLOSED_KEY = "push-card-closed";

export function isPushCardClosed() {
  try {
    return localStorage.getItem(CARD_CLOSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function closePushCard() {
  try {
    localStorage.setItem(CARD_CLOSED_KEY, "1");
  } catch {
    // 저장이 막힌 브라우저: 지금 화면에서만 닫힌다
  }
}
