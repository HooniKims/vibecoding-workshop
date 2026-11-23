// 교사 바이브코딩 연수 발표 슬라이드 22장 × 3단계 (90분).
// 1부(1–10장)는 학교 사례 없이 개념과 용어를 잡는 개념편이다. 유튜브 영상과 같은 내용으로 쓴다.
// 2부(11–14장)는 연수 사이트 시연, 15장은 휴식, 3부(16–20장)는 개인 실습, 4부(21–22장)는 함께 보기와 마무리다.
// 학교 에이전트 강의의 발표 틀(상단 한 줄, 왼쪽 위 제목, 가운데 그림·도식, 아래 왼쪽 자막판, 하단 진행선)을 그대로 따른다.
// 장면의 그림은 장 번호가 아니라 art 키(stage-illustrations.js의 장면 이름)로 고른다.

const scene = (title, headline, steps, options = {}) => ({ title, headline, steps, ...options });
const beat = (heading, detail, focus, extra = {}) => ({ heading, detail, focus, ...extra });

import { ROULETTE_EXAMPLE, ROULETTE_REQUEST } from './practice-templates.js';

const COURSE = '내 수업에 필요한 작은 도구 만들기';

const DEMO_FIELDS = [
  ['템플릿', '순서·뽑기 › 우리 반 발표 순서'],
  ['프롬프트', '1모둠부터 4모둠까지 한 번씩, 전체 순서를 한눈에'],
  ['결과', '실행 화면 · 코드 보기']
];

// 시연의 앞뒤 화면에서 같은 순서를 써야 표시 방식의 차이를 비교할 수 있다.
const DEMO_ORDER = ['3모둠', '1모둠', '4모둠', '2모둠'];

