import { Ruler } from "lucide-react";
import { ComingSoon } from "../coming-soon";

// 홈 아이 카드의 [성장] 버튼 (S40). 성장 기록·그래프는 S24에서 만든다
export default function GrowthPage() {
  return (
    <ComingSoon
      icon={Ruler}
      title="성장은 곧 열려요"
      sub="키·몸무게·머리둘레 기록을 여기에서 보게 될 거예요."
    />
  );
}
