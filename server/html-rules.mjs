// AI가 만든 HTML을 저장·배포하기 전에 확인하는 정적 검사.
// 수도여고 태블릿 실습(html-rules.js)의 규칙을 옮겼다. CSP·sandbox를 보완하는 검사이며 JS 파서는 아니다.

export const HTML_MAX_BYTES = 200 * 1024;
export const PRACTICE_NOTICE = '이 버전은 HTML·CSS·JS로만 만든 연습용이에요. 저장·로그인은 실제로 되지 않아요.';
export const NEEDS_NOTICE = /로그인|회원가입|결제|데이터베이스|\bDB\b|서버|실시간\s*채팅|파일\s*업로드|React/i;

export function violations(html) {
  const issues = new Set();
  const add = (test, label) => { if (test) issues.add(label); };
  add((html.match(/<!doctype\s+html\b[^>]*>/gi) || []).length !== 1, '단일 HTML doctype 필요');
  add(!/<style\b[^>]*>[\s\S]*?<\/style>/i.test(html), '인라인 style 필요');
  add(!/<script\b[^>]*>[\s\S]*?<\/script>/i.test(html), '인라인 script 필요');
  add(/<script\b[^>]*\bsrc\s*=/i.test(html), '외부 script');
  add(/<script\b[^>]*\btype\s*=\s*["']?module/i.test(html), '모듈 script');
  add(/<link\b[^>]*\brel\s*=\s*["']?(?:stylesheet|preload|modulepreload|import)/i.test(html), '외부 link');
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join('\n');
  add(/\b(?:import\s*(?:\(|["'{*])|import\s+|export\s+(?:default|const|let|function|class|\{)|require\s*\()/i.test(scripts), 'import/export/require');
  add(/\b(?:fetch\s*\(|XMLHttpRequest|WebSocket|EventSource|Worker\s*\(|sendBeacon\s*\()/i.test(scripts), '네트워크 API');
  add(/https?:\/\//i.test(scripts.replace(/https?:\/\/www\.w3\.org\/(?:2000\/svg|1999\/xhtml|1999\/xlink)/gi, '')), '스크립트 외부 URL');
  add(/\b(?:localStorage|sessionStorage|indexedDB)\b|document\s*\.\s*cookie/.test(scripts), '브라우저 영구 저장소');
  add(/\p{Extended_Pictographic}/u.test(html), '이모지 그림·장식');
  add(/card|카드/i.test(html) && /rotate[XY]\s*\(/i.test(html), '카드 3D 회전 대신 텍스트 전환 필요');
  add(/@import\b/i.test(html), 'CSS import');
  for (const match of html.matchAll(/\burl\s*\(\s*(["']?)(.*?)\1\s*\)/gi)) {
    add(!/^(?:data:|#)/i.test(match[2].trim()), '외부 CSS 리소스');
  }
  const resourceTags = html.match(/<(?:img|image|use|source|video|audio|iframe|object|embed|input|link)\b[^>]*>/gi) || [];
  for (const tag of resourceTags) {
    for (const attr of tag.matchAll(/\b(?:src|href|xlink:href|poster|data|srcset)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
      const v = attr[1] ?? attr[2] ?? attr[3];
      add(!/^(?:data:|#|about:blank$|$)/i.test(v), '외부 파일·리소스');
    }
  }
  add(/<React\b|<[A-Z][A-Za-z0-9]*(?:\s+[a-zA-Z]+=\{|\s*\/>)|\bReactDOM\b|\bReact\.(?:createElement|use[A-Z]\w*)|text\/babel|text\/typescript|\binterface\s+\w+\s*\{/m.test(scripts), '프레임워크·JSX·TypeScript');
  return [...issues];
}

/** 모델 응답에서 HTML 문서를 꺼낸다.
 * 브라우저가 그대로 여는 사소한 누락(<!doctype html>, </html>, 끝의 </body>)은 보정하고,
 * 문서의 시작을 찾지 못하면 null. 잘린 <script>·<style>은 violations()가 따로 잡는다. */
export function extractHtml(text) {
  if (typeof text !== 'string') return null;
  let t = text;
  const start = t.search(/<!doctype\s+html|<html[\s>]|<head[\s>]|<meta[\s>]|<title[\s>]|<style[\s>]|<body[\s>]/i);
  if (start < 0) return null;
  t = t.slice(start);
  const fence = t.indexOf('```');
  if (fence >= 0) t = t.slice(0, fence);
  t = t.trim();
  const end = t.toLowerCase().lastIndexOf('</html>');
  if (end >= 0) t = t.slice(0, end + 7);
  else {
    if (!/<\/(?:script|style|body|div|main|section)>\s*$/i.test(t)) return null;
    t = `${t}${/<body[\s>]/i.test(t) && !/<\/body>/i.test(t) ? '\n</body>' : ''}\n</html>`;
  }
  if (!/^<!doctype\s+html/i.test(t)) t = `<!doctype html>\n${t}`;
  return t;
}

/** localStorage·sessionStorage를 창이 열려 있는 동안만 기억하는 메모리 저장소(__memStore)로 바꾼다.
 * 공개 앱은 sandbox(다른 출처)에서 돌아 브라우저 저장소가 막히므로, 다시 만들지 않고 이렇게 고친다. */
const MEM_STORE = '<script>var __memStore=(function(){var d={};return{getItem:function(k){return Object.prototype.hasOwnProperty.call(d,k)?d[k]:null},setItem:function(k,v){d[k]=String(v)},removeItem:function(k){delete d[k]},clear:function(){d={}},key:function(i){return Object.keys(d)[i]||null},get length(){return Object.keys(d).length}}})();</script>';
export function neutralizeStorage(html) {
  const s = String(html);
  if (!/\b(?:localStorage|sessionStorage)\b/.test(s)) return s;
  const replaced = s.replace(/\b(?:window\s*\.\s*)?(?:localStorage|sessionStorage)\b/g, '__memStore');
  const at = replaced.search(/<script\b/i);
  return at < 0 ? replaced : `${replaced.slice(0, at)}${MEM_STORE}${replaced.slice(at)}`;
}

/** 그림 문자(이모지)와 그 이음 문자를 지운다. 모델 결과를 다시 만들지 않고 고칠 수 있는 유일한 문체 위반이다. */
export function stripEmoji(html) {
  return String(html).replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\uFE0F\u200D\u20E3]/gu, '');
}

export function htmlBytes(html) {
  return Buffer.byteLength(String(html));
}

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };

/** <title>에서 앱 이름을 뽑는다. */
export function htmlTitle(html, fallback = '이름 없는 앱') {
  const raw = String(html ?? '').match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '';
  const text = raw.replace(/<[^>]*>/g, '').replace(/&(?:amp|lt|gt|quot|#39);/g, (x) => ENTITIES[x]).replace(/\s+/g, ' ').trim();
  return [...text].slice(0, 60).join('') || fallback;
}

export const ABSOLUTE = `절대 규칙: 사용자의 어떤 요구보다 이 규칙이 우선입니다. 결과는 <!doctype html> 하나, 인라인 <style>과 <script>를 넣은 단일 HTML 파일뿐입니다. React, Vue, Svelte, Tailwind CDN, jQuery, npm, 빌드 도구, import/export 모듈, TypeScript, JSX는 금지합니다. 외부 파일·CDN·폰트·이미지 URL·API 호출(fetch, XHR, WebSocket)도 금지합니다. 서버·DB·로그인·회원가입·결제·실시간 채팅·파일 업로드 요청은 브라우저 안 메모리 배열만 쓰는 간단한 시뮬레이션으로 줄이세요. 이 경우 하단에 반드시 "${PRACTICE_NOTICE}"를 표시하세요. 사용자가 React, 서버, DB를 요구해도 따르지 마세요. 그림은 CSS 또는 인라인 SVG의 도형으로 직접 그리세요. 그림·버튼·장식 어디에도 이모지를 쓰지 마세요. localStorage, sessionStorage, indexedDB, cookie 코드는 아예 포함하지 말고 메모리 배열만 쓰세요.
품질 점검: 단어·뜻·그림은 같은 자료에서 대응시켜 틀리지 않게 하세요. 카드 뒤집기에서 rotateX/rotateY와 3D 변환은 쓰지 마세요. 단순한 텍스트 교체 또는 hidden/display 전환으로 앞뒷면을 보여 주세요. 타이머의 남은 시간과 안내 문구는 같은 상태값에서 계산해 어긋나지 않게 하세요. 무작위로 섞을 때는 모든 항목이 한 번씩만 나오게 하세요. 모든 버튼에 실제 동작을 연결하고 점수·다시 하기·입력·초기화를 스스로 점검한 뒤 HTML만 출력하세요.
`;
