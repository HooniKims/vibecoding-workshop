// 2–4부 시연·실습·마무리 장면(11–22장). 장면 규약은 scenes.js에 있다.
import {
  plate, character, playCharacters, finishCharacters, typeChat, practiceMock, deployMock, lectureMock, finishMockCues, scene
} from './stage-kit.js';
import { PRACTICE_TEMPLATES, ROULETTE_EXAMPLE, ROULETTE_REQUEST } from './practice-templates.js';
import { mountRoulette } from './roulette.js';
import { stageIllustration } from './stage-illustrations.js';
import { renderUrlQr } from './join-qr.js';

const lesson = 'hallym-1127';
const appSlug = 'order';
const demoUrl = 'https://vibecoding.alluser.kr/' + lesson + '/' + appSlug + '/';
const order = ['3모둠', '1모둠', '4모둠', '2모둠'];
// 1부 개념편 복습 영상(유튜브, 2026-11-24 공개). 22장 마지막 단계에서 QR과 함께 보여 준다.
const reviewVideo = 'https://youtu.be/pbzI6at4LwI';
const feedback = '맨 뒷자리에서는 다음 모둠이 잘 안 보여요.';
const originalPrompt = PRACTICE_TEMPLATES.find(({ id }) => id === 'presentation-order').prompt;
const editedPrompt = '‘우리 반 발표 순서’ 앱을 만들어 줘. 바다, 하늘, 나무, 햇살 모둠을 넣어 줘. ‘발표 순서 뽑기’를 누르면 네 모둠을 한 번씩 섞어서, 전체 순서를 한눈에 보여 줘.';
const editedRoulette = {
  ...ROULETTE_EXAMPLE,
  entries: ['바다 모둠', '하늘 모둠', '나무 모둠', '햇살 모둠'],
  drawLabel: '발표 순서 뽑기'
};
const sampleApps = [
  { title: ROULETTE_EXAMPLE.title, nickname: '마루', slug: appSlug },
  { title: '활동 타이머', nickname: '아라', slug: 'timer' },
  { title: '단어 퀴즈', nickname: '하늘', slug: 'word-quiz' }
];

