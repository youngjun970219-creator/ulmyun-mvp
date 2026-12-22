import { Card, Notice, Page, PageTitle } from "@/components/ui";

// 임시 개인정보 안내. 이미 확정한 사실(docs/decisions.md Q14)만 적었다.
// 정식 개인정보처리방침(목적, 삭제 요청 방법 포함)은 2주차 배포 전에 준비한다. (slices.md "확인 필요" 5번)
export default function PrivacyPage() {
  return (
    <Page className="text-sm leading-relaxed break-keep">
      <PageTitle>개인정보 안내 (임시)</PageTitle>
      <Notice>
        정식 개인정보처리방침은 서비스를 배포하기 전에 준비해요. 지금은 정해진 내용만 적어요.
      </Notice>

      <Card>
        <Section title="받는 것">
          구성원의 이메일(집을 만든 사람과 초대받은 사람 모두, 12/9 변경), 구성원 표시 이름, 아이
          별명·생년월일·성별(고를 때만)·알레르기, 아이 사진(넣을 때만, 같은 집 구성원만 보고 지우면 바로 삭제), 먹이기·기저귀·수면·활동·투약·체온·성장 기록, 이유식, 장 본 재료.
          영수증·주문내역 사진과 기저귀 사진은 보호자가 고를 때만 받아요.
        </Section>
        <Section title="받지 않는 것">아이 실명, 전화번호, 주소</Section>
        <Section title="건강 정보">
          알레르기, 투약, 체온, 성장, 기저귀(사진 포함) 기록은 건강 정보라서 따로 동의를 받아요.
          동의하지 않으면 그 기록만 쓸 수 없어요.
        </Section>
        <Section title="재료 사진 (사진으로 담기)">
          사진으로 담기를 쓰기 전에 따로 동의를 받아요. 재료 사진은 Google Gemini(무료, 국외)로 보내
          재료 이름을 찾고, Google이 서비스 개선에 쓰며 사람이 볼 수 있어요. 보내기 전에 위치 같은
          사진 정보를 지우고, 아이 이름 · 집 정보는 보내지 않아요. 사진은 같은 집 구성원만 보는 곳에
          보관해요. 동의는 설정 › 앱 설정에서 끌 수 있어요.
        </Section>
        <Section title="영수증 · 주문내역 (영수증으로 담기)">
          영수증으로 담기를 쓰기 전에 따로 동의를 받아요. 영수증 · 주문내역 사진은 Google로 보내지
          않아요. 휴대폰 안에서 글자를 읽고, 카드 · 승인 · 전화번호 같은 긴 숫자와 결제 · 주소 · 받는 분
          줄을 가린 뒤 글자만 Google Gemini(무료, 국외)로 보내 산 품목을 찾아요. Google이 서비스 개선에
          쓰며 사람이 볼 수 있고, 가게 이름처럼 가리지 못한 글자가 남을 수 있어요. 영수증 사진은 사진
          정보를 지우고 같은 집 구성원만 보는 곳에 보관해요. 동의는 설정 › 앱 설정에서 끌 수 있어요.
        </Section>
        <Section title="누가 볼 수 있나요">같은 집 구성원만 볼 수 있어요.</Section>
        <Section title="보관 기간">탈퇴하거나 요청할 때까지 보관하고, 요청하면 바로 지워요.</Section>
      </Card>

      <p className="text-xs text-muted">
        글꼴: Pretendard (SIL Open Font License 1.1) · 아이콘: Lucide (ISC License)
      </p>
    </Page>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line pt-3 first:border-t-0 first:pt-0">
      <h2 className="mb-1 text-base font-bold">{title}</h2>
      <p>{children}</p>
    </section>
  );
}
