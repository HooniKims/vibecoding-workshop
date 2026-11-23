import { PRACTICE_TEMPLATES, TEMPLATE_GROUPS } from './practice-templates.js';

const SLIDE_COUNT = 21;
const MAX_STEP = 2;
const POLL_MS = 2000;

const SLIDE_HINTS = {
  14: '5분 쉬고 만나요. 돌아오면 38분 동안 내 수업에 쓸 도구를 만들고 배포합니다.',
  15: '‘내 실습’에서 템플릿을 둘러보고 내 수업에 필요한 도구를 하나 고르세요. 명단에는 실명 대신 모둠 번호를 씁니다.',
  16: '템플릿의 프롬프트를 내 수업의 말로 고쳐 보내세요. v1이 생기면 ‘실행 화면’에서 눌러 봅니다.',
  17: '버튼을 모두 눌러 보고 ‘코드 보기’도 열어 보세요. 고칠 곳을 하나만 메모합니다.',
  18: '‘배포하기’로 주소를 만들고 옆 선생님께 QR을 건네세요. 들은 의견 하나를 같은 채팅에 부탁합니다.',
  19: 'v2를 같은 주소에 다시 배포하고, 휴대전화에서 새로고침해 바뀐 화면을 확인하세요.',
  20: '‘강사 화면 따라가기’로 모여 주세요. 강의 주소에서 오늘 배포한 앱을 함께 봅니다.',
  21: '내 앱을 학생들에게 건넨 뒤, 써 본 의견을 누구에게 어떻게 들을지 한 줄 적어 보세요.'
};

const appRoot = document.getElementById('app-root');

const state = {
  authStatus: 'loading',
  authMode: window.location.pathname.startsWith('/host') ? 'host' : 'participant',
  authError: '',
  authBusy: false,
  authForm: {
    code: (new URLSearchParams(window.location.search).get('code') || '').trim(),
    nickname: ''
  },
  role: null,
  room: null,
  me: null,
  viewTab: 'slides',
  mobilePracticeTab: 'chat',
  following: true,
  localSlide: 1,
  localStep: 0,
  renderedSlide: null,
  renderedStep: null,
  versions: [],
  selectedVersionId: null,
  previewRuns: new Map(),
  helpActive: false,
  helpBusy: false,
  chatBusy: false,
  chatMode: 'revise',
  chatQueue: [],
  isSavingPractice: false,
  practiceError: '',
  practiceEditorOpen: false,
  editor: { html: '', baseId: null },
  runTab: 'run',
  codeTab: 'html',
  templateLinks: {},
  deploy: { list: [], limit: 3, slug: '', check: null, busy: false, error: '', notice: '', qrFor: null },
  draft: createEmptyDraft(),
  isControlling: false,
  hostError: '',
  hostFilter: 'all',
  dashboard: { participants: [] },
  dashboardError: '',
  dashRoomCode: null,
  lectureRooms: [],
  dashDeployments: null,
  deployBoardError: '',
  pollFailCount: 0,
  pollEpoch: 0,
  appliedMotionCue: null,
  deck: { loaded: false, renderDeck: null, slides: [] }
};

const refs = {};
let pollTimerId = null;
let countdownTimerId = null;
let pollInFlight = false;

function createEmptyDraft() {
  return { composer: '', templateId: null };
}

function createRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function clamp(value, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.min(max, Math.max(min, Math.trunc(num)));
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function clearNode(node) {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

function getDraftStorageKey() {
  if (!state.room?.code) return null;
  const who = state.me?.id || state.me?.nickname || 'anon';
  return `vibe261121_draft_${state.room.code}_${who}`;
}

function saveDraftToStorage() {
  const key = getDraftStorageKey();
  if (!key) return;
  try {
    const payload = {
      draft: state.draft,
      selectedVersionId: state.selectedVersionId,
      viewTab: state.viewTab,
      practiceEditorOpen: state.practiceEditorOpen,
      editor: state.editor,
      runTab: state.runTab,
      codeTab: state.codeTab,
      templateLinks: state.templateLinks,
      deploySlug: state.deploy.slug,
      chatQueue: state.chatQueue,
      chatMode: state.chatMode,
      mobilePracticeTab: state.mobilePracticeTab
    };
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore storage errors silently.
  }
}

function loadDraftFromStorage() {
  const key = getDraftStorageKey();
  if (!key) return;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved?.draft && typeof saved.draft === 'object') {
      // 예전 양식의 요청문(prompt)이 남아 있으면 입력창 초안으로 옮긴다.
      state.draft = {
        composer: String(saved.draft.composer ?? saved.draft.prompt ?? ''),
        templateId: typeof saved.draft.templateId === 'string' ? saved.draft.templateId : null
      };
    }
    if (Array.isArray(saved?.chatQueue)) {
      // 답을 받기 전에 페이지가 닫힌 요청은 ‘다시 보내기’로 이어 갈 수 있게 남긴다.
      // 같은 요청 번호로 다시 보내면 서버가 만들던 결과를 이어서 돌려준다.
      state.chatQueue = saved.chatQueue
        .filter((item) => item && typeof item.text === 'string' && typeof item.requestId === 'string')
        .map((item) => ({
          requestId: item.requestId,
          text: item.text,
          previousId: typeof item.previousId === 'string' ? item.previousId : null,
          createdAt: Number(item.createdAt) || Date.now(),
          status: 'error',
          error: item.status === 'pending'
            ? '답을 받기 전에 페이지가 새로 열렸어요. ‘다시 보내기’를 누르면 이어서 받아 와요.'
            : String(item.error || '앱을 만들지 못했어요.')
        }));
    }
    if (saved?.chatMode === 'new' || saved?.chatMode === 'revise') {
      state.chatMode = saved.chatMode;
    }
    if (saved?.mobilePracticeTab === 'chat' || saved?.mobilePracticeTab === 'run') {
      state.mobilePracticeTab = saved.mobilePracticeTab;
    }
    if (saved?.selectedVersionId) {
      state.selectedVersionId = saved.selectedVersionId;
    }
    if (saved?.viewTab === 'slides' || saved?.viewTab === 'practice') {
      state.viewTab = saved.viewTab;
    }
    if (typeof saved?.practiceEditorOpen === 'boolean') {
      state.practiceEditorOpen = saved.practiceEditorOpen;
    }
    if (saved?.editor && typeof saved.editor.html === 'string') {
      state.editor = { html: saved.editor.html, baseId: typeof saved.editor.baseId === 'string' ? saved.editor.baseId : null };
    }
    if (saved?.runTab === 'run' || saved?.runTab === 'code') state.runTab = saved.runTab;
    if (['html', 'css', 'js'].includes(saved?.codeTab)) state.codeTab = saved.codeTab;
    if (saved?.templateLinks && typeof saved.templateLinks === 'object') state.templateLinks = { ...saved.templateLinks };
    if (typeof saved?.deploySlug === 'string') state.deploy.slug = saved.deploySlug;
  } catch {
    // Ignore malformed stored drafts while preserving current defaults.
  }
}

function fallbackKoreanError(status) {
  if (status === 401) return '입장 정보가 만료되었습니다. 다시 로그인해 주세요.';
  if (status === 403) return '권한이 없어 요청을 처리할 수 없습니다.';
  if (status === 404) return '요청한 대상을 찾을 수 없습니다.';
  if (status === 409) return '이미 처리 중이거나 중복된 요청입니다.';
  if (status === 429) return '요청이 한꺼번에 몰리고 있습니다. 잠시 뒤 다시 보내 주세요.';
  if (status >= 500) return '서버 응답이 늦어지고 있습니다. 작성하신 내용은 브라우저에 그대로 남아 있습니다.';
  return '요청을 처리하지 못했습니다. 입력 내용을 확인해 주세요.';
}

