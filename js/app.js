(() => {
// 관리자 페이지의 미리보기 안에서는 저장 전 내용을 보여줌
try { if (parent !== window && parent.SITE_DRAFT) { window.SITE = parent.SITE_DRAFT; window.ASSETS = { ...window.ASSETS, ...parent.DRAFT_FILES }; } } catch {}
const S = window.SITE, $ = s => document.querySelector(s), root = document.documentElement;
const A = p => (window.ASSETS && window.ASSETS[p]) || p;           // 한 파일짜리 프리뷰에서는 내장 이미지 사용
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
const guests = () => store.get('guest', []);

const card = (icon, title, ...c) => el('section', { class: 'card' }, el('div', { class: 'pad' }, el('h1', { class: 'ttl' }, img(`assets/icons/${icon}.png`), title, img(`assets/icons/${icon}.png`)), ...c));
const field = (label, input) => el('label', {}, label, input);
const post = (p, kind) => el('article', { class: 'post', id: 'p-' + p.id },
  el('h3', {}, p.name, el('span', { text: p.date })),
  el('div', { class: 'b', text: p.body }),
  p.mine ? el('button', { class: 'del', type: 'button', text: '지우기', onclick: e => { if (e.target.dataset.sure) { store.set(kind, store.get(kind, []).filter(x => x.id !== p.id)); draw(); } else { e.target.dataset.sure = 1; e.target.textContent = '정말 지울까요? (한 번 더)'; } } }) : null);
const save = (kind, f) => {
  const o = Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, v.trim()]));
  if (Object.values(o).some(v => !v)) return;
  store.set(kind, [{ id: Date.now().toString(36), date: day(), mine: true, ...o }, ...store.get(kind, [])]); store.set('draft-' + page()[0], {}); draw();
};
const VIEW = {
  home: () => {                                                       // 캐릭터와 겹치는 아래 4줄은 글을 짧게 감싼다
    const n = Math.max(LINKS.length, 6), nar = i => i >= n - 4;
    return el('div', { class: 'letter' }, el('div', { class: 'paper', style: `--n:${n};--m:${LINKS.length};background-image:url("${lacePaper(theme, 260 + 100 * n)}")` },
      el('h1', { class: 'sr', text: S.siteName }),
      el('ol', { class: 'list' }, ...LINKS.map((l, i) => el('li', nar(i) ? { class: 'nar' } : {}, el('a', { href: l.url, target: '_blank', rel: 'noopener' }, el('span', { class: 'n' }, el('b', { class: 'num', text: i + 1 + '.' })), el('span', { class: 't', text: l.name }), el('span', { class: 'd', text: l.desc }))))),
      el('div', { class: 'doll' }, el('img', { src: doll(), alt: '내 캐릭터' })))); },
  widget: () => VIEW.home(),                                          // 모바일 전용: 위젯 칸은 css 에서 보여줌
  profile: () => card('profile', '프로필', el('div', { class: 'pf' }, el('img', { src: doll(), alt: '내 캐릭터' }), el('dl', {}, ...S.profile.map(({ label: k, value: v }) => el('div', {}, el('dt', { text: k }), el('dd', { text: v })))))),
  guestbook: () => card('guest', '방명록',
    el('form', { class: 'write', onsubmit: e => { e.preventDefault(); save('guest', e.target); } },
      field('이름', el('input', { name: 'name', required: '', maxlength: 16 })), field('남길 말', el('textarea', { name: 'body', required: '', maxlength: 500 })), el('button', { class: 'btn', text: '흔적 남기기' })),
    ...(guests().length ? guests().map(p => post(p, 'guest')) : [el('p', { class: 'note', text: '아직 글이 없어요. 첫 번째로 흔적을 남겨주세요!' })])),
  favorite: () => card('favorite', '즐겨찾기', el('div', { class: 'fav' }, ...LINKS.map((l, i) => el('a', { href: l.url, target: '_blank', rel: 'noopener' }, img(`assets/icons/li-candy${'abcdefg'[i % 7]}.png`), el('span', {}, el('b', { text: l.name }), el('span', { text: l.desc })))))),
};

