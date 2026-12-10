// 아이 고치기 화면이 저장·취소 뒤 돌아갈 곳 (S38, Q30 [제안])
// 주소를 그대로 받지 않고 정해 둔 두 곳으로만 보낸다(다른 사이트로 보내는 주소 조작을 막는다)
const SETTINGS_PATH = "/household";

// 주소의 ?from= 값 → 돌아갈 곳
export function returnPathFor(from: string | string[] | undefined) {
  return from === "settings" ? SETTINGS_PATH : "/";
}

// 폼으로 받은 return_to 값을 다시 확인한다
export function safeReturnPath(value: FormDataEntryValue | null) {
  return value === SETTINGS_PATH ? SETTINGS_PATH : "/";
}
