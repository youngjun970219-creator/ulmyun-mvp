import { Stethoscope } from "lucide-react";
import { ComingSoon } from "../coming-soon";

// 병원 탭 (S39). 접종·검진·진료는 S52에서 만든다
export default function HospitalPage() {
  return (
    <ComingSoon
      icon={Stethoscope}
      title="병원은 곧 열려요"
      sub="접종·검진·진료 기록을 여기에 모으게 될 거예요."
    />
  );
}
