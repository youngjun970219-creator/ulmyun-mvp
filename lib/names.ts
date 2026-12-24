// 부르는 말로 바꾼다: 마지막 글자에 받침이 있으면 "이"를 붙인다.
// 하준 → 하준이, 하윤 → 하윤이, 서아 → 서아. 한글로 끝나지 않으면 그대로 둔다.
export function callingName(name: string) {
  const code = name.charCodeAt(name.length - 1);
  const isHangulSyllable = code >= 0xac00 && code <= 0xd7a3;
  const hasFinalConsonant = isHangulSyllable && (code - 0xac00) % 28 !== 0;
  return hasFinalConsonant ? `${name}이` : name;
}

// "~과/와": 은우 → 은우와, 하준 → 하준과. 별명 그대로 쓴다(부르는 말 아님). 한글로 끝나지 않으면 "와(과)"
export function withAnd(name: string) {
  const code = name.charCodeAt(name.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return `${name}와(과)`;
  return (code - 0xac00) % 28 === 0 ? `${name}와` : `${name}과`;
}

// "~이/가": 엄마 → 엄마가, 할머니 → 할머니가, 선생님 → 선생님이. 한글로 끝나지 않으면 "이(가)"
export function withSubject(name: string) {
  const code = name.charCodeAt(name.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return `${name}이(가)`;
  return (code - 0xac00) % 28 === 0 ? `${name}가` : `${name}이`;
}

// "~을/를": 소고기죽 → 소고기죽을, 바나나 → 바나나를. 한글로 끝나지 않으면 "을(를)"
export function withObject(name: string) {
  const code = name.charCodeAt(name.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return `${name}을(를)`;
  return (code - 0xac00) % 28 === 0 ? `${name}를` : `${name}을`;
}

// "~은/는": 아빠 → 아빠는, 선생님 → 선생님은. 한글로 끝나지 않으면 "은(는)"
export function withTopic(name: string) {
  const code = name.charCodeAt(name.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return `${name}은(는)`;
  return (code - 0xac00) % 28 === 0 ? `${name}는` : `${name}은`;
}
