// 영수증 · 주문내역 글자 가리기 (S10a, 12/20 사용자 결정 decisions Q18)
// 휴대폰이 읽은 글자를 Gemini로 보내기 전에 휴대폰과 서버가 똑같이 한 번씩 돌린다.
// 1) 개인정보 · 결제가 적힌 줄은 통째로 뺀다 (카드 · 승인 · 사업자 · 전화 · 주소 · 받는 분 · 회원 · 결제 · 번호 …)
// 2) 남은 줄에서 숫자가 길게 이어진 곳(카드 · 승인 · 전화번호 · 날짜 · 바코드)은 ■로 가린다
// 상품 이름 줄의 짧은 숫자(300g, 2입, 3,980)는 남긴다. 사람 이름만 적힌 줄은 가려내지 못한다 [가정: 안내 문구로 알림]

const DROP_LINE =
  /(카드|승인|사업자|대표|전화|연락처|휴대폰|핸드폰|tel|fax|주소|배송지|받는\s*분|받으시는|수령|주문자|구매자|고객님|회원|멤버십|포인트|적립|가맹|할부|일시|결제|계좌|이메일|e-?mail|@|pos|캐셔|담당|번호|부가세|과세|면세|현금영수증)/i;

// 숫자 · * · # 로 시작해 숫자 · * · # · - · . · / · : 가 5자 이상 이어지면 가린다
const LONG_NUMBER = /[0-9*#][0-9*#\-./:]{4,}/g;
// 띄어 쓴 숫자 묶음(두 자리 이상)이 셋 이상 이어지면 가린다 (예: 4111 1111 1111 1111, 010 1234 5678)
const SPACED_NUMBER = /(?:[0-9*#]{2,}[\s-]+){2,}[0-9*#]{2,}/g;

export const RECEIPT_LINES_MAX = 120;
const LINE_MAX = 80;

export function maskReceiptText(raw: string): string[] {
  const lines: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const clean = line.replace(/\s+/g, " ").trim();
    if (!clean || DROP_LINE.test(clean)) continue;
    const masked = clean.replace(SPACED_NUMBER, "■").replace(LONG_NUMBER, "■").slice(0, LINE_MAX);
    // 글자(한글 · 영문)가 두 자 이상 있는 줄만 (숫자 · 기호뿐인 줄은 버림)
    if ((masked.match(/[가-힣a-zA-Z]/g) ?? []).length < 2) continue;
    lines.push(masked);
    if (lines.length >= RECEIPT_LINES_MAX) break;
  }
  return lines;
}
