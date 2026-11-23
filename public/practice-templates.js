// 이전 연수에서 저장한 준비물 앱의 실행 화면과 그림을 복원할 때 사용한다.
export const FIELD_TRIP = {
  name: '현장체험학습 가방',
  tag: '현장체험학습 전날',
  question: '내일 현장체험학습 날씨는 어떤가요?',
  options: ['맑음', '비'],
  guide: {
    explain: '가방에 모자와 물병을 넣으세요.',
    again: '가방에 우산을 넣으세요.',
    revised: '가방에 우산과 여벌 양말을 넣으세요.'
  },
  request: '비 오는 날 준비물에 여벌 양말도 넣어 줘.'
};

export const ROULETTE_EXAMPLE = {
  kind: 'roulette',
  title: '우리 반 발표 순서',
  intro: '발표할 모둠을 한 줄에 하나씩 적으세요.',
  entries: ['1모둠', '2모둠', '3모둠', '4모둠'],
  reveal: 'all',
  showNext: false,
  drawLabel: '순서 뽑기',
  nextLabel: '다음 발표'
};

export const ROULETTE_REQUEST = '지금 발표할 모둠과 다음 모둠을 크게 보여 줘.';

// ‘내 실습’에서 고르는 교실 운영 예시. 카드를 고르면 prompt 전체가 입력창에 펼쳐진다.
// 실명 대신 모둠 번호나 가상 이름을 쓴다. followUp은 첫 버전을 본 뒤 같은 채팅에 부탁해 볼 말이다.
export const TEMPLATE_GROUPS = [
  { id: 'order', title: '순서·뽑기' },
  { id: 'time', title: '시간' },
  { id: 'check', title: '확인·참여' },
  { id: 'notice', title: '안내' }
];

const SAMPLE_NAMES = '가온, 나래, 다솜, 라온, 마루, 바다, 새봄, 아라, 자람, 하늘, 한결, 해솔';

