// 실행 중 입력한 명단과 추첨 결과는 이 브라우저의 해당 버전에만 속한다.
export function parseRoster(value) {
  const entries = value.split(/\r\n?|\n/).map((row) => row.trim().normalize('NFC')).filter(Boolean);
  if (entries.length < 2 || entries.length > 60) {
    throw new Error('명단에는 2개부터 60개까지 적을 수 있어요. 한 줄에 하나씩 적어 주세요.');
  }
  if (entries.some((entry) => entry.length > 40 || /[\u0000-\u001f\u007f]/.test(entry))) {
    throw new Error('각 이름은 40자 이내로, 탭 없이 적어 주세요.');
  }
  if (new Set(entries).size !== entries.length) {
    throw new Error('같은 이름이 두 번 들어갔어요. 서로 구분할 수 있게 고쳐 주세요.');
  }
  return entries;
}

export function shuffledRoster(entries) {
  const order = entries.slice();
  const random = new Uint32Array(1);
  for (let remaining = order.length; remaining > 1; remaining -= 1) {
    // 2³²가 남은 항목 수로 나뉘지 않을 때의 나머지 구간은 버린다.
    const limit = 0x100000000 - (0x100000000 % remaining);
    do { crypto.getRandomValues(random); } while (random[0] >= limit);
    const index = random[0] % remaining;
    [order[remaining - 1], order[index]] = [order[index], order[remaining - 1]];
  }
  return order;
}

export function mountRoulette(box, app, run, el) {
  if (run.roster === undefined) {
    run.roster = app.entries.join('\n');
    run.order = [];
    run.index = 0;
  }
  box.classList.add('roulette-app');
  const header = el('header', 'roulette-head');
  const copy = el('div', 'roulette-head-copy');
  copy.append(el('h4', 'mini-app-title', app.title));
  if (app.intro) copy.append(el('p', 'mini-app-intro', app.intro));
  const marble = el('img', 'roulette-marble');
  marble.src = new URL('./art/roulette-marble.webp', import.meta.url).href;
  marble.alt = '';
  marble.draggable = false;
  header.append(copy, marble);
  const label = el('label', 'roulette-field');
  label.append(el('span', 'field-label', '발표 명단 · 한 줄에 하나씩'));
  const roster = el('textarea', 'textarea roulette-roster');
  roster.rows = 4;
  roster.spellcheck = false;
  roster.value = run.roster;
  label.append(roster);
  const warning = el('p', 'roulette-error');
  warning.setAttribute('role', 'alert');
  warning.textContent = run.error || '';
  const actions = el('div', 'btn-row roulette-controls');
  const draw = el('button', 'btn btn-teal roulette-draw', app.drawLabel);
  draw.type = 'button';
  const advance = el('button', 'btn btn-secondary roulette-next', app.nextLabel);
  advance.type = 'button';
  actions.append(draw, advance);
  const results = el('section', 'roulette-results');
  results.setAttribute('aria-live', 'polite');
  results.setAttribute('aria-label', '뽑은 발표 순서');
  box.append(header, label, warning, actions, results);

  function drawResults() {
    const { order, index } = run;
    const stepThrough = app.showNext || app.reveal === 'one';
    results.replaceChildren();
    results.hidden = !order.length;
    advance.hidden = !order.length || !stepThrough;
    advance.disabled = index >= order.length - 1;
    if (!order.length) return;
    if (stepThrough) {
      const turns = el('div', 'roulette-turns');
      const current = el('div', 'roulette-turn');
      current.append(el('span', '', '지금 발표'), el('strong', '', order[index]));
      turns.append(current);
      if (app.showNext) {
        const next = el('div', 'roulette-turn roulette-turn--next');
        next.append(el('span', '', '다음 발표'), el('strong', '', order[index + 1] ?? '마지막 차례예요'));
        turns.append(next);
      }
      results.append(el('p', 'roulette-count', `${index + 1} / ${order.length}번째 발표`), turns);
    }
    if (app.reveal === 'all') {
      const list = el('ol', 'roulette-list');
      list.setAttribute('aria-label', '전체 순서');
      order.forEach((name, position) => {
        const row = el('li', 'roulette-entry');
        row.append(el('span', 'roulette-number', position + 1), el('strong', '', name));
        if (app.showNext && index === position) row.setAttribute('aria-current', 'step');
        list.append(row);
      });
      results.append(list);
    }
  }

  roster.addEventListener('input', () => {
    run.roster = roster.value;
    run.order = [];
    run.index = 0;
    run.error = '';
    warning.textContent = '';
    roster.removeAttribute('aria-invalid');
    drawResults();
  });
  draw.addEventListener('click', () => {
    try {
      run.order = shuffledRoster(parseRoster(roster.value));
      run.index = 0;
      run.error = '';
      warning.textContent = '';
      roster.removeAttribute('aria-invalid');
      drawResults();
    } catch (err) {
      run.error = err.message;
      warning.textContent = run.error;
      roster.setAttribute('aria-invalid', 'true');
      roster.focus();
    }
  });
  advance.addEventListener('click', () => {
    if (run.index + 1 < run.order.length) run.index += 1;
    drawResults();
  });
  if (run.error) roster.setAttribute('aria-invalid', 'true');
  drawResults();
}
