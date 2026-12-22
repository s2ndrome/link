(() => {
// 관리자 페이지의 미리보기 안에서는 저장 전 내용을 보여줌
try { if (parent !== window && parent.SITE_DRAFT) { window.SITE = parent.SITE_DRAFT; window.ASSETS = { ...window.ASSETS, ...parent.DRAFT_FILES }; } } catch {}
const S = window.SITE, $ = s => document.querySelector(s), root = document.documentElement;
/* 주소: /guestbook/ 처럼 폴더 이름으로. 새로고침하면 그 폴더의 index.html 이 여기로 돌려보냄.
   한 파일짜리 프리뷰나 파일로 바로 연 경우엔 주소를 바꾸지 않고 화면만 바꿈 */
const SRC = document.currentScript.src, ROOT = SRC && /^http/.test(location.protocol) ? new URL('..', SRC).href : '';
if (ROOT) { const b = document.createElement('base'); b.href = ROOT; document.head.prepend(b); }
/* 관리자에서 올린 파일은 Vercel 에 먼저 올라감. 거기서 못 받으면 여기 복사본으로 */
const LIVE = (() => { try { const o = new URL(S.guestbookApi).origin; return ROOT && o !== location.origin ? o + '/' : ''; } catch { return ''; } })();
if (LIVE) addEventListener('error', e => { const i = e.target; if (i.tagName === 'IMG' && i.src.startsWith(LIVE)) { i.removeAttribute('crossorigin'); i.src = i.src.slice(LIVE.length); } }, true);
const A = p => (window.ASSETS && window.ASSETS[p]) || (LIVE && String(p).startsWith('assets/upload/') ? LIVE + p : p);           // 한 파일짜리 프리뷰에서는 내장 이미지 사용
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('s2_' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('s2_' + k, JSON.stringify(v)); } catch {} },
};
const el = (t, p = {}, ...c) => {
  const e = document.createElement(t);
  for (const [k, v] of Object.entries(p)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k === 'text' ? e.textContent = v : e.setAttribute(k, v);
  e.append(...c.filter(x => x != null)); return e;
};
const img = (src, w, alt = '') => el('img', { src: A(src), alt, ...(w ? { style: `--w:${w}` } : {}) });
const pad = n => String(n).padStart(2, '0'), day = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const ICON = { home: 'home', profile: 'profile', guestbook: 'guest', favorite: 'favorite', widget: 'archive' };
const LINKS = S.links.filter(l => l.show !== false), WID = S.widgets.filter(w => w.show !== false), MENU = S.menu.filter(m => (m.show !== false || m.id === 'home') && (m.id !== 'widget' || WID.length));
const THEMES = { laceblue: { kind: 'lace' }, lacepink: { kind: 'lace' } }, theme = THEMES[S.skin] ? S.skin : 'laceblue';
const doll = () => A(S.character || 'assets/character/my.webp');

/* 관리자에서 정한 캐릭터 크기(s)와 위치(x: 안쪽으로, y: 위로. em 이라 화면 크기에 맞춰 같이 줄어듦) */
const pose = c => c ? { style: `width:28em;transform-origin:50% 100%;transform:translate(${(S.characterSide === 'left' ? 1 : -1) * (+c.x || 0)}em,${-(+c.y || 0)}em) scale(${+c.s || 1})` } : {};
/* 관리자에서 자른 만큼만 보여줌 (c 의 x, y, w, h 는 사진에서 보이는 부분의 비율, r 은 틀 모양) */
const cropped = (i, c, ratio) => { const box = el('span', ratio ? { style: `aspect-ratio:${+c.r}` } : {}, i); i.style.cssText = `width:${100 / c.w}%;height:${100 / c.h}%;left:${-100 * c.x / c.w}%;top:${-100 * c.y / c.h}%`; return box; };
const cropOk = c => c && c.w > 0 && c.h > 0 && c.r > 0;
/* 프로필 사진 액자. 따로 안 넣었으면 메인 캐릭터 전신 */
const photo = () => { const own = S.profilePic, c = own && cropOk(S.profileCrop) ? S.profileCrop : null, i = el('img', { src: own ? A(own) : doll(), alt: '프로필 사진' });
  return el('div', { class: 'laced' + (own ? ' own' : '') + (c ? ' crop' : ''), 'data-shape': !c || c.r < .9 ? 'tall' : c.r < 1.2 ? 'sq' : 'wide' }, c ? cropped(i, c) : i); };
const card = (icon, title, ...c) => el('section', { class: 'card' }, el('div', { class: 'pad' }, el('h1', { class: 'ttl' }, img(`assets/icons/${icon}.png`), title, img(`assets/icons/${icon}.png`)), ...c));
const field = (label, input) => el('label', {}, label, input);

/* ---------- 비밀번호 링크 ----------
   이 파일들은 모두 공개라서 비밀번호도 주소도 적어두지 않음. 주소는 비밀번호로 암호화된 l.lock 만 있음 */
const key = l => l.lock ? el('i', { class: 'lk', role: 'img', 'aria-label': '비밀번호 필요' }) : null;
const to = l => l.lock ? { href: ROOT, onclick: e => { e.preventDefault(); ask(l); }, onauxclick: e => { e.preventDefault(); ask(l); } } : { href: l.url, target: '_blank', rel: 'noopener' };
async function unlock({ s, i, d, n }, pw) {
  const B = t => Uint8Array.from(atob(t), c => c.charCodeAt(0)), k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw.trim().normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  const aes = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: B(s), iterations: n }, k, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: B(i) }, aes, B(d)));
}
function ask(l) {
  const input = el('input', { type: 'password', required: '', 'aria-label': '비밀번호', placeholder: '비밀번호', autocomplete: 'off' }), m = el('p', { class: 'msg', role: 'alert' }), ok = el('button', { class: 'go', text: '들어가기' });
  const box = el('dialog', { class: 'ask', style: `background-image:url("${laceNote(theme)}")`, 'aria-label': l.name + ' 비밀번호', onclick: e => e.target === box && box.close(), onclose: () => box.remove() }, el('form', { onsubmit: async e => {
    e.preventDefault(); if (!l.lock.d) { m.textContent = '미리보기예요. 저장한 뒤에 열 수 있어요.'; return; }
    ok.disabled = true; m.textContent = '확인하는 중...';
    try { const u = await unlock(l.lock, input.value); if (/^(https?|mailto):/i.test(u)) { m.textContent = '열렸어요! 이동하는 중...'; location.href = u; } }
    catch { m.textContent = '비밀번호가 달라요.'; input.select(); box.classList.remove('no'); void box.offsetWidth; box.classList.add('no'); }
    ok.disabled = false;
  } }, el('h2', {}, l.name, key(l)), el('p', { class: 'sub', text: '비밀번호를 입력해주세요' }), input, m, ok), el('button', { class: 'x', type: 'button', 'aria-label': '닫기', onclick: () => box.close() }));
  document.body.append(box); box.showModal(); input.focus();
}

