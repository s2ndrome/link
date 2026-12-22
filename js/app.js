(() => {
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
const PAGES = [['home', 'HOME', 'home'], ['profile', 'PROFILE', 'profile'], ['diary', 'DIARY', 'diary'], ['gallery', 'GALLERY', 'gallery'], ['guestbook', 'GUESTBOOK', 'guest'], ['favorite', 'FAVORITE', 'favorite'], ['archive', 'ARCHIVE', 'archive']];
const names = S.pickThemes || Object.keys(S.themes);
const q = new URLSearchParams(location.search).get('theme'), asked = S.themes[q] ? q : names[q - 1];
let theme = asked || (S.showThemePicker && names.find(n => n === store.get('theme'))) || S.defaultTheme;
const doll = () => A(S.character || `assets/character/${theme}.png`);
const diary = () => [...store.get('diary', []), ...S.diary].sort((a, b) => b.date.localeCompare(a.date));
const guests = () => store.get('guest', []);

/* ---------- 편지지 목록 ---------- */
const TITLE_W = { candy: 480, cloud: 420, ice: 466, jewel: 428, lace: 394, laceblue: 466, lacepink: 466, purple: 562, star: 524, wedding: 406 };
const mark = i => S.themes[theme].kind === 'lace' ? img(`assets/themes/${theme}/tr${i % 7 + 1}.png`) : ({
  ice: () => el('b', { class: 'num', text: i + 1 + '.' }), purple: () => el('b', { class: 'num', text: i + 1 + '위' }), jewel: () => '',
  star: () => img('assets/icons/li-star.png', 40), lace: () => img('assets/icons/li-tulip.png', 38), candy: () => img(`assets/icons/li-candy${'abcdefg'[i % 7]}.png`, 68),
  cloud: () => img(i % 2 ? 'assets/icons/li-pillow.png' : 'assets/icons/li-heart.png', 36), wedding: () => img('assets/icons/li-daisy.png', 36),
}[theme])();
const card = (icon, title, ...c) => el('section', { class: 'card' }, el('div', { class: 'pad' }, el('h1', { class: 'ttl' }, img(`assets/icons/${icon}.png`), title, img(`assets/icons/${icon}.png`)), ...c));
const field = (label, input) => el('label', {}, label, input);
const post = (p, kind) => el('article', { class: 'post', id: 'p-' + p.id },
  el('h3', {}, p.title || p.name, el('span', { text: p.date }), p.mood ? el('span', { text: '기분: ' + p.mood }) : null),
  el('div', { class: 'b', text: p.body }),
  p.mine ? el('button', { class: 'del', type: 'button', text: '지우기', onclick: e => { if (e.target.dataset.sure) { store.set(kind, store.get(kind, []).filter(x => x.id !== p.id)); draw(); } else { e.target.dataset.sure = 1; e.target.textContent = '정말 지울까요? (한 번 더)'; } } }) : null);
const save = (kind, f) => {
  const o = Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, v.trim()]));
  if (Object.values(o).some(v => !v)) return;
  store.set(kind, [{ id: Date.now().toString(36), date: day(), mine: true, ...o }, ...store.get(kind, [])]); store.set('draft-' + page()[0], {}); draw();
};
const PETS = ['assets/stickers/my-dog.png', 'assets/gif/my-cat.gif'];   // 선반 1, 2번째 칸에서 자는 친구들
const VIEW = {
  home: () => { const lace = S.themes[theme].kind === 'lace'; return el('div', { class: 'letter' }, el('div', { class: 'paper' },
    el('h1', {}, img(`assets/themes/${theme}/title.png`, TITLE_W[theme], S.themes[theme].title)),
    el('ol', { class: 'list' }, ...S.links.map((l, i) => el('li', {}, el('a', { href: l.url, target: '_blank', rel: 'noopener' }, el('span', { class: 'n' }, mark(i)), el('span', { class: 't', text: l.name }), el('span', { class: 'd', text: l.desc })), lace && PETS[i] ? el('img', { class: 'pet', src: A(PETS[i]), alt: '' }) : null))),
    lace ? el('img', { class: 'rbn tint', src: A('assets/gif/my-ribbon.gif'), alt: '' }) : null, ...(lace ? ['c1', 'c2'].map(c => el('img', { class: 'clv tint ' + c, src: A('assets/stickers/my-clover.png'), alt: '' })) : []),
    el('div', { class: 'doll' }, el('img', { src: doll(), alt: '내 캐릭터' })))); },
  profile: () => card('profile', '프로필', el('div', { class: 'pf' }, el('img', { src: doll(), alt: '내 캐릭터' }), el('dl', {}, ...S.profile.map(([k, v]) => el('div', {}, el('dt', { text: k }), el('dd', { text: v })))))),
  diary: () => card('diary', '다이어리',
    el('form', { class: 'write', onsubmit: e => { e.preventDefault(); save('diary', e.target); } },
      el('div', { class: 'r' }, field('제목', el('input', { name: 'title', required: '', maxlength: 40 })), field('기분', el('select', { name: 'mood' }, ...['행복', '설렘', '우울', '짜증', '졸림', '심심'].map(m => el('option', { text: m }))))),
      field('내용', el('textarea', { name: 'body', required: '', maxlength: 2000 })), el('button', { class: 'btn', text: '일기 쓰기' })),
    ...diary().map(p => post(p, 'diary'))),
  gallery: () => card('gallery', '갤러리', el('p', { class: 'note', text: '사진을 누르면 크게 볼 수 있어요' }), el('div', { class: 'gal' }, ...S.gallery.map(g => el('button', { type: 'button', onclick: () => { $('#zoomimg').src = A(g.src); $('#zoomimg').alt = g.title; $('#zoomcap').textContent = g.title; $('#zoom').showModal(); } }, img(g.src, 0, ''), g.title)))),
  guestbook: () => card('guest', '방명록',
    el('form', { class: 'write', onsubmit: e => { e.preventDefault(); save('guest', e.target); } },
      field('이름', el('input', { name: 'name', required: '', maxlength: 16 })), field('남길 말', el('textarea', { name: 'body', required: '', maxlength: 500 })), el('button', { class: 'btn', text: '흔적 남기기' })),
    ...(guests().length ? guests().map(p => post(p, 'guest')) : [el('p', { class: 'note', text: '아직 글이 없어요. 첫 번째로 흔적을 남겨주세요!' })])),
  favorite: () => card('favorite', '즐겨찾기', el('div', { class: 'fav' }, ...S.links.map((l, i) => el('a', { href: l.url, target: '_blank', rel: 'noopener' }, img(`assets/icons/li-candy${'abcdefg'[i % 7]}.png`), el('span', {}, el('b', { text: l.name }), el('span', { text: l.desc })))))),
  archive: () => { const g = {}; diary().forEach(p => (g[p.date.slice(0, 7)] ??= []).push(p));
    return card('archive', '글 창고', el('div', { class: 'arc' }, ...Object.entries(g).flatMap(([m, ps]) => [el('h3', {}, el('i', { text: `${m.replace('-', '년 ')}월 (${ps.length})` })), ...ps.map(p => el('a', { href: '#diary-' + p.id, text: `${p.date.slice(5)}  ${p.title}` }))]))); },
};

