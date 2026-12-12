// 지난 시간을 글로 (S40). 지난 사실만 쓴다: "다음 ~"처럼 앞날을 말하지 않는다 (지킬 것 3)

function minutesBetween(fromIso: string, now: number) {
  return Math.max(0, Math.floor((now - new Date(fromIso).getTime()) / 60000));
}

// 1시간 20분 / 32분 / 2일 3시간
export function durationText(minutes: number) {
  if (minutes < 60) return `${minutes}분`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = minutes % 60;
    return rest ? `${hours}시간 ${rest}분` : `${hours}시간`;
  }
  const days = Math.floor(hours / 24);
  const restHours = hours % 24;
  return restHours ? `${days}일 ${restHours}시간` : `${days}일`;
}

// "42분 전", 1분 안이면 "방금"
export function agoText(fromIso: string, now: number) {
  const minutes = minutesBetween(fromIso, now);
  return minutes < 1 ? "방금" : `${durationText(minutes)} 전`;
}

// 진행 중: "0분째", "1시간 5분째"
export function sinceText(fromIso: string, now: number) {
  return `${durationText(minutesBetween(fromIso, now))}째`;
}

// 앞뒤 말 없이 지난 시간만: "깬 지 {0분}"
export function elapsedText(fromIso: string, now: number) {
  return durationText(minutesBetween(fromIso, now));
}
