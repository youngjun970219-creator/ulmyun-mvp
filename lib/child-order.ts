// 설정 목록의 순서 배지 (S59): 첫째 · 둘째 … 아이가 하나면 배지를 두지 않는다 [가정]
const ORDER_NAMES = ["첫째", "둘째", "셋째", "넷째", "다섯째"];

export function childOrderName(index: number, count: number) {
  if (count < 2 || index < 0) return null;
  return ORDER_NAMES[index] ?? `${index + 1}번째`;
}