export const slides = [
  // ── 1부 · 개념편 (00–28분) ─────────────────────────────
  scene('바이브코딩이란?', '<em>바이브코딩</em>이란?', [
    beat('사람의 말로 부탁합니다', '바이브코딩은 만들고 싶은 프로그램을 말이나 글로 설명하고, AI가 쓴 코드를 실행해 보며 고쳐 가는 방식입니다.', '만들고 싶은 것을', { secondLine: '내 말로 부탁합니다' }),
    beat('AI가 코드를 씁니다', 'AI가 부탁을 읽고 컴퓨터가 실행할 명령을 씁니다. 그 명령을 코드라고 합니다.', '사람의 말에서', { secondLine: '컴퓨터가 실행할 코드로' }),
    beat('써 보고 다시 말합니다', '5분 타이머를 돌려 보니 끝나는 때를 놓치기 쉽습니다. “1분 남으면 색을 바꿔 줘.” 이렇게 직접 써 보고 바꿀 점을 다시 말합니다.', '실행해 보고', { secondLine: '바꿀 점을 말합니다' })
  ], { kind: 'cover', unit: '바이브코딩의 뜻', art: 1, stage: 'concept-intro' }),

  scene('카파시는 왜 ‘바이브코딩’이라 불렀을까?', '카파시는 왜 <em>바이브코딩</em>이라 불렀을까?', [
    beat('2025년 2월의 글', 'AI 연구자 안드레이 카파시는 주말에 작은 프로그램을 만들던 경험을 소셜 미디어에 소개했습니다.', '2025년 2월', { secondLine: '안드레이 카파시' }),
    beat('키보드에서 손을 떼고', '카파시는 음성으로 AI에게 수정을 부탁했습니다. AI가 코드를 어떻게 바꿨는지 일일이 읽지 않고 프로그램을 실행해 봤다고 썼습니다.', '말로 수정을 부탁하고', { secondLine: '바로 실행해 봅니다' }),
    beat('그가 붙인 이름', '영어로 ‘vibe’는 느낌이나 분위기를 뜻합니다. 카파시는 실행한 화면을 보고 감을 잡아 고칠 점을 다시 말하는 방식에 이 이름을 붙였습니다.', '결과를 보며 이어 가는', { secondLine: 'vibe coding' })
  ], { kind: 'cover', unit: '이름의 유래', art: 2, stage: 'concept-name' }),

  scene('프롬프트 · 코드 · 버전', '부탁하고, 만들고, <em>쌓아 가기</em>', [
    beat('프롬프트', 'AI에게 보내는 부탁의 글을 프롬프트라고 합니다. 무엇을, 누가, 어떻게 쓸지 적을수록 원하는 결과에 가까워집니다.', '프롬프트'),
    beat('코드: HTML · CSS · JavaScript', '브라우저에서 여는 웹 앱의 코드는 세 가지 재료로 나뉩니다. HTML은 글자와 버튼을, CSS는 색과 크기를, JavaScript는 눌렀을 때 일어날 일을 정합니다.', 'HTML · CSS · JS'),
    beat('실행과 버전', '코드를 실행해 화면을 확인합니다. 고쳐 달라고 할 때마다 새 결과가 생기고, 이것을 v1, v2처럼 버전으로 남겨 둡니다.', '실행 → v1 → v2')
  ], {
    kind: 'split', unit: '기본 용어 ①', plate: 'toolkit', art: 't1', stage: 'concept-terms',
    lines: [['부탁', '“5분 타이머를 만들어 줘.”'], ['코드', '내용 · 모양 · 동작'], ['버전', '고칠 때마다 하나씩']]
  }),

  scene('블록 세계의 비밀', '블록 게임 속 <em>세 가지 일</em>', [
    beat('화면의 재료', 'HTML은 화면에 놓을 글자와 버튼을, CSS는 색과 크기를, JavaScript는 눌렀을 때 일어날 일을 정합니다.', '00:15'),
    beat('코인에 닿으면', '캐릭터가 코인에 닿는 순간 숫자가 하나 올라갑니다. 이 숫자를 누가 올려 주는지 영상에서 찾아보세요.', '00:36'),
    beat('다시 접속하면', '게임을 껐다 켜도 코인 수와 레벨이 그대로입니다. 어디엔가 적어 두었기 때문입니다.', '01:12')
  ], { kind: 'film', unit: '영상 · 1분 48초', plate: 'blocks', art: 5 }),

  scene('프런트엔드', '눈으로 보고 손으로 누르는 <em>화면</em>', [
    beat('보고 누르는 부분', '프런트엔드는 쓰는 사람이 눈으로 보고 손으로 누르는 부분입니다. 게임에서는 방향키에 따라 캐릭터가 움직이는 화면입니다.', '게임 화면'),
    beat('AI 채팅 창도', 'AI 채팅 창에 부탁을 적고 ‘보내기’를 누르면, 내 말이 말풍선으로 올라갑니다. 이 화면도 프런트엔드입니다.', '입력창 · 보내기'),
    beat('앱의 버튼과 결과', '앱에서 버튼을 누르면 화면이 바로 바뀝니다. 5분 타이머라면 ‘시작’을 누를 때 남은 시간이 1초씩 줄어듭니다.', '버튼 → 결과')
  ], {
    kind: 'split', unit: '웹 앱의 구조', plate: 'blocks', art: 6, stage: 'concept-front',
    lines: [['이동', '캐릭터가 한 칸 옮겨 감'], ['표시', '내 부탁이 말풍선으로'], ['결과', '누르면 화면이 바뀜']]
  }),

  scene('백엔드', '화면 뒤에서 <em>규칙대로 처리하는</em> 부분', [
    beat('요청을 받아 처리하는 부분', '백엔드는 화면에서 온 요청을 받아 정해 둔 규칙에 따라 처리하는 부분입니다. 쓰는 사람의 눈에는 보이지 않습니다.', '규칙대로 처리'),
    beat('게임의 규칙 확인', '캐릭터가 코인에 닿았다는 요청이 오면, 백엔드가 규칙에 맞는지 확인하고 코인 수를 하나 올립니다.', '코인 +1'),
    beat('부탁을 AI에 전하는 백엔드', '‘보내기’를 누르면 화면 뒤의 백엔드(서버)가 부탁을 AI에 전합니다. 돌아온 코드에 위험한 부분이 없는지 검사한 뒤 저장합니다.', 'AI에 부탁 전달')
  ], {
    kind: 'split', unit: '웹 앱의 구조', plate: 'blocks', art: 7, stage: 'concept-back',
    lines: [['받기', '요청을 받아 규칙을 찾음'], ['확인', '규칙에 맞으면 코인 +1'], ['전달', '부탁 → AI → 코드 검사']]
  }),

  scene('데이터베이스', '창을 닫아도 남는 <em>기록</em>', [
    beat('적어 두는 곳', '데이터베이스는 정보를 정해진 칸에 적어 두는 저장소입니다. 게임은 코인 수와 레벨을 이곳에 적습니다.', '코인 03 · 레벨 02'),
    beat('게임 다시 켜기', '게임을 다시 켜면 백엔드가 데이터베이스에서 코인 수와 레벨을 꺼내 화면에 보여 줍니다.', '기록 꺼내기'),
    beat('내 앱의 버전', '만든 앱도 v1, v2처럼 버전마다 데이터베이스에 적어 둡니다. 창을 닫았다 열어도 지난 버전을 다시 꺼낼 수 있습니다.', 'v1 · v2')
  ], {
    kind: 'split', unit: '웹 앱의 구조', plate: 'blocks', art: 8, stage: 'concept-db',
    lines: [['적기', '코인 03 · 레벨 02'], ['꺼내기', '다시 켜도 03 · 02'], ['다시 열기', '창을 닫아도 v1, v2']]
  }),

  scene('서버 · 주소 · 배포', '누구나 열 수 있게 <em>배포하기</em>', [
    beat('서버', '서버는 늘 켜져 있으면서 요청이 오면 화면과 데이터를 보내 주는 컴퓨터입니다. 내 노트북을 꺼도 서버에 올린 앱은 계속 열립니다.', '서버'),
    beat('주소와 QR', '서버에 올린 앱은 주소(URL)로 찾아갑니다. 주소를 QR로 바꾸면 누구나 휴대전화 카메라로 바로 엽니다.', '주소 · QR'),
    beat('배포', '만든 앱을 서버에 올려 다른 사람이 주소로 열 수 있게 하는 일을 배포라고 합니다. 고친 버전을 같은 주소에 다시 올리면 주소는 그대로이고 화면만 바뀝니다.', '배포')
  ], {
    kind: 'split', unit: '기본 용어 ②', plate: 'toolkit', art: 't2', stage: 'concept-deploy',
    lines: [['서버', '늘 켜져 있는 컴퓨터'], ['주소', 'vibecoding.alluser.kr/…'], ['배포', '올리고 → 주소 건네기']]
  }),

  scene('실제 배포 · 등촌 룰렛', '강사가 만든 앱은 <em>이렇게 배포했습니다</em>', [
    beat('코드를 GitHub에 올리기', 'AI와 함께 만든 등촌 룰렛의 코드는 GitHub(깃허브)라는 코드 보관소에 올려 둡니다. 고칠 때마다 바뀐 내용이 기록됩니다.', 'GitHub에 올리기', { note: '내 컴퓨터의 코드 → GitHub' }),
    beat('Vercel이 가져가 배포', 'Vercel(버셀) 같은 배포 서비스가 GitHub의 코드를 가져가 서버에 올립니다. 새 코드를 올리면 자동으로 다시 배포됩니다.', 'Vercel이 자동 배포', { note: 'GitHub → Vercel → 서버' }),
    beat('주소로 누구나', '주소만 있으면 누구나 브라우저에서 경주를 봅니다. 먼저 도착한 구슬부터 순서가 정해집니다.', '주소로 누구나 열기', { note: 'dcmsroulette.vercel.app' })
  ], { kind: 'race', unit: '실제 배포 예시', plate: 'stage', art: 4 }),

  scene('바이브코딩의 과정', '작은 앱 하나, <em>어떻게 만들까요?</em>', [
    beat('기획하고 AI에 부탁하기', '누가, 언제, 어디서 쓸지 먼저 정합니다. 그다음 무엇을 만들지 프롬프트로 적어 AI에게 부탁합니다.'),
    beat('실행해 보고 고치기', '만든 앱을 직접 눌러 보며 생각한 대로 되는지 확인합니다. 아쉬운 점은 같은 대화에서 한 가지씩 고쳐 달라고 합니다.'),
    beat('배포와 사후 관리', '서버에 올려 주소를 건넵니다. 써 본 사람의 의견을 듣고, 고친 버전을 같은 주소에 다시 올립니다.')
  ], { kind: 'lifecycle', unit: '바이브코딩의 과정', plate: 'classroom', art: 9, stage: 'concept-loop' }),

  // ── 2부 · 연수 사이트 시연 (28–40분) ─────────────────────────
  scene('수업 코드로 입장', '수업 코드로 <em>입장</em>', [
    beat('입장 주소 열기', '화면의 QR을 휴대전화 카메라로 비추거나, 노트북 브라우저에 입장 주소를 입력합니다.', 'QR 읽기'),
    beat('수업 코드와 별명 쓰기', '여섯 자리 수업 코드와 부르기 쉬운 별명을 적습니다. 강사의 ‘참가자 현황’에는 이 별명이 보입니다.', '코드 · 별명'),
    beat('강사와 같은 장 보기', '입장하면 강사가 넘기고 있는 장이 열립니다. 다른 장을 보다가도 ‘강사 화면 따라가기’로 돌아옵니다.', '강사 화면 따라가기')
  ], { kind: 'join', unit: '수업 입장', plate: 'classroom', plateFallback: 'student', art: 3, stage: 'live-join' }),

  scene('시연 ① 템플릿으로 첫 버전 만들기', '우리 반 발표 순서를 <em>말로 부탁해요</em>', [
    beat('템플릿 고르기', '‘내 실습’에서 순서·뽑기의 ‘우리 반 발표 순서’를 고릅니다. 템플릿의 프롬프트가 입력창에 그대로 펼쳐집니다.', '템플릿 고르기', { build: 'form', fill: 1 }),
    beat('프롬프트 읽고 보내기', '명단과 보여 줄 방식을 읽고 우리 반에 맞게 고친 뒤 ‘보내기’를 누릅니다. AI가 HTML·CSS·JavaScript로 앱을 만듭니다.', '보내기', { build: 'making' }),
    beat('실행 화면과 코드', 'v1이 생기면 ‘실행 화면’에서 눌러 보고, ‘코드 보기’에서 AI가 쓴 HTML·CSS·JavaScript를 확인합니다.', 'v1 · 코드 보기', { preview: 'ready' })
  ], { kind: 'app', unit: '강사 시연', plate: 'classroom', fields: DEMO_FIELDS, art: 11, stage: 'live-template' }),

  scene('시연 ② 뽑아 보고 배포하기', '휴대전화에서 <em>주소로 열어 볼까요?</em>', [
    beat('순서 뽑고 배포하기', '‘순서 뽑기’로 네 모둠이 한 번씩 나오는지 확인합니다. ‘배포하기’ 칸에 앱 주소를 적고 ‘주소 확인’ → ‘배포하기’를 누르면 공개 주소가 생기고, ‘QR 보기’로 QR을 띄웁니다.'),
    beat('휴대전화로 열기', '화면의 QR을 휴대전화로 비춰 보세요. 로그인하지 않아도 방금 배포한 발표 순서 앱이 열립니다.'),
    beat('교실 뒤에서 들은 말', '“맨 뒷자리에서는 다음 모둠이 잘 안 보여요.” 써 본 사람의 의견이 다음 수정의 출발점입니다.')
  ], { kind: 'lifecycle-end', unit: '강사 시연', plate: 'classroom', art: 22, stage: 'live-deploy' }),

  scene('시연 ③ 고쳐서 다시 배포하기', '다음 모둠도 <em>크게</em>', [
    beat('같은 대화에서 부탁하기', '뽑기는 그대로 두고 같은 채팅에 한 문장을 보냅니다. AI가 v1의 코드를 고쳐 v2를 만듭니다.', '수정 요청'),
    beat('지금과 다음 확인하기', 'v2에서 순서를 뽑습니다. 지금 나올 모둠 옆에 다음 모둠도 크게 뜨는지 뒤쪽 자리에서 읽어 보세요.', '지금 발표 · 다음 발표'),
    beat('같은 주소에 다시 배포', '‘다음 발표’로 차례가 넘어가는지 본 뒤 ‘v2로 다시 배포’를 눌러 같은 주소에 올립니다. 휴대전화에서 새로고침하면 바뀐 화면이 열립니다.', '다시 배포')
  ], { kind: 'app', unit: '강사 시연', plate: 'classroom', art: 13, revision: true, stage: 'live-revise' }),

  scene('5분 휴식', '<em>5분</em> 쉬어 갑니다', [
    beat('5분 쉬기', '쉬고 돌아오면 각자 앱을 만들고 배포합니다. 같은 브라우저를 그대로 쓰면 하던 실습을 이어 갈 수 있습니다.', '잠시 쉬기'),
    beat('교실에서 필요했던 도구', '타이머, 순서 뽑기, 퀴즈, 안내판처럼 수업 중에 있었으면 했던 도구를 하나 떠올려 보세요.', '있었으면 했던 도구'),
    beat('누가 볼 화면인가요?', '칠판에 띄워 함께 볼까요, 학생들이 각자 휴대전화로 열까요?', '함께? 각자?')
  ], { kind: 'break', unit: '휴식', plate: 'classroom', art: 14, minutes: 5, stage: 'live-break' }),

  // ── 3부 · 개인 실습 (45–80분) ───────────────────────────────
  scene('어떤 도구를 만들까', '내 수업에 <em>필요한 도구 고르기</em>', [
    beat('템플릿 둘러보기', '‘내 실습’에서 ‘순서·뽑기’, ‘시간’, ‘확인·참여’, ‘안내’ 네 분류의 템플릿을 살펴봅니다. 빈 입력창에서 시작해도 됩니다.', '템플릿', { example: '순서·뽑기 · 시간 · 확인·참여 · 안내' }),
    beat('쓰는 장면 정하기', '어느 반, 어느 차시에 누가 볼 화면인지 정합니다. 칠판에 함께 띄울지, 학생이 각자 열지도 생각해 보세요.', '장면', { example: '칠판에 함께 / 각자 휴대전화' }),
    beat('실명은 빼기', '명단에는 실명 대신 모둠 번호나 가상 이름을 씁니다. 배포한 앱은 주소만 알면 누구나 열 수 있기 때문입니다.', '명단', { example: '1모둠 · 2모둠 · 가상 이름' })
  ], { kind: 'cards', unit: '내 실습', plate: 'classroom', art: 'kit', minutes: 4, docked: true, stage: 'live-kit' }),

  scene('프롬프트 고쳐 첫 버전 만들기', '내 말로 <em>첫 버전 만들기</em>', [
    beat('템플릿 불러오기', '템플릿을 고르면 프롬프트 전체가 입력창에 펼쳐집니다. 어떤 문장이 들어 있는지 먼저 읽어 보세요.', '불러오기', { example: '프롬프트 전체 보기' }),
    beat('우리 반에 맞게 고치기', '명단, 시간, 버튼 이름처럼 우리 수업에 맞지 않는 곳을 내 말로 바꿉니다.', '고치기', { example: '내 수업의 말로' }),
    beat('보내고 실행하기', '‘보내기’를 누르고 v1이 생기면 ‘실행 화면’에서 눌러 봅니다.', '실행 화면', { example: 'v1 열기' })
  ], { kind: 'cards', unit: '내 실습', plate: 'toolkit', art: 17, minutes: 8, docked: true, stage: 'live-prompt' }),

  scene('실행하고 코드 보기', '생각한 대로 <em>움직이나요?</em>', [
    beat('눌러 보기', '버튼을 모두 한 번씩 눌러 봅니다. 발표 순서라면 명단의 모든 모둠이 한 번씩 나오는지 확인합니다.', '눌러 보기', { example: '모든 버튼 한 번씩' }),
    beat('코드 보기', '‘코드 보기’에서 HTML, CSS, JavaScript를 열어 봅니다. 내 명단이나 문구가 어디에 들어갔는지 찾아보세요.', '코드 보기', { example: 'HTML · CSS · JavaScript' }),
    beat('고칠 곳 하나 찾기', '교실에서 쓸 때 불편할 곳을 하나만 메모합니다. 다음 장에서 동료의 의견과 함께 고칩니다.', '고칠 곳', { example: '한 가지만' })
  ], { kind: 'cards', unit: '내 실습', plate: 'toolkit', art: 18, minutes: 5, docked: true, stage: 'live-run' }),

  scene('배포하고 동료와 고치기', '옆 선생님께 <em>주소를 건네 보세요</em>', [
    beat('배포하고 주소 건네기', '‘배포하기’에서 앱 주소를 정해 배포합니다. ‘QR 보기’를 열어 옆 선생님이 휴대전화로 비춰 보게 합니다.', '배포하기', { example: '앱 주소 → QR' }),
    beat('써 본 의견 듣고 부탁하기', '설명 없이 써 보게 한 뒤 불편했던 점을 듣습니다. 고칠 점 한 가지를 같은 채팅에 부탁합니다.', '고칠 점', { example: '같은 채팅에 한 가지' }),
    beat('v2 확인하기', 'v2를 실행해 방금 부탁한 부분이 바뀌었는지 동료와 함께 확인합니다.', 'v2 확인', { example: '동료와 함께' })
  ], { kind: 'cards', unit: '짝 활동', plate: 'colleagues', art: 19, minutes: 12, docked: true, stage: 'live-peer' }),

  scene('다시 배포하기', '같은 주소, <em>새 버전</em>', [
    beat('같은 주소에 다시 배포', '내 주소 목록에서 ‘v2로 다시 배포’를 누릅니다. 주소는 그대로이고 내용만 v2로 바뀝니다.', '다시 배포', { example: 'v1 → v2' }),
    beat('휴대전화에서 새로고침', '동료의 휴대전화에서 같은 주소를 새로고침합니다. 고친 화면이 보이나요?', '새로고침', { example: '같은 주소 그대로' }),
    beat('바꾼 이유 한 줄', '“뒤에서도 다음 모둠이 보이게 글자를 키웠어요.” 무엇을 왜 고쳤는지 한 줄로 적어 두세요.', '바꾼 이유', { example: '한 줄 메모' })
  ], { kind: 'cards', unit: '내 실습', plate: 'toolkit', art: 20, minutes: 6, docked: true, stage: 'live-redeploy' }),

  // ── 4부 · 함께 보기와 마무리 (80–90분) ─────────────────────────
  scene('배포한 앱 함께 써 보기', '오늘 강의의 <em>앱 모음</em>', [
    beat('강의 주소로 모이기', '‘강사 화면 따라가기’로 돌아옵니다. 강의 주소를 열면 오늘 배포한 앱이 모두 모여 있습니다.', '강의 주소', { example: '오늘 배포한 앱 모음' }),
    beat('내 앱 소개하기', '어느 수업에서 누가 쓸 앱인지, 무엇을 고쳤는지 한 문장으로 들려주세요. 강사가 ‘참가자 현황’에서 앱을 엽니다.', '내 앱 소개', { example: '어디서 · 누가 · 무엇을 고쳤나' }),
    beat('함께 써 보기', '다 함께 한 번 눌러 봅니다. 동료의 앱에서 내 수업에 가져가고 싶은 점을 하나 골라 보세요.', '함께 써 보기', { example: '가져갈 아이디어 하나' })
  ], { kind: 'cards', unit: '함께 보기', plate: 'colleagues', art: 21, stage: 'live-gallery' }),

  scene('배포한 뒤에는?', '오늘 <em>한 바퀴</em> 돌았습니다', [
    beat('기획하고 부탁했습니다', '오늘은 템플릿에서 출발해 내 수업의 말로 프롬프트를 고쳐 AI에게 부탁했습니다.'),
    beat('실행하고 고쳤습니다', '직접 눌러 보고 동료의 의견을 들어 v2를 만들었습니다.'),
    beat('배포하고 사후 관리합니다', '주소를 학생들에게 건네고, 써 본 뒤의 의견을 들어 같은 주소에 다시 올립니다. 이 고리를 계속 도는 것이 바이브코딩입니다.')
  ], { kind: 'lifecycle', unit: '배포와 사후 관리', plate: 'classroom', art: 9, stage: 'live-loop' })
];