async function apiFetch(path, options = {}) {
  const { method = 'GET', body } = options;
  const fetchOpts = {
    method,
    credentials: 'same-origin',
    headers: {}
  };
  if (body !== undefined) {
    fetchOpts.headers['Content-Type'] = 'application/json';
    fetchOpts.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(path, fetchOpts);
  } catch {
    const err = new Error('연결이 잠시 끊겼습니다. 작성하신 내용은 브라우저에 안전하게 보관됩니다.');
    err.status = 0;
    throw err;
  }
  let data = null;
  try {
    const text = await res.text();
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const msg = (data && typeof data.error === 'string' && data.error.trim())
      ? data.error.trim()
      : fallbackKoreanError(res.status);
    const err = new Error(msg);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

function normalizeRoom(room) {
  if (!room) return null;
  return {
    code: String(room.code || ''),
    slide: clamp(room.slide ?? 1, 1, SLIDE_COUNT),
    step: clamp(room.step ?? 0, 0, MAX_STEP),
    deadline: typeof room.deadline === 'number' && Number.isFinite(room.deadline) ? room.deadline : null,
    open: room.open !== false,
    showcase: room.showcase || null,
    motionCue: room.motionCue ?? null,
    slug: typeof room.slug === 'string' ? room.slug : null,
    lectureUrl: typeof room.lectureUrl === 'string' ? room.lectureUrl : null
  };
}

function getSlideTitle(slideNumber) {
  const idx = clamp(slideNumber, 1, SLIDE_COUNT) - 1;
  const fromDeck = state.deck.slides[idx]?.title;
  if (typeof fromDeck === 'string' && fromDeck.trim()) {
    return fromDeck.trim();
  }
  return `${idx + 1}장`;
}

function formatDeadline(deadline) {
  if (deadline === null || deadline === undefined) return '';
  const diffSec = Math.floor((deadline - Date.now()) / 1000);
  if (diffSec <= 0) return '00:00 (종료)';
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatClock(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

async function loadDeckModule() {
  try {
    const mod = await import('/deck.js');
    if (typeof mod.renderDeck === 'function') {
      state.deck.renderDeck = mod.renderDeck;
      state.deck.finishMotion = mod.finishDeckMotion;
      state.deck.replayMotion = mod.replayDeckMotion;
      state.deck.canReplay = mod.canReplayDeckMotion;
    }
    if (Array.isArray(mod.slides)) {
      state.deck.slides = mod.slides;
    }
    state.deck.loaded = true;
  } catch {
    state.deck.loaded = false;
  }
  if (state.authStatus === 'authenticated') {
    refreshHostSlideOptions();
    renderSlideStage(true);
    updateTopbarAndHints();
  }
}

function stopPolling() {
  if (pollTimerId) {
    clearTimeout(pollTimerId);
    pollTimerId = null;
  }
  if (countdownTimerId) {
    clearInterval(countdownTimerId);
    countdownTimerId = null;
  }
}

document.addEventListener('visibilitychange', () => {
  clearTimeout(pollTimerId);
  pollTimerId = null;
  if (!document.hidden && state.authStatus === 'authenticated') runPollCycle();
});

function scheduleNextPoll() {
  if (pollTimerId) clearTimeout(pollTimerId);
  if (document.hidden || state.authStatus !== 'authenticated') return;
  pollTimerId = setTimeout(runPollCycle, POLL_MS);
}

async function runPollCycle() {
  if (document.hidden || state.authStatus !== 'authenticated' || pollInFlight) {
    scheduleNextPoll();
    return;
  }
  const epoch = state.pollEpoch;
  pollInFlight = true;
  try {
    const data = await apiFetch('/api/state');
    if (epoch !== state.pollEpoch) return;
    state.pollFailCount = 0;
    applyServerState(data, { fromPoll: true });
    if (state.role === 'host' && state.viewTab === 'dashboard') {
      await fetchDashboardQuietly(epoch);
    }
  } catch (err) {
    if (epoch !== state.pollEpoch) return;
    if (err.status === 401) {
      saveDraftToStorage();
      stopPolling();
      state.authStatus = 'unauthenticated';
      state.authError = '세션이 만료되었습니다. 다시 입장하시면 작성하던 초안이 복원됩니다.';
      renderScreen();
      return;
    }
    state.pollFailCount += 1;
    updateTopbarAndHints();
  } finally {
    pollInFlight = false;
    if (state.authStatus === 'authenticated') {
      scheduleNextPoll();
    }
  }
}

async function fetchDashboardQuietly(epoch) {
  try {
    const dash = await apiFetch('/api/dashboard');
    if (epoch !== state.pollEpoch) return;
    state.dashboard = {
      participants: Array.isArray(dash?.participants) ? dash.participants : []
    };
    state.dashboardError = '';
    if (state.role === 'host' && state.viewTab === 'dashboard') {
      renderDashboardContent();
    }
  } catch (err) {
    if (epoch !== state.pollEpoch) return;
    state.dashboardError = err.message || '참가자 현황을 불러오지 못했습니다.';
    if (state.role === 'host' && state.viewTab === 'dashboard') {
      renderDashboardContent();
    }
  }
  // 지금 수업의 배포 목록을 보고 있으면 함께 새로 고친다. 지난 강의는 고른 때만 불러온다.
  if (epoch === state.pollEpoch && state.role === 'host' && state.viewTab === 'dashboard'
    && (!state.dashRoomCode || state.dashRoomCode === state.room?.code)) {
    refreshDeploymentBoard();
  }
}

function applyServerState(payload, { fromPoll = false } = {}) {
  const prevRole = state.role;
  const nextRole = payload?.role === 'host' ? 'host' : 'participant';
  const nextRoom = normalizeRoom(payload?.room);
  const nextMe = payload?.me || null;

  state.role = nextRole;
  state.room = nextRoom;
  state.me = nextMe;

  if (!fromPoll || prevRole !== nextRole) {
    state.following = true;
    state.localSlide = nextRoom?.slide ?? 1;
    state.localStep = nextRoom?.step ?? 0;
  } else if (nextRole === 'host') {
    state.localSlide = nextRoom?.slide ?? 1;
    state.localStep = nextRoom?.step ?? 0;
  } else if (state.following && state.viewTab === 'slides') {
    state.localSlide = nextRoom?.slide ?? 1;
    state.localStep = nextRoom?.step ?? 0;
  }

  if (fromPoll && state.authStatus === 'authenticated') {
    updateTopbarAndHints();
    updateHostControlsUI();
    updatePracticeRoomBanner();
    syncLectureControls();
    if (state.viewTab === 'slides') {
      renderSlideStage(false);
    }
  }
}

async function enterAuthenticated(statePayload) {
  state.pollEpoch += 1;
  state.authStatus = 'authenticated';
  state.authError = '';
  state.pollFailCount = 0;
  state.renderedSlide = null;
  state.renderedStep = null;

  state.previewRuns.clear();
  applyServerState(statePayload, { fromPoll: false });

  if (state.role === 'participant') {
    state.viewTab = 'slides';
    loadDraftFromStorage();
    const entryUrl = new URL(window.location.href);
    if (entryUrl.searchParams.get('view') === 'practice') {
      state.viewTab = 'practice';
      entryUrl.searchParams.delete('view');
      window.history.replaceState(null, '', entryUrl);
    }
    await Promise.all([loadParticipantVersions(), loadParticipantDeployments()]);
  } else {
    state.viewTab = 'slides';
  }

  renderScreen();
  startCountdownTicker();
  scheduleNextPoll();
}

async function loadParticipantVersions() {
  try {
    const data = await apiFetch('/api/versions');
    const list = Array.isArray(data?.versions) ? data.versions : [];
    state.versions = list;
    const hasSelected = list.some((v) => v.id === state.selectedVersionId);
    if (!hasSelected) {
      state.selectedVersionId = list.length ? list[list.length - 1].id : null;
    }
    // 서버가 이미 끝낸 요청은 남은 실패 표시에서 지운다.
    state.chatQueue = state.chatQueue.filter((item) => !list.some((v) =>
      v.requestId === item.requestId));
  } catch {
    // Keep any cached state without blocking entry.
  }
}

function startCountdownTicker() {
  if (countdownTimerId) clearInterval(countdownTimerId);
  countdownTimerId = setInterval(() => {
    if (refs.timerBadge) {
      const label = formatDeadline(state.room?.deadline);
      refs.timerBadge.textContent = label ? `남은 시간 ${label}` : '';
      refs.timerBadge.classList.toggle('is-hidden', !label);
    }
    if (refs.practiceTimerBadge) {
      const label = formatDeadline(state.room?.deadline);
      refs.practiceTimerBadge.textContent = label ? `활동 시간 ${label}` : '';
      refs.practiceTimerBadge.classList.toggle('is-hidden', !label);
    }
  }, 1000);
}

/* ==================== RENDERING ==================== */

function renderScreen() {
  clearNode(appRoot);
  Object.keys(refs).forEach((k) => delete refs[k]);
  lectureControlSyncs.clear();

  if (state.authStatus === 'loading') {
    const { main, panel } = buildEntryShell(state.authMode === 'host' ? 'host' : 'participant');
    panel.appendChild(el('p', 'entry-lead', '강의실에 연결하고 있습니다. 잠시만 기다려 주세요.'));
    appRoot.appendChild(main);
    return;
  }

  if (state.authStatus !== 'authenticated') {
    renderAuthScreen();
    return;
  }

  renderMainWorkspace();
}

/* ---------- 입장 화면 (강사 로그인 · 참가자 입장) ----------
   학교 에이전트 강의 1장처럼 크림 무대 왼쪽에 큰 제목과 입력칸, 오른쪽에 교실 그림을 둔다.
   교실 배경 · 학생 두 명 · 벽시계는 따로 움직인다. 처음 한 번만 등장 모션을 보여 준다. */
const ENTRY_INTRO_MS = 2600;
let entryIntroStart = 0;

function entryArt(name) {
  const img = el('img');
  img.src = `/art/${name}.webp`;
  img.alt = '';
  img.decoding = 'async';
  img.draggable = false;
  img.addEventListener('error', () => { img.hidden = true; });
  return img;
}

function buildEntryShell(mode) {
  const main = el('main', 'entry-stage');
  main.dataset.mode = mode;
  // 로딩 화면에서 입장 화면으로 바뀌어도 등장 모션이 이어지게, 지난 시간만큼 시작점을 당긴다.
  const now = performance.now();
  if (!entryIntroStart) entryIntroStart = now;
  const elapsed = now - entryIntroStart;
  if (elapsed > ENTRY_INTRO_MS) main.classList.add('is-settled');
  else main.style.setProperty('--intro-offset', `-${Math.round(elapsed)}ms`);

  const scene = el('div', 'entry-scene');
  scene.setAttribute('aria-hidden', 'true');
  const room = el('div', 'entry-room');
  room.appendChild(entryArt('workshop-plate-classroom'));
  const clock = el('div', 'entry-clock');
  clock.appendChild(entryArt('workshop-classroom-clock'));
  const pair = el('div', 'entry-pair');
  pair.appendChild(entryArt('workshop-classroom'));
  scene.append(room, clock, pair);
  main.appendChild(scene);

  const head = el('header', 'entry-head');
  const brand = el('span', 'entry-brand');
  brand.appendChild(el('b', '', 'ALLUSER'));
  brand.appendChild(el('span', '', '내 수업에 필요한 작은 도구 만들기'));
  head.appendChild(brand);
  head.appendChild(el('span', 'entry-place', mode === 'host' ? '강사용 · 수업 방 열기' : '한림연예예술고등학교 교사 연수 · 100분'));
  main.appendChild(head);

  const panel = el('section', 'entry-panel');
  const title = el('h1', 'entry-title');
  title.appendChild(el('span', 'entry-title-line', '내 수업에 필요한'));
  const second = el('span', 'entry-title-line');
  second.appendChild(el('em', '', '작은 도구'));
  second.appendChild(document.createTextNode(' 만들기'));
  title.appendChild(second);
  panel.appendChild(title);
  main.appendChild(panel);

  const caption = el('p', 'entry-caption',
    mode === 'host'
      ? '3장을 열면 입장 QR과 수업 코드가 나옵니다. 참가자 선생님은 그 코드로 들어옵니다.'
      : '수업에서 쓸 도구를 AI에 말로 부탁하고, 직접 써 보며 고칩니다.');
  main.appendChild(caption);

  const track = el('div', 'entry-track');
  track.setAttribute('aria-hidden', 'true');
  track.appendChild(el('i'));
  main.appendChild(track);

  return { main, panel };
}

function entryField(labelText, input, hint) {
  const field = el('div', 'entry-field');
  const label = el('label', 'entry-label', labelText);
  label.setAttribute('for', input.id);
  field.appendChild(label);
  field.appendChild(input);
  if (hint) field.appendChild(el('small', 'entry-hint', hint));
  return field;
}

function renderAuthScreen() {
  const mode = state.authMode === 'host' ? 'host' : 'participant';
  const { main, panel } = buildEntryShell(mode);

  panel.insertBefore(
    el('p', 'entry-kicker', mode === 'host' ? '강사 로그인' : '수업 코드로 입장'),
    panel.firstChild
  );
  panel.appendChild(el('p', 'entry-lead', mode === 'host'
    ? '강사 비밀번호를 입력하면 수업 방을 열거나 진행 중인 방에 연결합니다.'
    : '화면의 수업 코드와 부르기 쉬운 별명을 적으면, 강사가 넘기는 발표 화면과 내 실습이 열립니다.'));

  const errBox = el('div', state.authError ? 'entry-error' : 'entry-error is-hidden', state.authError);
  errBox.setAttribute('role', 'alert');
  panel.appendChild(errBox);

  const form = el('form', 'entry-form');
  form.noValidate = true;
  panel.appendChild(form);

  const switchRow = el('div', 'entry-switch');
  panel.appendChild(switchRow);

  if (mode === 'host') {
    const pwInput = el('input', 'entry-input');
    pwInput.id = 'host-password';
    pwInput.type = 'password';
    pwInput.autocomplete = 'current-password';
    pwInput.placeholder = '강사 비밀번호';
    pwInput.required = true;
    form.appendChild(entryField('강사 비밀번호', pwInput));

    const submitBtn = el('button', 'entry-submit', state.authBusy ? '연결하는 중…' : '강사 화면 열기');
    submitBtn.type = 'submit';
    submitBtn.disabled = state.authBusy;
    form.appendChild(submitBtn);

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (state.authBusy) return;
      const password = pwInput.value;
      if (!password.trim()) {
        state.authError = '강사 비밀번호를 입력해 주세요.';
        renderScreen();
        return;
      }
      state.authBusy = true;
      state.authError = '';
      renderScreen();
      try {
        const data = await apiFetch('/api/host', {
          method: 'POST',
          body: { password }
        });
        state.authBusy = false;
        await enterAuthenticated(data);
      } catch (err) {
        state.authBusy = false;
        state.authError = err.message;
        renderScreen();
      }
    });

    switchRow.appendChild(el('span', '', '참가자 선생님인가요?'));
    const toJoinBtn = el('button', 'entry-link', '수업 코드로 입장');
    toJoinBtn.type = 'button';
    toJoinBtn.addEventListener('click', () => {
      state.authMode = 'participant';
      state.authError = '';
      if (window.location.pathname.startsWith('/host')) {
        window.history.replaceState({}, '', '/');
      }
      renderScreen();
    });
    switchRow.appendChild(toJoinBtn);

    appRoot.appendChild(main);
    setTimeout(() => pwInput.focus({ preventScroll: true }), 0);
    return;
  }

  const row = el('div', 'entry-row');

  const codeInput = el('input', 'entry-input entry-input--code');
  codeInput.id = 'join-code';
  codeInput.type = 'text';
  codeInput.autocomplete = 'off';
  codeInput.placeholder = '000000';
  codeInput.inputMode = 'numeric';
  codeInput.pattern = '[0-9]{6}';
  codeInput.maxLength = 6;
  codeInput.value = state.authForm.code;
  codeInput.required = true;
  codeInput.addEventListener('input', () => {
    state.authForm.code = codeInput.value;
  });
  row.appendChild(entryField('수업 코드', codeInput, '화면에 보이는 여섯 자리'));

  const nickInput = el('input', 'entry-input');
  nickInput.id = 'join-nickname';
  nickInput.type = 'text';
  nickInput.autocomplete = 'nickname';
  nickInput.placeholder = '예: 안무박선생';
  nickInput.maxLength = 20;
  nickInput.value = state.authForm.nickname;
  nickInput.required = true;
  nickInput.addEventListener('input', () => {
    state.authForm.nickname = nickInput.value;
  });
  row.appendChild(entryField('별명', nickInput, '실제 이름 대신 써도 돼요'));
  form.appendChild(row);

  const submitBtn = el('button', 'entry-submit', state.authBusy ? '입장하는 중…' : '강의실 입장하기');
  submitBtn.type = 'submit';
  submitBtn.disabled = state.authBusy;
  form.appendChild(submitBtn);

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (state.authBusy) return;
    const code = codeInput.value.trim();
    const nickname = nickInput.value.trim();
    if (!code) {
      state.authError = '수업 코드를 입력해 주세요.';
      renderScreen();
      return;
    }
    if (!nickname) {
      state.authError = '사용할 별명을 입력해 주세요.';
      renderScreen();
      return;
    }
    state.authBusy = true;
    state.authError = '';
    renderScreen();
    try {
      const data = await apiFetch('/api/join', {
        method: 'POST',
        body: { code, nickname }
      });
      state.authBusy = false;
      await enterAuthenticated(data);
    } catch (err) {
      state.authBusy = false;
      state.authError = err.message;
      renderScreen();
    }
  });

  switchRow.appendChild(el('span', '', '강의 진행자인가요?'));
  const toHostBtn = el('button', 'entry-link', '강사 로그인');
  toHostBtn.type = 'button';
  toHostBtn.addEventListener('click', () => {
    state.authMode = 'host';
    state.authError = '';
    window.history.replaceState({}, '', '/host');
    renderScreen();
  });
  switchRow.appendChild(toHostBtn);

  appRoot.appendChild(main);
  setTimeout(() => {
    if (state.authForm.code) nickInput.focus({ preventScroll: true });
    else codeInput.focus({ preventScroll: true });
  }, 0);
}

function renderMainWorkspace() {
  // Slim outer topbar
  const topbar = el('header', 'topbar');
  refs.topbar = topbar;
  const inner = el('div', 'topbar-inner');

  const leftGroup = el('div', 'topbar-group');
  const brand = el('span', 'topbar-brand', '내 수업에 필요한 작은 도구 만들기');
  brand.appendChild(el('small', '', '한림연예예술고등학교'));
  leftGroup.appendChild(brand);

  const codeBadge = el('span', 'badge badge-code');
  refs.codeBadge = codeBadge;
  leftGroup.appendChild(codeBadge);

  if (state.role === 'host') {
    const copyBtn = el('button', 'btn btn-ghost-dark btn-sm', '입장 링크 복사');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', handleCopyJoinUrl);
    refs.copyBtn = copyBtn;
    leftGroup.appendChild(copyBtn);
  }

  const openBadge = el('span', 'badge');
  refs.openBadge = openBadge;
  leftGroup.appendChild(openBadge);

  const connBadge = el('span', 'badge is-hidden');
  refs.connBadge = connBadge;
  leftGroup.appendChild(connBadge);

  const centerGroup = el('div', 'topbar-group');
  refs.roomStatusGroup = centerGroup;
  const timerBadge = el('span', 'badge badge-timer is-hidden');
  refs.timerBadge = timerBadge;
  centerGroup.appendChild(timerBadge);

  if (state.role === 'participant') {
    const hostSlidePill = el('span', 'host-slide-pill');
    refs.hostSlidePill = hostSlidePill;
    centerGroup.appendChild(hostSlidePill);

    const followBtn = el('button', 'btn btn-primary btn-sm', '강사 화면 따라가기');
    followBtn.type = 'button';
    followBtn.addEventListener('click', handleFollowHost);
    refs.followBtn = followBtn;
    centerGroup.appendChild(followBtn);
  }

  const rightGroup = el('div', 'topbar-group');
  const tabs = el('div', 'topbar-tabs');

  const slideTabBtn = el('button', 'tab-btn', '발표 화면');
  slideTabBtn.type = 'button';
  slideTabBtn.addEventListener('click', () => switchViewTab('slides'));
  refs.slideTabBtn = slideTabBtn;
  tabs.appendChild(slideTabBtn);

  if (state.role === 'participant') {
    const practiceTabBtn = el('button', 'tab-btn', '내 실습');
    practiceTabBtn.type = 'button';
    practiceTabBtn.addEventListener('click', () => switchViewTab('practice'));
    refs.practiceTabBtn = practiceTabBtn;
    tabs.appendChild(practiceTabBtn);
  } else {
    const dashTabBtn = el('button', 'tab-btn', '참가자 현황');
    dashTabBtn.type = 'button';
    dashTabBtn.addEventListener('click', () => switchViewTab('dashboard'));
    refs.dashTabBtn = dashTabBtn;
    tabs.appendChild(dashTabBtn);
  }

  rightGroup.appendChild(tabs);

  const whoBadge = el(
    'span',
    'badge badge-code',
    state.role === 'host' ? '강사' : (state.me?.nickname || '참가자')
  );
  rightGroup.appendChild(whoBadge);

  inner.appendChild(leftGroup);
  inner.appendChild(centerGroup);
  inner.appendChild(rightGroup);
  topbar.appendChild(inner);
  appRoot.appendChild(topbar);

  // Main container
  const main = el('main', 'workspace');

  // Slides Panel (outer stage + slim HUD matching stage.css)
  const slidesPanel = el('section', 'slides-layout');
  refs.slidesPanel = slidesPanel;

  const stageFrame = el('div', 'deck-stage-frame');
  const deckStage = el('div', 'deck-stage');
  deckStage.id = 'deck-stage';
  deckStage.addEventListener('deck:practice', () => {
    if (state.role === 'participant') {
      switchViewTab('practice');
    }
  });
  refs.deckStage = deckStage;
  stageFrame.appendChild(deckStage);
  slidesPanel.appendChild(stageFrame);

  if (state.role === 'host') {
    slidesPanel.appendChild(buildHostHudBar());
  } else {
    slidesPanel.appendChild(buildParticipantSlideHud());
  }
  const slideHud = slidesPanel.querySelector('.slide-hud');
  const settings = el('details', 'presentation-options');
  settings.appendChild(el('summary', '', '수업 메뉴'));
  const settingsPanel = el('div', 'presentation-options-panel');
  refs.presentationMenu = settingsPanel;
  settings.appendChild(settingsPanel);
  if (refs.hostTimerControls && state.role === 'host') settingsPanel.appendChild(refs.hostTimerControls);
  if (state.role === 'host') settingsPanel.appendChild(buildLectureControls());
  slideHud.prepend(settings);
  const full = el('button', 'btn btn-hud btn-sm', '전체 화면');
  full.type = 'button';
  full.hidden = !document.fullscreenEnabled;
  full.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { /* The browser may disallow fullscreen in an embedded view. */ }
  });
  settings.after(full);
  if (state.role === 'host') {
    const dashboard = el('button', 'btn btn-hud btn-sm', '참가자 현황');
    dashboard.type = 'button';
    dashboard.addEventListener('click', () => switchViewTab('dashboard'));
    full.after(dashboard);
  }
  refs.presentationStatus = el('div', 'presentation-status');
  slideHud.prepend(refs.presentationStatus);

  main.appendChild(slidesPanel);

  // Role-specific second panel (kept persistent in DOM)
  if (state.role === 'participant') {
    const practicePanel = buildParticipantPracticePanel();
    refs.practicePanel = practicePanel;
    main.appendChild(practicePanel);
  } else {
    const dashPanel = buildHostDashboardPanel();
    refs.dashPanel = dashPanel;
    main.appendChild(dashPanel);
  }

  appRoot.appendChild(main);

  syncViewVisibility();
  updateTopbarAndHints();
  updateHostControlsUI();
  renderSlideStage(true);
  if (state.role === 'participant') {
    renderPracticeAll({ forceScroll: true });
  }
}

