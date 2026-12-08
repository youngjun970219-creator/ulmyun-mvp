// 임시 개인정보 안내. 이미 확정한 사실(docs/decisions.md Q14)만 적었다.
// 정식 개인정보처리방침(목적, 삭제 요청 방법 포함)은 2주차 배포 전에 준비한다. (slices.md "확인 필요" 5번)
export default function PrivacyPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 p-6 text-sm">
      <h1 className="text-2xl font-semibold">개인정보 안내 (임시)</h1>
      <p className="rounded border p-3">
        정식 개인정보처리방침은 서비스를 배포하기 전에 준비해요. 지금은 정해진
        내용만 적어요.
      </p>

      <section>
        <h2 className="font-semibold">받는 것</h2>
        <p>
          집을 만든 사람의 이메일, 구성원 표시 이름, 아이 별명·생년월일·알레르기,
          먹이기·기저귀·수면·활동·투약·체온·성장 기록, 이유식, 장 본 재료.
          영수증·주문내역 사진과 기저귀 사진은 보호자가 고를 때만 받아요.
        </p>
      </section>
      <section>
        <h2 className="font-semibold">받지 않는 것</h2>
        <p>아이 실명, 전화번호, 주소</p>
      </section>
      <section>
        <h2 className="font-semibold">건강 정보</h2>
        <p>
          알레르기, 투약, 체온, 성장, 기저귀(사진 포함) 기록은 건강 정보라서
          따로 동의를 받아요. 동의하지 않으면 그 기록만 쓸 수 없어요.
        </p>
      </section>
      <section>
        <h2 className="font-semibold">누가 볼 수 있나요</h2>
        <p>같은 집 구성원만 볼 수 있어요.</p>
      </section>
      <section>
        <h2 className="font-semibold">보관 기간</h2>
        <p>탈퇴하거나 요청할 때까지 보관하고, 요청하면 바로 지워요.</p>
      </section>
    </main>
  );
}