// ── 자원과 고정값 ─────────────────────────────────────────
import { stageIllustration } from './stage-illustrations.js';
import { SCENES } from './scenes.js';
import { canPlayRevisionMotion, explanatoryAnimations, playRevisionMotion, stopRevisionMotion } from './deck-motion.js';

const asset = (path) => new URL(path, import.meta.url).href;
const art = (name) => asset(`./art/${name}.webp`);
const player = asset('./media/block-world-vibe-108s.mp4');
const TOTAL = slides.length;
const mountedDecks = new WeakMap();
const chapters = [[15, '화면의 재료'], [36, '프런트엔드'], [52, '백엔드'], [72, '데이터베이스'], [90, '기록 복원']];
const chapterFocus = [0, 1, 3];
const pad = (n) => String(n).padStart(2, '0');
const state = (index, step) => index < step ? 'done' : index === step ? 'current' : 'next';
const cue = (delay) => `data-cue style="--delay:${delay}ms"`;

function image(className, name, fallback) {
  return `<img class="${className}" alt="" decoding="async" draggable="false" src="${art(name)}"${fallback ? ` data-fallback="${art(fallback)}"` : ''}>`;
}

// 그림이 아직 없으면 대체 그림으로 바꾸고, 그것도 없으면 숨긴다.
function guardImages(root) {
  root.querySelectorAll('img').forEach((img) => {
    if (img.dataset.guarded) return;
    img.dataset.guarded = '1';
    img.addEventListener('error', () => {
      if (img.dataset.fallback) {
        const next = img.dataset.fallback;
        delete img.dataset.fallback;
        img.src = next;
      } else {
        img.hidden = true;
      }
    });
  });
}