function syncViewVisibility() {
  appRoot.dataset.view = state.viewTab;
  const presenting = state.viewTab === 'slides';
  if (refs.topbar && refs.presentationMenu) {
    if (presenting) {
      refs.presentationMenu.prepend(refs.topbar);
      refs.presentationStatus.append(refs.timerBadge, refs.connBadge);
      if (state.role === 'participant') refs.presentationStatus.appendChild(refs.followBtn);
    } else {
      appRoot.prepend(refs.topbar);
      refs.roomStatusGroup.prepend(refs.timerBadge, refs.connBadge);
      if (state.role === 'participant') refs.roomStatusGroup.appendChild(refs.followBtn);
    }
    refs.presentationMenu.parentElement.open = false;
  }
  if (refs.slideTabBtn) {
    refs.slideTabBtn.classList.toggle('is-active', state.viewTab === 'slides');
  }
  if (refs.practiceTabBtn) {
    refs.practiceTabBtn.classList.toggle('is-active', state.viewTab === 'practice');
  }
  if (refs.dashTabBtn) {
    refs.dashTabBtn.classList.toggle('is-active', state.viewTab === 'dashboard');
  }
  if (refs.slidesPanel) {
    refs.slidesPanel.classList.toggle('is-hidden', state.viewTab !== 'slides');
  }
  if (refs.practicePanel) {
    refs.practicePanel.classList.toggle('is-hidden', state.viewTab !== 'practice');
  }
  if (refs.dashPanel) {
    refs.dashPanel.classList.toggle('is-hidden', state.viewTab !== 'dashboard');
  }
}

function switchViewTab(tab) {
  state.viewTab = tab;
  if (state.role === 'participant') {
    if (tab === 'slides' && state.following && state.room) {
      state.localSlide = state.room.slide;
      state.localStep = state.room.step;
    }
    saveDraftToStorage();
  }
  syncViewVisibility();
  updateTopbarAndHints();
  if (tab === 'slides') {
    renderSlideStage(false);
  } else if (tab === 'practice' && state.role === 'participant') {
    renderChatLog({ forceScroll: true });
    if (!isMobileLayout() || state.mobilePracticeTab === 'chat') {
      requestAnimationFrame(() => refs.chatInput?.focus({ preventScroll: true }));
    }
  } else if (tab === 'dashboard' && state.role === 'host') {
    fetchDashboardQuietly(state.pollEpoch);
    refreshDeploymentBoard({ withRooms: true });
  }
}

function handleFollowHost() {
  state.following = true;
  state.localSlide = state.room?.slide ?? 1;
  state.localStep = state.room?.step ?? 0;
  state.viewTab = 'slides';
  saveDraftToStorage();
  syncViewVisibility();
  updateTopbarAndHints();
  renderSlideStage(false);
}

async function handleCopyJoinUrl() {
  const code = state.room?.code || '';
  const url = `${window.location.origin}/?code=${encodeURIComponent(code)}`;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      if (refs.copyBtn) {
        refs.copyBtn.textContent = '링크 복사됨!';
        setTimeout(() => {
          if (refs.copyBtn) refs.copyBtn.textContent = '입장 링크 복사';
        }, 1800);
      }
      return;
    }
  } catch {
    // Fallback below.
  }
  window.prompt('참가자에게 아래 입장 주소를 공유하세요:', url);
}

function updateTopbarAndHints() {
  const room = state.room;
  if (!room) return;

  if (refs.codeBadge) {
    refs.codeBadge.textContent = `수업 코드: ${room.code}`;
  }
  if (refs.openBadge) {
    refs.openBadge.textContent = room.open ? '진행 중' : '입장·생성 마감';
    refs.openBadge.className = room.open ? 'badge badge-open' : 'badge badge-closed';
  }
  if (refs.connBadge) {
    if (state.pollFailCount > 0) {
      refs.connBadge.textContent = '연결 확인 중 · 작업 보존';
      refs.connBadge.className = 'badge badge-warn';
    } else {
      refs.connBadge.className = 'badge is-hidden';
    }
  }
  if (refs.timerBadge) {
    const label = formatDeadline(room.deadline);
    refs.timerBadge.textContent = label ? `남은 시간 ${label}` : '';
    refs.timerBadge.classList.toggle('is-hidden', !label);
  }
  if (refs.practiceTimerBadge) {
    const label = formatDeadline(room.deadline);
    refs.practiceTimerBadge.textContent = label ? `활동 시간 ${label}` : '';
    refs.practiceTimerBadge.classList.toggle('is-hidden', !label);
  }
  if (refs.hostSlidePill) {
    refs.hostSlidePill.textContent = `강사: ${room.slide}장 (${room.step + 1}/3)`;
  }
  if (refs.followBtn) {
    const outOfSync =
      state.viewTab !== 'slides' ||
      !state.following ||
      state.localSlide !== room.slide ||
      state.localStep !== room.step;
    refs.followBtn.classList.toggle('btn-primary', outOfSync);
    refs.followBtn.classList.toggle('btn-ghost-dark', !outOfSync);
    refs.followBtn.textContent = outOfSync ? '강사 화면 따라가기' : '강사 화면 동기화 중';
  }

  if (state.role === 'participant' && refs.participantSlideLabel) {
    const title = getSlideTitle(state.localSlide);
    refs.participantSlideLabel.textContent = `${state.localSlide} / ${SLIDE_COUNT}장 · ${title}`;
  }
  if (state.role === 'participant' && refs.slideActionHint) {
    const customHint = SLIDE_HINTS[state.localSlide];
    if (customHint) {
      refs.slideActionHint.textContent = customHint;
    } else if (state.following) {
      refs.slideActionHint.textContent = '강사 화면에 맞춰 넘어갑니다. 필요할 때 ‘내 실습’을 오갈 수 있습니다.';
    } else {
      refs.slideActionHint.textContent = '다른 장을 보고 있습니다. ‘강사 화면 따라가기’를 누르면 현재 발표 장으로 돌아옵니다.';
    }
  }
  if (state.role === 'participant' && refs.openPracticeFromSlideBtn) {
    refs.openPracticeFromSlideBtn.textContent =
      state.localSlide >= 20 ? '내 실습에서 다시 열어 보기' : '내 실습 열기';
  }
}

function renderSlideStage(force) {
  if (!refs.deckStage || state.viewTab !== 'slides') return;
  const targetSlide = state.role === 'host'
    ? (state.room?.slide ?? 1)
    : state.localSlide;
  const targetStep = state.role === 'host'
    ? (state.room?.step ?? 0)
    : state.localStep;

  if (!force && state.renderedSlide === targetSlide && state.renderedStep === targetStep) {
    applyMotionCue();
    return;
  }

  state.appliedMotionCue = null;
  state.renderedSlide = targetSlide;
  state.renderedStep = targetStep;

  if (typeof state.deck.renderDeck === 'function') {
    try {
      state.deck.renderDeck(refs.deckStage, { slide: targetSlide, step: targetStep });
      applyMotionCue();
      if (refs.hostReplayBtn) {
        refs.hostReplayBtn.hidden = !state.deck.canReplay?.(refs.deckStage);
      }
      if (state.role === 'host' && state.room?.code) {
        const joinSlot = refs.deckStage.querySelector('[data-deck-slot="join"]');
        if (joinSlot) {
          const code = state.room.code;
          import('./join-qr.js').then(({ renderJoinQr }) => {
            if (joinSlot.isConnected) renderJoinQr(joinSlot, code);
          }).catch(() => { joinSlot.textContent = '수업 코드 ' + code; });
        }
      }
      return;
    } catch {
      // Fall back cleanly if deck renderer throws.
    }
  }

  clearNode(refs.deckStage);
  const fallback = el('div', 'deck-fallback');
  fallback.appendChild(el('span', 'badge badge-mode-upstage', `슬라이드 ${targetSlide} / ${SLIDE_COUNT} · 단계 ${targetStep + 1}/3`));
  fallback.appendChild(el('h2', '', getSlideTitle(targetSlide)));
  fallback.appendChild(el('p', 'card-sub', '슬라이드 렌더러(/deck.js)를 기다리고 있습니다.'));
  refs.deckStage.appendChild(fallback);
}

function applyMotionCue() {
  const room = state.room;
  const cue = room?.motionCue;
  if (!cue || !state.deck.loaded || state.appliedMotionCue === cue.id) return;
  if (state.role === 'participant' && !state.following) return;
  if (room.slide !== state.renderedSlide || room.step !== state.renderedStep) return;
  if (cue.action === 'finish') state.deck.finishMotion?.(refs.deckStage);
  if (cue.action === 'replay') state.deck.replayMotion?.(refs.deckStage);
  state.appliedMotionCue = cue.id;
}

/* ==================== HOST HUD & DASHBOARD ==================== */

function buildHostHudBar() {
  const hud = el('nav', 'slide-hud');
  hud.setAttribute('aria-label', '강사 발표 조작');

  const navGroup = el('div', 'hud-group');

  const prevBtn = el('button', 'btn btn-hud btn-sm', '← 이전');
  prevBtn.type = 'button';
  prevBtn.addEventListener('click', () => stepHostSlide(-1));
  refs.hostPrevBtn = prevBtn;
  navGroup.appendChild(prevBtn);

  const slideSelect = el('select', 'select host-select');
  slideSelect.setAttribute('aria-label', '슬라이드 장 선택');
  refs.hostSlideSelect = slideSelect;
  refreshHostSlideOptions();
  slideSelect.addEventListener('change', () => {
    const nextSlide = clamp(slideSelect.value, 1, SLIDE_COUNT);
    sendHostControl({ slide: nextSlide, step: 0 });
  });
  navGroup.appendChild(slideSelect);

  const stepPills = el('div', 'step-pills');
  refs.hostStepPills = [];
  for (let s = 0; s <= MAX_STEP; s += 1) {
    const pill = el('button', 'step-pill', `${s + 1}단계`);
    pill.type = 'button';
    pill.addEventListener('click', () => sendHostControl({ step: s }));
    refs.hostStepPills.push(pill);
    stepPills.appendChild(pill);
  }
  navGroup.appendChild(stepPills);

  const replayBtn = el('button', 'btn btn-hud btn-sm', '↻ 다시 보기');
  replayBtn.type = 'button';
  replayBtn.hidden = true;
  replayBtn.setAttribute('aria-label', '현재 단계의 움직임 다시 보기');
  replayBtn.addEventListener('click', () => sendHostMotion('replay'));
  refs.hostReplayBtn = replayBtn;
  navGroup.appendChild(replayBtn);

  const nextBtn = el('button', 'btn btn-hud-primary btn-sm', '다음 →');
  nextBtn.type = 'button';
  nextBtn.addEventListener('click', () => stepHostSlide(1));
  refs.hostNextBtn = nextBtn;
  navGroup.appendChild(nextBtn);

  const opsGroup = el('div', 'hud-group');

  [5, 7, 8, 12, 13, 15].forEach((mins) => {
    const presetBtn = el('button', 'btn btn-hud btn-sm', `${mins}분`);
    presetBtn.type = 'button';
    presetBtn.addEventListener('click', () => {
      sendHostControl({ deadline: Date.now() + mins * 60 * 1000 });
    });
    opsGroup.appendChild(presetBtn);
  });

  const customMinInput = el('input', 'timer-input');
  customMinInput.type = 'number';
  customMinInput.min = '1';
  customMinInput.max = '120';
  customMinInput.value = '10';
  customMinInput.setAttribute('aria-label', '타이머 분 입력');
  opsGroup.appendChild(customMinInput);

  const startTimerBtn = el('button', 'btn btn-teal btn-sm', '시작');
  startTimerBtn.type = 'button';
  startTimerBtn.addEventListener('click', () => {
    const mins = clamp(customMinInput.value, 1, 120);
    customMinInput.value = String(mins);
    sendHostControl({ deadline: Date.now() + mins * 60 * 1000 });
  });
  opsGroup.appendChild(startTimerBtn);

  const stopTimerBtn = el('button', 'btn btn-hud btn-sm', '중지');
  stopTimerBtn.type = 'button';
  stopTimerBtn.addEventListener('click', () => {
    sendHostControl({ deadline: null });
  });
  refs.stopTimerBtn = stopTimerBtn;
  opsGroup.appendChild(stopTimerBtn);

  opsGroup.appendChild(el('span', 'hud-divider'));

  const openToggleBtn = el('button', 'btn btn-hud btn-sm', '입장·생성 마감');
  openToggleBtn.type = 'button';
  openToggleBtn.addEventListener('click', () => {
    sendHostControl({ open: !state.room?.open });
  });
  refs.hostOpenToggleBtn = openToggleBtn;
  opsGroup.appendChild(openToggleBtn);

  hud.appendChild(navGroup);
  refs.hostTimerControls = opsGroup;

  const hostErr = el('div', 'alert alert-error is-hidden');
  hostErr.style.width = '100%';
  refs.hostErrorBox = hostErr;
  hud.appendChild(hostErr);

  return hud;
}

