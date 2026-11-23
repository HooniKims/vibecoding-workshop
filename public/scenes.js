// 장면 조립 목록. deck.js의 scene에 stage: '<키>'가 있으면 여기서 그 장면을 찾는다.
// 장면 하나 = { mount({ root, art, drawing, data }) → { step(step, previous), finish() → bool, replay() → bool, stop() } }
//  - art: 배경판·캐릭터를 놓는 층(제목·자막 뒤), drawing: 가운데 도식 자리(앱 창 모형 등)
// 1부(개념)는 scenes-concept.js(Claude), 2–4부(시연·실습)는 scenes-live.js(Codex)가 맡는다.
import { concept } from './scenes-concept.js';
import { live } from './scenes-live.js';

export const SCENES = { ...concept, ...live };