// ── 배경판, 큰 삽화, 움직이는 소품 ─────────────────────────────
// split(개념)과 cards(실습) 장은 가운데에 큰 글자 한 줄과 예시를 놓는다.
const focusKinds = new Set(['split', 'cards']);

function backdropMarkup(data) {
  // stage 장면은 배경판·캐릭터를 장면 코드가 직접 놓는다.
  if (data.stage && SCENES[data.stage]) return '<div class="vd-backdrop vd-stage-art" aria-hidden="true"></div>';
  const plate = data.plate ?? 'toolkit';
  const fallback = data.plateFallback ? `workshop-plate-${data.plateFallback}` : null;
  return `<div class="vd-backdrop" aria-hidden="true">
    <div class="vd-plate" data-plate="${plate}">${image('vd-plate-image', `workshop-plate-${plate}`, fallback)}</div>
    ${stageIllustration(data.art)}
  </div>`;
}

// ── 도식 ────────────────────────────────────────────────
function coverMarkup(data, step) {
  const item = data.steps[step];
  return `<div class="vd-cover-type">
    <strong data-explain-motion ${cue(100)}>${item.focus}</strong>
    <strong data-explain-motion ${cue(245)}>${item.secondLine}</strong>
  </div>`;
}

function joinMarkup(data) {
  return `<div class="vd-join">
    <div class="vd-join-slot" data-deck-slot="join"><p class="vd-join-wait">강사 화면의 QR을 읽거나 수업 코드를 입력하세요.</p></div>
    <ol class="vd-steps">${data.steps.map((item, index) =>
      `<li data-beat="${index}">${item.heading}</li>`).join('')}</ol>
  </div>`;
}