function refreshHostSlideOptions() {
  const select = refs.hostSlideSelect;
  if (!select) return;
  const currentVal = String(state.room?.slide ?? 1);
  clearNode(select);
  for (let i = 1; i <= SLIDE_COUNT; i += 1) {
    const opt = document.createElement('option');
    opt.value = String(i);
    opt.textContent = `${i}장 · ${getSlideTitle(i)}`;
    select.appendChild(opt);
  }
  select.value = currentVal;
}

function updateHostControlsUI() {
  if (state.role !== 'host' || !state.room) return;
  if (refs.hostReplayBtn && refs.deckStage) refs.hostReplayBtn.hidden = !state.deck.canReplay?.(refs.deckStage);
  if (refs.hostSlideSelect) {
    refs.hostSlideSelect.value = String(state.room.slide);
  }
  if (Array.isArray(refs.hostStepPills)) {
    refs.hostStepPills.forEach((pill, idx) => {
      pill.classList.toggle('is-active', idx === state.room.step);
    });
  }
  if (refs.hostPrevBtn) {
    refs.hostPrevBtn.disabled = state.isControlling || (state.room.slide <= 1 && state.room.step <= 0);
  }
  if (refs.hostReplayBtn) refs.hostReplayBtn.disabled = state.isControlling;
  if (refs.hostNextBtn) {
    refs.hostNextBtn.disabled = state.isControlling || (state.room.slide >= SLIDE_COUNT && state.room.step >= MAX_STEP);
  }
  if (refs.stopTimerBtn) {
    refs.stopTimerBtn.disabled = state.isControlling || state.room.deadline === null;
  }
  if (refs.hostOpenToggleBtn) {
    refs.hostOpenToggleBtn.textContent = state.room.open ? '입장·생성 마감' : '다시 열기';
    refs.hostOpenToggleBtn.className = state.room.open
      ? 'btn btn-hud btn-sm'
      : 'btn btn-warn btn-sm';
  }
  if (refs.hostErrorBox) {
    refs.hostErrorBox.textContent = state.hostError;
    refs.hostErrorBox.classList.toggle('is-hidden', !state.hostError);
  }
}

function stepHostSlide(delta) {
  if (!state.room || state.isControlling) return;
  if (delta > 0 && state.deck.finishMotion?.(refs.deckStage)) {
    sendHostMotion('finish');
    return;
  }
  let nextSlide = state.room.slide;
  let nextStep = state.room.step + delta;
  if (nextStep > MAX_STEP) {
    if (nextSlide < SLIDE_COUNT) {
      nextSlide += 1;
      nextStep = 0;
    } else {
      nextStep = MAX_STEP;
    }
  } else if (nextStep < 0) {
    if (nextSlide > 1) {
      nextSlide -= 1;
      nextStep = MAX_STEP;
    } else {
      nextStep = 0;
    }
  }
  if (nextSlide === state.room.slide && nextStep === state.room.step) return;
  sendHostControl({ slide: nextSlide, step: nextStep });
}

function sendHostMotion(motion) {
  if (!state.room) return;
  sendHostControl({ motion, slide: state.room.slide, step: state.room.step });
}

async function sendHostControl(patch) {
  if (state.role !== 'host' || state.isControlling) return;
  state.isControlling = true;
  state.hostError = '';
  updateHostControlsUI();
  try {
    const data = await apiFetch('/api/control', {
      method: 'POST',
      body: patch
    });
    state.isControlling = false;
    state.pollEpoch += 1;
    applyServerState(data, { fromPoll: true });
  } catch (err) {
    state.isControlling = false;
    state.hostError = err.message;
    updateHostControlsUI();
  }
}

/* ---------- 강의 주소: 수업 메뉴와 참가자 현황에서 함께 쓴다 ---------- */
const LECTURE_SLUG = /^[a-z0-9][a-z0-9-]{1,29}$/;
const lectureControlSyncs = new Set();

function syncLectureControls() {
  lectureControlSyncs.forEach((sync) => sync());
}

function buildLectureControls() {
  const box = el('div', 'lecture-controls');
  box.appendChild(el('p', 'field-label', '강의 주소'));
  const current = el('p', 'lecture-current');
  box.appendChild(current);

  const form = el('form', 'lecture-form');
  form.noValidate = true;
  const prefix = el('span', 'lecture-prefix');
  const input = el('input', 'input lecture-input');
  input.type = 'text';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.maxLength = 30;
  input.placeholder = '예: hallym-1127';
  input.setAttribute('aria-label', '강의 주소');
  const save = el('button', 'btn btn-teal btn-sm', '강의 주소 저장');
  save.type = 'submit';
  form.append(prefix, input, save);
  box.appendChild(form);
  box.appendChild(el('p', 'card-sub', '영어 소문자·숫자·하이픈(-)으로 2–30자. 참가자가 앱을 배포하면 더는 바꿀 수 없어요.'));

  const fresh = el('details', 'lecture-new');
  fresh.appendChild(el('summary', '', '새 수업 만들기'));
  const freshForm = el('form', 'lecture-form');
  freshForm.noValidate = true;
  const freshInput = el('input', 'input lecture-input');
  freshInput.type = 'text';
  freshInput.autocomplete = 'off';
  freshInput.spellcheck = false;
  freshInput.maxLength = 30;
  freshInput.placeholder = '새 강의 주소 (나중에 정해도 돼요)';
  freshInput.setAttribute('aria-label', '새 수업의 강의 주소');
  const create = el('button', 'btn btn-secondary btn-sm', '새 수업 만들기');
  create.type = 'submit';
  freshForm.append(freshInput, create);
  fresh.appendChild(freshForm);
  fresh.appendChild(el('p', 'card-sub', '새 수업 코드가 생기고 강사 화면이 새 수업으로 바뀝니다. 지난 수업의 배포 앱은 그대로 열립니다.'));
  box.appendChild(fresh);

  const message = el('p', 'lecture-message');
  message.setAttribute('role', 'status');
  box.appendChild(message);

  let busy = false;
  const sync = () => {
    const slug = state.room?.slug || '';
    prefix.textContent = `${window.location.host}/`;
    clearNode(current);
    if (slug && state.room?.lectureUrl) {
      current.appendChild(document.createTextNode('공개 목록: '));
      const link = el('a', '', state.room.lectureUrl);
      link.href = state.room.lectureUrl;
      link.target = '_blank';
      link.rel = 'noopener';
      current.appendChild(link);
    } else {
      current.textContent = '아직 정하지 않았어요. 강의 주소를 정해야 참가자가 앱을 배포할 수 있어요.';
    }
    if (document.activeElement !== input && !input.dataset.dirty) input.value = slug;
    save.disabled = busy;
    create.disabled = busy;
  };
  input.addEventListener('input', () => { input.dataset.dirty = '1'; });

  async function run(task) {
    if (busy) return;
    busy = true;
    message.textContent = '';
    message.classList.remove('is-error');
    sync();
    try {
      await task();
    } catch (err) {
      message.textContent = err.message;
      message.classList.add('is-error');
    } finally {
      busy = false;
      sync();
    }
  }

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const slug = input.value.trim().toLowerCase();
    if (slug && !LECTURE_SLUG.test(slug)) {
      message.textContent = '영어 소문자·숫자·하이픈(-)으로 2–30자, 첫 글자는 소문자나 숫자로 적어 주세요.';
      message.classList.add('is-error');
      return;
    }
    run(async () => {
      const data = await apiFetch('/api/room', { method: 'POST', body: { slug: slug || null } });
      delete input.dataset.dirty;
      applyServerState(data, { fromPoll: true });
      message.textContent = slug ? `강의 주소를 ‘${slug}’로 정했어요.` : '강의 주소를 비웠어요.';
      if (state.viewTab === 'dashboard') refreshDeploymentBoard();
    });
  });

  freshForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const slug = freshInput.value.trim().toLowerCase();
    if (slug && !LECTURE_SLUG.test(slug)) {
      message.textContent = '영어 소문자·숫자·하이픈(-)으로 2–30자, 첫 글자는 소문자나 숫자로 적어 주세요.';
      message.classList.add('is-error');
      return;
    }
    if (!window.confirm('새 수업을 만들면 수업 코드가 바뀌고, 참가자는 새 코드로 다시 들어와야 해요. 만들까요?')) return;
    run(async () => {
      const data = await apiFetch('/api/rooms', { method: 'POST', body: { slug: slug || null } });
      state.dashRoomCode = null;
      await enterAuthenticated(data);
    });
  });

  lectureControlSyncs.add(sync);
  sync();
  return box;
}

/* ---------- 참가자 현황 ---------- */

function buildHostDashboardPanel() {
  const wrap = el('section', 'practice-col');
  const heading = el('header', 'dashboard-heading');
  heading.appendChild(el('h1', '', '선생님들이 만든 앱'));
  wrap.appendChild(heading);

  const stats = el('div', 'dash-stats dash-stats--four');
  const stat = (label, key) => {
    const card = el('div', 'stat-card');
    card.appendChild(el('div', 'stat-label', label));
    const value = el('div', 'stat-value', '0명');
    refs[key] = value;
    card.appendChild(value);
    stats.appendChild(card);
  };
  stat('입장 참가자', 'statTotal');
  stat('버전을 만든 참가자', 'statBuilt');
  stat('배포한 앱', 'statDeployed');
  stat('도움 요청 중', 'statHelp');
  wrap.appendChild(stats);

  const lectureCard = el('div', 'card');
  lectureCard.appendChild(buildLectureControls());
  wrap.appendChild(lectureCard);

  const card = el('div', 'card');
  const head = el('div', 'card-head');
  head.appendChild(el('h2', 'card-title', '참가자 현황'));

  const filterRow = el('div', 'btn-row');
  const allBtn = el('button', 'btn btn-primary btn-sm', '전체');
  allBtn.type = 'button';
  refs.dashFilterAllBtn = allBtn;
  allBtn.addEventListener('click', () => {
    state.hostFilter = 'all';
    renderDashboardContent();
  });
  const helpBtn = el('button', 'btn btn-secondary btn-sm', '도움 요청만');
  helpBtn.type = 'button';
  refs.dashFilterHelpBtn = helpBtn;
  helpBtn.addEventListener('click', () => {
    state.hostFilter = 'help';
    renderDashboardContent();
  });
  const refreshBtn = el('button', 'btn btn-secondary btn-sm', '새로고침');
  refreshBtn.type = 'button';
  refreshBtn.addEventListener('click', () => {
    fetchDashboardQuietly(state.pollEpoch);
    refreshDeploymentBoard({ withRooms: true });
  });

  filterRow.append(allBtn, helpBtn, refreshBtn);
  head.appendChild(filterRow);
  card.appendChild(head);

  card.appendChild(el('p', 'card-sub', '선생님이 만든 앱을 실행해 보거나, 배포한 주소와 도움 요청을 확인하세요.'));

  const dashErr = el('div', 'alert alert-warn is-hidden');
  refs.dashErrorBox = dashErr;
  card.appendChild(dashErr);

  const list = el('div', 'participant-grid');
  refs.dashList = list;
  card.appendChild(list);
  wrap.appendChild(card);

  wrap.appendChild(buildDeploymentBoard());
  return wrap;
}

function countVersions(p) {
  if (typeof p.versions === 'number') return p.versions;
  return Array.isArray(p.versions) ? p.versions.length : 0;
}

function renderDashboardContent() {
  const list = refs.dashList;
  if (!list) return;

  if (refs.dashFilterAllBtn) {
    refs.dashFilterAllBtn.className = state.hostFilter === 'all' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
  }
  if (refs.dashFilterHelpBtn) {
    refs.dashFilterHelpBtn.className = state.hostFilter === 'help' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
  }

  const participants = state.dashboard.participants || [];
  const builtCount = participants.filter((p) => countVersions(p) > 0).length;
  const helpCount = participants.filter((p) => Boolean(p.help)).length;
  const deployedCount = participants.reduce((n, p) => n + (Array.isArray(p.deployments) ? p.deployments.length : 0), 0);

  if (refs.statTotal) refs.statTotal.textContent = `${participants.length}명`;
  if (refs.statBuilt) refs.statBuilt.textContent = `${builtCount}명`;
  if (refs.statDeployed) refs.statDeployed.textContent = `${deployedCount}개`;
  if (refs.statHelp) refs.statHelp.textContent = `${helpCount}명`;

  if (refs.dashErrorBox) {
    refs.dashErrorBox.textContent = state.dashboardError;
    refs.dashErrorBox.classList.toggle('is-hidden', !state.dashboardError);
  }

  clearNode(list);
  const filtered = state.hostFilter === 'help' ? participants.filter((p) => Boolean(p.help)) : participants;

  if (filtered.length === 0) {
    list.appendChild(el('p', 'card-sub', state.hostFilter === 'help'
      ? '지금 도움을 요청한 참가자가 없습니다.'
      : '아직 입장한 참가자가 없습니다.'));
    return;
  }

  filtered.forEach((p) => {
    const item = el('div', p.help ? 'participant-item is-help' : 'participant-item');
    item.appendChild(el('div', 'participant-name', p.nickname || '이름 없음'));
    const meta = el('div', 'participant-meta');
    const vCount = countVersions(p);
    meta.appendChild(el('span', '', `만든 버전 ${vCount}개`));
    if (p.help) meta.appendChild(el('span', 'badge badge-warn', '도움 요청'));
    else if (vCount > 0) meta.appendChild(el('span', 'badge badge-ok', '실습 진행 중'));
    else meta.appendChild(el('span', '', '입장 완료'));
    item.appendChild(meta);

    const deployments = Array.isArray(p.deployments) ? p.deployments : [];
    if (deployments.length) {
      const ul = el('ul', 'participant-deploys');
      deployments.forEach((d) => {
        const li = el('li');
        const link = el('a', '', `/${state.room?.slug || ''}/${d.slug}/`);
        if (d.url) link.href = d.url;
        link.target = '_blank';
        link.rel = 'noopener';
        li.appendChild(link);
        li.appendChild(el('span', '', ` · v${d.versionNo} 배포${d.hidden ? ' · 숨김' : ''}`));
        ul.appendChild(li);
      });
      item.appendChild(ul);
    }

    if (vCount > 0) {
      const review = el('button', 'btn btn-secondary btn-sm', '만든 앱 보기');
      review.type = 'button';
      review.dataset.participant = p.id;
      review.setAttribute('aria-label', `${p.nickname} 선생님이 만든 앱 보기`);
      review.addEventListener('click', () => openParticipantReview(p));
      item.appendChild(review);
    }
    list.appendChild(item);
  });
}