/* ---------- 그리기 ---------- */
const page = () => { const [p, id] = location.hash.slice(1).split('-'); return [VIEW[p] ? p : 'home', id]; };
function draw() {
  const [p, id] = page(), t = S.themes[theme];
  root.dataset.skin = theme; root.dataset.kind = t.kind || ''; root.dataset.side = S.characterSide || t.side;
  $('#main').replaceChildren(VIEW[p]());
  const f = $('.write'), key = 'draft-' + p;                       // 쓰다 만 글 되살리기
  if (f) { for (const [k, v] of Object.entries(store.get(key, {}))) if (f.elements[k]) f.elements[k].value = v; f.oninput = () => store.set(key, Object.fromEntries(new FormData(f))); }
  $('#logo').src = A(`assets/themes/${theme}/logo.png`);
  document.querySelectorAll('[data-doll]').forEach(i => i.src = S.characterFace ? A(S.characterFace) : doll());
  document.querySelectorAll('#menu a').forEach(a => a.hash === '#' + p ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.querySelectorAll('#picker button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === theme));
  const d = diary(); $('#moodline').textContent = d[0] ? `오늘은 ${d[0].mood} 모드` : '';
  $('#recent').replaceChildren(...d.slice(0, 4).map((x, i) => el('li', {}, el('a', { href: '#diary-' + x.id }, x.title + ' ', i ? null : el('img', { class: 'gif', src: A('assets/gif/new.gif'), alt: 'NEW', width: 40 })))));
  $('#recentg').replaceChildren(...(guests().length ? guests().slice(0, 4).map(x => el('li', {}, el('a', { href: '#guestbook-' + x.id, text: `${x.name}: ${x.body.slice(0, 18)}` }))) : [el('li', {}, el('a', { href: '#guestbook', text: '방명록 남기러 가기' }))]));
  if (id) document.getElementById('p-' + id)?.scrollIntoView({ block: 'center' });
}
addEventListener('hashchange', () => { draw(); if (!page()[1]) { $('#main').focus({ preventScroll: true }); if (innerWidth < 1000 || scrollY > 300) $('#menu').scrollIntoView(); } });

$('#menu').append(...PAGES.map(([h, t, i]) => el('a', { href: '#' + h }, img(`assets/icons/${i}.png`), t)));
if (S.showThemePicker) $('#picker').append(el('b', { text: '시안 고르기' }), ...names.map((n, i) => el('button', { type: 'button', 'data-t': n, text: `${i + 1}. ${S.themes[n].label}`, onclick: () => { theme = n; store.set('theme', n); draw(); } })));
else $('#picker').remove();

{ const n = new Date(), y = n.getFullYear(), m = n.getMonth(), f = new Date(y, m, 1).getDay(), last = new Date(y, m + 1, 0).getDate();
  const tb = el('table', {}, el('caption', { text: `${y}.${pad(m + 1)}` }), el('tr', {}, ...'일월화수목금토'.split('').map(d => el('th', { text: d }))));
  for (let i = 1 - f; i <= last; i += 7) tb.append(el('tr', {}, ...Array.from({ length: 7 }, (_, k) => { const d = i + k, ok = d > 0 && d <= last; return el('td', { text: ok ? d : '', ...(d === n.getDate() ? { class: 'now' } : {}) }); })));
  $('#cal').append(tb); }

$('#ban').append(...S.links.slice(0, 4).map(l => el('a', { href: l.url, target: '_blank', rel: 'noopener' }, el('b', { text: l.name }))));
$('#blood').append(...['A', 'B', 'O', 'AB'].map(b => el('button', { class: 'btn', type: 'button', text: b + '형', onclick: () => { $('#fort').textContent = `${b}형: ` + S.fortunes[Math.floor(Math.random() * S.fortunes.length)]; } })));

/* ---------- 모바일: 위젯을 버튼으로 하나씩 보기 ---------- */
{ const W = [['mood', '기분'], ['bgm', 'BGM'], ['cal', '달력'], ['ban', '놀러가기'], ['new', '새 글'], ['word', '한마디'], ['luck', '운세'], ['stk', '스티커']];
  const show = k => { for (const [w] of W) { $('#w-' + w).classList.toggle('on', w === k); $('#t-' + w).setAttribute('aria-pressed', w === k); } store.set('widget', k); };
  $('#wtabs').append(...W.map(([k, t]) => el('button', { class: 'btn', type: 'button', id: 't-' + k, text: t, onclick: () => show(k) })));
  const k = store.get('widget'); show(W.some(w => w[0] === k) ? k : 'mood'); }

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
{ const pop = (x, y) => { if (calm.matches) return; const i = el('img', { class: 'pop', alt: '', src: A(S.themes[theme].kind === 'lace' ? (Math.random() < .5 ? 'assets/stickers/my-clover.png' : 'assets/stickers/my-bow.png') : Math.random() < .5 ? 'assets/icons/li-pillow.png' : 'assets/icons/li-star.png'), style: `left:${x - 12}px;top:${y - 12}px;--dx:${Math.random() * 80 - 40}px` }); document.body.append(i); setTimeout(() => i.remove(), 900); };
  addEventListener('click', e => { if (e.clientX || e.clientY) for (let k = 0; k < 5; k++) pop(e.clientX + k * 6 - 12, e.clientY); });
  let last = 0; addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && e.timeStamp - last > 220) { last = e.timeStamp; pop(e.clientX, e.clientY + 14); } }); }
draw();
})();