function sceneFocusMarkup(data, step) {
  const item = data.steps[step];
  const title = data.lines ? item.focus : item.heading;
  const example = data.lines?.[step][1] ?? item.example;
  return `<div class="vd-scene-focus" data-explain-motion ${cue(65)}>
    <strong>${title}</strong>
    ${example && example !== title ? `<p>${example}</p>` : ''}
  </div>`;
}

function orderMarkup(ranked) {
  if (!ranked) {
    return `<div class="vd-demo-ready"><span>${ROULETTE_EXAMPLE.intro}</span>
      <div class="vd-demo-entries">${ROULETTE_EXAMPLE.entries.map(name => `<span>${name}</span>`).join('')}</div>
      <span class="vd-make-button">${ROULETTE_EXAMPLE.drawLabel}</span></div>`;
  }
  return `<ol class="vd-demo-order" aria-label="예시로 뽑은 발표 순서">${DEMO_ORDER.map((name, i) =>
    `<li ${cue(i * 100)} data-explain-motion><small>${i + 1}번째</small><b>${name}</b></li>`).join('')}</ol>`;
}

function appWindow(title, note, body, delay = 0) {
  return `<div class="vd-window vd-window--app" ${cue(delay)}>
    <div class="vd-window-bar">${title}<span class="vd-bar-note">${note}</span></div>
    <div class="vd-window-body">${body}</div>
  </div>`;
}

