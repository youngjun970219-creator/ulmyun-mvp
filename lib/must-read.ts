// DB 읽기가 실패하면 멈춘다 (S71). 실패를 "기록 없음"으로 보여 주지 않으려고.
// 던진 오류는 가까운 error.tsx가 받아 "불러오지 못했어요 [다시 불러오기]"를 보여 준다
export function mustRead(...results: { error: { code?: string; message?: string } | null }[]) {
  for (const { error } of results) {
    if (error) throw new Error(`읽기 실패 ${error.code ?? ""} ${error.message ?? ""}`.trim());
  }
}
