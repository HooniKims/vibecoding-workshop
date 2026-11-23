import { qrcodegen } from './vendor/qrcodegen.js';

function qrCanvas(text, ariaLabel, scale = 5) {
  const qr = qrcodegen.QrCode.encodeText(text, qrcodegen.QrCode.Ecc.MEDIUM);
  const canvas = document.createElement('canvas');
  const border = 4;
  canvas.width = canvas.height = (qr.size + 2 * border) * scale;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', ariaLabel);
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#142139';
  for (let row = 0; row < qr.size; row += 1) {
    for (let column = 0; column < qr.size; column += 1) {
      if (qr.getModule(column, row)) {
        context.fillRect((column + border) * scale, (row + border) * scale, scale, scale);
      }
    }
  }
  return canvas;
}

export function renderJoinQr(container, code) {
  if (!container || !code) return;
  if (container.dataset.joinCode === code) return;

  const url = new URL('/', window.location.href);
  url.searchParams.set('code', code);
  const canvas = qrCanvas(url.href, '수업 입장 QR 코드');

  const link = document.createElement('a');
  link.href = url.href;
  link.target = '_blank';
  link.rel = 'noopener';
  const label = document.createElement('strong');
  label.textContent = code;
  link.append(canvas, label);
  container.replaceChildren(link);
  container.dataset.joinCode = code;
}

/** 배포한 앱 주소처럼 임의의 주소를 QR로 그린다. */
export function renderUrlQr(container, href, ariaLabel = '앱 주소 QR 코드') {
  if (!container || !href) return;
  if (container.dataset.qrHref === href) return;
  const link = document.createElement('a');
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener';
  link.appendChild(qrCanvas(href, ariaLabel, 4));
  container.replaceChildren(link);
  container.dataset.qrHref = href;
}