function formMarkup(fields, fill, making) {
  return `<dl class="vd-form${making ? ' is-making' : ''}">${fields.map(([label, value], index) => `
      <div data-state="${state(index, fill - 1)}"><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
    <div class="vd-make" ${cue(300)}><span class="vd-make-button">보내기</span>${making ? '<span class="vd-make-status">AI가 만드는 중 <i></i><i></i><i></i></span>' : '<span class="vd-make-hint">같은 탭에서 실행</span>'}</div>`;
}

function appMarkup(data, step) {
  const item = data.steps[step];
  const making = item.build === 'making';
  const panel = item.build
    ? appWindow('채팅에 적을 내용', '강사 시연', formMarkup(data.fields, making ? data.fields.length : item.fill, making))
    : appWindow(ROULETTE_EXAMPLE.title, '첫 버전 · 예시', orderMarkup(item.preview === 'ranked'));
  return `<div class="vd-work">
    ${panel}
    <div class="vd-aside${item.tone === 'warn' ? ' is-warn' : ''}">
      <small ${cue(200)}>${item.heading}</small>
      <b ${cue(300)}>${item.focus}</b>
    </div>
  </div>`;
}

function revisionMarkup() {
  const chat = `<div class="vd-revision-chat">
    <div class="vd-revision-message vd-revision-message--teacher">
      <b>선생님</b><p data-type="teacher">${ROULETTE_REQUEST}</p>
    </div>
    <div class="vd-revision-message vd-revision-message--solar">
      <b>AI</b><p data-type="solar">수정한 버전을 v2로 저장했어요. 순서를 뽑아 달라진 점을 확인해 보세요.</p>
    </div>
  </div>`;
  const preview = `<div class="vd-revision-preview">
    ${orderMarkup(true)}
    <div class="vd-demo-current" data-version="revised">
      <div><small>지금 발표</small><strong data-demo-now>${DEMO_ORDER[0]}</strong></div>
      <div><small>다음 발표</small><strong data-demo-next>${DEMO_ORDER[1]}</strong></div>
    </div>
    <span class="vd-make-button vd-demo-advance" data-version="revised">${ROULETTE_EXAMPLE.nextLabel} →</span>
  </div>`;
  return `<div class="vd-revision" data-demo-step="0">
    ${appWindow('채팅', '강사 시연', chat)}
    ${appWindow(ROULETTE_EXAMPLE.title, '실행 예시', preview)}
  </div>`;
}

const raceGif = asset('./media/deungchon-race.gif');
const racePoster = asset('./media/deungchon-race-poster.webp');

function racePlayerMarkup() {
  return `<div class="vd-race-media" data-deck-control>
    <img class="vd-race-poster" src="${racePoster}" alt="등촌 룰렛에서 구슬들이 장애물 사이를 달리는 실제 화면">
    <button type="button" class="vd-race-toggle" aria-pressed="false">레이스 재생</button>
    <span class="vd-race-error" role="status"></span>
  </div>`;
}

function raceMarkup() {
  return `<div class="vd-race-scene">${racePlayerMarkup()}
    <div class="vd-race-note" aria-hidden="true"></div></div>`;
}

// GIF의 재생 시점과 사용자가 누른 중지 상태는 이 장 안에서만 기억한다.
function wireRacePlayer(root) {
  const player = root.querySelector('.vd-race-media');
  const toggle = player.querySelector('.vd-race-toggle');
  const error = player.querySelector('.vd-race-error');
  const doc = root.ownerDocument;
  const view = doc.defaultView;
  const reduce = view.matchMedia('(prefers-reduced-motion: reduce)');
  const print = view.matchMedia('print');
  const events = new AbortController();
  const options = { signal: events.signal };
  const motion = doc.createElement('img');
  motion.className = 'vd-race-motion';
  motion.alt = '';
  let visible = false;
  let paused = false;
  let printing = false;
  let pending;
  let objectUrl;
  let cachedBlob;

  function stop() {
    pending?.abort();
    pending = null;
    if (objectUrl) {
      motion.remove();
      motion.removeAttribute('src');
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
    toggle.textContent = '레이스 재생';
    toggle.setAttribute('aria-pressed', 'false');
  }

  async function play() {
    if (pending || objectUrl) return;
    const request = new AbortController();
    pending = request;
    error.textContent = '';
    toggle.textContent = '재생 중지';
    toggle.setAttribute('aria-pressed', 'true');
    try {
      if (!cachedBlob) {
        const response = await fetch(raceGif, { signal: request.signal, cache: 'force-cache' });
        if (!response.ok) throw Error('gif');
        const loaded = await response.blob();
        if (pending !== request) return;
        cachedBlob = loaded;
      }
      objectUrl = URL.createObjectURL(cachedBlob);
      motion.src = objectUrl;
      player.insertBefore(motion, toggle);
    } catch {
      if (request.signal.aborted) return;
      paused = true;
      stop();
      error.textContent = '레이스를 불러오지 못했습니다. 다시 재생해 주세요.';
    } finally {
      if (pending === request) pending = null;
    }
  }

  function sync() {
    if (visible && !paused && !doc.hidden && !printing && !print.matches && !reduce.matches) play();
    else stop();
  }

  toggle.addEventListener('click', () => { paused = !paused; sync(); }, options);
  doc.addEventListener('visibilitychange', sync, options);
  reduce.addEventListener('change', sync, options);
  print.addEventListener('change', sync, options);
  view.addEventListener('beforeprint', () => { printing = true; sync(); }, options);
  view.addEventListener('afterprint', () => { printing = false; sync(); }, options);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(root);

  return () => {
    visible = false;
    events.abort();
    observer.disconnect();
    stop();
  };
}

function filmMarkup() {
  return `<div class="vd-film">
    <div class="vd-video" ${cue(0)}><video controls playsinline preload="none" poster="${art('workshop-block-world-poster')}" aria-label="블록 세계의 비밀 영상" src="${player}" disablepictureinpicture data-deck-control></video></div>
    <ol class="vd-chapters" aria-label="영상 구간">${chapters.map(([second, title], index) =>
      `<li ${cue(160 + index * 90)}><button type="button" data-deck-control data-seek="${second}"><span>${pad(Math.floor(second / 60))}:${pad(second % 60)}</span>${title}</button></li>`).join('')}</ol>
  </div>`;
}

function breakMarkup(minutes) {
  return `<div class="vd-break">
    <div class="vd-break-time" ${cue(0)}>
      <strong class="vd-clock" role="timer" aria-label="남은 시간">${pad(minutes)}:00</strong>
      <span class="vd-timer-buttons">
        <button type="button" data-deck-control class="vd-timer-toggle">시작</button>
        <button type="button" data-deck-control class="vd-timer-reset">초기화</button>
      </span>
    </div>
    <div class="vd-note" ${cue(200)}><small>쉬는 동안</small><b class="vd-note-focus"></b></div>
  </div>`;
}

function dockMarkup(minutes) {
  return `<div class="vd-dock">
    <span class="vd-timer"><span class="vd-clock" role="timer" aria-label="남은 활동 시간">${pad(minutes)}:00</span>
      <button type="button" data-deck-control class="vd-timer-toggle">시작</button>
      <button type="button" data-deck-control class="vd-timer-reset">초기화</button></span>
    <button type="button" class="vd-practice" data-deck-control data-action="practice">내 실습 열기</button>
  </div>`;
}

const fixedDrawings = { join: joinMarkup, film: filmMarkup, race: raceMarkup };
const stepDrawings = { cover: coverMarkup, app: appMarkup };

function outlineMarkup(steps) {
  return `<ol class="vd-outline" aria-label="이 장의 설명 순서">${steps.map((item, index) =>
    `<li data-beat="${index}">
       <div class="vd-outline-heading"><span class="vd-step-number">${index + 1}</span>
       <strong>${item.heading}</strong><small class="vd-now" aria-hidden="true">현재</small></div>
       <p>${item.detail}</p>
     </li>`).join('')}</ol>`;
}

// ── 타이머 ──────────────────────────────────────────────
function wireTimer(root, minutes, timers, slide) {
  const clock = root.querySelector('.vd-clock');
  const toggle = root.querySelector('.vd-timer-toggle');
  const reset = root.querySelector('.vd-timer-reset');
  const time = timers.get(slide) ?? { remaining: minutes * 60_000, deadline: null };
  timers.set(slide, time);
  let interval;
  const left = () => time.deadline === null ? time.remaining : Math.max(0, time.deadline - Date.now());
  function update() {
    const remaining = left();
    if (remaining === 0) {
      time.remaining = 0;
      time.deadline = null;
      clearInterval(interval);
    }
    const seconds = Math.ceil(remaining / 1000);
    clock.textContent = `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
    toggle.textContent = time.deadline === null ? '시작' : '일시정지';
    toggle.disabled = remaining === 0;
  }
  toggle.addEventListener('click', () => {
    if (time.deadline === null) {
      time.deadline = Date.now() + time.remaining;
      interval = setInterval(update, 200);
    } else {
      time.remaining = left();
      time.deadline = null;
      clearInterval(interval);
    }
    update();
  });
  reset.addEventListener('click', () => {
    clearInterval(interval);
    time.remaining = minutes * 60_000;
    time.deadline = null;
    update();
  });
  if (time.deadline !== null) interval = setInterval(update, 200);
  update();
  return () => clearInterval(interval);
}