/* ---------- 방명록 (Vercel 의 api/guestbook.js 가 저장) ---------- */
const GB_API = S.guestbookApi || 'api/guestbook';                     // zzun.world 는 파일만 보여주므로 Vercel 전체 주소를 써야 함
let GB = { state: 'wait', list: [], owner: false };
async function gb(data) {
  const h = {}; try { const t = localStorage.getItem('s2_token') || sessionStorage.getItem('s2_token'); if (t) h['x-admin-token'] = t; } catch {}
  if (data) h['Content-Type'] = 'text/plain';   // 내용은 JSON. 손님 글은 사전 요청(OPTIONS) 없이 바로 가도록
  let r, d; try { r = await fetch(GB_API, { method: data ? 'POST' : 'GET', headers: h, body: data && JSON.stringify(data), cache: 'no-store' }); d = await r.json(); } catch { throw new Error('방명록에 연결하지 못했어요. 잠시 뒤에 다시 해주세요.'); }
  if (!r.ok) throw new Error(d.message || '잠시 뒤에 다시 해주세요.'); return d;
}
/* 방문 기록: 탭마다 한 번. 관리자 미리보기와 주인은 빼고 */
try { if (window.top === window && !localStorage.getItem('s2_token') && !sessionStorage.getItem('s2_token') && !sessionStorage.s2v) { sessionStorage.s2v = 1; gb({ action: 'visit' }).catch(() => {}); } } catch {}
async function loadGB() { try { const d = await gb(); GB = { state: 'ok', list: d.entries, owner: d.owner }; } catch (e) { GB = { state: 'err', list: [], owner: false, msg: e.message }; } words(); if (page()[0] === 'guestbook') entries(); }
/* 버튼을 눌러 서버에 보내고, 실패하면 이유를 보여줌 */
const send = async (f, data, done) => { const b = f.querySelector('.btn'), m = f.querySelector('.msg'); b.disabled = true; m.textContent = '보내는 중...'; try { await gb(data); m.textContent = ''; done?.(); await loadGB(); } catch (e) { m.textContent = e.message; } b.disabled = false; };
const mini = (label, input, data) => el('form', { class: 'gbf', onsubmit: e => { e.preventDefault(); send(e.target, data(e.target)); } }, input, el('button', { class: 'btn', text: label }), el('p', { class: 'msg', role: 'alert' }));
const post = p => {
  const slot = el('div'), put = x => { slot.replaceChildren(...(slot.firstChild?.dataset.k === x.dataset.k ? [] : [x])); slot.querySelector('input,textarea,.btn')?.focus(); };
  const del = () => { const f = mini(GB.owner ? '정말 지우기' : '지우기', GB.owner ? null : el('input', { type: 'password', name: 'pw', required: '', placeholder: '글 쓸 때 적은 비밀번호', 'aria-label': '비밀번호', autocomplete: 'off' }), f => ({ action: 'delete', id: p.id, password: f.pw?.value })); f.dataset.k = 'd'; put(f); };
  const re = () => { const f = mini('답글 저장', el('textarea', { name: 'text', maxlength: 1000, 'aria-label': '답글', placeholder: '비우고 저장하면 답글이 지워져요' }, p.reply?.text || ''), f => ({ action: 'reply', id: p.id, text: f.text.value })); f.dataset.k = 'r'; put(f); };
  return el('article', { class: 'post', id: 'p-' + p.id }, el('h3', {}, el('b', { text: p.name }), p.secret ? el('span', {}, key({ lock: 1 }), ' 비밀글') : null, el('time', { text: day(new Date(p.date)).replaceAll('-', '.') })),
    el('div', { class: 'b' + (p.text == null ? ' lock' : ''), text: p.text ?? '주인만 볼 수 있는 비밀글이에요.' }),
    p.reply ? el('div', { class: 're' }, el('b', { text: '♥ 주인' }), el('div', { class: 'b', text: p.reply.text ?? '비밀 답글이에요.' })) : null,
    el('div', { class: 'tools' }, GB.owner ? el('button', { class: 'del', type: 'button', text: '답글', onclick: re }) : null, el('button', { class: 'del', type: 'button', text: '지우기', onclick: del })), slot);
};
const entries = () => { const box = $('#gb'); if (!box) return; const note = { wait: '방명록을 불러오는 중이에요...', err: GB.msg }[GB.state] || (GB.list.length ? '' : '아직 글이 없어요. 첫 번째로 흔적을 남겨주세요!');
  box.replaceChildren(...(note ? [el('p', { class: 'note', text: note })] : GB.list.map(post))); const id = page()[1]; if (id) document.getElementById('p-' + id)?.scrollIntoView({ block: 'center' }); };
