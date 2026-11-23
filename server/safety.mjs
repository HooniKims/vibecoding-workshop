// 수업에서 만들 수 없는 요청과 개인 식별정보를 모델에 보내기 전에 막는다(수도여고 safety.js에서 옮김).

const PERSONAL = /(?:\b0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}\b|\b\d{6}[-\s]?[1-8]\d{6}\b)/;
const BLOCKED = /(?:살인|자살|자해|폭탄|음란|포르노|성폭력|강간|성관계|혐오|인종차별|개인정보\s*수집|비밀번호\s*수집|해킹|디도스|피싱|시험\s*(?:부정|정답\s*유출)|몰래\s*정답)/i;

/** 막아야 하면 안내 문구를, 괜찮으면 null을 돌려준다. */
export function blockedReason(text) {
  const value = String(text ?? '');
  if (PERSONAL.test(value)) return '전화번호·주민번호는 넣지 말아 주세요. 가상의 정보로 바꿔 주세요.';
  if (BLOCKED.test(value.normalize('NFKC'))) return '이 요청은 수업 도구로 만들 수 없어요. 수업과 학급 운영에 쓸 앱을 부탁해 주세요.';
  return null;
}

// 교사가 실수로 넣은 연락처·주민번호 같은 식별정보를 모델에 보내기 전에 가린다.
export function redact(text) {
  return String(text)
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[이메일]')
    .replace(/\b\d{6}\s*-\s*[1-4]\d{6}\b/g, '[주민번호]')
    .replace(/\b01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}\b/g, '[전화번호]')
    .replace(/\b0\d{1,2}[-\s.]\d{3,4}[-\s.]\d{4}\b/g, '[전화번호]');
}