async function openParticipantReview(participant) {
  const dialog = el('dialog', 'dashboard-review dashboard-review--app');
  dialog.setAttribute('aria-labelledby', 'dashboard-review-title');
  const head = el('header', 'card-head');
  const title = el('h2', 'card-title', `${participant.nickname} 선생님의 앱`);
  title.id = 'dashboard-review-title';
  const close = el('button', 'btn btn-secondary btn-sm', '닫기');
  close.type = 'button';
  function dismiss() {
    dialog.close();
    dialog.remove();
    refs.dashList?.querySelector(`[data-participant="${CSS.escape(participant.id)}"]`)?.focus();
  }
  close.addEventListener('click', dismiss);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    dismiss();
  });
  head.append(title, close);
  const content = el('div', 'dashboard-review-content', '만든 앱을 불러오는 중입니다.');
  dialog.append(head, content);
  refs.dashPanel.appendChild(dialog);
  dialog.showModal();
  try {
    const { versions } = await apiFetch('/api/dashboard/versions?participant=' + encodeURIComponent(participant.id));
    if (!dialog.open) return;
    if (!versions.length) {
      content.textContent = '아직 만든 버전이 없습니다.';
      return;
    }
    const label = el('label', 'field-label', '실행할 버전');
    label.htmlFor = 'review-version';
    const select = el('select', 'input');
    select.id = label.htmlFor;
    versions.forEach(({ title: name, mode }, i) => {
      const option = el('option', '', `v${i + 1} · ${name} (${MODE_LABELS[mode] || 'AI로 만듦'})`);
      option.value = String(i);
      select.appendChild(option);
    });
    select.selectedIndex = versions.length - 1;
    const preview = el('div', 'dashboard-review-preview');
    const run = () => {
      const ver = versions[select.selectedIndex];
      preview.replaceChildren(buildAppFrame(ver.html, `${participant.nickname} 선생님의 v${select.selectedIndex + 1}`));
    };
    select.addEventListener('change', run);
    content.replaceChildren(label, select, preview);
    run();
  } catch (err) {
    if (dialog.open) content.textContent = err.message;
  }
}

/* ---------- 강의 배포 목록: 강의를 골라 배포 앱을 열고 숨기고 지운다 ---------- */

function buildDeploymentBoard() {
  const card = el('div', 'card deploy-board');
  const head = el('div', 'card-head');
  head.appendChild(el('h2', 'card-title', '강의 배포 목록'));
  const pick = el('label', 'deploy-board-pick');
  pick.appendChild(el('span', 'field-label', '강의'));
  const select = el('select', 'input');
  select.addEventListener('change', () => {
    state.dashRoomCode = select.value || null;
    refreshDeploymentBoard();
  });
  refs.deployRoomSelect = select;
  pick.appendChild(select);
  head.appendChild(pick);
  card.appendChild(head);
  const link = el('p', 'card-sub');
  refs.deployBoardLink = link;
  card.appendChild(link);
  const err = el('div', 'alert alert-warn is-hidden');
  refs.deployBoardError = err;
  card.appendChild(err);
  const list = el('div', 'deploy-table');
  refs.deployBoardList = list;
  card.appendChild(list);
  return card;
}

async function refreshDeploymentBoard({ withRooms = false } = {}) {
  if (state.role !== 'host') return;
  try {
    if (withRooms || !state.lectureRooms.length) {
      const data = await apiFetch('/api/rooms');
      state.lectureRooms = Array.isArray(data?.rooms) ? data.rooms : [];
    }
    const code = state.dashRoomCode || state.room?.code || '';
    const data = await apiFetch('/api/dashboard/deployments?room=' + encodeURIComponent(code));
    state.dashDeployments = data;
    state.deployBoardError = '';
  } catch (err) {
    state.deployBoardError = err.message || '배포 목록을 불러오지 못했습니다.';
  }
  renderDeploymentBoard();
}

function renderDeploymentBoard() {
  const select = refs.deployRoomSelect;
  const list = refs.deployBoardList;
  if (!select || !list) return;
  const selected = state.dashRoomCode || state.room?.code || '';
  if (document.activeElement !== select) {
    clearNode(select);
    const rooms = state.lectureRooms.length ? state.lectureRooms : [{ code: state.room?.code, slug: state.room?.slug, current: true }];
    rooms.forEach((r) => {
      const name = `${r.slug ? r.slug : '주소 없음'} · 수업 코드 ${r.code}${r.current ? ' · 지금 수업' : ''}${typeof r.deployments === 'number' ? ` · 앱 ${r.deployments}개` : ''}`;
      select.appendChild(new Option(name, r.code));
    });
    select.value = selected;
  }
  if (refs.deployBoardError) {
    refs.deployBoardError.textContent = state.deployBoardError;
    refs.deployBoardError.classList.toggle('is-hidden', !state.deployBoardError);
  }
  const data = state.dashDeployments;
  const room = data?.room;
  const link = refs.deployBoardLink;
  clearNode(link);
  if (room?.lectureUrl) {
    link.appendChild(document.createTextNode('학생에게 보여 줄 공개 목록: '));
    const a = el('a', '', room.lectureUrl);
    a.href = room.lectureUrl;
    a.target = '_blank';
    a.rel = 'noopener';
    link.appendChild(a);
  } else {
    link.textContent = '이 수업은 강의 주소가 없어 배포한 앱이 없습니다.';
  }

  clearNode(list);
  const rows = Array.isArray(data?.deployments) ? data.deployments : [];
  if (!rows.length) {
    list.appendChild(el('p', 'card-sub', '아직 배포한 앱이 없습니다.'));
    return;
  }
  rows.forEach((d) => {
    const row = el('div', d.hidden ? 'deploy-row is-hidden-app' : 'deploy-row');
    const info = el('div', 'deploy-row-info');
    info.appendChild(el('strong', '', d.title || '이름 없는 앱'));
    info.appendChild(el('span', '', `${d.nickname} · v${d.versionNo} · /${room.slug}/${d.slug}/${d.hidden ? ' · 숨김' : ''}`));
    row.appendChild(info);
    const actions = el('div', 'btn-row');
    const open = el('a', 'btn btn-secondary btn-sm', '열기');
    open.href = d.url;
    open.target = '_blank';
    open.rel = 'noopener';
    if (d.hidden) {
      open.removeAttribute('href');
      open.setAttribute('aria-disabled', 'true');
      open.title = '숨긴 앱은 공개 주소에서 열리지 않아요.';
    }
    const toggle = el('button', 'btn btn-secondary btn-sm', d.hidden ? '다시 보이기' : '숨기기');
    toggle.type = 'button';
    toggle.addEventListener('click', () => changeDeployment('/api/dashboard/deployments', { room: room.code, slug: d.slug, hidden: !d.hidden }));
    const remove = el('button', 'btn btn-warn btn-sm', '삭제');
    remove.type = 'button';
    remove.addEventListener('click', () => {
      if (!window.confirm(`/${room.slug}/${d.slug}/ 배포를 지울까요? 참가자의 버전은 남고, 공개 주소만 사라집니다.`)) return;
      changeDeployment('/api/dashboard/deployments/delete', { room: room.code, slug: d.slug });
    });
    actions.append(open, toggle, remove);
    row.appendChild(actions);
    list.appendChild(row);
  });
}

async function changeDeployment(path, body) {
  try {
    const data = await apiFetch(path, { method: 'POST', body });
    if (state.dashDeployments) state.dashDeployments.deployments = data.deployments;
    state.deployBoardError = '';
    fetchDashboardQuietly(state.pollEpoch);
    refreshDeploymentBoard({ withRooms: true });
  } catch (err) {
    state.deployBoardError = err.message;
    renderDeploymentBoard();
  }
}

/* ==================== PARTICIPANT HUD & PRACTICE ==================== */

function buildParticipantSlideHud() {
  const hud = el('nav', 'slide-hud');
  hud.setAttribute('aria-label', '슬라이드 이동 및 실습 열기');

  const left = el('div', 'hud-group');
  const prevBtn = el('button', 'btn btn-hud btn-sm', '← 이전 장');
  prevBtn.type = 'button';
  prevBtn.addEventListener('click', () => {
    if (state.localSlide > 1) {
      state.following = false;
      state.localSlide -= 1;
      state.localStep = 2;
      updateTopbarAndHints();
      renderSlideStage(false);
    }
  });
  left.appendChild(prevBtn);

  const label = el('span', 'host-slide-pill');
  refs.participantSlideLabel = label;
  left.appendChild(label);

  const nextBtn = el('button', 'btn btn-hud btn-sm', '다음 장 →');
  nextBtn.type = 'button';
  nextBtn.addEventListener('click', () => {
    if (state.localSlide < SLIDE_COUNT) {
      state.following = false;
      state.localSlide += 1;
      state.localStep = 0;
      updateTopbarAndHints();
      renderSlideStage(false);
    }
  });
  left.appendChild(nextBtn);

  const hint = el('p', 'slide-action-hint');
  refs.slideActionHint = hint;

  const openPracticeBtn = el('button', 'btn btn-hud-primary btn-sm', '내 실습 열기');
  openPracticeBtn.type = 'button';
  openPracticeBtn.addEventListener('click', () => switchViewTab('practice'));
  refs.openPracticeFromSlideBtn = openPracticeBtn;

  hud.appendChild(left);
  hud.appendChild(hint);
  hud.appendChild(openPracticeBtn);
  return hud;
}

/* ==================== PRACTICE · CHAT ==================== */
// 내 실습: 대화로 HTML 앱을 만들고 고친 뒤, 고른 버전을 강의 주소 아래에 배포한다.
// 대화 기록은 서버 버전 목록(prompt · previousId 포함)으로 다시 그리고,
// 아직 답을 받지 못했거나 실패한 요청(chatQueue)만 이 브라우저에 저장한다.

const MOBILE_QUERY = window.matchMedia('(max-width: 960px)');
const CHAT_PROMPT_MAX = 2000;
const COMPOSER_MAX_HEIGHT = 340;
const APP_SLUG = /^[a-z0-9][a-z0-9-]{1,29}$/;
const MODE_LABELS = { upstage: 'AI로 만듦', practice: '연습용', manual: '직접 고침' };
// 미리 보기 iframe에도 배포 주소와 같은 제한을 건다. 서버 검사를 보완한다.
const PREVIEW_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; media-src data:; form-action 'none'; base-uri 'none'";
const TEMPLATE_BY_ID = new Map(PRACTICE_TEMPLATES.map((tpl) => [tpl.id, tpl]));

function isMobileLayout() {
  return MOBILE_QUERY.matches;
}

function versionNumber(versionId) {
  const idx = state.versions.findIndex((v) => v.id === versionId);
  return idx >= 0 ? idx + 1 : null;
}

function getSelectedVersion() {
  return state.versions.find((v) => v.id === state.selectedVersionId) || null;
}

function getChatTarget() {
  if (state.chatMode === 'new' || state.versions.length === 0) return null;
  return getSelectedVersion() || state.versions[state.versions.length - 1];
}

function showPracticeError(message) {
  state.practiceError = message;
  syncPracticeAlerts();
}

function autoGrow(textarea) {
  if (!textarea) return;
  textarea.style.height = 'auto';
  textarea.style.height = `${Math.min(textarea.scrollHeight, COMPOSER_MAX_HEIGHT)}px`;
}

async function copyText(text, button, done = '복사했어요') {
  try {
    await navigator.clipboard.writeText(text);
    if (button) {
      const before = button.textContent;
      button.textContent = done;
      setTimeout(() => { button.textContent = before; }, 1600);
    }
  } catch {
    window.prompt('아래 내용을 복사해 주세요.', text);
  }
}

/** 미리 보기용 CSP를 head 맨 앞에 넣는다. */
function withPreviewCsp(html) {
  const meta = `<meta http-equiv="Content-Security-Policy" content="${PREVIEW_CSP}">`;
  const source = String(html || '');
  if (/<head\b[^>]*>/i.test(source)) return source.replace(/<head\b[^>]*>/i, (m) => m + meta);
  if (/<!doctype html[^>]*>/i.test(source)) return source.replace(/<!doctype html[^>]*>/i, (m) => m + meta);
  return meta + source;
}

/** 저장된 HTML 앱을 sandbox iframe으로 실행한다. 부모 화면과 저장소에는 닿지 않는다. */
function buildAppFrame(html, title) {
  const frame = el('iframe', 'app-frame');
  frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-modals');
  frame.setAttribute('referrerpolicy', 'no-referrer');
  frame.title = title || '만든 앱 실행 화면';
  frame.srcdoc = withPreviewCsp(html);
  return frame;
}

/** HTML 한 파일을 HTML(구조) · CSS · JS로 나눠 보여 주기 위해 쪼갠다. */
function splitCode(html) {
  const css = [];
  const js = [];
  let markup = String(html || '').replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (m, open, body, close) => {
    css.push(body.replace(/^\s*\n|\s+$/g, ''));
    return `${open}/* ‘CSS’ 탭에서 볼 수 있어요 */${close}`;
  });
  markup = markup.replace(/(<script\b([^>]*)>)([\s\S]*?)(<\/script>)/gi, (m, open, attrs, body, close) => {
    if (/application\/json/i.test(attrs)) return m;
    js.push(body.replace(/^\s*\n|\s+$/g, ''));
    return `${open}/* ‘JS’ 탭에서 볼 수 있어요 */${close}`;
  });
  return { html: markup.trim(), css: css.join('\n\n'), js: js.join('\n\n') };
}

/* ---------- 실습 화면 뼈대 ---------- */

function buildParticipantPracticePanel() {
  const wrap = el('section', 'chat-practice');

  const head = el('header', 'chat-topbar');
  const titleBox = el('div', 'chat-topbar-title');
  titleBox.appendChild(el('h2', '', '내 실습'));
  titleBox.appendChild(el('p', '', 'AI에 부탁해 수업 도구 만들기'));
  head.appendChild(titleBox);

  const actions = el('div', 'chat-topbar-actions');
  const pTimer = el('span', 'badge badge-timer is-hidden');
  refs.practiceTimerBadge = pTimer;
  actions.appendChild(pTimer);

  const helpBtn = el('button', '', '');
  helpBtn.type = 'button';
  helpBtn.addEventListener('click', handleToggleHelp);
  refs.helpBtn = helpBtn;
  syncHelpButton();
  actions.appendChild(helpBtn);

  const followBtn = el('button', 'btn btn-primary btn-sm', '강사 화면 따라가기');
  followBtn.type = 'button';
  followBtn.addEventListener('click', handleFollowHost);
  actions.appendChild(followBtn);
  head.appendChild(actions);
  wrap.appendChild(head);

  const roomBanner = el('div', 'alert alert-warn chat-room-banner is-hidden');
  refs.practiceRoomBanner = roomBanner;
  wrap.appendChild(roomBanner);

  const errBox = el('div', 'alert alert-error chat-alert is-hidden');
  errBox.setAttribute('role', 'alert');
  refs.practiceErrorBox = errBox;
  wrap.appendChild(errBox);

  const mobileTabs = el('div', 'chat-mobile-tabs');
  const chatTab = el('button', 'chat-mobile-tab', '대화');
  chatTab.type = 'button';
  chatTab.dataset.tab = 'chat';
  chatTab.addEventListener('click', () => setMobilePracticeTab('chat'));
  const runTab = el('button', 'chat-mobile-tab', '앱 실행 ');
  runTab.type = 'button';
  runTab.dataset.tab = 'run';
  const runCount = el('span', 'chat-mobile-count');
  refs.mobileRunCount = runCount;
  runTab.appendChild(runCount);
  runTab.addEventListener('click', () => setMobilePracticeTab('run'));
  refs.mobileChatTabBtn = chatTab;
  refs.mobileRunTabBtn = runTab;
  mobileTabs.append(chatTab, runTab);
  wrap.appendChild(mobileTabs);

  const layout = el('div', 'chat-layout');
  refs.chatLayout = layout;

  const chatPane = el('section', 'chat-pane');
  chatPane.setAttribute('aria-label', '대화');
  const scroll = el('div', 'chat-scroll');
  scroll.setAttribute('aria-live', 'polite');
  refs.chatScroll = scroll;
  chatPane.appendChild(scroll);
  chatPane.appendChild(buildChatComposer());

  layout.appendChild(chatPane);
  layout.appendChild(buildRunPane());
  wrap.appendChild(layout);

  setMobilePracticeTab(state.mobilePracticeTab);
  return wrap;
}