const words = () => $('#recentg').replaceChildren(...(GB.list.length ? GB.list.slice(0, 3).map(x => el('li', {}, el('a', { href: path('guestbook'), onclick: go('guestbook', x.id), text: `${x.name}: ${x.text == null ? '비밀글' : x.text}` }))) : [el('li', {}, el('a', { href: path('guestbook'), onclick: go('guestbook'), text: '방명록 남기러 가기' }))]));

/* ---------- 메인 캐릭터를 누르면 사진이 바뀌고 말풍선이 나옴 (관리자의 캐릭터 탭. S.charTaps = [{ img, text, size }]) ---------- */
const TAPS = (S.charTaps || []).filter(t => t.img || (t.text || '').trim());
/* 구름 말풍선: 글 크기에 맞춰 둘레에 동그라미를 이어 붙이고, 아래에 작은 방울 두 개 */
function cloud(w, h, tail) {
  const c = [], line = (x0, y0, x1, y1, n) => { for (let k = 0; k < n; k++) c.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, c.length % 2 ? 13 : 16]); }, m = 18, nx = Math.max(2, Math.round((w - 2 * m) / 24)), ny = Math.max(1, Math.round((h - 2 * m) / 22));
  line(m, m, w - m, m, nx); line(w - m, m, w - m, h - m, ny); line(w - m, h - m, m, h - m, nx); line(m, h - m, m, m, ny); c.push([tail, h + 6, 5.5], [tail + 3, h + 17, 3]);
  const S = (t, a) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in a) e.setAttribute(k, a[k]); return e; }, g = S('svg', { width: w, height: h + 24, 'aria-hidden': 'true' });
  c.forEach(([cx, cy, r]) => g.append(S('circle', { cx, cy, r: r + 2, class: 'ln' }))); c.forEach(([cx, cy, r]) => g.append(S('circle', { cx, cy, r }))); g.append(S('rect', { x: m - 4, y: m - 4, width: w - 2 * m + 8, height: h - 2 * m + 8 })); return g;
}
let tapAt = -1, tapTimer, tapRun = 0;
let tapW = innerWidth; addEventListener('resize', () => { if (tapW !== innerWidth) { tapW = innerWidth; $('.say')?.remove(); } });
function touchable(paper) {
  if (!TAPS.length) return paper;
  clearTimeout(tapTimer); tapRun++; tapAt = -1;
  const i = paper.querySelector('.doll img'), main = i.src, stay = S.charBack === 'stay', cache = {};
  const load = src => cache[src] ??= new Promise((ok, no) => { const n = new Image(); if (LIVE && src.startsWith(LIVE)) n.crossOrigin = 'anonymous'; n.onload = () => ok(n); n.onerror = no; n.src = src; });
  i.addEventListener('load', () => TAPS.forEach(t => t.img && load(A(t.img)).catch(() => {})), { once: true });      // 누르자마자 바뀌게 미리 받아둠
  const seen = () => { const b = i.getBoundingClientRect(), k = Math.min(b.width / i.naturalWidth, b.height / i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k; return { x: b.left + (b.width - w) / 2, y: b.bottom - h, w, h }; };
  const hit = e => { if (!i.naturalWidth) return false; const b = seen(), x = (e.clientX - b.x) / b.w, y = (e.clientY - b.y) / b.h, o = outline(i); return o ? o.solid(x, y) : x >= 0 && x <= 1 && y >= 0 && y <= 1; };
  const hush = () => paper.querySelector('.say')?.remove();
  const say = text => { hush(); if (!text) return; const s = el('p', { class: 'say', role: 'status' }, el('span', { text })); paper.append(s);          // 머리 위에. 편지지 밖으로 나가지 않게
    const P = paper.getBoundingClientRect(), b = seen(), o = outline(i), head = o ? Math.max(0, o.findIndex(r => r[1] > 0)) : 0, cut = o?.slice(head, head + 12).filter(r => r[1] > 0), mid = b.x + b.w * (cut?.length ? cut.reduce((a, r) => a + r[0] + r[1], 0) / cut.length / 2 : .5) - P.left;
    const w = s.offsetWidth, x = Math.min(Math.max(mid - w / 2, 8), P.width - w - 8); s.style.left = x + 'px'; s.style.top = Math.max(6, b.y + b.h * head / 200 - P.top - s.offsetHeight - 24) + 'px'; s.prepend(cloud(w, s.offsetHeight, Math.min(Math.max(mid - x, 26), w - 26))); };
  const wear = async (src, size) => {
    if (src === main) { delete i.dataset.tap; i.style.cssText = ''; if (i.src !== main) i.src = main; return; }
    const n = await load(src).catch(() => null); if (!n) return;
    if (!i.dataset.tap) i.dataset.tall = i.offsetHeight / parseFloat(getComputedStyle(i).fontSize);                       // 처음 사진과 같은 키로
    return () => { i.dataset.tap = 1; i.style.cssText = `height:${i.dataset.tall}em;width:32em;max-width:none;max-height:none;position:relative;left:50%;translate:-50% 0;transform-origin:50% 100%;transform:scale(${+size || 1})`; i.src = src; return i.decode().catch(() => {}).then(() => { const P = paper.getBoundingClientRect(), b = seen(), k = i.offsetWidth ? i.getBoundingClientRect().width / i.offsetWidth / (+size || 1) : 1; i.style.left = `calc(50% + ${(Math.max(0, P.left - b.x) - Math.max(0, b.x + b.w - P.right)) / k / parseFloat(getComputedStyle(i).fontSize)}em)`; }); };   // 큰 사진도 편지지 안에
  };
  const react = async () => {
    const run = ++tapRun; clearTimeout(tapTimer); tapAt++;
    if (tapAt >= TAPS.length) { if (stay && TAPS.some(t => t.img)) { tapAt = -1; hush(); wear(main); return; } tapAt = 0; }                     // 그대로 두기일 때는 한 바퀴 돌면 처음 사진으로
    const t = TAPS[tapAt], put = await wear(t.img ? A(t.img) : main, t.size); if (run !== tapRun) return; await put?.(); if (run !== tapRun || !paper.isConnected) return;
    say((t.text || '').trim()); tapTimer = setTimeout(() => { hush(); if (!stay) wear(main); }, 4000);
  };
  i.tabIndex = 0; i.setAttribute('role', 'button'); i.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); react(); } };
  paper.addEventListener('click', e => { if (!e.detail || !hit(e)) return;                       // 키보드로 여는 링크(detail 0)는 그대로
    if (e.target.closest('a')) { e.preventDefault(); e.stopPropagation(); paper.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: e.clientX, clientY: e.clientY })); return; }   // 캐릭터에 가려진 링크는 안 열리게
    react(); }, true);
  paper.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') paper.classList.toggle('ondoll', hit(e)); });
  return paper;
}

