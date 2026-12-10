import { Plus } from "lucide-react";
import { ComingSoon } from "../coming-soon";

// 가운데 + (S39, decisions Q36). S15에서 실제 기록 화면으로, S41a에서 기록하기 시트로 바꾼다
export default function RecordPage() {
  return (
    <ComingSoon
      icon={Plus}
      title="기록하기는 곧 열려요"
      sub="먹이기·기저귀·잠 기록을 여기서 바로 남기게 될 거예요."
    />
  );
}