// ── 장 붙이기와 단계 바꾸기 ───────────────────────────────────
function mount(container, slide, memory) {
  const data = slides[slide - 1];
  const minutes = data.minutes;
  const docked = Boolean(data.docked);
  const root = container.ownerDocument.createElement('article');
  root.className = `vd-slide vd-slide--${data.kind}`;
  root.dataset.slide = slide;
  root.dataset.scene = data.art;
  root.toggleAttribute('data-docked', docked);
  root.setAttribute('aria-label', `${slide}장 ${data.title}`);
  root.innerHTML = `
    <div class="vd-canvas">
    ${backdropMarkup(data)}
    <header class="vd-head"><span><b>ALLUSER</b>&nbsp; ${COURSE}</span><span class="vd-position">${data.unit} / ${pad(slide)} · ${TOTAL}</span></header>
    <h2 class="vd-title">${data.headline}</h2>
    <div class="vd-drawing">${data.revision ? revisionMarkup() : data.kind === 'break' ? breakMarkup(minutes) : fixedDrawings[data.kind]?.(data) ?? ''}</div>
    <p class="vd-caption"></p>
    ${docked ? dockMarkup(minutes) : ''}
    <div class="vd-track" aria-hidden="true"><i></i></div></div>
    ${outlineMarkup(data.steps)}
    <span class="vd-step-announcement" role="status"></span>`;
  container.replaceChildren(root);
  guardImages(root);
  memory.stopRace = data.kind === 'race' ? wireRacePlayer(root) : null;
  const stage = data.stage && SCENES[data.stage];
  root.toggleAttribute('data-stage', Boolean(stage));
  if (stage) {
    root.dataset.stage = data.stage;
    root.__stage = stage.mount({ root, art: root.querySelector('.vd-stage-art'), drawing: root.querySelector('.vd-drawing'), data });
  }

  // 발표 화면의 클릭 넘기기가 영상·타이머·실습 버튼 클릭을 받지 않게 한다.
  root.addEventListener('click', (event) => {
    if (event.target.closest('[data-deck-control]')) event.stopPropagation();
    if (event.target.closest('[data-action="practice"]')) {
      root.dispatchEvent(new CustomEvent('deck:practice', { bubbles: true, detail: { slide } }));
    }
  });
  memory.stopTimer = minutes ? wireTimer(root, minutes, memory.timers, slide) : null;
  if (data.kind === 'film') {
    const video = root.querySelector('video');
    if (memory.videoTime > 0) {
      video.addEventListener('loadedmetadata', () => {
        video.currentTime = Math.min(memory.videoTime, video.duration);
      }, { once: true });
    }
    root.querySelector('.vd-chapters').addEventListener('click', (event) => {
      const chapter = event.target.closest('[data-seek]');
      if (chapter) {
        video.currentTime = Number(chapter.dataset.seek);
        video.play().catch(() => {});
      }
    });
  }
  memory.root = root;
  memory.slide = slide;
  memory.step = null;
}