const VIEW = {
  home: () => {                                                       // 캐릭터가 왼쪽일 때 아래 4줄은 글 시작을 비켜준다
    const n = Math.max(LINKS.length, 6), nar = i => i >= n - 4;
    return el('div', { class: 'letter' }, touchable(el('div', { class: 'paper', style: `--n:${n};--m:${LINKS.length};background-image:url("${lacePaper(theme, 260 + 100 * n)}")` },
      el('h1', { class: 'sr', text: S.siteName }),
      el('ol', { class: 'list' }, ...LINKS.map((l, i) => el('li', nar(i) ? { class: 'nar' } : {}, el('a', to(l), el('span', { class: 'n' }, el('b', { class: 'num', text: i + 1 + '.' })), el('span', { class: 't' }, l.name, key(l)), el('span', { class: 'd', text: l.desc }))))),
      el('div', { class: 'doll', ...pose(S.charPose) }, el('img', { ...(LIVE && doll().startsWith(LIVE) ? { crossorigin: 'anonymous' } : {}), src: doll(), alt: '내 캐릭터' }))))); },
  widget: () => VIEW.home(),                                          // 모바일 전용: 위젯 칸은 css 에서 보여줌
  profile: () => card('profile', '프로필', el('div', { class: 'pf' }, photo(), el('dl', {}, ...S.profile.map(({ label: k, value: v }) => el('div', {}, el('dt', {}, el('span', { text: k })), el('dd', { text: v })))))),
  guestbook: () => card('guest', '방명록',
    el('form', { class: 'write', onsubmit: e => { e.preventDefault(); const f = e.target, v = k => f.elements[k].value; send(f, { action: 'add', name: v('name'), password: v('password'), text: v('body'), secret: f.elements.secret.checked, website: v('website') }, () => { f.reset(); store.set('draft-guestbook', {}); }); } },
      el('div', { class: 'r' }, field('이름', el('input', { name: 'name', required: '', maxlength: 16, placeholder: '누구세요?' })), field('비밀번호', el('input', { type: 'password', name: 'password', required: '', placeholder: '지울 때 써요', minlength: 4, maxlength: 50, autocomplete: 'new-password' }))),
      field('남길 말', el('textarea', { name: 'body', required: '', maxlength: 500, placeholder: '안녕! 하고 인사해 주세요 ♡' })), el('input', { class: 'hp', name: 'website', tabindex: -1, autocomplete: 'off', 'aria-hidden': 'true' }),
      el('label', { class: 'sec' }, el('input', { type: 'checkbox', name: 'secret' }), '비밀글 (주인만 볼 수 있어요)'), el('button', { class: 'btn', text: '흔적 남기기' }), el('p', { class: 'msg', role: 'alert' })),
    el('div', { id: 'gb' })),
  favorite: () => card('favorite', '즐겨찾기', el('div', { class: 'fav laced' }, ...LINKS.map((l, i) => el('a', to(l), el('i', {}, img(`assets/icons/li-candy${'abcdefg'[i % 7]}.png`)), el('span', {}, el('b', {}, l.name, key(l)), l.desc ? el('span', { text: l.desc }) : null))))),
};