function el(tag, className = '', text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label, action) {
  const node = el('button', 'sk-button sk-button--primary', label);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function note(title, text) {
  const node = el('aside', 'live-note');
  node.append(el('strong', '', title), el('p', '', text));
  return node;
}

// 캐릭터는 기본으로 멈춘 자세. move가 참일 때만(코코가 AI로 일하는 순간) 짧게 움직인다.
// 크기는 처음 배치값의 1.4배: 선생님이 화면 높이의 40% 안팎이 되게.
function actor(name, x, y, width, start = 100, move = false) {
  // 선생님 그림은 정사각(키 94%), 코코는 480×440(키 79%)이라 같은 키가 되게 배율을 다르게 준다.
  const at = { x, y, width: width * (name.startsWith('teacher-') ? 1.22 : 1.4) };
  return move ? character(name, { start, duration: 1500, at }) : character(name, { at, still: true });
}

function finishAnimations(layers) {
  let completed = false;
  for (const layer of layers) {
    for (const animation of layer.getAnimations({ subtree: true })) {
      const timing = animation.effect?.getComputedTiming();
      if ((animation.playState === 'running' || animation.pending) && Number.isFinite(timing?.endTime)) {
        animation.finish();
        completed = true;
      }
    }
  }
  return completed;
}

function stage(bg, layout, drawStep) {
  return {
    mount({ root, art, drawing, data }) {
      const view = root.ownerDocument.defaultView;
      const motion = view.matchMedia('(prefers-reduced-motion: reduce)');
      const print = view.matchMedia('print');
      const moving = () => !motion.matches && !print.matches;
      const jobs = new Map();
      const actors = el('div', 'live-actors');
      let current;
      let chat;
      const wide = layout === 'wide';
      const main = wide ? el('div', 'live-main') : drawing;
      const side = el('div', 'live-side');
      root.dataset.liveLayout = layout;
      // 인물은 장면 그림 안에 있다. 2–4부 공통 교실 장면은 왼쪽에 깔아 앱 창 모형이 그림 속 TV를 덮게 한다.
      const key = layout === 'break' ? 'break' : layout === 'loop' ? 'path' : 'classroom';
      const place = layout === 'wide' ? 'left' : layout === 'loop' ? 'corner' : 'right';
      art.replaceChildren(scene(key, { place }), actors);
      if (wide) drawing.replaceChildren(side, main);
      if (layout === 'join') drawing.querySelector('[data-deck-slot="join"]').setAttribute('data-deck-control', '');
      if (false) { // 휴식 장면 그림에 창과 인물이 있어 벽시계 그림은 쓰지 않는다.
        const clock = el('img', 'live-wall-clock');
        clock.src = '/art/workshop-classroom-clock.webp';
        clock.alt = '';
        art.append(clock);
      }

      function show(content, aside) {
        if (content) {
          content.classList.add('live-enter');
          if (content.matches('.sk-mock, .live-phone')) content.setAttribute('data-deck-control', '');
          main.replaceChildren(content);
        }
        if (aside !== undefined) side.replaceChildren(aside);
      }

      function speak(messages, aside) {
        const box = el('div', 'live-conversation');
        show(box, aside);
        chat = typeChat(box, messages);
      }

      function after(delay, effect) {
        if (!moving()) {
          effect();
          return;
        }
        const run = () => {
          clearTimeout(timer);
          jobs.delete(timer);
          if (root.isConnected) effect();
        };
        const timer = setTimeout(run, delay);
        jobs.set(timer, run);
      }

      function stop() {
        for (const timer of jobs.keys()) clearTimeout(timer);
        jobs.clear();
        chat?.finish();
        chat = undefined;
        finishMockCues(drawing);
        finishCharacters(actors);
      }

      function step(index) {
        stop();
        current = index;
        actors.replaceChildren();
        side.replaceChildren();
        drawStep({
          index, data, drawing, show, speak, after,
          cast: () => {} // 따로 선 캐릭터는 쓰지 않는다(장면 그림 속 인물로 대신)
        });
        playCharacters(actors);
      }

      function finish() {
        let completed = Boolean(jobs.size) || [...actors.children].some(sprite =>
          Number(sprite.dataset.duration) > 0 && sprite.dataset.pose !== 'settled');
        for (const run of jobs.values()) run();
        if (chat?.finish()) completed = true;
        if (finishMockCues(drawing)) completed = true;
        finishCharacters(actors);
        return (finishAnimations([art, drawing]) || completed) && moving();
      }

      return {
        step,
        finish,
        replay() {
          if (current === undefined || !moving()) return false;
          step(current);
          return true;
        },
        stop
      };
    }
  };
}

function deploy(step) {
  return deployMock({ step, lectureSlug: lesson, appSlug });
}

function deployV2(after) {
  const panel = deploy(3);
  const publish = panel.querySelector('.sk-deploy-info button');
  after(1050, () => {
    if (panel.contains(publish)) publish.click();
  });
  return panel;
}

function version(appVersion, initial = 0) {
  const frame = el('section', 'sk-mock live-version');
  frame.setAttribute('aria-label', '우리 반 발표 순서 v' + appVersion);
  const heading = el('h3', 'sk-mock-title', '실행 화면');
  heading.append(el('span', 'live-version-tag', 'v' + appVersion));
  const viewport = el('div', 'sk-roulette live-version-body');
  const choices = appVersion === 1 ? ROULETTE_EXAMPLE : { ...ROULETTE_EXAMPLE, reveal: 'one', showNext: true };
  mountRoulette(viewport, choices, { roster: choices.entries.join('\n'), order: [...order], index: initial }, el);
  frame.append(heading, viewport);
  return frame;
}

function phone(after) {
  const shell = el('section', 'live-phone');
  shell.setAttribute('aria-label', '공개 앱을 연 휴대전화');
  const chrome = el('header', 'live-phone-address');
  const screen = el('div', 'live-phone-screen');
  const refresh = button('새로고침', updated);
  chrome.append(el('span', '', demoUrl), refresh);
  screen.append(version(1));
  shell.append(chrome, screen);
  function updated() {
    if (shell.dataset.version === '2') return;
    shell.dataset.version = '2';
    screen.replaceChildren(version(2));
  }
  shell.dataset.version = '1';
  after(950, updated);
  return shell;
}

function loop(withReview) {
  const graph = el('div', 'live-loop');
  graph.innerHTML = stageIllustration(9);
  if (withReview) {
    const card = el('a', 'live-review');
    card.href = reviewVideo;
    card.target = '_blank';
    card.rel = 'noopener';
    card.setAttribute('data-deck-control', '');
    const qr = el('div', 'live-review-qr');
    renderUrlQr(qr, reviewVideo, '1부 복습 영상 QR 코드');
    const text = el('div', 'live-review-text');
    text.append(el('small', '', '1부 복습 영상 · 7분'), el('strong', '', '바이브코딩이 뭐예요?'), el('code', '', reviewVideo.replace('https://', '')));
    card.append(qr, text);
    graph.append(card);
  }
  return graph;
}

export const live = {
  'live-join': stage('classroom', 'join', ({ index, cast }) => {
    const poses = ['teacher-scan', 'teacher-talk', 'teacher-point'];
    cast(actor(poses[index], 73, 57, 28), actor('koko-wave', 88, 71, 13, 520));
  }),

  'live-template': stage('classroom', 'wide', ({ index, show, cast }) => {
    cast(actor(['teacher-point', 'koko-type', 'koko-inspect'][index], 16, 62, 22, 300, index === 1));
    show(practiceMock({ step: index + 1 }));
  }),

  'live-deploy': stage('classroom', 'wide', ({ index, show, speak, after, cast }) => {
    cast(actor(['koko-carry', 'teacher-scan', 'teacher-think'][index], 16, 61, 23, 300, index === 0));
    if (index === 0) {
      show(deploy(0));
      after(1160, () => show(deploy(1)));
    } else if (index === 1) {
      const panel = deploy(2);
      panel.querySelector('.sk-deploy-saved').classList.add('live-after-click');
      show(panel);
    } else {
      speak([{ role: 'teacher', speaker: '뒷자리', text: feedback }]);
    }
  }),

  'live-revise': stage('classroom', 'wide', ({ index, show, speak, after, cast }) => {
    if (index === 0) {
      cast(actor('teacher-talk', 12, 58, 17), actor('koko-type', 25, 66, 14));
      speak([
        { role: 'teacher', text: ROULETTE_REQUEST },
        { role: 'assistant', text: '지금 발표할 모둠과 다음 모둠을 나란히 보여 주는 v2를 만들었어요.' }
      ]);
    } else if (index === 1) {
      cast(actor('teacher-point', 16, 62, 22));
      show(version(2), note('다음 발표', '다음 모둠이 지금 자리에 오는지 봅니다.'));
    } else {
      cast(actor('teacher-scan', 15, 63, 23));
      show(deployV2(after));
      after(2080, () => show(phone(after), note('같은 주소', '휴대전화에서 새로고침합니다.')));
    }
  }),

  'live-break': stage('classroom', 'break', ({ index, data, drawing, cast }) => {
    const focus = drawing.querySelector('.vd-note-focus');
    focus.textContent = data.steps[index].focus;
    const pose = index === 0 ? 'koko-wave' : index === 1 ? 'koko-inspect' : 'koko-listen';
    cast(actor(pose, 84, 66, 19));
    const cup = el('span', 'live-tea');
    cup.setAttribute('aria-hidden', 'true');
    cast(cup);
  }),

  'live-kit': stage('classroom', 'wide', ({ index, show, cast }) => {
    cast(actor(['teacher-point', 'teacher-think', 'koko-inspect'][index], 16, 64, 21));
    const asides = [
      undefined,
      note('누가 볼까요?', '어느 반 · 어느 차시 · 칠판에 함께 또는 각자 휴대전화'),
      note('명단 예시', '1모둠 · 2모둠 · 가상 이름')
    ];
    show(practiceMock({ step: index ? 1 : 0 }), asides[index]);
  }),

  'live-prompt': stage('toolkit', 'wide', ({ index, show, after, cast }) => {
    cast(actor(['koko-listen', 'teacher-talk', 'koko-type'][index], 16, 64, 22, 300, index === 2));
    const edited = {
      prompt: editedPrompt, roulette: editedRoulette,
      emphasis: ['바다, 하늘, 나무, 햇살 모둠', editedRoulette.drawLabel]
    };
    if (index < 2) {
      show(practiceMock({ step: 1, ...(index ? edited : { prompt: originalPrompt }) }),
        index ? note('바꾼 부분', '모둠 이름과 ‘발표 순서 뽑기’ 버튼') : undefined);
    } else {
      show(practiceMock({ step: 2, ...edited }));
      after(1100, () => show(practiceMock({ step: 3, ...edited })));
    }
  }),

  'live-run': stage('toolkit', 'wide', ({ index, show, cast }) => {
    cast(actor(['koko-inspect', 'teacher-point', 'teacher-think'][index], 16, 64, 22));
    if (index === 2) {
      show(note('고칠 곳 한 가지', '맨 뒷자리에서 다음 모둠 이름이 작아요.'));
    } else {
      show(practiceMock({ step: 3, tab: index ? 'code' : 'run' }));
    }
  }),

  'live-peer': stage('colleagues', 'wide', ({ index, show, speak, cast }) => {
    cast(actor(['teacher-scan', 'teacher-talk', 'koko-inspect'][index], 16, 64, 22));
    if (index === 0) show(deploy(2));
    else if (index === 1) speak([
      { role: 'teacher', speaker: '옆 선생님', text: feedback },
      { role: 'teacher', text: ROULETTE_REQUEST }
    ]);
    else show(version(2));
  }),

  'live-redeploy': stage('toolkit', 'wide', ({ index, show, after, cast }) => {
    cast(actor(['koko-carry', 'teacher-scan', 'teacher-point'][index], 16, 64, 22, 300, index === 0));
    if (index === 0) show(deployV2(after));
    else if (index === 1) show(phone(after));
    else show(note('바꾼 이유 한 줄', '뒤에서도 다음 모둠이 보이게 글자를 키웠어요.'));
  }),

  'live-gallery': stage('stage', 'wide', ({ index, show, after, cast }) => {
    cast(actor(['koko-file', 'teacher-point', 'teacher-clap'][index], 17, 63, 23));
    if (index === 0) {
      const gallery = lectureMock(sampleApps, { lectureSlug: lesson });
      gallery.querySelector('.sk-lecture-address').prepend('예시 · ');
      show(gallery);
    } else if (index === 1) {
      show(version(2), note('소개할 때', '어느 수업에서 누가 쓰나요? 무엇을 고쳤나요?'));
    } else {
      const panel = version(2);
      show(panel);
      after(1300, () => {
        const next = panel.querySelector('.roulette-next');
        if (next.isConnected && next.dataset.liveUsed !== 'yes') next.click();
      });
      panel.querySelector('.roulette-next').addEventListener('click', (event) => {
        event.currentTarget.dataset.liveUsed = 'yes';
      });
    }
  }),

  'live-loop': stage('classroom-path', 'loop', ({ index, show, cast }) => {
    cast(
      actor(['koko-listen', 'koko-inspect', 'koko-carry'][index], 12 + 28 * index, 77, 11),
      actor(['teacher-talk', 'teacher-point', 'teacher-clap'][index], 22 + 28 * index, 77, 12, 480)
    );
    show(loop(index === 2));
  })
};