/* ---------- 템플릿 카드 ---------- */

function buildTemplatePicker(onPick) {
  const box = el('div', 'template-picker');
  TEMPLATE_GROUPS.forEach((group) => {
    const items = PRACTICE_TEMPLATES.filter((tpl) => tpl.group === group.id);
    if (!items.length) return;
    const section = el('section', 'template-group');
    section.appendChild(el('h4', 'template-group-title', group.title));
    const grid = el('div', 'template-grid');
    items.forEach((tpl) => {
      const card = el('button', 'template-card');
      card.type = 'button';
      card.dataset.template = tpl.id;
      card.appendChild(el('strong', '', tpl.chip));
      card.appendChild(el('span', '', tpl.summary));
      card.addEventListener('click', () => {
        applyTemplate(tpl);
        onPick?.();
      });
      grid.appendChild(card);
    });
    section.appendChild(grid);
    box.appendChild(section);
  });
  const blank = el('button', 'btn-link template-blank', '빈칸에서 시작하기');
  blank.type = 'button';
  blank.addEventListener('click', () => {
    startBlank();
    onPick?.();
  });
  box.appendChild(blank);
  return box;
}

function openTemplateDialog() {
  const dialog = el('dialog', 'template-dialog');
  dialog.setAttribute('aria-label', '템플릿 고르기');
  const head = el('header', 'card-head');
  head.appendChild(el('h3', 'card-title', '템플릿 고르기'));
  const close = el('button', 'btn btn-secondary btn-sm', '닫기');
  close.type = 'button';
  const dismiss = () => {
    dialog.close();
    dialog.remove();
  };
  close.addEventListener('click', dismiss);
  dialog.addEventListener('cancel', (ev) => {
    ev.preventDefault();
    dismiss();
  });
  head.appendChild(close);
  dialog.append(head, el('p', 'card-sub', '템플릿을 고르면 프롬프트 전체가 입력창에 펼쳐져요. 명단과 버튼 이름을 우리 반에 맞게 고친 뒤 보내세요.'), buildTemplatePicker(dismiss));
  (refs.practicePanel || appRoot).appendChild(dialog);
  dialog.showModal();
}

function composerHasOwnText() {
  const text = state.draft.composer.trim();
  return Boolean(text) && !PRACTICE_TEMPLATES.some((tpl) => tpl.prompt === text);
}

function applyTemplate(tpl) {
  if (!tpl) return;
  if (composerHasOwnText() && !window.confirm('입력창에 적은 글을 템플릿 프롬프트로 바꿀까요?')) return;
  state.draft.composer = tpl.prompt;
  state.draft.templateId = tpl.id;
  state.chatMode = 'new'; // 템플릿을 고르면 새 앱을 만드는 요청으로 본다.
  state.practiceError = '';
  if (refs.chatInput) {
    refs.chatInput.value = state.draft.composer;
    autoGrow(refs.chatInput);
    refs.chatInput.focus();
    refs.chatInput.setSelectionRange(0, 0);
    refs.chatInput.scrollTop = 0;
  }
  saveDraftToStorage();
  syncComposer();
  syncPracticeAlerts();
}

function startBlank() {
  if (composerHasOwnText() && !window.confirm('입력창에 적은 글을 지우고 빈칸에서 시작할까요?')) return;
  state.draft.composer = '';
  state.draft.templateId = null;
  state.chatMode = 'new';
  if (refs.chatInput) {
    refs.chatInput.value = '';
    autoGrow(refs.chatInput);
    refs.chatInput.focus();
  }
  saveDraftToStorage();
  syncComposer();
}

/** 고칠 버전이 템플릿에서 시작했다면, 아직 보내지 않은 ‘다음에 부탁해 볼 말’을 돌려준다. */
function followUpFor(target) {
  if (!target) return null;
  const chain = [];
  for (let v = target; v && chain.length < 50; v = state.versions.find((x) => x.id === v.previousId)) chain.push(v);
  const root = chain[chain.length - 1];
  const tpl = TEMPLATE_BY_ID.get(state.templateLinks[root?.requestId]);
  if (!tpl?.followUp) return null;
  return chain.some((v) => (v.prompt || '').trim() === tpl.followUp) ? null : tpl.followUp;
}

/* ---------- 입력창 ---------- */

function buildChatComposer() {
  const form = el('form', 'chat-composer');
  form.noValidate = true;
  refs.chatComposer = form;

  const target = el('div', 'chat-composer-target');
  const targetLabel = el('span', 'chat-target-label');
  refs.chatTargetLabel = targetLabel;
  const targetToggle = el('button', 'btn-link chat-target-toggle');
  targetToggle.type = 'button';
  targetToggle.addEventListener('click', () => {
    state.chatMode = getChatTarget() ? 'new' : 'revise';
    saveDraftToStorage();
    syncComposer();
    refs.chatInput?.focus();
  });
  refs.chatTargetToggle = targetToggle;
  const examples = el('button', 'btn-link chat-examples-btn', '템플릿 보기');
  examples.type = 'button';
  examples.addEventListener('click', openTemplateDialog);
  refs.chatExamplesBtn = examples;
  target.append(targetLabel, targetToggle, examples);
  form.appendChild(target);

  const suggestion = el('div', 'chat-suggestion is-hidden');
  suggestion.appendChild(el('span', 'chat-suggestion-label', '다음에 부탁해 볼 말'));
  const suggestionBtn = el('button', 'chat-suggestion-btn');
  suggestionBtn.type = 'button';
  suggestionBtn.addEventListener('click', () => {
    const text = suggestionBtn.dataset.text || '';
    if (!text) return;
    state.draft.composer = text;
    if (refs.chatInput) {
      refs.chatInput.value = text;
      autoGrow(refs.chatInput);
      refs.chatInput.focus();
    }
    saveDraftToStorage();
    syncComposer();
  });
  suggestion.appendChild(suggestionBtn);
  refs.chatSuggestion = suggestion;
  refs.chatSuggestionBtn = suggestionBtn;
  form.appendChild(suggestion);

  const row = el('div', 'chat-composer-row');
  const input = el('textarea', 'chat-input');
  input.id = 'chat-input';
  input.rows = 1;
  input.maxLength = CHAT_PROMPT_MAX;
  input.setAttribute('aria-label', '만들거나 고칠 내용');
  input.value = state.draft.composer;
  let composing = false;
  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => { composing = false; });
  input.addEventListener('input', () => {
    state.draft.composer = input.value;
    autoGrow(input);
    saveDraftToStorage();
    syncComposer();
  });
  input.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' || ev.shiftKey) return;
    // 한글 조합 중 Enter는 글자 확정용이므로 보내지 않는다.
    if (ev.isComposing || composing || ev.keyCode === 229) return;
    ev.preventDefault();
    sendChatMessage();
  });
  refs.chatInput = input;
  row.appendChild(input);

  const sendBtn = el('button', 'btn btn-primary chat-send-btn', '보내기');
  sendBtn.type = 'submit';
  refs.chatSendBtn = sendBtn;
  row.appendChild(sendBtn);
  form.appendChild(row);

  form.appendChild(el('p', 'chat-composer-hint', 'Enter로 보내기 · Shift+Enter로 줄 바꾸기'));

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    sendChatMessage();
  });

  requestAnimationFrame(() => autoGrow(input));
  return form;
}

function syncComposer() {
  const closed = Boolean(state.room && !state.room.open);
  const target = getChatTarget();
  const hasText = Boolean(state.draft.composer.trim());

  if (refs.chatComposer) refs.chatComposer.classList.toggle('is-busy', state.chatBusy);
  if (refs.chatSendBtn) {
    refs.chatSendBtn.disabled = state.chatBusy || closed || !hasText;
    refs.chatSendBtn.textContent = state.chatBusy ? '만드는 중…' : '보내기';
  }
  const followUp = followUpFor(target);
  if (refs.chatInput) {
    let placeholder = '만들고 싶은 수업 도구를 적거나 ‘템플릿 보기’에서 골라 주세요.';
    if (closed) placeholder = '강사가 새로 만들기를 마쳤어요.';
    else if (target) placeholder = followUp || '이 버전에서 바꾸고 싶은 부분을 적어 주세요.';
    refs.chatInput.placeholder = placeholder;
  }
  if (refs.chatSuggestion) {
    const show = Boolean(followUp) && !closed && state.draft.composer.trim() !== followUp;
    refs.chatSuggestion.classList.toggle('is-hidden', !show);
    if (refs.chatSuggestionBtn) {
      refs.chatSuggestionBtn.textContent = show ? `“${followUp}”` : '';
      refs.chatSuggestionBtn.dataset.text = show ? followUp : '';
    }
  }
  if (refs.chatTargetLabel) {
    refs.chatTargetLabel.textContent = target
      ? `고칠 버전: v${versionNumber(target.id)} · ${target.title || '이름 없는 앱'}`
      : (state.versions.length ? '새 앱을 처음부터 만들어요' : '첫 버전을 만들어요');
  }
  if (refs.chatTargetToggle) {
    if (target) {
      refs.chatTargetToggle.textContent = '새 앱으로 시작';
      refs.chatTargetToggle.classList.remove('is-hidden');
    } else if (state.versions.length) {
      const back = getSelectedVersion() || state.versions[state.versions.length - 1];
      refs.chatTargetToggle.textContent = `v${versionNumber(back.id)} 고치기로 돌아가기`;
      refs.chatTargetToggle.classList.remove('is-hidden');
    } else {
      refs.chatTargetToggle.classList.add('is-hidden');
    }
  }
  if (refs.mobileRunCount) {
    refs.mobileRunCount.textContent = state.versions.length ? `(${state.versions.length})` : '';
  }
}

/* ---------- 오른쪽: 실행 화면 · 코드 보기 · 배포하기 ---------- */

function buildRunPane() {
  const pane = el('aside', 'run-pane');
  pane.setAttribute('aria-label', '앱 실행');

  const head = el('div', 'run-head');
  head.appendChild(el('h3', 'run-title', '앱 실행'));
  const countBadge = el('span', 'badge badge-mode-upstage', '0개 버전');
  refs.versionCountBadge = countBadge;
  head.appendChild(countBadge);
  pane.appendChild(head);

  const versionList = el('div', 'version-list');
  refs.versionList = versionList;
  pane.appendChild(versionList);

  const tabs = el('div', 'run-tabs');
  tabs.setAttribute('role', 'tablist');
  refs.runTabBtns = [];
  [['run', '실행 화면'], ['code', '코드 보기']].forEach(([id, label]) => {
    const btn = el('button', 'run-tab', label);
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.dataset.tab = id;
    btn.addEventListener('click', () => {
      state.runTab = id;
      saveDraftToStorage();
      renderRunView();
    });
    refs.runTabBtns.push(btn);
    tabs.appendChild(btn);
  });
  const reload = el('button', 'btn-link run-reload', '처음부터 다시 실행');
  reload.type = 'button';
  reload.addEventListener('click', () => renderRunView({ reload: true }));
  refs.runReloadBtn = reload;
  tabs.appendChild(reload);
  pane.appendChild(tabs);

  const preview = el('div', 'run-preview');
  refs.previewHost = preview;
  pane.appendChild(preview);

  const deploy = el('section', 'deploy-panel');
  deploy.setAttribute('aria-label', '배포하기');
  refs.deployHost = deploy;
  pane.appendChild(deploy);

  pane.appendChild(buildManualEditor());
  return pane;
}

