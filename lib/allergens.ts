// 알레르기 보기 목록.
// [가정] 식약처 식품 알레르기 유발물질 표시 대상(19종)을 기억으로 옮긴 임시 목록이다.
// 최신 목록과 항목 수는 아직 확인하지 않았다 (docs/decisions.md Q5 [확인 필요]). 확인하면 이 파일만 고친다.
// 앱은 이 값을 보여 주기만 하고 판정하지 않는다 (PRD 안 만들 것 3).
export const ALLERGENS = [
  { value: "달걀", label: "달걀(알류)" },
  { value: "우유", label: "우유" },
  { value: "메밀", label: "메밀" },
  { value: "땅콩", label: "땅콩" },
  { value: "대두", label: "대두" },
  { value: "밀", label: "밀" },
  { value: "고등어", label: "고등어" },
  { value: "게", label: "게" },
  { value: "새우", label: "새우" },
  { value: "돼지고기", label: "돼지고기" },
  { value: "복숭아", label: "복숭아" },
  { value: "토마토", label: "토마토" },
  { value: "아황산류", label: "아황산류" },
  { value: "호두", label: "호두" },
  { value: "닭고기", label: "닭고기" },
  { value: "쇠고기", label: "쇠고기" },
  { value: "오징어", label: "오징어" },
  { value: "조개류", label: "조개류(굴·전복·홍합 포함)" },
  { value: "잣", label: "잣" },
] as const;

export const ALLERGEN_VALUES: readonly string[] = ALLERGENS.map((a) => a.value);

// 아이 섹션에 보여 줄 글: "달걀, 우유, 키위"
export function allergyText(child: {
  allergy_status: string;
  allergies: string[] | null;
  allergy_other: string | null;
}) {
  if (child.allergy_status !== "yes") return null;
  const items = [...(child.allergies ?? [])];
  if (child.allergy_other) items.push(child.allergy_other);
  return items.length > 0 ? items.join(", ") : null;
}
