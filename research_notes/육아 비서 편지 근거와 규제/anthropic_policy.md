# Anthropic 정책(이용 정책·상업 약관·API 데이터 보존)이 "영아 건강 정보를 담은 부모용 데일리 편지" 앱에 주는 제약

조사일: 2026-12-14. 대상: Claude API(`claude-sonnet-5-5`)로 아픈 날 기록 설명, 집에서 돌보는 팁, "기록으로 보면 감기 같은 증상일 수 있어요" 같은 질환 가능성 언급, 식단 제안, 영양 문장을 쓰는 앱.

주의(출처 언어): anthropic.com/legal/aup는 이 환경에서 **한국어 현지화본**으로만 받아졌다(페이지 메타데이터 "Language: Korean", `?hl=en`도 한국어). 그래서 이용 정책 인용은 한국어 원문이다. 영문 원문 문구는 확인하지 못했다.

## 1. 이용 정책(Usage Policy)이 의료를 "고위험 사용 사례"로 두는가, 추가 요구 사항은 무엇인가

### Takeaway
그렇다. 현재 이용 정책(페이지 표기 시행일 2026-12-08)은 의료를 고위험 영역 11개 중 하나로 두고, (1) 자격을 갖춘 사람이 전달 전에 의미 있게 검토하고(human-in-the-loop) (2) 받는 사람에게 AI가 쓰였다고 분명히 알리라고 요구한다. 다만 "특정 개인에게 적용하지 않는 일반 정보", "영양 등 웰빙 콘텐츠", "자격자가 이미 내린 진단 설명"은 제외된다. 우리 편지 문장 중 **특정 아기의 기록(증상)을 해석해 질환 가능성을 말하는 부분**("감기 같은 증상일 수 있어요")이 고위험 정의에 가장 가깝고, 식단·영양 일반 문장은 제외 항목에 들 여지가 크다.

