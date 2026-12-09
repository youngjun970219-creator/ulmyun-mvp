// 부르는 말로 바꾼다: 마지막 글자에 받침이 있으면 "이"를 붙인다.
// 하준 → 하준이, 하윤 → 하윤이, 서아 → 서아. 한글로 끝나지 않으면 그대로 둔다.
export function callingName(name: string) {
  const code = name.charCodeAt(name.length - 1);
  const isHangulSyllable = code >= 0xac00 && code <= 0xd7a3;
  const hasFinalConsonant = isHangulSyllable && (code - 0xac00) % 28 !== 0;
  return hasFinalConsonant ? `${name}이` : name;
}
