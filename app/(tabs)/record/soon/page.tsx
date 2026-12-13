import { Plus } from "lucide-react";
import { ComingSoon } from "../../coming-soon";

// 홈 기록 버튼 잠·기저귀 자리 (S39·S40). S41a 기록 시트, S20·S22에서 실제 칸으로 바꾼다
export default function RecordSoonPage() {
  return (
    <ComingSoon
      icon={Plus}
      title="이 기록은 곧 열려요"
      sub="잠·기저귀 기록을 여기서 바로 남기게 될 거예요."
    />
  );
}