/* ---------- 그리기 ---------- */
const page = () => { const [p, id] = location.hash.slice(1).split('-'); return [MENU.some(m => m.id === p) ? p : 'home', id]; };
function draw() {
  const [p, id] = page();
  root.dataset.skin = theme; root.dataset.kind = THEMES[theme].kind; root.dataset.side = S.characterSide || 'right'; root.dataset.page = p;
  $('#main').replaceChildren(VIEW[p]());
  const f = $('.write'), key = 'draft-' + p;                       // 쓰다 만 글 되살리기
  if (f) { for (const [k, v] of Object.entries(store.get(key, {}))) if (f.elements[k]) f.elements[k].value = v; f.oninput = () => store.set(key, Object.fromEntries(new FormData(f))); }
  document.querySelectorAll('[data-doll]').forEach(i => i.src = S.characterFace ? A(S.characterFace) : doll());
  document.querySelectorAll('#menu a').forEach(a => a.hash === '#' + p ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#moodline').textContent = S.mood;
  $('#recentg').replaceChildren(...(guests().length ? guests().slice(0, 4).map(x => el('li', {}, el('a', { href: '#guestbook-' + x.id, text: `${x.name}: ${x.body.slice(0, 18)}` }))) : [el('li', {}, el('a', { href: '#guestbook', text: '방명록 남기러 가기' }))]));
  if (id) document.getElementById('p-' + id)?.scrollIntoView({ block: 'center' });
}
addEventListener('hashchange', () => { draw(); if (!page()[1]) { $('#main').focus({ preventScroll: true }); if (innerWidth < 1000 || scrollY > 300) $('#menu').scrollIntoView(); } });

document.title = `☆ ${S.siteName} ☆`; $('#foot').textContent = S.footer; $('#copy').textContent = S.copyright;
{ const pic = S.logo || (S.siteName === '쭌식이의 링크모아' ? `assets/themes/${theme}/logo.png` : '');   // 이름을 바꾸면 로고 그림 대신 글자로
  $('.logo').append(pic ? el('img', { src: A(pic), alt: S.siteName }) : el('b', { text: S.siteName, style: `--c:${[...S.siteName].length}` })); }
try { if (localStorage.getItem('s2_token')) $('.foot').append(el('p', {}, el('a', { href: 'admin/', text: '관리자 페이지' }))); } catch {}
$('#menu').append(...MENU.map(m => el('a', { href: '#' + m.id }, img(`assets/icons/${ICON[m.id]}.png`), m.label)));

{ const n = new Date(), y = n.getFullYear(), m = n.getMonth(), f = new Date(y, m, 1).getDay(), last = new Date(y, m + 1, 0).getDate();
  const tb = el('table', {}, el('caption', { text: `${y}.${pad(m + 1)}` }), el('tr', {}, ...'일월화수목금토'.split('').map(d => el('th', { text: d }))));
  for (let i = 1 - f; i <= last; i += 7) tb.append(el('tr', {}, ...Array.from({ length: 7 }, (_, k) => { const d = i + k, ok = d > 0 && d <= last; return el('td', { text: ok ? d : '', ...(d === n.getDate() ? { class: 'now' } : {}) }); })));
  $('#cal').append(tb); }

$('#ban').append(...LINKS.filter(l => l.banner).map(l => el('a', { href: l.url, target: '_blank', rel: 'noopener' }, el('b', { text: l.name }))));
$('#stk').append(...S.stickers.map(x => img(x)));
$('#blood').append(...['A', 'B', 'O', 'AB'].map(b => el('button', { class: 'btn', type: 'button', text: b + '형', onclick: () => { $('#fort').textContent = `${b}형: ` + S.fortunes[Math.floor(Math.random() * S.fortunes.length)]; } })));

/* ---------- 모바일: 위젯을 버튼으로 하나씩 보기 ---------- */
{ const W = WID.map(w => [w.id, w.tab || w.title]);
  for (const w of S.widgets) { const b = $('#w-' + w.id); if (!b) continue; w.show === false ? b.hidden = true : b.querySelector('h2').textContent = w.title; }
  const show = k => { for (const [w] of W) { $('#w-' + w).classList.toggle('on', w === k); $('#t-' + w).setAttribute('aria-pressed', w === k); } store.set('widget', k); };
  $('#wtabs').append(...W.map(([k, t]) => el('button', { class: 'btn', type: 'button', id: 't-' + k, text: t, onclick: () => show(k) })));
  const k = store.get('widget'); if (W.length) show(W.some(w => w[0] === k) ? k : W[0][0]); }

/* ---------- 방문자 카운터 (이 브라우저 기준. 실제 집계는 서버 연결 필요) ---------- */
{ const v = store.get('visit', { day: '', today: 0, total: 0 });
  let seen; try { seen = sessionStorage.s2; sessionStorage.s2 = 1; } catch {}
  if (v.day !== day()) { v.day = day(); v.today = 0; }
  if (!seen || !v.today) { v.today++; v.total++; }
  store.set('visit', v); $('#today').textContent = v.today; $('#total').textContent = String(v.total).padStart(5, '0'); }

/* ---------- BGM ---------- */
{ $('#bgmtitle').textContent = '♬ ' + S.bgm.title; let on = false, ac, timer, step = 0, audio;
  const M = [76, 0, 79, 84, 83, 0, 79, 0, 81, 0, 84, 81, 79, 0, 0, 0, 77, 0, 81, 84, 83, 0, 79, 76, 74, 0, 76, 77, 76, 0, 0, 0], B = [48, 55, 45, 52, 41, 48, 43, 47];
  const beep = (n, len, vol, type) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.value = 440 * 2 ** ((n - 69) / 12); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); };
  $('#bgm').onclick = async () => {
    on = !on;
    if (S.bgm.src) { audio ??= Object.assign(new Audio(A(S.bgm.src)), { loop: true }); try { on ? await audio.play() : audio.pause(); } catch { on = false; } }
    else if (on) { ac ??= new AudioContext(); ac.resume(); timer = setInterval(() => { const n = M[step % 32]; if (n) beep(n, .35, .05, 'square'); if (step % 4 === 0) beep(B[(step >> 2) % 8], .6, .09, 'triangle'); step++; }, 190); }
    else clearInterval(timer);
    $('#bgm').textContent = on ? '♪ BGM ON' : '♪ BGM OFF'; $('#bgm').setAttribute('aria-pressed', on);
  }; }

/* ---------- 하트/별 뿌리기 ---------- */
{ const pop = (x, y) => { if (calm.matches) return; const i = el('img', { class: 'pop', alt: '', src: A(Math.random() < .5 ? 'assets/stickers/my-clover.png' : 'assets/stickers/my-bow.png'), style: `left:${x - 12}px;top:${y - 12}px;--dx:${Math.random() * 80 - 40}px` }); document.body.append(i); setTimeout(() => i.remove(), 900); };
  addEventListener('click', e => { if (e.clientX || e.clientY) for (let k = 0; k < 5; k++) pop(e.clientX + k * 6 - 12, e.clientY); });
  let last = 0; addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && e.timeStamp - last > 220) { last = e.timeStamp; pop(e.clientX, e.clientY + 14); } }); }
draw();
})();