function renderRunView({ reload = false } = {}) {
  const host = refs.previewHost;
  if (!host) return;
  const active = getSelectedVersion();
  (refs.runTabBtns || []).forEach((btn) => {
    const on = btn.dataset.tab === state.runTab;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-selected', String(on));
    btn.disabled = !active;
  });
  if (refs.runReloadBtn) refs.runReloadBtn.hidden = !active || state.runTab !== 'run';

  if (!active) {
    refs.previewFrame = null;
    host.replaceChildren(el('div', 'mini-app-empty', '앱을 만들면 여기에 실행 화면이 열려요.'));
    return;
  }

  if (state.runTab === 'run') {
    // 같은 버전을 보고 있으면 실행 중인 앱의 상태를 지키려고 iframe을 그대로 둔다.
    if (!reload && refs.previewFrame?.isConnected && refs.previewFrame.dataset.version === active.id) return;
    const frame = buildAppFrame(active.html, `v${versionNumber(active.id)} ${active.title} 실행 화면`);
    frame.dataset.version = active.id;
    refs.previewFrame = frame;
    const sheet = el('div', 'app-sheet');
    sheet.appendChild(el('span', 'badge badge-mode-upstage', `v${versionNumber(active.id)} 실행 중`));
    sheet.appendChild(frame);
    host.replaceChildren(sheet);
    return;
  }

  refs.previewFrame = null;
  const parts = splitCode(active.html);
  const code = el('div', 'code-view');
  const nav = el('div', 'code-tabs');
  const pre = el('pre', 'code-block');
  const codeEl = el('code');
  pre.appendChild(codeEl);
  const sections = [['html', 'HTML'], ['css', 'CSS'], ['js', 'JS']];
  const paint = () => {
    nav.querySelectorAll('button[data-part]').forEach((b) => {
      const on = b.dataset.part === state.codeTab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    codeEl.textContent = parts[state.codeTab] || '(이 부분은 비어 있어요.)';
  };
  sections.forEach(([id, label]) => {
    const lines = parts[id] ? parts[id].split('\n').length : 0;
    const b = el('button', 'code-tab', `${label} · ${lines}줄`);
    b.type = 'button';
    b.dataset.part = id;
    b.addEventListener('click', () => {
      state.codeTab = id;
      saveDraftToStorage();
      paint();
    });
    nav.appendChild(b);
  });
  const copy = el('button', 'btn btn-secondary btn-sm', '전체 HTML 복사');
  copy.type = 'button';
  copy.addEventListener('click', () => copyText(active.html, copy));
  nav.appendChild(copy);
  code.append(nav, el('p', 'card-sub', 'AI가 만든 것은 HTML 파일 하나예요. 보기 쉽게 화면 구조(HTML), 모양(CSS), 동작(JS)을 나눠 보여 줘요.'), pre);
  host.replaceChildren(code);
  paint();
}

/* ---------- 배포하기 ---------- */

function deploymentFor(slug) {
  return state.deploy.list.find((d) => d.slug === slug) || null;
}

function renderDeployPanel() {
  const host = refs.deployHost;
  if (!host) return;
  refs.deployRenderedSlug = state.room?.slug ?? null;
  clearNode(host);
  const deploy = state.deploy;
  const active = getSelectedVersion();
  const head = el('div', 'deploy-head');
  head.appendChild(el('h3', 'deploy-title', '배포하기'));
  head.appendChild(el('span', 'badge badge-mode-upstage', `앱 주소 ${deploy.list.length}/${deploy.limit}`));
  host.appendChild(head);

  if (!state.room?.slug) {
    host.appendChild(el('p', 'card-sub', '강사가 강의 주소를 정하면 내 앱을 공개 주소로 배포할 수 있어요.'));
    return;
  }
  if (!active) {
    host.appendChild(el('p', 'card-sub', '버전을 만든 뒤 배포할 수 있어요.'));
  } else {
    host.appendChild(el('p', 'card-sub', `고른 버전: v${versionNumber(active.id)} · ${active.title}. 같은 앱 주소에 다시 배포하면 주소는 그대로이고 내용만 바뀌어요.`));

    const form = el('form', 'deploy-form');
    form.noValidate = true;
    const label = el('label', 'field-label', '앱 주소');
    label.htmlFor = 'deploy-slug';
    const row = el('div', 'deploy-slug-row');
    const base = state.room.lectureUrl || `${window.location.origin}/${state.room.slug}/`;
    row.appendChild(el('span', 'deploy-prefix', base.replace(/^https?:\/\//, '')));
    const input = el('input', 'input deploy-input');
    input.id = 'deploy-slug';
    input.type = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.maxLength = 30;
    input.placeholder = '예: order';
    input.value = deploy.slug;
    input.addEventListener('input', () => {
      deploy.slug = input.value;
      deploy.check = null;
      saveDraftToStorage();
      syncDeployButtons();
    });
    row.appendChild(input);
    const check = el('button', 'btn btn-secondary btn-sm', '주소 확인');
    check.type = 'button';
    check.addEventListener('click', handleCheckSlug);
    row.appendChild(check);
    form.append(label, row);
    const status = el('p', 'deploy-status');
    status.setAttribute('role', 'status');
    refs.deployStatus = status;
    form.appendChild(status);
    const submit = el('button', 'btn btn-teal', '배포하기');
    submit.type = 'submit';
    refs.deploySubmit = submit;
    form.appendChild(submit);
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      handleDeploy(deploy.slug);
    });
    host.appendChild(form);
    refs.deployInput = input;
    refs.deployCheckBtn = check;
  }

  if (deploy.error) {
    const err = el('div', 'alert alert-error');
    err.setAttribute('role', 'alert');
    err.textContent = deploy.error;
    host.appendChild(err);
  }
  if (deploy.notice) host.appendChild(el('div', 'alert alert-ok', deploy.notice));

  if (deploy.list.length) {
    host.appendChild(el('p', 'field-label', '내 앱 주소'));
    const ul = el('ul', 'deploy-list');
    deploy.list.forEach((d) => {
      const li = el('li', 'deploy-item');
      const link = el('a', 'deploy-url', d.url.replace(/^https?:\/\//, ''));
      link.href = d.url;
      link.target = '_blank';
      link.rel = 'noopener';
      li.appendChild(link);
      li.appendChild(el('span', 'deploy-meta', `v${d.versionNo} · ${d.title}${d.hidden ? ' · 강사가 숨김' : ''}`));
      const actions = el('div', 'btn-row');
      if (active && d.versionId !== active.id) {
        const again = el('button', 'btn btn-teal btn-sm', `v${versionNumber(active.id)}로 다시 배포`);
        again.type = 'button';
        again.disabled = deploy.busy;
        again.addEventListener('click', () => handleDeploy(d.slug));
        actions.appendChild(again);
      }
      const copy = el('button', 'btn btn-secondary btn-sm', '주소 복사');
      copy.type = 'button';
      copy.addEventListener('click', () => copyText(d.url, copy));
      const qr = el('button', 'btn btn-secondary btn-sm', deploy.qrFor === d.slug ? 'QR 닫기' : 'QR 보기');
      qr.type = 'button';
      qr.addEventListener('click', () => {
        deploy.qrFor = deploy.qrFor === d.slug ? null : d.slug;
        renderDeployPanel();
      });
      const remove = el('button', 'btn-link', '배포 내리기');
      remove.type = 'button';
      remove.disabled = deploy.busy;
      remove.addEventListener('click', () => handleRemoveDeployment(d.slug));
      actions.append(copy, qr, remove);
      li.appendChild(actions);
      if (deploy.qrFor === d.slug) {
        const qrBox = el('div', 'deploy-qr');
        li.appendChild(qrBox);
        import('./join-qr.js')
          .then(({ renderUrlQr }) => { if (qrBox.isConnected) renderUrlQr(qrBox, d.url, `${d.slug} 앱 주소 QR 코드`); })
          .catch(() => { qrBox.textContent = d.url; });
      }
      ul.appendChild(li);
    });
    host.appendChild(ul);
  }
  syncDeployButtons();
}

function syncDeployButtons() {
  const deploy = state.deploy;
  const slug = deploy.slug.trim().toLowerCase();
  const valid = APP_SLUG.test(slug);
  const mine = deploymentFor(slug);
  if (refs.deploySubmit) {
    refs.deploySubmit.disabled = deploy.busy || !valid || !getSelectedVersion();
    refs.deploySubmit.textContent = deploy.busy ? '배포하는 중…' : (mine ? '다시 배포' : '배포하기');
  }
  if (refs.deployCheckBtn) refs.deployCheckBtn.disabled = deploy.busy || !slug;
  if (refs.deployStatus) {
    let text = '';
    let tone = '';
    if (deploy.check && deploy.check.slug === slug) {
      text = deploy.check.message;
      tone = deploy.check.available ? 'is-ok' : 'is-error';
    } else if (slug && !valid) {
      text = '영어 소문자·숫자·하이픈(-)으로 2–30자, 첫 글자는 소문자나 숫자로 적어 주세요.';
      tone = 'is-error';
    } else if (mine) {
      text = `내가 쓰는 주소예요. 지금 v${mine.versionNo} 버전이 배포되어 있어요.`;
    }
    refs.deployStatus.textContent = text;
    refs.deployStatus.className = `deploy-status ${tone}`.trim();
  }
}

async function loadParticipantDeployments() {
  try {
    const data = await apiFetch('/api/deployments');
    state.deploy.list = Array.isArray(data?.deployments) ? data.deployments : [];
    if (typeof data?.limit === 'number') state.deploy.limit = data.limit;
  } catch {
    // 배포 목록을 못 받아도 실습은 이어 간다.
  }
}

async function handleCheckSlug() {
  const slug = state.deploy.slug.trim().toLowerCase();
  if (!slug) return;
  state.deploy.error = '';
  try {
    state.deploy.check = await apiFetch('/api/deploy/check?slug=' + encodeURIComponent(slug));
  } catch (err) {
    state.deploy.check = { slug, available: false, message: err.message };
  }
  syncDeployButtons();
}

async function handleDeploy(slugValue) {
  const deploy = state.deploy;
  const active = getSelectedVersion();
  const slug = String(slugValue || '').trim().toLowerCase();
  if (!active || deploy.busy) return;
  if (!APP_SLUG.test(slug)) {
    deploy.error = '영어 소문자·숫자·하이픈(-)으로 2–30자, 첫 글자는 소문자나 숫자로 적어 주세요.';
    renderDeployPanel();
    return;
  }
  deploy.busy = true;
  deploy.error = '';
  deploy.notice = '';
  syncDeployButtons();
  try {
    const data = await apiFetch('/api/deploy', { method: 'POST', body: { slug, versionId: active.id } });
    deploy.list = data.deployments || [];
    deploy.slug = slug;
    deploy.check = null;
    deploy.qrFor = slug;
    deploy.notice = data.redeployed
      ? `v${versionNumber(active.id)}로 다시 배포했어요. 주소는 그대로이고 내용만 바뀌었어요.`
      : '배포했어요. 아래 주소나 QR로 학생들과 나누세요.';
  } catch (err) {
    deploy.error = err.message;
  } finally {
    deploy.busy = false;
    saveDraftToStorage();
    renderDeployPanel();
    renderVersionsList();
  }
}

async function handleRemoveDeployment(slug) {
  const deploy = state.deploy;
  if (deploy.busy) return;
  if (!window.confirm(`/${state.room?.slug}/${slug}/ 주소를 내릴까요? 이 주소로 들어오면 더는 앱이 열리지 않아요.`)) return;
  deploy.busy = true;
  deploy.error = '';
  deploy.notice = '';
  try {
    const data = await apiFetch('/api/deploy/remove', { method: 'POST', body: { slug } });
    deploy.list = data.deployments || [];
    if (deploy.qrFor === slug) deploy.qrFor = null;
    deploy.notice = '배포를 내렸어요. 만든 버전은 그대로 남아 있어요.';
  } catch (err) {
    deploy.error = err.message;
  } finally {
    deploy.busy = false;
    renderDeployPanel();
    renderVersionsList();
  }
}

/* ---------- HTML 직접 고치기 ---------- */

function buildManualEditor() {
  const details = el('details', 'run-editor');
  details.open = state.practiceEditorOpen;
  details.addEventListener('toggle', () => {
    state.practiceEditorOpen = details.open;
    if (details.open && !state.editor.html) loadEditorFromSelected();
    saveDraftToStorage();
  });
  refs.manualCard = details;
  details.appendChild(el('summary', '', 'HTML 직접 고치기'));

  const body = el('div', 'run-editor-body');
  body.appendChild(el('p', 'card-sub', '코드를 고쳐 저장하면 새 버전이 생겨요. 저장할 때 외부 파일이나 네트워크를 쓰는지 검사해요.'));
  const base = el('p', 'card-sub run-editor-base');
  refs.editorBase = base;
  body.appendChild(base);

  const presetRow = el('div', 'btn-row');
  const loadCurrentBtn = el('button', 'btn btn-secondary btn-sm', '지금 버전 불러오기');
  loadCurrentBtn.type = 'button';
  loadCurrentBtn.addEventListener('click', () => {
    if (!getSelectedVersion()) {
      showPracticeError('불러올 버전이 아직 없어요. 먼저 AI에 부탁해 첫 버전을 만들어 보세요.');
      return;
    }
    loadEditorFromSelected();
  });
  presetRow.appendChild(loadCurrentBtn);
  body.appendChild(presetRow);

  const area = el('textarea', 'textarea code-editor');
  area.rows = 16;
  area.spellcheck = false;
  area.setAttribute('aria-label', 'HTML 코드');
  area.value = state.editor.html;
  area.addEventListener('input', () => {
    state.editor.html = area.value;
    saveDraftToStorage();
  });
  refs.editorArea = area;
  body.appendChild(area);

  const saveBtn = el('button', 'btn btn-teal', '고친 코드로 새 버전 저장');
  saveBtn.type = 'button';
  saveBtn.addEventListener('click', handleSaveEditedHtml);
  refs.savePracticeBtn = saveBtn;
  body.appendChild(saveBtn);

  details.appendChild(body);
  syncEditorBase();
  return details;
}

function loadEditorFromSelected() {
  const active = getSelectedVersion();
  if (!active) return;
  state.editor = { html: active.html, baseId: active.id };
  if (refs.editorArea) refs.editorArea.value = active.html;
  state.practiceError = '';
  saveDraftToStorage();
  syncEditorBase();
  syncPracticeAlerts();
}

function syncEditorBase() {
  if (!refs.editorBase) return;
  const no = state.editor.baseId ? versionNumber(state.editor.baseId) : null;
  refs.editorBase.textContent = no ? `v${no}의 코드를 고치고 있어요.` : '‘지금 버전 불러오기’를 눌러 시작하세요.';
}

function openManualEditor() {
  state.practiceEditorOpen = true;
  if (!state.editor.html) loadEditorFromSelected();
  saveDraftToStorage();
  if (refs.manualCard) refs.manualCard.open = true;
  if (isMobileLayout()) setMobilePracticeTab('run');
  requestAnimationFrame(() => refs.manualCard?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

async function handleSaveEditedHtml() {
  if (state.isSavingPractice) return;
  const html = state.editor.html.trim();
  if (!html) {
    showPracticeError('저장할 HTML 코드가 비어 있어요. ‘지금 버전 불러오기’로 시작해 보세요.');
    return;
  }
  state.isSavingPractice = true;
  state.practiceError = '';
  syncPracticeAlerts();
  if (refs.savePracticeBtn) {
    refs.savePracticeBtn.disabled = true;
    refs.savePracticeBtn.textContent = '저장 중…';
  }
  try {
    const body = { html, requestId: createRequestId() };
    if (state.editor.baseId && state.versions.some((v) => v.id === state.editor.baseId)) body.previousId = state.editor.baseId;
    const data = await apiFetch('/api/versions', { method: 'POST', body });
    if (data?.version) {
      appendOrReplaceVersion(data.version);
      state.chatMode = 'revise';
      state.editor.baseId = data.version.id;
      state.runTab = 'run';
      selectVersion(data.version.id);
      renderChatLog({ forceScroll: true });
    }
  } catch (err) {
    showPracticeError(err.message);
  } finally {
    state.isSavingPractice = false;
    if (refs.savePracticeBtn) {
      refs.savePracticeBtn.disabled = false;
      refs.savePracticeBtn.textContent = '고친 코드로 새 버전 저장';
    }
    syncEditorBase();
  }
}

/* ---------- 공통 상태 ---------- */

function setMobilePracticeTab(tab) {
  const next = tab === 'run' ? 'run' : 'chat';
  state.mobilePracticeTab = next;
  if (refs.chatLayout) refs.chatLayout.dataset.mobile = next;
  if (refs.mobileChatTabBtn) refs.mobileChatTabBtn.classList.toggle('is-active', next === 'chat');
  if (refs.mobileRunTabBtn) refs.mobileRunTabBtn.classList.toggle('is-active', next === 'run');
  if (next === 'chat') scrollChatToEnd();
}

function updatePracticeRoomBanner() {
  if (refs.practiceRoomBanner) {
    const closed = Boolean(state.room && !state.room.open);
    refs.practiceRoomBanner.textContent = closed
      ? '강사가 새로 만들기를 마쳤어요. 만든 버전은 계속 실행하고 배포할 수 있어요.'
      : '';
    refs.practiceRoomBanner.classList.toggle('is-hidden', !closed);
  }
  // 강사가 강의 주소를 정하거나 바꾸면 배포 칸을 다시 그린다.
  if (refs.deployHost && (state.room?.slug ?? null) !== refs.deployRenderedSlug) renderDeployPanel();
  syncComposer();
}

function syncHelpButton() {
  if (!refs.helpBtn) return;
  refs.helpBtn.disabled = state.helpBusy;
  refs.helpBtn.textContent = state.helpActive ? '도움 요청함 · 취소' : '도움 요청';
  refs.helpBtn.className = state.helpActive ? 'btn btn-warn-active btn-sm' : 'btn btn-warn btn-sm';
  refs.helpBtn.setAttribute('aria-pressed', String(state.helpActive));
}

async function handleToggleHelp() {
  if (state.helpBusy) return;
  const nextActive = !state.helpActive;
  state.helpBusy = true;
  syncHelpButton();
  try {
    await apiFetch('/api/help', { method: 'POST', body: { active: nextActive } });
    state.helpActive = nextActive;
    state.practiceError = '';
  } catch (err) {
    state.practiceError = err.message;
  } finally {
    state.helpBusy = false;
    syncHelpButton();
    syncPracticeAlerts();
  }
}

function selectVersion(versionId) {
  if (versionId !== state.selectedVersionId) {
    state.deploy.notice = '';
    state.deploy.error = '';
  }
  state.selectedVersionId = versionId;
  saveDraftToStorage();
  renderPracticeAll();
}

function syncPracticeAlerts() {
  if (refs.practiceErrorBox) {
    refs.practiceErrorBox.textContent = state.practiceError;
    refs.practiceErrorBox.classList.toggle('is-hidden', !state.practiceError);
  }
}

function removeQueueItem(requestId) {
  state.chatQueue = state.chatQueue.filter((item) => item.requestId !== requestId);
}

function appendOrReplaceVersion(version) {
  const idx = state.versions.findIndex((v) => v.id === version.id);
  if (idx >= 0) state.versions[idx] = version;
  else state.versions.push(version);
}

/* ---------- 보내기: 202를 받으면 끝날 때까지 다시 묻는다 ---------- */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function requestGeneration(item, body) {
  let data = await apiFetch('/api/generate', { method: 'POST', body });
  let networkMisses = 0;
  while (data?.pending) {
    item.position = Number(data.position) || 0;
    item.jobStatus = data.status;
    renderChatLog();
    try {
      data = await apiFetch('/api/generate?requestId=' + encodeURIComponent(item.requestId));
      networkMisses = 0;
    } catch (err) {
      // 잠깐 연결이 끊기면 몇 번 더 묻는다. 서버에서는 계속 만들고 있다.
      if (err.status !== 0 || networkMisses >= 5) throw err;
      networkMisses += 1;
      await sleep(2000);
    }
  }
  return data;
}

async function sendChatMessage(retryItem = null) {
  if (state.chatBusy) return;
  if (state.room && !state.room.open) {
    showPracticeError('강사가 새로 만들기를 마쳤어요. 만든 버전은 계속 실행할 수 있어요.');
    return;
  }

  let item = retryItem;
  if (!item) {
    const text = state.draft.composer.trim();
    if (!text) {
      refs.chatInput?.focus();
      return;
    }
    if (text.length > CHAT_PROMPT_MAX) {
      showPracticeError(`요청은 ${CHAT_PROMPT_MAX}자 이하로 줄여 주세요.`);
      return;
    }
    const target = getChatTarget();
    item = {
      requestId: createRequestId(),
      text,
      previousId: target ? target.id : null,
      createdAt: Date.now(),
      status: 'pending',
      error: ''
    };
    if (!target && state.draft.templateId) state.templateLinks[item.requestId] = state.draft.templateId;
    state.chatQueue.push(item);
    state.draft.composer = '';
    state.draft.templateId = null;
    if (refs.chatInput) {
      refs.chatInput.value = '';
      autoGrow(refs.chatInput);
    }
  } else {
    item.status = 'pending';
    item.error = '';
  }
  item.position = 0;

  state.chatBusy = true;
  state.practiceError = '';
  saveDraftToStorage();
  syncPracticeAlerts();
  renderChatLog({ forceScroll: true });
  syncComposer();

  try {
    const body = { prompt: item.text, requestId: item.requestId };
    if (item.previousId) body.previousId = item.previousId;
    const data = await requestGeneration(item, body);
    const version = data?.version;
    if (!version?.id) throw new Error('답이 비어 있어요. 다시 보내 주세요.');
    removeQueueItem(item.requestId);
    appendOrReplaceVersion(version);
    state.selectedVersionId = version.id;
    state.chatMode = 'revise';
    state.runTab = 'run';
  } catch (err) {
    item.status = 'error';
    item.error = err.message || '앱을 만들지 못했어요.';
  } finally {
    state.chatBusy = false;
    saveDraftToStorage();
    renderPracticeAll({ forceScroll: true });
  }
}

/* ---------- 대화 그리기 ---------- */

function scrollChatToEnd() {
  const scroll = refs.chatScroll;
  if (!scroll || state.viewTab !== 'practice') return;
  requestAnimationFrame(() => {
    scroll.scrollTop = scroll.scrollHeight;
    const last = scroll.querySelector('.chat-log > li:last-child');
    if (last && scroll.scrollHeight <= scroll.clientHeight + 1) {
      last.scrollIntoView({ block: 'nearest' });
    }
  });
}

function buildChatEmpty() {
  const box = el('div', 'chat-empty');
  box.appendChild(el('h3', 'chat-empty-title', '어떤 수업 도구를 만들까요?'));
  box.appendChild(el('p', 'chat-empty-sub', '템플릿을 고르면 프롬프트 전체가 아래 입력창에 펼쳐져요. 명단과 버튼 이름을 우리 반에 맞게 고친 뒤 ‘보내기’를 누르세요. 실명 대신 모둠 번호나 가상 이름을 써 주세요.'));
  box.appendChild(buildTemplatePicker());
  return box;
}

function buildUserMessage(text, createdAt, previousId) {
  const li = el('li', 'chat-msg chat-msg--user');
  const bubble = el('div', 'chat-bubble');
  bubble.appendChild(el('p', 'chat-text', text));
  const prevNo = previousId ? versionNumber(previousId) : null;
  const what = previousId ? (prevNo ? `v${prevNo} 고치기` : '고치기') : '새로 만들기';
  const time = formatClock(createdAt);
  bubble.appendChild(el('span', 'chat-meta', time ? `${what} · ${time}` : what));
  li.appendChild(bubble);
  return li;
}

function buildAssistantMessage(ver, idx) {
  const no = idx + 1;
  const li = el('li', 'chat-msg chat-msg--assistant');
  const bubble = el('div', 'chat-bubble');
  bubble.appendChild(el('span', 'chat-role', ver.mode === 'practice' ? '연습용 예제' : ver.mode === 'manual' ? '직접 고침' : 'AI'));

  let text;
  if (ver.mode === 'manual') text = `직접 고친 코드를 v${no}로 저장했어요.`;
  else if (ver.previousId) text = `고친 버전을 v${no}로 만들었어요. ‘실행 화면’에서 달라진 점을 확인해 보세요.`;
  else text = `v${no} 버전을 만들었어요. ‘실행 화면’에서 버튼을 눌러 보세요.`;
  if (ver.mode === 'practice') text += ' (연습용 예제)';
  bubble.appendChild(el('p', 'chat-text', text));

  const selected = ver.id === state.selectedVersionId;
  const card = el('div', selected ? 'chat-app-card is-selected' : 'chat-app-card');
  card.appendChild(el('strong', 'chat-app-title', ver.title || '이름 없는 앱'));
  const time = formatClock(ver.createdAt);
  const deployed = state.deploy.list.filter((d) => d.versionId === ver.id).map((d) => `/${d.slug}/`);
  card.appendChild(el('span', 'chat-app-meta', `v${no}${time ? ` · ${time}` : ''}${deployed.length ? ` · ${deployed.join(', ')} 배포 중` : ''}`));

  const actions = el('div', 'chat-app-actions');
  const runBtn = el('button', 'btn btn-primary btn-sm chat-run-btn', selected ? '실행 중' : '실행하기');
  runBtn.type = 'button';
  runBtn.addEventListener('click', () => {
    state.runTab = 'run';
    selectVersion(ver.id);
    if (isMobileLayout()) setMobilePracticeTab('run');
  });
  actions.appendChild(runBtn);

  const fixBtn = el('button', 'btn btn-secondary btn-sm chat-fix-btn', '이 버전 고치기');
  fixBtn.type = 'button';
  fixBtn.addEventListener('click', () => {
    state.chatMode = 'revise';
    selectVersion(ver.id);
    if (isMobileLayout()) setMobilePracticeTab('chat');
    refs.chatInput?.focus();
  });
  actions.appendChild(fixBtn);

  const deployBtn = el('button', 'btn btn-secondary btn-sm chat-deploy-btn', '배포하기');
  deployBtn.type = 'button';
  deployBtn.addEventListener('click', () => {
    selectVersion(ver.id);
    if (isMobileLayout()) setMobilePracticeTab('run');
    requestAnimationFrame(() => {
      refs.deployHost?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      refs.deployInput?.focus({ preventScroll: true });
    });
  });
  actions.appendChild(deployBtn);
  card.appendChild(actions);

  bubble.appendChild(card);
  li.appendChild(bubble);
  return li;
}

function buildPendingMessage(item) {
  const li = el('li', 'chat-msg chat-msg--pending');
  const bubble = el('div', 'chat-bubble chat-typing');
  bubble.appendChild(el('span', 'chat-dot'));
  bubble.appendChild(el('span', 'chat-dot'));
  bubble.appendChild(el('span', 'chat-dot'));
  const waiting = item.position > 0 ? ` 앞에 ${item.position}명이 기다리고 있어요.` : '';
  bubble.appendChild(el('span', '', `AI가 HTML 앱을 만드는 중…${waiting} 1분쯤 걸릴 수 있어요.`));
  li.appendChild(bubble);
  return li;
}

function buildErrorMessage(item) {
  const li = el('li', 'chat-msg chat-msg--error');
  const bubble = el('div', 'chat-bubble');
  bubble.appendChild(el('p', 'chat-text', item.error || '앱을 만들지 못했어요.'));
  const actions = el('div', 'chat-app-actions');

  const retryBtn = el('button', 'btn btn-primary btn-sm chat-retry-btn', '다시 보내기');
  retryBtn.type = 'button';
  retryBtn.disabled = state.chatBusy;
  retryBtn.addEventListener('click', () => sendChatMessage(item));
  actions.appendChild(retryBtn);

  if (state.versions.length) {
    const editBtn = el('button', 'btn btn-secondary btn-sm', 'HTML 직접 고치기');
    editBtn.type = 'button';
    editBtn.addEventListener('click', openManualEditor);
    actions.appendChild(editBtn);
  }

  const dropBtn = el('button', 'btn-link', '지우기');
  dropBtn.type = 'button';
  dropBtn.addEventListener('click', () => {
    removeQueueItem(item.requestId);
    if (!state.draft.composer.trim()) {
      state.draft.composer = item.text;
      if (refs.chatInput) {
        refs.chatInput.value = item.text;
        autoGrow(refs.chatInput);
      }
    }
    saveDraftToStorage();
    renderPracticeAll();
  });
  actions.appendChild(dropBtn);

  bubble.appendChild(actions);
  li.appendChild(bubble);
  return li;
}

function renderChatLog({ forceScroll = false } = {}) {
  const scroll = refs.chatScroll;
  if (!scroll) return;
  const nearBottom = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 120;
  clearNode(scroll);

  const hasAny = state.versions.length > 0 || state.chatQueue.length > 0;
  if (refs.chatLayout) refs.chatLayout.dataset.state = hasAny ? 'active' : 'empty';
  if (refs.chatExamplesBtn) refs.chatExamplesBtn.classList.toggle('is-hidden', !hasAny);
  if (!hasAny) {
    scroll.appendChild(buildChatEmpty());
    return;
  }

  const log = el('ol', 'chat-log');
  state.versions.forEach((ver, idx) => {
    if (ver.prompt) log.appendChild(buildUserMessage(ver.prompt, ver.createdAt, ver.previousId));
    log.appendChild(buildAssistantMessage(ver, idx));
  });
  state.chatQueue.forEach((item) => {
    log.appendChild(buildUserMessage(item.text, item.createdAt, item.previousId));
    log.appendChild(item.status === 'pending' ? buildPendingMessage(item) : buildErrorMessage(item));
  });
  scroll.appendChild(log);

  if (forceScroll || nearBottom) scrollChatToEnd();
}

function renderPracticeAll({ forceScroll = false } = {}) {
  renderVersionsList();
  renderRunView();
  renderDeployPanel();
  renderChatLog({ forceScroll });
  updatePracticeRoomBanner();
  syncPracticeAlerts();
  syncEditorBase();
}

function renderVersionsList() {
  const list = refs.versionList;
  if (!list) return;
  clearNode(list);

  if (refs.versionCountBadge) {
    refs.versionCountBadge.textContent = `${state.versions.length}개 버전`;
  }

  if (state.versions.length === 0) {
    list.appendChild(el('p', 'card-sub', '아직 만든 버전이 없어요.'));
    return;
  }

  state.versions.forEach((ver, idx) => {
    const isSelected = ver.id === state.selectedVersionId;
    const btn = el('button', isSelected ? 'version-pill is-selected' : 'version-pill');
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(isSelected));
    btn.title = ver.title || '';
    btn.appendChild(el('span', '', `v${idx + 1}`));
    btn.appendChild(el('span', ver.mode === 'upstage' ? 'badge badge-mode-upstage' : 'badge badge-mode-practice', MODE_LABELS[ver.mode] || 'AI로 만듦'));
    if (state.deploy.list.some((d) => d.versionId === ver.id)) btn.appendChild(el('span', 'badge badge-ok', '배포 중'));
    const timeLabel = formatClock(ver.createdAt);
    if (timeLabel) btn.appendChild(el('span', '', timeLabel));
    btn.addEventListener('click', () => selectVersion(ver.id));
    list.appendChild(btn);
  });
}

/* ==================== GLOBAL KEYBOARD & BOOT ==================== */

function isTextInputFocused() {
  const active = document.activeElement;
  if (!active) return false;
  const tag = active.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active.isContentEditable;
}

window.addEventListener('keydown', (ev) => {
  if (state.authStatus !== 'authenticated' || state.role !== 'host') return;
  if (state.viewTab !== 'slides') return;
  if (isTextInputFocused()) return;

  if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown' || ev.key === 'PageDown') {
    ev.preventDefault();
    stepHostSlide(1);
  } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' || ev.key === 'PageUp') {
    ev.preventDefault();
    stepHostSlide(-1);
  }
});

async function bootstrap() {
  renderScreen();
  loadDeckModule();
  try {
    const data = await apiFetch('/api/state');
    await enterAuthenticated(data);
  } catch (err) {
    state.authStatus = 'unauthenticated';
    if (err.status !== 401) {
      state.authError = err.message;
    }
    renderScreen();
  }
}

bootstrap();