function setStep(root, slide, step, previousStep) {
  const data = slides[slide - 1];
  const item = data.steps[step];
  root.dataset.step = step;
  root.querySelector('.vd-caption').textContent = item.detail;
  root.querySelectorAll('.vd-plate').forEach((layer) => { layer.dataset.phase = step; });
  root.style.setProperty('--active-step', String(step));
  for (const node of root.querySelectorAll('[data-beat]')) {
    const index = Number(node.dataset.beat);
    node.dataset.state = state(index, step);
    if (node.parentElement.classList.contains('vd-outline')) {
      if (index === step) node.setAttribute('aria-current', 'step');
      else node.removeAttribute('aria-current');
    }
  }

  const drawing = root.querySelector('.vd-drawing');
  const draw = stepDrawings[data.kind];
  if (root.__stage) {
    root.__stage.step(step, previousStep);
  } else if (data.revision) {
    stopRevisionMotion(root);
    drawing.querySelector('.vd-revision').dataset.demoStep = step;
    const current = step === 2 ? 1 : 0;
    drawing.querySelector('[data-demo-now]').textContent = DEMO_ORDER[current];
    drawing.querySelector('[data-demo-next]').textContent = DEMO_ORDER[current + 1];
    if (previousStep === null || step > previousStep) playRevisionMotion(root, step);
  } else if (focusKinds.has(data.kind)) {
    drawing.innerHTML = sceneFocusMarkup(data, step);
  } else if (draw) {
    drawing.innerHTML = draw(data, step);
  } else if (data.kind === 'race') {
    const note = root.querySelector('.vd-race-note');
    note.innerHTML = `<strong data-explain-motion ${cue(70)}>${item.focus}</strong>
      <span>${item.note ?? ''}</span>`;
  } else if (data.kind === 'film') {
    root.querySelectorAll('.vd-chapters button').forEach((button, index) => {
      button.toggleAttribute('data-current', index === chapterFocus[step]);
    });
  } else if (data.kind === 'break') {
    const focus = root.querySelector('.vd-note-focus');
    focus.textContent = item.focus;
    if (!root.ownerDocument.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      focus.animate?.([{ opacity: 0, translate: '0 1.2cqh' }, { opacity: 1, translate: '0 0' }], { duration: 360, easing: 'ease-out' });
    }
  }

  root.querySelector('.vd-step-announcement').textContent = `${step + 1}/${data.steps.length}단계 · ${item.heading}`;
  root.querySelector('.vd-track i').style.width = `${(((slide - 1) * 3 + step + 1) / (TOTAL * 3)) * 100}%`;
}

export function canReplayDeckMotion(container) {
  const memory = mountedDecks.get(container);
  if (memory?.root.parentNode !== container) return false;
  if (memory.root.__stage) return true;
  return canPlayRevisionMotion(memory.root, memory.step) || explanatoryAnimations(memory.root).length > 0;
}

export function finishDeckMotion(container) {
  const root = mountedDecks.get(container)?.root;
  if (root?.parentNode !== container) return false;
  const staged = root.__stage?.finish() ?? false;
  const completed = stopRevisionMotion(root) || staged;
  const active = explanatoryAnimations(root).filter(({ playState, pending }) => playState === 'running' || pending);
  active.forEach((animation) => animation.finish());
  return completed || active.length > 0;
}

export function replayDeckMotion(container) {
  const memory = mountedDecks.get(container);
  if (memory?.root.parentNode !== container) return false;
  if (memory.root.__stage?.replay()) return true;
  if (playRevisionMotion(memory.root, memory.step)) return true;
  const animations = explanatoryAnimations(memory.root);
  animations.forEach((animation) => {
    animation.currentTime = 0;
    animation.play();
  });
  return animations.length > 0;
}

export function renderDeck(container, { slide, step }) {
  if (!Number.isInteger(slide) || !slides[slide - 1] || !Number.isInteger(step) || step < 0 || step > 2) {
    throw new RangeError(`슬라이드는 1–${TOTAL}, 단계는 0–2 사이의 정수여야 합니다.`);
  }
  let memory = mountedDecks.get(container);
  if (!memory) {
    memory = { slide: null, step: null, root: null, videoTime: 0, timers: new Map(), stopTimer: null };
    mountedDecks.set(container, memory);
  }
  if (slide !== memory.slide) {
    if (memory.root) stopRevisionMotion(memory.root);
    const oldVideo = memory.root?.querySelector('video');
    if (oldVideo) {
      if (oldVideo.readyState > 0) memory.videoTime = oldVideo.currentTime;
      oldVideo.pause();
    }
    memory.stopTimer?.();
    memory.root?.__stage?.stop();
    memory.stopRace?.();
    mount(container, slide, memory);
  } else if (memory.root.parentNode !== container) {
    container.replaceChildren(memory.root);
  }
  if (step !== memory.step) {
    setStep(memory.root, slide, step, memory.step);
    memory.step = step;
  }
  return memory.root;
}