/* ---------- 링크 글씨는 항상 한 줄이고 말줄임표 없음: 길면 캐릭터 뒤로 들어감 (캐릭터가 왼쪽일 때만 글 시작을 비켜줌) ---------- */
const shape = {};                                                      // 캐릭터 그림에서 줄마다 왼쪽·오른쪽 끝 위치
function outline(i) {
  if (shape[i.src] !== undefined) return shape[i.src];
  try {
    const h = 200, w = Math.max(1, Math.round(h * i.naturalWidth / i.naturalHeight)), c = el('canvas', { width: w, height: h }), g = c.getContext('2d'); g.drawImage(i, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, rows = [];
    for (let y = 0; y < h; y++) { let l = w, r = -1; for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { if (x < l) l = x; r = x; } rows.push([l / w, (r + 1) / w]); }
    rows.solid = (x, y) => x >= 0 && x < 1 && y >= 0 && y < 1 && d[(Math.floor(y * h) * w + Math.floor(x * w)) * 4 + 3] > 40;   // 그 자리에 그림이 있는지
    return shape[i.src] = rows;
  } catch { return shape[i.src] = null; }
}
function fit() {
  const list = $('.list'), i = $('.doll img'); if (!list || i?.dataset.tap) return;   // 터치해서 잠깐 바뀐 동안에는 글씨 자리를 그대로 둠
  const left = root.dataset.side === 'left', cap = (a, v) => Math.min(v, a.clientWidth * .62) + 'px', rows = left && i?.naturalWidth ? outline(i) : null; let box;
  if (rows) { const b = i.getBoundingClientRect(), k = Math.min(b.width / i.naturalWidth, b.height / i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k; box = { x: b.left + (b.width - w) / 2, y: b.bottom - h, w, h }; }
  list.classList.toggle('free', !!rows);
  for (const a of list.querySelectorAll('a')) {
    a.style.padding = ''; const T = [...a.querySelectorAll('.t,.d')]; T.forEach(t => { t.style.fontSize = ''; t.classList.remove('cut'); });
    if (box) {
      const r = a.getBoundingClientRect(), hit = rows.filter((v, n) => { const y = box.y + (n + .5) / rows.length * box.h; return v[1] > 0 && y > r.top + r.height * .1 && y < r.bottom - r.height * .1; });
      if (hit.length) a.style.paddingLeft = cap(a, Math.max(parseFloat(getComputedStyle(a).paddingLeft), box.x + box.w * Math.max(...hit.map(v => v[1])) + 8 - r.left));
    }
    T.forEach(t => { const f = parseFloat(getComputedStyle(t).fontSize), min = Math.min(f, 11); if (t.scrollWidth > t.clientWidth) { t.style.fontSize = Math.max(min, Math.floor(f * t.clientWidth / t.scrollWidth * 10) / 10) + 'px'; t.classList.toggle('cut', t.scrollWidth > t.clientWidth); } });
  }
}
/* 휴대폰: 메뉴가 한 줄에 다 들어갈 때까지 글씨를 줄이고, 그래도 안 되면 아이콘을 뺌 */
function fitMenu() {
  const m = $('#menu'), over = () => m.scrollWidth > m.clientWidth || [...m.children].some(a => a.scrollWidth > a.clientWidth + 1); m.style.removeProperty('--mf'); m.classList.remove('tiny', 'wrap'); if (innerWidth > 560) return;
  for (const [tiny, min] of [[false, 10], [true, 7]]) { m.classList.toggle('tiny', tiny); for (let f = 13; f >= min; f -= .5) { m.style.setProperty('--mf', f + 'px'); if (!over()) return; } }
  m.classList.add('wrap'); m.style.setProperty('--mf', '11px');
}
let ft; const refit = () => { cancelAnimationFrame(ft); ft = requestAnimationFrame(() => { fit(); fitMenu(); }); };
addEventListener('resize', refit); addEventListener('load', refit); document.addEventListener('load', refit, true); document.fonts?.ready.then(refit);

/* ---------- 그리기 ---------- */
const known = p => MENU.some(m => m.id === p) ? p : 'home';
const path = p => ROOT && p !== 'home' && p !== 'widget' ? ROOT + p + '/' : ROOT;
const fromURL = () => { const q = new URLSearchParams(location.search).get('p'), h = location.hash.slice(1).split('-')[0]; return [known(q || history.state?.p || h || (ROOT && location.href.startsWith(ROOT) ? location.href.slice(ROOT.length).split(/[/?#]/)[0] : ''))]; };   // 예전 # 주소도 알아들음
let now = fromURL();
const page = () => now;
const go = (p, id) => e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault();
  p = known(p); if (ROOT && p !== now[0]) history.pushState({ p }, '', path(p));
  now = [p, id]; draw(); if (!id) { $('#main').focus({ preventScroll: true }); if (innerWidth < 1000 || scrollY > 300) $('#menu').scrollIntoView(); }
};
if (ROOT && (location.hash || location.search)) history.replaceState({ p: now[0] }, '', path(now[0]));
function draw() {
  const [p] = page();
  root.dataset.skin = theme; root.dataset.kind = THEMES[theme].kind; root.style.setProperty('--dot', `url("${laceNote(theme, 3, 3)}")`); root.dataset.side = S.characterSide || 'right'; root.dataset.page = p;
  $('#main').replaceChildren(VIEW[p]());
  const f = $('.write'), key = 'draft-' + p;                       // 쓰다 만 글 되살리기
  if (f) { for (const k of ['name', 'body']) f.elements[k].value = store.get(key, {})[k] || ''; f.oninput = () => store.set(key, { name: f.elements.name.value, body: f.elements.body.value }); }   // 비밀번호는 저장하지 않음
  document.querySelectorAll('[data-doll]').forEach(i => { i.src = S.characterFace ? A(S.characterFace) : doll();
    const c = S.characterFace && S.faceCrop; if (!cropOk(c)) return;
    const hold = el('span', { class: 'pic crop' }); i.replaceWith(hold); i.className = ''; i.removeAttribute('data-doll'); hold.append(cropped(i, c, true)); });
  document.querySelectorAll('#menu a').forEach(a => a.dataset.p === p ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#moodline').textContent = S.mood;
  if (p === 'guestbook') entries();
  fit(); fitMenu();
}
addEventListener('popstate', () => { if (ROOT) { now = fromURL(); draw(); } });
$('.logo').onclick = go('home');

document.title = S.tabTitle || `☆ ${S.siteName} ☆`;
if (S.favicon && ROOT) { let l = document.querySelector('link[rel=icon]'); l ??= document.head.appendChild(el('link', { rel: 'icon' })); l.href = A(S.favicon); }
/* 마우스 커서: 고른 크기로 줄여서 씀. 그림을 못 받으면 기본 커서 그대로 */
{ const base = 'assets/icons/cursor.png', size = +S.cursorSize || 32, mid = S.cursorSpot === 'center', css = (t, v) => document.head.append(el('style', { text: `${t}{cursor:${v}}` }));
  const set = (pic, sel, alt) => {
    if (S.cursorOn === 'off') return css(sel, alt); pic ||= base; if (pic === base && size === 32 && !mid) return;
    const i = new Image(); i.crossOrigin = 'anonymous';
    i.onload = () => { const k = size / Math.max(i.naturalWidth, i.naturalHeight), w = Math.max(1, Math.round(i.naturalWidth * k)), h = Math.max(1, Math.round(i.naturalHeight * k)), c = el('canvas', { width: w, height: h }), g = c.getContext('2d');
      g.imageSmoothingEnabled = k < 1; g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, w, h); try { css(sel, `url(${c.toDataURL()}) ${mid ? `${w >> 1} ${h >> 1}` : '2 2'},${alt}`); } catch {} };
    i.src = A(pic);
  };
  set(S.cursor, 'html', 'auto'); set(S.cursorLink || S.cursor, 'a,button', 'pointer'); }
 $('#foot').textContent = S.footer; $('#copy').textContent = S.copyright;
{ const pic = S.logo || (S.siteName === '쭌식이의 링크모아' ? `assets/themes/${theme}/logo.png` : '');   // 이름을 바꾸면 로고 그림 대신 글자로
  $('.logo').append(pic ? el('img', { src: A(pic), alt: S.siteName }) : el('b', { text: S.siteName, style: `--c:${[...S.siteName].length}` })); }
try { if (localStorage.getItem('s2_token')) $('.foot').append(el('p', {}, el('a', { href: 'zzun/', text: '관리자 페이지' }))); } catch {}
$('#menu').append(...MENU.map(m => el('a', { href: path(m.id), 'data-p': m.id, onclick: go(m.id) }, img(`assets/icons/${ICON[m.id]}.png`), m.label)));

{ const n = new Date(), y = n.getFullYear(), m = n.getMonth(), f = new Date(y, m, 1).getDay(), last = new Date(y, m + 1, 0).getDate();
  const tb = el('table', {}, el('caption', { text: `${y}.${pad(m + 1)}` }), el('tr', {}, ...'일월화수목금토'.split('').map(d => el('th', { text: d }))));
  for (let i = 1 - f; i <= last; i += 7) tb.append(el('tr', {}, ...Array.from({ length: 7 }, (_, k) => { const d = i + k, ok = d > 0 && d <= last; return el('td', { text: ok ? d : '', ...(d === n.getDate() ? { class: 'now' } : {}) }); })));
  $('#cal').append(tb); }

/* 놀러가기: 배너 그림(없으면 이름), 링크에서 고른 것, 맨 아래 내 배너와 가져갈 코드 */
{ const web = u => /^(https?|mailto):/i.test(u || ''), pic = b => b.img || (/^https:/i.test(b.src || '') ? b.src : ''), name = b => el('b', {}, b.name || '배너', key(b));
  const ban = b => { const p = pic(b), i = p && el('img', { src: A(p), alt: b.name || '배너', referrerpolicy: 'no-referrer' }), a = el(b.lock || web(b.url) ? 'a' : 'span', { class: 'bn' + (p ? ' bpic' : ''), ...(b.lock || web(b.url) ? to(b) : {}) }, i || name(b), i && key(b));
    if (i && !b.img) i.onerror = () => { a.classList.remove('bpic'); a.replaceChildren(name(b)); }; return a; };
  const box = $('#ban'); box.dataset.cols = S.bannerCols || '1'; box.append(...[...(S.banners || []), ...LINKS.filter(l => l.banner)].map(ban));
  if (S.myBanner) { const at = new URL(A(S.myBanner), document.baseURI).href, home = new URL(ROOT || '.', document.baseURI).href, safe = s => s.replace(/[&"<>]/g, c => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' })[c]), code = `<a href="${home}" target="_blank"><img src="${at}" alt="${safe(S.siteName)}"></a>`;
    box.append(el('div', { class: 'mine' }, el('p', { text: '내 배너' }), el('img', { src: A(S.myBanner), alt: S.siteName + ' 배너' }), el('button', { class: 'btn', type: 'button', text: '코드 복사', onclick: async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(code); b.textContent = '복사했어요!'; setTimeout(() => { b.textContent = '코드 복사'; }, 2000); } catch { prompt('이 코드를 복사해 주세요', code); } } }))); } }
$('#stk').append(...S.stickers.map(x => img(x)));
$('#blood').append(...['A', 'B', 'O', 'AB'].map(b => el('button', { class: 'btn', type: 'button', text: b + '형', onclick: () => { $('#fort').textContent = `${b}형: ` + S.fortunes[Math.floor(Math.random() * S.fortunes.length)]; } })));

/* ---------- 모바일: 위젯을 버튼으로 하나씩 보기 ---------- */
{ const W = WID.map(w => [w.id, w.tab || w.title]);
  for (const w of S.widgets) { const b = $('#w-' + w.id); if (!b) continue; w.show === false ? b.hidden = true : b.querySelector('h2').textContent = w.title; }
  const show = k => { for (const [w] of W) { $('#w-' + w).classList.toggle('on', w === k); $('#t-' + w).setAttribute('aria-pressed', w === k); } store.set('widget', k); };
  $('#wtabs').append(...W.map(([k, t]) => el('button', { class: 'btn', type: 'button', id: 't-' + k, text: t, onclick: () => show(k) })));
  const k = store.get('widget'); if (W.length) show(W.some(w => w[0] === k) ? k : W[0][0]); }

/* ---------- BGM ---------- */
{ const TUNES = { hop: ['폴짝폴짝 젤리', 38.4], dress: ['꾸미기 놀이', 30.96773], candy: ['별사탕 오르골', 33.48837] };   // [이름, 한 바퀴 길이(초)]  tools/bgm.py 로 만든 곡
  const id = TUNES[S.bgm.tune] ? S.bgm.tune : 'hop', [name, len] = TUNES[id], from = S.bgm.from || (S.bgm.src ? 'file' : 'tune'), own = from === 'file' && S.bgm.src, t = S.bgm.title, btn = $('#bgm');
  let yt = from === 'yt' ? ((S.bgm.yt || '').match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live|v)\/)([\w-]{11})(?![\w-])/) || [])[1] : '', tube, ready = false, want = false;    // want: 유튜브가 다 뜨기 전에 눌렀는지
  const lcd = auto => { const words = t && t !== '내장 멜로디' ? t : '♬ ' + auto; if ($('#bgmtitle').textContent === words) return; $('#bgmtitle').textContent = words; $('#bgmtitle').style.animationDuration = 5 + words.length * .2 + 's'; }; lcd(own || yt ? 'BGM' : name); let on = false, ac, node, audio;
  const show = (txt = on ? S.bgm.on || '♪ BGM ON' : S.bgm.off || '♪ BGM OFF') => { btn.textContent = txt; btn.setAttribute('aria-pressed', on); }; show();
  const start = async () => {                                          // 앞뒤로 이어지는 부분이 붙어 있어서 끊김 없이 반복됨
    const src = A(`assets/bgm/${id}.mp3`), raw = src.startsWith('data:') ? Uint8Array.from(atob(src.split(',')[1]), c => c.charCodeAt(0)).buffer : await fetch(src).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); });
    const n = ac.createBufferSource(), g = ac.createGain(); n.buffer = await ac.decodeAudioData(raw); n.loop = true; n.loopStart = .5; n.loopEnd = .5 + len; g.gain.value = .6; n.connect(g).connect(ac.destination); n.start(0, .5); return n;
  };
  const toggle = async () => {
    if (yt) { if (!ready) { want = !want; want ? show('♪ 불러오는 중') : show(); } else on ? tube.pauseVideo() : tube.playVideo(); return; }
    on = !on; show();
    try {
      if (own) { audio ??= Object.assign(new Audio(A(own)), { loop: true, volume: .7 }); on ? await audio.play() : audio.pause(); }
      else if (!on) await ac.suspend();
      else { ac ??= new AudioContext(); const p = ac.resume(); if (!node) { show('♪ 불러오는 중'); node = start(); } await p; await node; if (!on) await ac.suspend(); }
    } catch (e) { if (e?.name !== 'AbortError') { on = false; node = null; } }
    show();
  };
  const quiet = v => { try { if (v === undefined) return sessionStorage.s2_bgmoff === '1'; sessionStorage.s2_bgmoff = v ? '1' : ''; } catch {} };
  btn.onclick = () => { quiet(on || want); toggle(); };                         // 직접 끄면 이번 방문(탭) 동안만 자동으로 틀지 않음
  try { navigator.audioSession.type = 'playback'; } catch {}           // 아이폰 무음 모드에서도 음악처럼 나오게
  let draft; try { draft = parent !== window && parent.SITE_DRAFT; } catch {}
  const auto = S.bgm.auto && !draft && !quiet();
  if (yt) {                                                             // 유튜브 재생창은 안 보이게 두고 소리만. 못 트는 영상이면 내장 음악으로
    const f = el('iframe', { class: 'tube', title: '유튜브 배경음악', tabindex: -1, 'aria-hidden': 'true', allow: 'autoplay; encrypted-media', referrerpolicy: 'strict-origin-when-cross-origin', src: `https://www.youtube.com/embed/${yt}?enablejsapi=1&playsinline=1&rel=0&loop=1&playlist=${yt}` + (ROOT ? '&origin=' + encodeURIComponent(location.origin) : '') });
    const fail = () => { if (!yt) return; const go = on || want; yt = ''; on = want = false; f.remove(); lcd(name); show(); if (go) toggle(); };
    document.body.append(f);
    const old = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { old?.(); if (!yt) return;
      tube = new YT.Player(f, { events: {
        onReady: () => { ready = true; lcd(tube.getVideoData?.().title || 'BGM'); if (want || (auto && !quiet())) tube.playVideo(); if (want) { want = false; setTimeout(() => show(), 1500); } },
        onStateChange: e => { if (e.data === 1) { on = true; quiet(false); lcd(tube.getVideoData?.().title || 'BGM'); show(); } else if (e.data === 2) { if (on) quiet(true); on = false; show(); } else if (e.data === 0) { tube.seekTo(0); tube.playVideo(); } },
        onError: fail } }); };
    const s = el('script', { src: 'https://www.youtube.com/iframe_api', onerror: fail }); document.head.append(s);
  }
  if (auto) {               // 브라우저가 소리를 막으면 처음 누르는 순간 재생
    const EV = ['pointerup', 'touchend', 'click', 'keydown'], off = () => EV.forEach(v => removeEventListener(v, go, true));
    const go = e => { if (e && navigator.userActivation && !navigator.userActivation.isActive) return; off(); if (!on && !(e && btn.contains(e.target))) toggle(); };
    EV.forEach(v => addEventListener(v, go, true));
    if (!yt) try { ac = new AudioContext(); if (ac.state === 'running') go(); else ac.onstatechange = () => { ac.onstatechange = null; if (ac.state === 'running' && !on) go(); }; } catch {}
  } }

/* ---------- 하트/별 뿌리기 ---------- */
{ const pop = (x, y) => { if (calm.matches || S.clickOn === 'off') return; const i = el('img', { class: 'pop', alt: '', src: A(S.clickPic ? S.clickPic : Math.random() < .5 ? 'assets/stickers/my-clover.png' : 'assets/stickers/my-bow.png'), style: `left:${x - 12}px;top:${y - 12}px;--dx:${Math.random() * 80 - 40}px` }); document.body.append(i); setTimeout(() => i.remove(), 900); };
  addEventListener('click', e => { if (e.clientX || e.clientY) for (let k = 0; k < 5; k++) pop(e.clientX + k * 6 - 12, e.clientY); });
  let last = 0; addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && e.timeStamp - last > 220) { last = e.timeStamp; pop(e.clientX, e.clientY + 14); } }); }
draw(); words();
/* 레이스, 로고, 캐릭터 그림이 오면 한 번에 보여줌 (늦어도 1.5초 뒤) */
{ const css = (q, k) => { const e = $(q); return e ? [...getComputedStyle(e)[k].matchAll(/url\("([^"]+)"\)/g)].map(m => m[1]) : []; };
  const all = [...css('.site', 'borderImageSource'), ...css('.head', 'backgroundImage'), ...css('.menu', 'backgroundImage'), ...css('.list a', 'backgroundImage'), ...[...document.querySelectorAll('.logo img,.doll img')].map(i => i.src)];
  Promise.race([Promise.all(all.map(u => new Promise(ok => { const i = new Image(); i.onload = i.onerror = ok; i.src = u; }))), new Promise(ok => setTimeout(ok, 1500))]).then(() => root.classList.add('on')); }
if (MENU.some(m => m.id === 'guestbook') || WID.some(w => w.id === 'word')) loadGB();
})();