### Cited Findings
- 현재 AUP 페이지 표기 시행일: "Dec 8, 2026". 버전 번호는 없고 "version history" 링크만 있음 — [Anthropic Usage Policy](https://www.anthropic.com/legal/aup)
- 상충: Anthropic 공지 "2026 usage policy update"는 2026-10-08 게시, 시행일 "November 12"로 표기. 12-08 시행 표기와 다르다(그 뒤 추가 개정이 있었을 가능성. 무엇이 바뀌었는지는 확인 못 함) — [2026 usage policy update](https://www.anthropic.com/news/2026-usage-policy-update)
- 같은 공지: 건강에 영향을 줄 수 있는 제품에는 "we require there to be a qualified “human in the loop”" 및 "for the individual affected to be told that AI was used." 고위험 섹션이 "now lists which kinds of recommendations are covered and which are not"라고 함 — [2026 usage policy update](https://www.anthropic.com/news/2026-usage-policy-update)
- 적용 범위 문장: "이 요구 사항은 사용자가 제품이나 서비스를 사용해 다음과 같은 ‘고위험 영역’에 해당하는 권장 사항을 제공할 때 적용됩니다." 영역: 법률, 의료, 금융, 신용, 보험, 주택, 고용, 교육 및 자격, 의료 서비스 접근, 공공 급여 및 서비스, 법적 상태·판결·판정 — [Usage Policy](https://www.anthropic.com/legal/aup)
- 의료 범주 정의: "**의료** — 질환 진단; 용량을 포함한 치료 또는 약물의 권고, 시작, 중단 또는 조정" 그리고 "분류, 진단, 치료 위험·부작용 조언 또는 치료 계획 수립을 위한 개인의 증상·검사 결과 해석". 정신 건강 평가·진단·치료도 포함 — [Usage Policy](https://www.anthropic.com/legal/aup)
- 별도 범주 "의료 서비스 접근": 트리아지(중증도 분류), 대기 우선순위, 치료·돌봄 프로그램 자격 결정 — [Usage Policy](https://www.anthropic.com/legal/aup)
- 사람 검토 요건: "자격을 갖춘 사람이 이를 변경하거나 수정할 수 있는 권한을 갖고 의미 있게 검토해야 합니다." 그 사람이 전달 내용의 정확성·적합성에 책임을 진다 — [Usage Policy](https://www.anthropic.com/legal/aup)
- 자격자 정의: "자격을 갖춘 사람은 해당 분야에서 결과물을 평가할 수 있는 교육을 받았거나 경험이 있는 사람이며, 해당 활동에 대해 관련 법률이 라이선스를 요구하는 경우에는 그 라이선스를 보유한 사람입니다." — [Usage Policy](https://www.anthropic.com/legal/aup)
- AI 사용 고지: "자문을 받거나 고위험 AI 권장 사항을 기반으로 의사 결정을 받은 개인에게는 AI가 해당 자문이나 결정을 생성하는 데 사용되었다는 사실을 명확하게 알려야 합니다." Anthropic·Claude·모델명을 밝힐 의무는 없다 — [Usage Policy](https://www.anthropic.com/legal/aup)
- 고위험과 별개로 소비자 챗봇 고지: "외부 사용자와 직접 소통하는 모든 소비자 대상 챗봇이나 AI 에이전트는 사람이 아닌 AI와 상호작용하고 있다는 사실을 사용자에게 공개해야 합니다." 최소한 각 대화 세션 시작 시 — [Usage Policy](https://www.anthropic.com/legal/aup)
- 제외 항목(우리 앱과 관련 있는 것만):
  - "개인의 상황에 적용하지 않는 일반 정보 또는 교육용 콘텐츠(법률의 내용, 상태나 치료의 작용 방식, 투자의 원리 설명 등 포함)."
  - "수면, 스트레스, 영양, 운동에 대한 교육 등의 웰빙 콘텐츠."
  - "자격을 갖춘 사람이 이미 제공한 조언, 진단, 결정을 설명하거나 이해할 수 있도록 지원하는 행위(추가 고위험 AI 권장 사항이 아닌 경우에 한함)."
  - "사람이 이미 내린 결정을 실행하거나, 모델이 해당 개인에 대해 판단을 하지 않는 고정된 규칙, 수식, 알고리즘을 적용하는 행위."
  - "최종적으로 전달되는 고위험 AI 권장 사항이 아닌 내부 초안 작성, 리서치, 요약 또는 분석." — [Usage Policy](https://www.anthropic.com/legal/aup)
- 정책에는 증상 체커, 소비자 건강 앱, 보호자(부모)가 자녀 대신 받는 경우에 대한 예시가 없다. "식단"이라는 단어도 없고, "영양"은 웰빙 제외 예시에만 나온다 — [Usage Policy](https://www.anthropic.com/legal/aup)
- 의료 허위정보 금지: "의료, 건강, 과학 분야와 관련하여 거짓되거나 오인할 수 있는 정보를 생성 또는 배포하는 행위" — [Usage Policy](https://www.anthropic.com/legal/aup)
- 2024년부터 고위험에 "integrations of our API that affect healthcare decisions"가 포함됐고, 정책은 특정 업종을 일괄 금지하지 않는다고 밝힘 — [Updating our Usage Policy (2024)](https://anthropic.com/news/updating-our-usage-policy)

### Inferences
- 아기 기록을 해석해 "감기 같은 증상일 수 있어요"라고 쓰는 것은 "개인의 증상 해석(분류·진단 목적)"에 가까워 고위험 의료 요건(전문가 사전 검토 + AI 고지)에 걸릴 가능성이 높다. MVP에서 소아과 전문가가 매 편지를 검토하는 구조가 없다면, 질환명 추정 문장은 빼거나 "일반 정보"로 바꾸는 쪽(예: "기침·콧물이 있는 날 집에서 살펴볼 점은…")이 안전하다.
- 해열제 용량·복용 시작/중단 권고는 정의에 명시돼 있어 확실히 고위험이다. 편지에서 금지할 문장 유형으로 다루는 게 맞다.
- "병원에 가야 하는지" 판단은 "의료 서비스 접근(트리아지)" 범주에 걸릴 수 있다. 한국 공식 기준(예: 질병관리청·대한소아청소년과학회 자료)의 고정 규칙을 그대로 보여 주는 방식은 "모델이 판단하지 않는 고정 규칙 적용" 제외에 들 여지가 있다(해석이며 Anthropic 예시로 확인된 것은 아님).
- 일반 식단·영양 교육 문장은 웰빙 제외에 들 가능성이 크다. 다만 특정 아기 상태(예: 설사 중)에 맞춘 치료성 식이 지시는 경계가 애매하다.
- 편지는 대화형 챗봇은 아니지만, 고위험 해당 여부와 무관하게 "AI가 쓴 편지"임을 분명히 표시하는 게 두 조항을 모두 만족시키는 가장 싼 방법이다.
- 받는 "개인"이 아기인지 부모인지 정책이 따로 정하지 않는다. 실무상 부모에게 고지하면 된다고 보는 것이 합리적이나 추정이다.

### Gaps
- 이용 정책 영문 원문 문구: 이 환경에서 한국어 현지화본만 받아져 영어 인용은 찾지 못함.
- 11-12 시행본과 12-08 시행본 사이의 변경 내용: 찾지 못함(version history 페이지 URL을 얻지 못함).
- 부모가 자녀 대신 받는 경우, 소비자 건강 앱, 증상 체커에 대한 Anthropic의 공식 예시나 FAQ: 찾지 못함.

## 2. 미성년자·아동 데이터 관련 규칙

### Takeaway
이용 정책은 미성년자를 "18세 미만"으로 정의하고, **미성년자가 직접 사용하는** 제품에 추가 지침(연령 확인, 콘텐츠 필터, 모니터링, AI 고지, COPPA 등 준수)을 요구한다. 우리 앱처럼 사용자가 부모이고 아기는 데이터 주체일 뿐인 경우를 직접 다루는 조항은 없다. 아동 데이터 처리에 대한 별도 금지 조항도 없고, 건강 데이터를 허가 없이 오용·수집하지 말라는 일반 프라이버시 조항만 있다.

### Cited Findings
- 정의: "미성년자 또는 아동은 관할권에 관계없이 18세 미만의 모든 개인으로 정의됩니다." — [Usage Policy](https://www.anthropic.com/legal/aup)
- "미성년자에게 제공되는 제품은 지원 문서에 명시된 추가 가이드라인 및 모든 관련 법률을 준수해야 합니다." — [Usage Policy](https://www.anthropic.com/legal/aup)
- 프라이버시 조항: "비공개 연락처 정보, 건강 데이터, 생체인식 또는 신경 데이터(얼굴 인식 포함), 기밀 또는 독점 데이터와 같은 비공개 정보를 허가 받지 않고 오용, 수집, 요청하거나 접근 권한을 취득하는 행위" 금지 — [Usage Policy](https://www.anthropic.com/legal/aup)
- 아동 안전 섹션은 CSAM(AI 생성물 포함)·그루밍·학대를 다룸. 아동 데이터 처리 동의 조항은 없음 — [Usage Policy](https://www.anthropic.com/legal/aup)
- 미성년자 대상 조직 가이드(최종 수정 2026-03-16): 적용 범위는 "providing minors with the ability to directly interact with products that incorporate our API(s)". 권장 조치: "Age verification systems…", "Content moderation and filtering…", "Monitoring and reporting mechanisms…". "Organizations must disclose to their users that they are interacting with an AI system rather than a human." COPPA 등 "all applicable child safety and data privacy regulations" 준수 책임. Anthropic이 주기적으로 감사하고 위반 시 계정 정지 가능 — [Guidelines for organizations serving minors](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors)
- AUP가 추가로 가리키는 문서: 개발자용 아동 안전 가이드 https://support.claude.com/en/articles/15591275-child-safety-guidance-for-developers, 세이프가드 모음 https://support.claude.com/en/collections/4078535-safeguards — [Usage Policy](https://www.anthropic.com/legal/aup) (두 문서 본문은 읽지 않음)
- 상업 약관에는 18세 미만 사용자 관련 조항이 없고 "Services under these Terms are not for consumer use."라고만 함(API를 소비자 앱에 통합하는 것 자체를 막는 뜻은 아니며, Anthropic 서비스를 고객사가 쓰는 계약이라는 의미) — [Commercial Terms](https://www.anthropic.com/legal/commercial-terms)

### Inferences
- 부모만 앱을 쓴다면 미성년자 대상 가이드(직접 상호작용 조건)는 적용되지 않을 가능성이 높다. 가입 시 성인(보호자) 확인 정도는 두는 게 좋다.
- 아기 건강 기록은 "건강 데이터"이므로 부모의 명시적 동의 아래 수집·전송해야 AUP 프라이버시 조항과 충돌하지 않는다. 실제 동의 요건은 한국 개인정보보호법(만 14세 미만 아동은 법정대리인 동의, 건강정보는 민감정보)이 정한다. 한국 법 내용은 이 노트 범위 밖이다.

### Gaps
- "child-safety-guidance-for-developers" 문서 본문: 읽지 못함.
- 부모가 영아 데이터를 입력하는 앱에 대한 Anthropic 측 명시 지침: 찾지 못함.

## 3. API 데이터 보존 기간, 학습 사용 여부, ZDR, 처리 지역

### Takeaway
API 입력·출력은 모델 학습에 쓰이지 않는다(상업 약관). 표준 보존은 30일 이내 자동 삭제지만, 정책 위반으로 플래그되면 입력·출력 최대 2년, 분류 점수 최대 7년 보존. ZDR은 영업팀을 통해 조직 단위로 신청해야 하며(셀프 서비스 아님), `claude-sonnet-5-5`는 30일 보존 의무 "Covered Model"이 아니므로 ZDR 대상이 될 수 있다. 저장 위치(workspace geo)는 현재 미국만 있고, 추론 위치는 기본 `global`(어느 지역이든), `us` 지정 시 1.1배 가격. 한국·아시아 리전은 없다.

### Cited Findings
- 학습 금지: "Anthropic may not train models on Customer Content from Services." (Customer Content = Inputs + Outputs). 약관 시행일 표기 Jun 17, 2025 — [Commercial Terms](https://www.anthropic.com/legal/commercial-terms)
- 문서 쪽 표현: "Retained data is never used for model training without your express permission." — [API and data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)
- 표준 보존(프라이버시 센터, 최종 수정 2026-07-01): "we automatically delete inputs and outputs on our backend within 30 days of receipt or generation". 플래그 시 "We retain inputs and outputs for up to 2 years", "trust and safety classification scores for up to 7 years." — [How long do you store my organization's data?](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data)
- 문서 쪽 표현은 다르다: "Conversation content (your prompts and Claude’s outputs) is not retained by default; the exception is Covered Models, which require 30-day retention." 또 "if a chat or session is flagged, Anthropic may retain inputs and outputs for up to 2 years." — [API and data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention). (프라이버시 센터의 "30일 이내 삭제"와 문서의 "기본 미보존"이 표현상 상충. 보수적으로는 최대 30일 보존으로 보고 설명하는 게 안전)
- Legacy ZDR: "Anthropic does not store customer prompts or responses at rest after the API response is returned." 신청: "contact the Anthropic sales team". 조직별로 따로 켜야 함. ZDR 조직은 브라우저에서 직접 API 호출 불가(CORS 거부) — [API and data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)
- ZDR 비대상: Console/Playground, Batch API(29일 보존), Files API, code execution(최대 30일), MCP connector, Agent Skills, Managed Agents, 사용자 프로필 API 등 — [API and data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)
- 30일 보존 의무 Covered Models: Claude Fable 5.2/5.1/5, Claude Mythos 5.2/5.1/5. Sonnet 5.5는 목록에 없음 — [API and data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)
- HIPAA readiness(BAA 체결, Console에서 셀프 활성화 가능, 한번 켜면 끌 수 없음)도 있으나 미국 HIPAA용. "Do not include PHI in JSON schema definitions." — [API and data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)
- 처리 위치: `inference_geo` 값은 `"global"`(기본, "Inference may run in any available geography")과 `"us"`뿐. "Currently, `"us"` is the only available workspace geo."(저장·엔드포인트 처리 위치). `claude-sonnet-5-5` 지원. US 전용 추론은 "priced at 1.1x the standard rate" — [Data residency](https://platform.claude.com/docs/en/manage-claude/data-residency)
- 데이터 처리는 DPA에 따름: "Data submitted through the Services will be processed in accordance with the" Anthropic Data Processing Addendum. 고객은 사용자에게 출력의 사실 주장을 독립적으로 확인해야 한다고 알릴 의무(D.3) — [Commercial Terms](https://www.anthropic.com/legal/commercial-terms)

### Inferences
- 한국 이용자 아기 건강정보가 미국(저장)과 임의 지역(추론, 기본값)으로 넘어가므로 국외 이전 고지·동의가 필요하다(한국 개인정보보호법 사항, 이 노트에서는 미검증).
- MVP에서는 ZDR 없이 표준 보존(최대 30일, 플래그 시 최대 2년)을 전제로 개인정보처리방침에 적고, 아기 실명·생년월일 등 식별자를 프롬프트에서 빼는 가명 처리가 현실적인 대응이다.
- Batch API로 편지를 하룻밤에 몰아 생성하면 비용은 줄지만 29일 보존이 붙고 ZDR 대상에서 빠진다는 점을 감안해야 한다.

### Gaps
- `claude-sonnet-5-5`의 기본 보존이 "0일(미보존)"인지 "30일 이내"인지: 두 공식 출처 표현이 달라 확정 못 함.
- DPA 본문(하위처리자, 국외 이전 조항): 읽지 못함.
- 상업 약관 표기 시행일(2025-06-17)이 2026-12 시점 최신인지: 다른 버전을 찾지 못함.

## 4. 의료 인접 소비자 앱 구축 가이드, 가드레일, 거절(stop_reason "refusal")·안전 분류기

### Takeaway
Anthropic 문서에 "의료 소비자 앱 구축" 전용 가이드는 찾지 못했다. 관련된 것은 (1) 환각 줄이기 가이드, (2) Sonnet 5.5 등에 붙은 안전 분류기의 `stop_reason: "refusal"` 처리 문서다. 거절 카테고리는 cyber, cryptanalysis, bio, frontier_llm, reasoning_extraction, general_harms로 **의료·건강 전용 카테고리는 없다**. 우리 편지 프롬프트에서 실제로 걸릴 수 있는 것은 "추론 과정을 출력에 쓰라"는 지시(reasoning_extraction, 과금됨)와 드물게 general_harms 정도다.

### Cited Findings
- Sonnet 5.5 포함 모델은 안전 분류기를 내장: "include safety classifiers that can decline a request. When that happens, you receive a normal response, not an error, with `stop_reason: "refusal"`." — [Refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback)
- 카테고리 표: `cyber`(과금 안 함), `cryptanalysis`(안 함), `bio`(과금), `frontier_llm`(과금), `reasoning_extraction`(과금), `general_harms`("falls under a usage-policy area outside the other named categories", 과금 안 함). `category`·`explanation`이 `null`일 수도 있음 — [Refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback)
- `reasoning_extraction`은 `<thinking>`/scratchpad 섹션이나 JSON의 `reasoning` 필드를 요구하는 프롬프트에서 주로 발생. Sonnet 5.5도 해당. 대체 모델로 재시도하지 말고 프롬프트를 고치라고 함 — [Refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback)
- 과금: 출력 전 거절은 bio/frontier_llm/reasoning_extraction만 과금. 스트림 중간 거절은 입력 + 이미 나온 출력 과금. 부분 출력은 "treat any partial output as incomplete and discard it." — [Refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback)
- 서버 측 대체 모델: `fallbacks: "default"` + 베타 헤더 `server-side-fallback-2026-07-01`, 또는 최대 3개 모델 지정. Batch API에서는 미지원 — [Refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback)
- 거절은 HTTP 200: "Refusals are responses, not errors." 배치에서는 succeeded 결과로 `stop_reason: "refusal"`이 옴. 거절 후 "you must reset the conversation context before continuing." 권장: 거절 모니터링, 사용자용 안내 문구, 패턴 추적 — [Handle streaming refusals](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/handle-streaming-refusals)
- 거절 유형 3가지: 스트리밍 분류기(`stop_reason: refusal`), 입력·저작권 검증(400), 모델 자체 거절(일반 텍스트) — [Handle streaming refusals](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/handle-streaming-refusals)
- 환각 줄이기: "모른다"고 말할 수 있게 허용, 제공 문서만 쓰도록 지시, 인용·출처 달기, 그리고 기법이 환각을 없애지 못하니 고위험 결정에서는 검증하라는 취지 — [Reduce hallucinations](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations)
- 자해·자살 관련 안전장치 문서: https://support.claude.com/en/articles/13171706-crisis-helpline-support-in-claude — [Usage Policy](https://www.anthropic.com/legal/aup)에서 링크(본문 미확인)

### Inferences
- 편지 생성 코드는 `stop_reason`을 반드시 확인하고, `refusal`이면 부분 출력을 버리고 "오늘 편지를 준비하지 못했어요" 같은 대체 문구 또는 재시도로 처리해야 한다. 거절은 200 응답이라 에러율 모니터링으로는 안 잡힌다.
- 프롬프트에 "먼저 근거를 생각해서 <reasoning>에 써라" 같은 구조를 넣으면 Sonnet 5.5에서 reasoning_extraction 거절(과금)이 날 수 있다. 근거 추적이 필요하면 adaptive thinking이나 "근거 출처 ID 필드"처럼 추론 자체가 아닌 형태로 받는다.
- 한국 공식 자료(질병관리청 등)를 프롬프트에 넣고 "제공 문서만 쓰라"고 지시하는 방식은 환각 가이드와 맞고, AUP의 "일반 정보" 제외에도 가까워진다(추정).

### Gaps
- 의료·건강 소비자 앱용 Anthropic 공식 구축 가이드나 시스템 프롬프트 예시: 찾지 못함.
- Anthropic이 의료 정보 출력 자체를 분류기로 막는지: 거절 카테고리에 의료 항목이 없다는 것만 확인. 모델 자체 거절(일반 텍스트) 경향은 문서에서 찾지 못함.
- 개발자용 아동 안전 가이드, 위기 상담 안내 문서 본문: 읽지 못함.
