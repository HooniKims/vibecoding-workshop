// The source tiles are cut from the Sudo Girls' High School workshop illustrations.
// Keep them mounted while deck.js changes the parent slide's data-step.
const asset = (file) => new URL(`./art/${file}.webp`, import.meta.url).href;
const img = (className, file, motion = false) =>
  `<img class="${className}" src="${asset(file)}" alt="" draggable="false"${motion ? ' data-explain-motion' : ''}>`;

function codeTile() {
  return `<div class="vd-intro-tile vd-intro-code">
    ${img('vd-intro-raster', 'intro-code')}
    <div class="vd-intro-code-face">
      <i data-explain-motion></i><i data-explain-motion></i><i data-explain-motion></i><i data-explain-motion></i>
    </div>
  </div>`;
}

export function introArtMarkup(slide) {
  if (slide !== 1 && slide !== 2) return '';
  const story = slide === 1 ? 'loop' : 'trial';
  return `<div class="vd-backdrop vd-intro-art vd-intro-art--${story}" aria-hidden="true">
    ${img('vd-intro-ground', 'workshop-plate-toolkit')}
    <div class="vd-intro-stage">
      <i class="vd-intro-track"></i>
      <div class="vd-intro-tile vd-intro-request">${img('vd-intro-raster', 'intro-speech', true)}</div>
      ${codeTile()}
      <div class="vd-intro-tile vd-intro-preview">
        ${img('vd-intro-raster', slide === 1 ? 'intro-result' : 'intro-era-game', true)}
        ${slide === 2 ? img('vd-intro-token', 'intro-era-token', true) : ''}
      </div>
      ${img('vd-intro-reply', 'intro-speech', true)}
      <i class="vd-intro-message" data-explain-motion></i>
    </div>
  </div>`;
}
