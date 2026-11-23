// 1부 개념편 장면(1–10장). scenes.js 설명 참고.
// 장면 = 페더 배경판(plate) + 크게 키운 장면 그림(stage-illustrations의 art 키) + 단계마다 동작이 바뀌는 코코·선생님.
// 왼쪽 큰 글자(cover/split)는 여기서 그린다. 위치 단위는 발표 화면(16:9) 기준 %.
import { plate, character, playCharacters, finishCharacters } from './stage-kit.js';
import { stageIllustration } from './stage-illustrations.js';

const M = 'data-explain-motion';
const cue = (delay) => `${M} style="--delay:${delay}ms"`;

// 왼쪽 큰 글자
function coverText(item) {
  return `<div class="vd-cover-type">
    <strong ${cue(100)}>${item.focus}</strong>
    <strong ${cue(245)}>${item.secondLine}</strong>
  </div>`;
}
function focusText(data, step) {
  const item = data.steps[step];
  const title = data.lines ? item.focus : item.heading;
  const example = data.lines?.[step][1] ?? item.example;
  return `<div class="vd-scene-focus" ${cue(65)}>
    <strong>${title}</strong>
    ${example && example !== title ? `<p>${example}</p>` : ''}
  </div>`;
}

/**
 * @param o.plate   [key, { anchor, size, ink }]  페더 배경판
 * @param o.art     stage-illustrations 장면 키(없으면 그림 없음)
 * @param o.box     장면 그림 상자 { l, t, w, h } (cqw/cqh)
 * @param o.cast    단계별 캐릭터 [[이름, {x, y, width}, 시작ms], ...] × 3
 * @param o.text    'cover' | 'focus' | null
 */
function conceptScene(o) {
  return {
    mount({ root, art, drawing, data }) {
      root.classList.add('vd-concept');
      if (o.plate) art.append(plate(o.plate[0], o.plate[1]));
      if (o.art !== undefined) {
        art.insertAdjacentHTML('beforeend', stageIllustration(o.art));
        const sa = art.querySelector('.sa');
        if (sa && o.box) for (const [k, v] of Object.entries(o.box)) sa.style.setProperty(`--${k}`, `${v}${k === 't' || k === 'h' ? 'cqh' : 'cqw'}`);
      }
      const cast = document.createElement('div');
      cast.className = 'vd-cast';
      art.append(cast);
      let current = -1;
      const draw = (step) => {
        current = step;
        if (o.text === 'cover') drawing.innerHTML = coverText(data.steps[step]);
        else if (o.text === 'focus') drawing.innerHTML = focusText(data, step);
        cast.replaceChildren(...(o.cast?.[step] ?? []).map(([name, at, start = 250, duration = 1600]) =>
          character(name, { at, start, duration })));
        playCharacters(cast);
      };
      return {
        step: (step) => draw(step),
        finish() { finishCharacters(cast); return false; },
        replay() { if (current < 0) return false; draw(current); return true; },
        stop() { finishCharacters(cast); }
      };
    }
  };
}

// 캐릭터 자리: 큰 글자 아래 왼쪽(선생님)과 그 옆(코코). 자막 띠 위에서 끝나게 둔다.
const T = { x: 15, y: 65, width: 23 };    // 선생님
const K = { x: 33, y: 69, width: 18 };    // 코코
const KR = { x: 88, y: 70, width: 13 };   // 오른쪽 코코

export const concept = {
  // 1 · 바이브코딩이란? 말풍선 → 코드 → 타이머와 다시 부탁
  'concept-intro': conceptScene({
    text: 'cover',
    plate: ['window-desk', { anchor: 'bottom-right', size: 58, ink: 0.55 }],
    art: 1, box: { l: 50, t: 17, w: 46, h: 62 },
    cast: [
      [['teacher-talk', T], ['koko-listen', K, 900]],
      [['teacher-talk', T, 0, 0], ['koko-type', K]],
      [['teacher-point', T], ['koko-type', K, 1100]]
    ]
  }),
  // 2 · 카파시
  'concept-name': conceptScene({
    text: 'cover',
    plate: ['window-desk', { anchor: 'bottom-right', size: 45, ink: 0.35 }],
    art: 2, box: { l: 52, t: 25, w: 44, h: 58 },
    cast: [
      [['koko-listen', K, 400]],
      [['koko-type', K]],
      [['koko-wave', K, 900]]
    ]
  }),
  // 3 · 프롬프트 · 코드 · 버전
  'concept-terms': conceptScene({
    text: 'focus',
    plate: ['note-desk', { anchor: 'bottom-right', size: 56, ink: 0.55 }],
    art: 't1', box: { l: 47, t: 20, w: 50, h: 60 },
    cast: [
      [['teacher-talk', T], ['koko-listen', K, 900]],
      [['koko-type', K]],
      [['koko-file', K, 600]]
    ]
  }),
  // 5 · 프런트엔드
  'concept-front': conceptScene({
    text: 'focus',
    plate: ['blocks', { anchor: 'bottom-right', size: 52, ink: 0.45 }],
    art: 6, box: { l: 47, t: 25, w: 50, h: 58 },
    cast: [
      [['teacher-point', T]],
      [['teacher-talk', T]],
      [['teacher-point', T], ['koko-wave', K, 900]]
    ]
  }),
  // 6 · 백엔드
  'concept-back': conceptScene({
    text: 'focus',
    plate: ['server-room', { anchor: 'bottom-right', size: 56, ink: 0.55 }],
    art: 7, box: { l: 47, t: 20, w: 50, h: 58 },
    cast: [
      [['koko-listen', K, 500]],
      [['koko-inspect', K]],
      [['koko-carry', K], ['koko-inspect', KR, 1300]]
    ]
  }),
  // 7 · 데이터베이스
  'concept-db': conceptScene({
    text: 'focus',
    plate: ['record-drawers', { anchor: 'bottom-right', size: 56, ink: 0.55 }],
    art: 8, box: { l: 47, t: 20, w: 50, h: 58 },
    cast: [
      [['koko-file', K, 400]],
      [['koko-carry', K]],
      [['koko-file', K, 500]]
    ]
  }),
  // 8 · 서버 · 주소 · 배포
  'concept-deploy': conceptScene({
    text: 'focus',
    plate: ['night-server', { anchor: 'bottom-right', size: 58, ink: 0.6 }],
    art: 't2', box: { l: 47, t: 20, w: 50, h: 58 },
    cast: [
      [['koko-wave', K, 600]],
      [['teacher-scan', T, 900]],
      [['koko-carry', K], ['teacher-scan', T, 1500]]
    ]
  }),
  // 10 · 바이브코딩의 과정(여섯 단계 길)
  'concept-loop': conceptScene({
    plate: ['classroom-path', { anchor: 'bottom-right', size: 60, ink: 0.4 }],
    art: 9, box: { l: 4, t: 26, w: 80, h: 52 },
    cast: [
      [['teacher-talk', { x: 91, y: 50, width: 15 }], ['koko-listen', { x: 91, y: 79, width: 11 }, 900]],
      [['teacher-think', { x: 91, y: 50, width: 15 }], ['koko-type', { x: 91, y: 79, width: 11 }]],
      [['teacher-clap', { x: 91, y: 50, width: 15 }, 900], ['koko-carry', { x: 91, y: 79, width: 11 }]]
    ]
  })
};
