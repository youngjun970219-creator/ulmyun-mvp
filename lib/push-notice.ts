import { withTopic } from "@/lib/names";

// 저장한 사람에게 보여 줄 알림 결과 (S73). 이름만 담는다
export type NotifyResult = {
  /** 기기 하나에라도 보낸 사람 */
  sent: string[];
  /** 알림 받는 기기가 없는 사람 */
  off: string[];
  /** 기기는 있는데 보내지 못한 사람 */
  failed: string[];
};

export const NOTIFY_NONE: NotifyResult = { sent: [], off: [], failed: [] };
// 누구에게 보낼지 알아내기 전에 실패했을 때
export const NOTIFY_FAILED: NotifyResult = { sent: [], off: [], failed: [""] };

// "아빠", "아빠 · 할아버지", 셋부터는 "아빠 외 2명"
function names(list: string[]) {
  return list.length > 2 ? `${list[0]} 외 ${list.length - 1}명` : list.join(" · ");
}

// 사실만: 보냈다는 뜻이지 읽었다는 뜻이 아니다. 받을 사람이 없으면(혼자이거나 그 종류를 껐으면) 아무 말도 하지 않는다
export function notifyText(result: NotifyResult): string | null {
  if (result.sent.length > 0) return `${names(result.sent)}에게 알림을 보냈어요`;
  if (result.failed.length > 0) return "알림은 보내지 못했어요";
  if (result.off.length > 0) return `${withTopic(names(result.off))} 아직 알림을 켜지 않았어요`;
  return null;
}