export const PRACTICE_TEMPLATES = [
  {
    id: 'presentation-order',
    group: 'order',
    chip: ROULETTE_EXAMPLE.title,
    summary: '네 모둠을 한 번 섞어 전체 발표 순서를 보여 줘요.',
    prompt: `‘${ROULETTE_EXAMPLE.title}’ 앱을 만들어 줘. ${ROULETTE_EXAMPLE.entries.join(', ')}을 한 줄에 하나씩 적은 명단을 넣고, 수업 중에 명단을 고칠 수 있게 해 줘. ‘${ROULETTE_EXAMPLE.drawLabel}’를 누르면 모든 모둠이 딱 한 번씩 나오도록 섞어서 전체 발표 순서를 한눈에 보여 줘. 교실 TV에서도 읽히게 글자를 크게 해 줘.`,
    followUp: ROULETTE_REQUEST
  },
  {
    id: 'seat-draw',
    group: 'order',
    chip: '자리 뽑기',
    summary: '가상 이름 12명을 4줄 교실 자리에 무작위로 앉혀요.',
    prompt: `‘우리 반 자리 뽑기’ 앱을 만들어 줘. 명단은 가상 이름 ${SAMPLE_NAMES} 12명이고, 한 줄에 하나씩 고칠 수 있게 해 줘. ‘자리 뽑기’를 누르면 칠판이 위에 있는 교실 그림에 한 줄 4자리씩 3줄로 이름을 섞어 앉혀 줘. 같은 이름이 두 번 나오면 안 돼.`,
    followUp: '맨 앞줄에 앉힐 이름을 미리 골라 두고, 나머지만 섞어 줘.'
  },
  {
    id: 'group-split',
    group: 'order',
    chip: '모둠 나누기',
    summary: '명단을 원하는 모둠 수로 고르게 나눠요.',
    prompt: `‘모둠 나누기’ 앱을 만들어 줘. 명단은 가상 이름 ${SAMPLE_NAMES} 12명이야. 모둠 수를 2~6 사이에서 고르고 ‘모둠 나누기’를 누르면 인원이 최대한 고르게 나뉘도록 섞어서 모둠별 상자로 보여 줘.`,
    followUp: '모둠마다 이끔이를 한 명씩 표시해 줘.'
  },
  {
    id: 'activity-timer',
    group: 'time',
    chip: '활동 타이머',
    summary: '분을 정해 시작·멈춤·처음으로를 누르는 큰 시계',
    prompt: '‘활동 타이머’ 앱을 만들어 줘. 분을 입력하고 ‘시작’, ‘멈춤’, ‘처음으로’ 버튼을 누를 수 있게 해 줘. 남은 시간을 교실 뒤에서도 보이게 아주 크게 보여 주고, 시간이 끝나면 화면에 ‘활동 끝! 자리로 돌아와요’라고 크게 띄워 줘.',
    followUp: '1분 남았을 때 시계 색을 주황색으로 바꿔 줘.'
  },
  {
    id: 'talk-timer',
    group: 'time',
    chip: '발표 시간 알림',
    summary: '한 모둠 3분, 30초 남으면 색으로 알려 줘요.',
    prompt: '‘발표 시간 알림’ 앱을 만들어 줘. 한 모둠의 발표 시간은 3분이야. ‘발표 시작’을 누르면 시간이 줄어들고, 30초 남으면 화면 전체를 노란색으로, 시간이 다 되면 빨간색으로 바꿔 줘. ‘다음 모둠’을 누르면 다시 3분부터 시작해.',
    followUp: '지금 몇 번째 모둠이 발표 중인지 위에 크게 보여 줘.'
  },
  {
    id: 'exam-dday',
    group: 'time',
    chip: '시험 D-day',
    summary: '시험 날짜까지 남은 날과 이번 주 할 일',
    prompt: '‘시험 D-day’ 앱을 만들어 줘. 시험 날짜를 고르면 오늘부터 며칠 남았는지 D-12처럼 크게 보여 줘. 그 아래에 이번 주에 반 전체가 할 일 세 가지를 적고 하나씩 체크할 수 있게 해 줘.',
    followUp: '남은 날이 7일 이하이면 숫자를 빨간색으로 바꿔 줘.'
  },
  {
    id: 'word-quiz',
    group: 'check',
    chip: '단어 퀴즈',
    summary: '단어를 보고 뜻을 떠올린 뒤 확인해요.',
    prompt: '‘오늘의 단어 퀴즈’ 앱을 만들어 줘. 영어 단어 다섯 개(apple 사과, river 강, borrow 빌리다, brave 용감한, library 도서관)를 하나씩 크게 보여 주고, ‘뜻 보기’를 누르면 아래에 한국어 뜻이 나오게 해 줘. ‘알았어요’, ‘다시 볼래요’ 버튼으로 맞힌 개수를 세고, 마지막에 결과를 보여 줘.',
    followUp: '틀린 단어만 모아서 한 번 더 풀게 해 줘.'
  },
  {
    id: 'supply-check',
    group: 'check',
    chip: '준비물 체크리스트',
    summary: '내일 준비물을 하나씩 체크하고 남은 개수를 세요.',
    prompt: '‘내일 준비물 체크리스트’ 앱을 만들어 줘. 준비물은 실내화, 체육복, 색연필, 가위, 풀이야. 항목을 누르면 체크되고, 위에 ‘남은 준비물 3개’처럼 남은 개수를 크게 보여 줘. 준비물을 새로 적어 추가하거나 지울 수도 있게 해 줘.',
    followUp: '다 챙기면 ‘모두 챙겼어요’라는 큰 안내를 띄워 줘.'
  },
  {
    id: 'team-score',
    group: 'check',
    chip: '모둠 점수판',
    summary: '네 모둠의 점수를 +1, -1로 올리고 내려요.',
    prompt: '‘모둠 점수판’ 앱을 만들어 줘. 1모둠부터 4모둠까지 칸을 나란히 두고, 칸마다 +1, -1 버튼으로 점수를 바꿀 수 있게 해 줘. 지금 1등인 모둠 칸은 테두리를 굵게 표시하고, ‘점수 처음으로’ 버튼도 넣어 줘.',
    followUp: '점수가 바뀔 때 그 모둠 칸을 잠깐 반짝이게 해 줘.'
  },
  {
    id: 'class-board',
    group: 'notice',
    chip: '오늘의 수업 안내판',
    summary: '수업 주제, 오늘 할 일, 현재 시각을 한 화면에',
    prompt: '‘오늘의 수업 안내판’ 앱을 만들어 줘. 맨 위에 오늘 수업 주제를 크게 쓰고, 아래에 오늘 할 일 세 가지를 번호로 보여 줘. 오른쪽 위에는 지금 시각을 시:분으로 보여 줘. 주제와 할 일은 화면에서 바로 고칠 수 있게 해 줘.',
    followUp: '할 일을 누르면 줄이 그어지면서 끝낸 일로 표시해 줘.'
  },
  {
    id: 'activity-steps',
    group: 'notice',
    chip: '활동 단계 안내',
    summary: '활동 순서를 한 단계씩 크게 넘겨 보여 줘요.',
    prompt: '‘활동 단계 안내’ 앱을 만들어 줘. 단계는 1. 자료 읽기, 2. 모둠 토의, 3. 결과 정리, 4. 발표 준비야. 지금 단계를 화면 가운데 크게 보여 주고 ‘이전 단계’, ‘다음 단계’ 버튼으로 넘겨. 아래에는 네 단계를 작게 늘어놓고 지금 단계에 색을 칠해 줘.',
    followUp: '단계마다 걸리는 시간을 적고, 지금 단계의 남은 시간을 보여 줘.'
  }
];
