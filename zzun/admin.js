(() => {
const $ = s => document.querySelector(s), G = window.SITE.github, GH = 'https://api.github.com', CFG = 'js/config.js', UP = 'assets/upload/';
const el = (t, p = {}, ...c) => {
  const e = document.createElement(t);
  for (const [k, v] of Object.entries(p)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k === 'text' ? e.textContent = v : v === true ? e.setAttribute(k, '') : v !== false && e.setAttribute(k, v);
  e.append(...c.filter(x => x != null)); return e;
};
let owner = '', token = '', branch = '', baseSha = '', saved = '', D, tab = 'links', files = {}, busy = false, uid = 0;   // files: 아직 안 올린 파일 { 경로: {blob, url} }
const str = () => JSON.stringify(D), dirty = () => D && str() !== saved;

/* ---------- GitHub ---------- */
const WHY = { 401: '토큰이 맞지 않거나 만료됐어요. 새 토큰을 넣어주세요.', 403: '이 토큰에는 저장 권한이 없어요. Contents를 Read and write로 바꿔주세요.', 404: '저장소를 찾지 못했어요. 토큰에서 이 저장소를 선택했는지 확인해 주세요.' };
async function api(path, method = 'GET', body, root = `${GH}/repos/${owner}/${G.repo}`) {
  let r; try { r = await fetch(root + path, { method, cache: 'no-store', headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' }, body: body && JSON.stringify(body) }); }
  catch { throw new Error('GitHub에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(WHY[r.status] || `GitHub 오류 (${r.status}) ${d.message || ''}`), { status: r.status });
  return d;
}
const b64 = async blob => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const text = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
const parse = t => JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
const print = d => '/* 홈페이지 내용. 관리자 페이지(/zzun/)에서 저장하면 이 파일이 새로 써집니다. */\nwindow.SITE = ' + JSON.stringify(d, null, 2) + ';\n';
const read = path => api(`/contents/${path}?ref=${encodeURIComponent(branch)}`);
const FIRST = { tabTitle: '', favicon: 'assets/icons/favicon.png', cursorOn: 'on', cursor: 'assets/icons/cursor.png', cursorLink: '', cursorSize: '32', cursorSpot: 'corner', clickOn: 'on', clickPic: '', banners: [], bannerCols: '1', myBanner: '', profilePic: '', charTaps: [], charBack: 'auto' };
async function load() {
  owner = (await api('/user', 'GET', undefined, GH)).login;   // 저장소 주인 = 토큰 주인 (공개 파일에 아이디를 안 적으려고)
  const info = await api(''); if (info.permissions && !info.permissions.push) throw new Error(WHY[403]);
  branch = G.branch || info.default_branch;
  const f = await read(CFG); baseSha = f.sha; D = parse(text(f.content)); for (const [k, v] of Object.entries(FIRST)) D[k] ??= structuredClone(v); D.bgm.from ??= D.bgm.src ? 'file' : 'tune'; saved = str(); files = {};
}
const uploads = d => new Set(JSON.stringify(d).match(/assets\/upload\/[^"]+/g) || []);

/* ---------- 비밀번호 링크: 주소를 비밀번호로 암호화 (푸는 쪽은 js/app.js) ----------
   고치는 동안에만 l.secret, l.url, l.pw 가 있고, 저장되는 파일에는 l.lock 만 들어감 */
const b6 = u => btoa(String.fromCharCode(...u)), un6 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
const aes = async (pw, salt, n, use) => crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: n }, await crypto.subtle.importKey('raw', new TextEncoder().encode(pw.trim().normalize('NFC')), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, [use]);
async function seal(u, pw) { const s = crypto.getRandomValues(new Uint8Array(16)), i = crypto.getRandomValues(new Uint8Array(12)), n = 600000; return { s: b6(s), i: b6(i), n, d: b6(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: i }, await aes(pw, s, n, 'encrypt'), new TextEncoder().encode(u)))) }; }
const open = async (k, pw) => new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un6(k.i) }, await aes(pw, un6(k.s), k.n, 'decrypt'), un6(k.d)));
const PW = 6, pwOk = l => l.lock || !l.secret || (l.pw || '').trim().length >= PW;
const publicLink = (l, lock) => ({ name: l.name, desc: l.desc, url: lock ? '' : l.url, show: l.show, banner: l.banner, ...(l.img && { img: l.img }), ...(lock && { lock }) });
const sealed = async d => { const o = JSON.parse(JSON.stringify(d)); o.links = await Promise.all(o.links.map(async l => publicLink(l, l.lock || (l.secret ? await seal(l.url, l.pw) : null)))); return o; };

/* 저장한 내용이 실제 주소에 나올 때까지 지켜봄 */
let turn = 0;
async function appear(out) {
  const my = ++turn, end = Date.now() + 150000; msg('저장했어요! 홈페이지에 올리는 중이에요... (보통 1분 안쪽)', 'done');
  while (live() && Date.now() < end) {
    await new Promise(r => setTimeout(r, 6000)); if (my !== turn || busy || dirty()) return;
    try { const r = await fetch(live() + '/js/config.js', { cache: 'no-store' }); if (r.ok && await r.text() === out) { if (my === turn && !dirty()) msg('홈페이지에 나왔어요! 열어둔 화면은 새로고침하면 보여요.', 'done'); return; } } catch {}
  }
  if (my === turn && !dirty()) msg('저장했어요! 잠시 뒤 홈페이지를 새로고침해 보세요.', 'done');
}

/* ---------- 저장: 바뀐 것 전부를 커밋 1개로 ---------- */
const url = v => { v = v.trim(); if (!v) return ''; if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = 'https://' + v; try { const u = new URL(v); return /^(https?|mailto):$/.test(u.protocol) ? v : ''; } catch { return ''; } };
async function save() {
  const bad = D.links.findIndex(l => !l.name.trim() || (!l.lock && !url(l.url)) || !pwOk(l));
  if (bad >= 0) { tab = 'links'; draw(); msg(pwOk(D.links[bad]) ? `${bad + 1}번 링크의 이름과 주소를 확인해 주세요. 주소는 https:// 로 시작해야 해요.` : `${bad + 1}번 링크의 비밀번호를 ${PW}글자 이상으로 적어주세요.`, 'error'); $(`#c${bad}`)?.scrollIntoView({ block: 'center' }); return; }
  const bb = D.banners.findIndex(b => (!b.img && !(b.src || '').trim() && !b.name.trim()) || (b.url.trim() && !url(b.url)) || (!b.img && (b.src || '').trim() && !url(b.src).startsWith('https:')));
  if (bb >= 0) { tab = 'ban'; draw(); msg(`${bb + 1}번 배너를 확인해 주세요. 그림이나 이름이 있어야 하고, 주소는 https:// 로 시작해야 해요.`, 'error'); $(`#b${bb}`)?.scrollIntoView({ block: 'center' }); return; }
  if (!D.siteName.trim()) { tab = 'base'; draw(); msg('홈페이지 이름을 적어주세요.', 'error'); return; }
  if ((D.guestbookApi || '').trim()) {
    const a = url(D.guestbookApi); if (!a.startsWith('https://')) { tab = 'base'; draw(); msg('방명록 서버 주소를 확인해 주세요. https:// 로 시작하는 Vercel 주소예요.', 'error'); return; }
    D.guestbookApi = new URL('/api/guestbook', a).href;                  // 주소 앞부분만 넣어도 되게
  } else D.guestbookApi = '';
  D.links.forEach(l => { l.name = l.name.trim(); if (!l.lock) l.url = url(l.url); });
  D.banners = D.banners.map(b => ({ name: b.name.trim(), url: url(b.url), ...(b.img ? { img: b.img } : (b.src || '').trim() ? { src: url(b.src) } : {}) }));
  busy = true; bar(); msg('저장하는 중이에요...');
  try {
    const head = (await api(`/git/ref/heads/${branch}`)).object.sha, now = await read(CFG);
    if (now.sha !== baseSha) throw new Error('다른 곳에서 먼저 저장된 내용이 있어요. 덮어쓰지 않으려고 멈췄어요.\n고친 내용을 따로 적어두고 새로고침한 뒤 다시 저장해 주세요.');
    const used = uploads(D), tree = [], old = parse(text(now.content)), put = async (path, content, encoding) => tree.push({ path, mode: '100644', type: 'blob', sha: (await api('/git/blobs', 'POST', { content, encoding })).sha });
    for (const [p, f] of Object.entries(files)) if (used.has(p) && !f.done) await put(p, await b64(f.blob), 'base64');
    for (const p of uploads(old)) if (!used.has(p)) tree.push({ path: p, mode: '100644', type: 'blob', sha: null });   // 안 쓰게 된 파일 정리
    const name = d => d.tabTitle || `☆ ${d.siteName} ☆`;
    if (name(old) !== name(D)) {                                  // 공유할 때 보이는 제목
      const h = text((await read('index.html')).content), safe = name(D).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
      await put('index.html', h.replace(/<title>.*?<\/title>/, () => `<title>${safe}</title>`), 'utf-8');
    }
    const safeD = await sealed(D), out = print(safeD); await put(CFG, out, 'utf-8'); const mine = tree.at(-1).sha;
    const base = (await api(`/git/commits/${head}`)).tree.sha, t = await api('/git/trees', 'POST', { base_tree: base, tree }), c = await api('/git/commits', 'POST', { message: '관리자 페이지에서 수정', tree: t.sha, parents: [head] });
    try { await api(`/git/refs/heads/${branch}`, 'PATCH', { sha: c.sha, force: false }); } catch (e) { throw e.status === 422 || e.status === 409 ? new Error('방금 다른 곳에서 저장됐어요. 저장을 한 번 더 눌러주세요.') : e; }
    baseSha = mine; D = safeD; saved = str(); for (const p in files) if (used.has(p)) files[p].done = true;
    appear(out);
  } catch (e) { msg(e.message, 'error'); }
  busy = false; bar(); draw();
}

/* ---------- 화면 조각 ---------- */
let mt; const msg = (t, k = '') => { $('#status').textContent = t; $('#status').className = 'status ' + k; };
const bar = () => { $('#save').disabled = busy || !dirty(); $('#undo').disabled = busy || !dirty(); };
const touch = () => { bar(); if (!busy) msg(dirty() ? '저장 안 한 내용이 있어요' : ''); clearTimeout(mt); mt = setTimeout(preview, 500); };
const input = (o, k, label, p = {}) => { const id = 'f' + ++uid, { small, ...a } = p;
  return el('div', {}, el('label', { for: id }, label, small ? el('small', { text: small }) : null), el('input', { id, type: 'text', value: o[k] ?? '', ...a, oninput: e => { o[k] = e.target.value; touch(); } })); };
const check = (o, k, label) => el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: o[k] !== false && !!(o[k] ?? true), onchange: e => { o[k] = e.target.checked; draw(); touch(); } }), label);
const pick = (o, k, label, opts) => { const id = 'f' + ++uid; return el('div', {}, el('label', { for: id, text: label }), el('select', { id, onchange: e => { o[k] = e.target.value; if (/On$|Side$|^from$/.test(k)) draw(); touch(); } }, ...opts.map(([v, t]) => el('option', { value: v, text: t, selected: o[k] === v })))); };
const acts = (arr, i, name) => { const mv = d => () => { arr.splice(i + d, 0, arr.splice(i, 1)[0]); draw(); touch(); };
  return el('div', { class: 'acts' }, name == null ? null : el('b', { text: name }), el('button', { class: 'sub sm', type: 'button', text: '↑', 'aria-label': '위로', disabled: !i, onclick: mv(-1) }), el('button', { class: 'sub sm', type: 'button', text: '↓', 'aria-label': '아래로', disabled: i === arr.length - 1, onclick: mv(1) }),
    el('button', { class: 'del sm', type: 'button', text: '삭제', onclick: e => { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = '정말 삭제'; return; } arr.splice(i, 1); draw(); touch(); } })); };
const plus = (arr, make, label) => el('button', { class: 'sub', type: 'button', text: '+ ' + label, onclick: () => { arr.push(make()); draw(); touch(); const c = $('#panel').querySelectorAll('.card'); const f = c[c.length - 1]?.querySelector('input[type=text]'); f?.focus(); f?.scrollIntoView({ block: 'center' }); } });
const live = () => { try { return new URL(D.guestbookApi).origin; } catch { return ''; } };
const src = p => /^https?:/.test(p) ? p : files[p]?.url || (live() && p.startsWith(UP) ? live() + '/' : '../') + p;
const drops = (box, take) => { box.take = take; box.classList.add('drop'); box.ondragover = e => { e.preventDefault(); box.classList.add('over'); }; box.ondragleave = () => box.classList.remove('over'); box.ondrop = e => { e.preventDefault(); box.classList.remove('over'); take([...e.dataTransfer.files]); }; return box; };

/* 사진은 webp 로 줄이고(위치 정보 등도 지워짐) 움짤은 그대로 */
async function addImage(file, kind, max) {
  if (!/^image\/(png|jpe?g|webp|gif|avif|bmp)$/.test(file.type)) throw new Error('PNG, JPG, WEBP, GIF 그림만 넣을 수 있어요.');
  const flat = kind === 'icon' || kind === 'cursor'; let blob = file, ext = 'gif';   // 파비콘과 커서는 PNG 로
  if (file.type === 'image/gif' && !flat) { if (file.size > 8e6) throw new Error('움짤은 8MB까지 넣을 수 있어요.'); }
  else {
    let bm; try { bm = await createImageBitmap(file); } catch { throw new Error('이 그림은 열 수 없어요. 다른 파일로 해주세요.'); }
    const s = Math.min(1, max / Math.max(bm.width, bm.height)), c = el('canvas'); c.width = Math.max(1, Math.round(bm.width * s)); c.height = Math.max(1, Math.round(bm.height * s)); const w = c.width, h = c.height; if (kind === 'icon') c.width = c.height = Math.max(w, h); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(bm, (c.width - w) / 2, (c.height - h) / 2, w, h);
    blob = await new Promise(r => c.toBlob(r, flat || kind === 'banner' ? 'image/png' : 'image/webp', .9)); ext = blob.type === 'image/webp' ? 'webp' : 'png';
  }
  return keep(blob, kind, ext);
}
const keep = (blob, kind, ext) => { const p = `${UP}${kind}-${Date.now().toString(36)}${(++uid).toString(36)}.${ext}`; files[p] = { blob, url: URL.createObjectURL(blob) }; return p; };
const tryAdd = async fn => { try { await fn(); draw(); touch(); } catch (e) { msg(e.message, 'error'); } };
const CROP = { characterFace: 'faceCrop', profilePic: 'profileCrop' };   // 사진 → 자른 위치를 적는 곳
const pics = fs => fs.filter(f => f.type.startsWith('image/'));
const pasteBtn = take => el('button', { class: 'sub sm', type: 'button', text: '붙여넣기', onclick: async () => {
  let fs = []; try { for (const it of await navigator.clipboard.read()) { const t = it.types.find(t => t.startsWith('image/')); if (t) fs.push(new File([await it.getType(t)], 'paste', { type: t })); } } catch { return msg('브라우저가 클립보드를 막았어요. 이 칸 위에 마우스를 올리고 Ctrl+V 를 눌러주세요.', 'error'); }
  fs.length ? take(fs) : msg('복사한 그림이 없어요. 그림을 먼저 복사해 주세요.', 'error'); } });
/* 유튜브 주소에서 영상 번호 11글자만 (js/app.js 와 같은 규칙) */
const tubeId = u => ((u || '').match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live|v)\/)([\w-]{11})(?![\w-])/) || [])[1] || '';
const tubeForm = () => {
  const box = el('div', {}); let at;
  const see = () => { const id = tubeId(D.bgm.yt), now = id || !!D.bgm.yt; if (now === at) return; at = now;
    box.replaceChildren(id ? el('iframe', { class: 'tube', title: '유튜브 미리 듣기', allow: 'encrypted-media; fullscreen', referrerpolicy: 'strict-origin-when-cross-origin', src: `https://www.youtube.com/embed/${id}?rel=0` })
      : el('p', { class: 'status' + (D.bgm.yt ? ' error' : ''), text: D.bgm.yt ? '노래 하나가 열리는 유튜브 주소를 넣어주세요. 재생목록 주소는 안 돼요.' : '' })); };
  const f = input(D.bgm, 'yt', '유튜브 주소', { type: 'url', maxlength: 300, placeholder: 'https://youtu.be/...', small: '유튜브에서 공유를 누르고 복사한 주소를 붙여넣어요. 유튜브 뮤직과 쇼츠 주소도 돼요.' }); f.addEventListener('input', see); see();
  return [f, box, el('p', { class: 'hint', text: '위에서 재생해 보고 "동영상을 재생할 수 없음"이 나오면 다른 영상을 골라주세요. 가수나 소속사가 유튜브 밖에서 못 틀게 막아둔 영상이에요. 그럴 때 홈페이지에서는 내장 음악이 나와요.' })];
};
const photo = (o, k, label, small, kind, max, base = '') => {
  const swap = v => { o[k] = v; if (CROP[k]) delete D[CROP[k]]; if (k === 'character') delete D.charPose; };
  const take = fs => fs[0] && tryAdd(async () => swap(await addImage(fs[0], kind, max)));
  return el('div', {}, el('label', {}, label, el('small', { text: small })), drops(el('div', { class: 'pic' }, o[k] ? el('img', { src: src(o[k]), alt: label }) : el('div', { class: 'none', text: '없음' }),
    el('div', {}, el('label', { class: 'file sm' }, '사진 고르기', el('input', { type: 'file', accept: 'image/*', onchange: e => take([...e.target.files]) })), pasteBtn(take), (o[k] || '') !== base ? el('button', { class: 'del sm', type: 'button', text: base ? '처음 사진으로' : '빼기', onclick: () => { swap(base); draw(); touch(); } }) : null)), take));
};

const addBanners = fs => { fs = fs.filter(f => f.type.startsWith('image/')); if (fs.length) tryAdd(async () => { for (const f of fs) D.banners.push({ name: '', url: '', img: await addImage(f, 'banner', 800) }); }); };
/* Ctrl+V: 마우스를 올린 사진 칸으로. 배너와 스티커 탭에서는 새로 추가 */
addEventListener('paste', e => { const f = pics([...(e.clipboardData?.files || [])]); if (!D || !f.length) return; e.preventDefault();
  const all = [...document.querySelectorAll('#panel .drop')], box = all.find(b => b.matches(':hover, :focus-within')) || (['ban', 'stk'].includes(tab) || all.length === 1 ? all[0] : null);
  box ? box.take(f) : msg('어느 칸에 넣을지 몰라요. 사진 칸 위에 마우스를 올리고 다시 Ctrl+V 를 눌러주세요.', 'error'); });

/* 얼굴 사진 자르기: 끌어서 옮기고, 휠/두 손가락/막대로 확대. D[ck] 에 보이는 부분만 적고 원본은 그대로 둠 */
const cropper = (k, tall) => {
  const ck = CROP[k], SHAPE = [[tall, '세로로 길게 (기본)'], ['1', '정사각형'], ['1.3333', '가로로 길게']], c = D[ck], i = el('img', { src: src(D[k] || 'assets/character/my-face.webp'), alt: '', draggable: 'false' }), f = el('div', { class: 'crop', tabindex: 0, role: 'group', 'aria-label': '사진 위치 정하기. 화살표로 옮기고 + - 로 확대해요' }, i);
  const zoom = el('input', { type: 'range', min: 1, max: 6, step: .01, value: 1, 'aria-label': '확대' }), shape = { v: String(c?.r || SHAPE[0][0]) }, sel = el('select', { 'aria-label': '모양' }, ...SHAPE.map(([v, t]) => el('option', { value: v, text: t, selected: v === shape.v })));
  let a = 0, z = 1, cx = .5, cy = .5; const r = () => +sel.value, W = () => Math.min(1, r() / a) / z, H = () => Math.min(1, a / r()) / z, lim = (v, s) => Math.min(1 - s / 2, Math.max(s / 2, v)), n = v => +v.toFixed(4);
  f.style.aspectRatio = sel.value;
  const paint = save => { if (!a) return; z = Math.min(6, Math.max(1, z)); const w = W(), h = H(); cx = lim(cx, w); cy = lim(cy, h); zoom.value = z; f.style.aspectRatio = r(); const x = cx - w / 2, y = cy - h / 2;
    i.style.cssText = `width:${100 / w}%;height:${100 / h}%;left:${-100 * x / w}%;top:${-100 * y / h}%`; if (save) { D[ck] = { x: n(x), y: n(y), w: n(w), h: n(h), r: r() }; touch(); } };
  const start = () => { z = 1; cx = .5; cy = H() / 2 + (1 - H()) * .04; };
  i.onload = () => { a = i.naturalWidth / i.naturalHeight; if (c) { z = Math.min(1, r() / a) / c.w; cx = c.x + c.w / 2; cy = c.y + c.h / 2; } else start(); paint(); };
  const at = new Map(), far = () => { const [p, q] = [...at.values()]; return Math.hypot(p.x - q.x, p.y - q.y); };
  const grow = (k, e) => { const b = f.getBoundingClientRect(), u = e ? (e.clientX - b.left) / b.width - .5 : 0, v = e ? (e.clientY - b.top) / b.height - .5 : 0, w = W(), h = H(); z = Math.min(6, Math.max(1, z * k)); cx += u * (w - W()); cy += v * (h - H()); paint(true); };   // 가리킨 곳을 중심으로 확대
  f.onpointerdown = e => { f.setPointerCapture(e.pointerId); at.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  f.onpointermove = e => { const o = at.get(e.pointerId); if (!o) return; const b = f.getBoundingClientRect(), d = at.size > 1 && far(), k = at.size; at.set(e.pointerId, { x: e.clientX, y: e.clientY }); cx -= (e.clientX - o.x) / b.width * W() / k; cy -= (e.clientY - o.y) / b.height * H() / k; d ? grow(far() / d) : paint(true); };
  f.onpointerup = f.onpointercancel = e => at.delete(e.pointerId);
  f.addEventListener('wheel', e => { e.preventDefault(); grow(Math.exp(-e.deltaY / 500), e); }, { passive: false });
  f.onkeydown = e => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m) { cx += m[0] * W() * .04; cy += m[1] * H() * .04; paint(true); } else if ('+=-'.includes(e.key)) grow(e.key === '-' ? 1 / 1.1 : 1.1); else return; e.preventDefault(); };
  zoom.oninput = () => { z = +zoom.value; paint(true); }; sel.onchange = () => paint(true);
  return el('div', {}, el('label', {}, '사진 위치와 크기', el('small', { text: '사진을 끌어서 옮기고, 마우스 휠이나 막대로 확대해요. 휴대폰에서는 두 손가락으로 벌려도 돼요. 보이는 그대로 홈페이지에 나와요.' })),
    el('div', { class: 'cropbox' }, f, el('div', {}, el('label', {}, '확대', zoom), el('label', {}, '모양', sel), el('button', { class: 'sub sm', type: 'button', text: '처음대로', onclick: () => { delete D[ck]; draw(); touch(); } }))));
};

/* 링크 주소 칸: 보통 / 잠그는 중 / 이미 잠김 */
const address = l => {
  if (!l.lock) return [input(l, 'url', '주소', { type: 'url', placeholder: 'https://', inputmode: 'url' }),
    el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: !!l.secret, onchange: e => { if (e.target.checked) l.secret = true; else { delete l.secret; delete l.pw; } draw(); touch(); } }), '비밀번호를 쳐야 들어가게 하기'),
    l.secret ? input(l, 'pw', '비밀번호', { maxlength: 60, autocomplete: 'off', small: `${PW}글자 이상. 짧거나 숫자만 있으면 뚫리기 쉬워요. 저장하면 다시 볼 수 없으니 따로 적어두세요.` }) : null];
  const t = { v: '' }, m = el('p', { class: 'err', role: 'alert' });
  return [input(t, 'v', '비밀번호로 잠긴 링크예요', { type: 'password', autocomplete: 'off', placeholder: '지금 비밀번호', small: '주소를 고치거나 잠금을 풀려면 지금 비밀번호로 열어주세요. 이름과 소개는 그냥 고쳐도 돼요.' }), m,
    el('div', { class: 'checks', style: 'gap:8px;margin-top:8px' }, el('button', { class: 'sub sm', type: 'button', text: '열어서 고치기', onclick: async () => { try { l.url = await open(l.lock, t.v); } catch { m.textContent = '비밀번호가 달라요.'; return; } l.secret = true; l.pw = t.v.trim(); delete l.lock; draw(); touch(); } }),
      el('button', { class: 'sub sm', type: 'button', text: '잊었어요. 새로 정하기', onclick: () => { delete l.lock; l.url = ''; l.secret = true; l.pw = ''; draw(); touch(); } }))];
};

/* 메인 캐릭터 크기와 위치: 진짜 홈페이지의 편지지 부분을 띄우고 그 위에서 끌기. D.charPose = { s 배율, x 안쪽으로, y 위로 (em) } */
const poser = () => {
  draft(); const v = { s: 1, x: 0, y: 0, ...D.charPose }, f = el('iframe', { src: '../index.html', title: '캐릭터 위치 미리보기', tabindex: -1 }), top = el('div', { class: 'grab', tabindex: 0, role: 'group', 'aria-label': '캐릭터 위치 정하기. 화살표로 옮기고 + - 로 크기를 바꿔요' }), size = el('input', { type: 'range', min: .5, max: 1.8, step: .01, value: v.s });
  let d, em = 1, paper, img; const dir = () => D.characterSide === 'left' ? 1 : -1, n = q => +q.toFixed(2);
  const put = () => { d.style.width = '28em'; d.style.transformOrigin = '50% 100%'; d.style.transform = `translate(${dir() * v.x}em,${-v.y}em) scale(${v.s})`; };
  const paint = save => { if (!d) return; v.s = Math.min(1.8, Math.max(.5, v.s)); put();
    const P = paper.getBoundingClientRect(), b = img.getBoundingClientRect(), k = Math.min(b.width / img.naturalWidth, b.height / img.naturalHeight) || 0, w = img.naturalWidth * k, h = img.naturalHeight * k, l = b.left + (b.width - w) / 2, t = b.bottom - h;   // 편지지 밖으로 나가지 않게
    v.x += dir() * (Math.max(0, P.left - l) - Math.max(0, l + w - P.right)) / em; v.y -= (Math.max(0, P.top - t) - Math.max(0, b.bottom - P.bottom)) / em; put(); size.value = v.s; f.contentWindow.dispatchEvent(new Event('resize'));
    if (save) { D.charPose = { s: n(v.s), x: n(v.x), y: n(v.y) }; touch(); } };
  f.onload = () => { const doc = f.contentDocument, go = () => { paper = doc.querySelector('.paper'); d = doc.querySelector('.doll'); img = d?.querySelector('img'); if (!img) return f.isConnected && setTimeout(go, 60);
      const st = doc.createElement('style'); st.textContent = '.top,header,.menu,.wtabs,.side,.foot,footer{display:none!important}html{overflow:hidden}body,.site,.cols,main{padding:0!important;margin:0!important;border:0!important;gap:0!important}.letter{margin:0!important}'; doc.head.append(st);
      const measure = () => { if (!f.contentWindow) return; em = parseFloat(f.contentWindow.getComputedStyle(d).fontSize); f.style.height = Math.ceil(paper.getBoundingClientRect().bottom + f.contentWindow.scrollY) + 'px'; }, ready = () => { measure(); f.contentWindow.addEventListener('resize', measure); paint(); }; img.complete && img.naturalWidth ? ready() : img.addEventListener('load', ready); }; go(); };
  const at = new Map(), far = () => { const [p, q] = [...at.values()]; return Math.hypot(p.x - q.x, p.y - q.y); };
  top.onpointerdown = e => { top.setPointerCapture(e.pointerId); at.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  top.onpointermove = e => { const o = at.get(e.pointerId); if (!o) return; const k = at.size, q = k > 1 && far(); at.set(e.pointerId, { x: e.clientX, y: e.clientY }); v.x += dir() * (e.clientX - o.x) / em / k; v.y -= (e.clientY - o.y) / em / k; if (q) v.s *= far() / q; paint(true); };
  top.onpointerup = top.onpointercancel = e => at.delete(e.pointerId);
  top.addEventListener('wheel', e => { e.preventDefault(); v.s *= Math.exp(-e.deltaY / 900); paint(true); }, { passive: false });
  top.onkeydown = e => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (m) { v.x += dir() * m[0]; v.y += m[1]; } else if ('+=-'.includes(e.key)) v.s *= e.key === '-' ? 1 / 1.05 : 1.05; else return; e.preventDefault(); paint(true); };
  size.oninput = () => { v.s = +size.value; paint(true); };
  return el('div', {}, el('label', {}, '캐릭터 크기와 위치', el('small', { text: '화면에서 끌면 캐릭터가 움직이고, 마우스 휠이나 막대로 크기를 바꿔요. 링크 글씨는 캐릭터를 알아서 피해 가요.' })), el('div', { class: 'stage' }, f, top),
    el('div', { class: 'cropbox posebar' }, el('div', {}, el('label', {}, '크기', size)), el('button', { class: 'sub sm', type: 'button', text: '처음대로', onclick: () => { delete D.charPose; draw(); touch(); } })));
};

/* 눌렀을 때 나오는 사진의 크기 (100% 는 메인 캐릭터와 같은 키) */
const sizer = t => { const id = 'f' + ++uid, n = el('small', { text: Math.round((+t.size || 1) * 100) + '%' }); return el('div', {}, el('label', { for: id }, '사진 크기', n), el('input', { id, type: 'range', min: .5, max: 1.5, step: .01, value: +t.size || 1, oninput: e => { t.size = +e.target.value; n.textContent = Math.round(t.size * 100) + '%'; touch(); } })); };

/* ---------- 탭 ---------- */
const TABS = {
  links: ['링크', () => [el('h2', { text: `링크 ${D.links.length}개` }), el('p', { class: 'hint', text: '홈 화면에 이 순서대로 나와요. 아래쪽 4개는 캐릭터 옆이라 소개를 짧게 적는 게 예뻐요.' }),
    ...D.links.map((l, i) => el('div', { class: 'card' + (l.show === false ? ' off' : ''), id: 'c' + i }, acts(D.links, i, `${i + 1}. ${l.name || '새 링크'}`),
      el('div', { class: 'two' }, input(l, 'name', '이름', { maxlength: 30 }), input(l, 'desc', '한 줄 소개', { maxlength: 60 })), ...address(l),
      el('div', { class: 'checks' }, check(l, 'show', '홈페이지에 보이기'), check(l, 'banner', "'놀러가기' 칸에도 보이기")))),
    plus(D.links, () => ({ name: '', desc: '', url: '', show: true, banner: false }), '링크 추가')]],
  ban: ['배너', () => [el('h2', { text: `배너 ${D.banners.length}개` }), el('p', { class: 'hint', text: "'놀러가기' 칸에 이 순서대로 나와요. 여러 장을 한 번에 골라도 되고, 복사한 그림을 붙여넣어도(Ctrl+V) 돼요. 움짤(GIF)도 움직여요." }),
      drops(el('div', { class: 'pic' }, el('div', {}, el('label', { class: 'file' }, '+ 배너 그림 넣기', el('input', { type: 'file', accept: 'image/*', multiple: true, onchange: e => addBanners([...e.target.files]) })), el('button', { class: 'sub', type: 'button', text: '그림 없이 추가', onclick: () => { D.banners.push({ name: '', url: '', img: '' }); draw(); touch(); } })))  , addBanners),
      ...D.banners.map((b, i) => el('div', { class: 'card bnr', id: 'b' + i }, acts(D.banners, i, `${i + 1}. ${b.name || '새 배너'}`), el('div', { class: 'two' }, input(b, 'name', '이름', { maxlength: 30 }), input(b, 'url', '누르면 갈 주소', { type: 'url', placeholder: 'https://', inputmode: 'url' })),
        photo(b, 'img', '배너 그림', '비워두면 이름이 글자로 나와요.', 'banner', 800), b.img ? null : input(b, 'src', '또는 그림 주소', { type: 'url', placeholder: 'https://', small: '친구 홈페이지에 있는 배너를 그대로 쓸 때 넣어요. 그림 파일 자체의 주소여야 해요.' }))),
      pick(D, 'bannerCols', '한 줄에 몇 개', [['1', '1개 (크게)'], ['2', '2개 (작게)']]),
      el('h2', { text: '내 링크를 배너로' }), el('p', { class: 'hint', text: '체크한 링크도 위 배너들 아래에 나와요. 그림을 넣으면 그림으로, 없으면 이름으로 보여요. 이름과 주소는 링크 탭에서 고쳐요.' }),
      ...D.links.map(l => el('div', { class: 'card bnr' + (l.banner ? '' : ' off') }, check(l, 'banner', (l.name || '새 링크') + (l.lock || l.secret ? ' 🔒' : '') + (l.show === false ? ' (숨긴 링크라 안 보여요)' : '')), l.banner ? photo(l, 'img', '배너 그림', '비워두면 이름이 글자로 나와요.', 'banner', 800) : null)),
      el('h2', { text: '내 배너' }), photo(D, 'myBanner', '친구들이 가져갈 내 배너', "넣으면 맨 아래에 '코드 복사' 버튼과 함께 나와요. 200×40 같은 작은 크기가 좋아요.", 'banner', 800)]],
  base: ['기본', () => [el('h2', { text: '이름과 로고' }), input(D, 'siteName', '홈페이지 이름', { maxlength: 24, small: '이름을 바꾸면 위쪽 로고가 글자로 바뀌어요. 그림 로고를 쓰려면 아래에 넣어주세요.' }),
    photo(D, 'logo', '로고 그림', '비워두면 기본 로고가 나와요. 가로로 긴 투명 PNG가 좋아요.', 'logo', 1400),
    el('h2', { text: '브라우저 탭' }), input(D, 'tabTitle', '탭에 보이는 글자', { maxlength: 40, placeholder: `☆ ${D.siteName} ☆`, small: '비워두면 홈페이지 이름이 나와요.' }),
    photo(D, 'favicon', '파비콘', '탭 글자 옆의 작은 아이콘이에요. 정사각형 그림이 좋아요. 움짤은 멈춘 그림으로 들어가요.', 'icon', 128, 'assets/icons/favicon.png'),
    el('h2', { text: '마우스 커서' }), pick(D, 'cursorOn', '커서', [['on', '예쁜 커서 쓰기'], ['off', '컴퓨터 기본 커서']]),
    ...(D.cursorOn === 'off' ? [] : [photo(D, 'cursor', '평소 커서', '배경이 투명한 PNG가 좋아요. 움짤은 움직이지 않아요. 휴대폰에는 커서가 없어요.', 'cursor', 128, 'assets/icons/cursor.png'),
      photo(D, 'cursorLink', '링크나 버튼 위에 올렸을 때 커서', '비워두면 평소 커서와 같아요.', 'cursor', 128),
      el('div', { class: 'two' }, pick(D, 'cursorSize', '커서 크기', [['24', '작게'], ['32', '보통'], ['48', '크게'], ['64', '아주 크게']]), pick(D, 'cursorSpot', '눌리는 위치', [['corner', '왼쪽 위 (화살표 모양)'], ['center', '가운데 (하트, 별 모양)']]))]),
    el('h2', { text: '클릭 효과' }), pick(D, 'clickOn', '화면을 누를 때', [['on', '그림이 톡 튀어나오기'], ['off', '효과 없음']]),
    ...(D.clickOn === 'off' ? [] : [photo(D, 'clickPic', '튀어나오는 그림', '비워두면 클로버와 리본이 나와요.', 'click', 128)]),
    el('h2', { text: '색과 맨 아래 글' }), pick(D, 'skin', '색', [['laceblue', '아이스 레이스 (하늘색)'], ['lacepink', '핑크 레이스 (분홍색)']]),
    input(D, 'footer', '맨 아래 인사말', { maxlength: 80 }), input(D, 'copyright', '맨 아래 저작권 글자', { maxlength: 100 }),
    el('h2', { text: '서버' }), input(D, 'guestbookApi', '방명록 서버 주소', { type: 'url', placeholder: 'https://내프로젝트.vercel.app', small: '방명록과 바로 보이기 기능이 쓰는 주소예요. 바꾸지 않아도 돼요.' })]],
  char: ['캐릭터', () => [photo(D, 'character', '메인 캐릭터', '홈 화면과 프로필에 나와요. 배경이 투명한 전신 그림이 좋아요.', 'char', 1600, 'assets/character/my.webp'), pick(D, 'characterSide', '캐릭터 위치', [['right', '오른쪽'], ['left', '왼쪽']]), poser(),
    el('h2', { text: '캐릭터를 누르면' }), el('p', { class: 'hint', text: '누를 때마다 위에서부터 차례로 하나씩 나와요. 사진만, 말풍선만 넣어도 돼요. 하나도 없으면 눌러도 그대로예요.' }),
    ...D.charTaps.map((t, i) => el('div', { class: 'card' }, acts(D.charTaps, i, `${i + 1}번째로 눌렀을 때`), photo(t, 'img', '바뀔 사진', '비워두면 메인 캐릭터 그대로예요. 배경이 투명한 그림이 좋아요.', 'char', 1600), t.img ? sizer(t) : null, input(t, 'text', '말풍선', { maxlength: 80, small: '비워두면 말풍선은 안 나와요.' }))),
    plus(D.charTaps, () => ({ img: '', text: '', size: 1 }), '하나 더 넣기'), D.charTaps.length ? pick(D, 'charBack', '바뀐 다음에는', [['auto', '4초 뒤에 원래 사진으로 돌아오기'], ['stay', '다음에 누를 때까지 그대로 있기']]) : null,
    el('h2', { text: '오늘의 기분' }), photo(D, 'characterFace', "'오늘의 기분' 얼굴 사진", '넣은 다음 아래에서 자르고 옮길 수 있어요.', 'face', 1400, 'assets/character/my-face.webp'), cropper('characterFace', '0.7683'), input(D, 'mood', '오늘의 기분 글', { maxlength: 40 })]],
  profile: ['프로필', () => [photo(D, 'profilePic', '프로필 사진', '프로필 화면의 레이스 액자에 들어가요. 비워두면 메인 캐릭터가 나와요.', 'prof', 1400), D.profilePic ? cropper('profilePic', '0.625') : null, el('h2', { text: '프로필 칸' }), ...D.profile.map((r, i) => el('div', { class: 'card' }, acts(D.profile, i, r.label || '새 칸'), el('div', { class: 'two' }, input(r, 'label', '칸 이름', { maxlength: 20 }), input(r, 'value', '내용', { maxlength: 200 })))), plus(D.profile, () => ({ label: '', value: '' }), '칸 추가')]],
  stk: ['스티커북', () => { const take = fs => tryAdd(async () => { for (const f of fs) D.stickers.push(await addImage(f, 'stk', 400)); });
    return [el('h2', { text: `스티커 ${D.stickers.length}개` }), el('p', { class: 'hint', text: '여러 장을 한 번에 골라도 돼요. 투명 PNG와 움짤(GIF)도 돼요.' }), drops(el('div', { class: 'pic' }, el('div', {}, el('label', { class: 'file' }, '+ 스티커 넣기', el('input', { type: 'file', accept: 'image/*', multiple: true, onchange: e => take([...e.target.files]) })))), take),
      el('div', { class: 'stks' }, ...D.stickers.map((s, i) => el('div', { class: 'card' }, el('img', { src: src(s), alt: `스티커 ${i + 1}` }), acts(D.stickers, i))))]; }],
  bgm: ['BGM', () => [el('h2', { text: '보이는 문구' }), input(D.bgm, 'title', '전광판 문구', { maxlength: 200, small: '까만 칸에 흘러가는 글씨예요. 비워두면 곡 이름이 나와요.', placeholder: '♬ 어서와요~ 노래 듣고 가세요 ♡' }),
      el('div', { class: 'two' }, input(D.bgm, 'off', '버튼 글씨 (꺼져 있을 때)', { maxlength: 14, placeholder: '♪ BGM OFF' }), input(D.bgm, 'on', '버튼 글씨 (나오는 중일 때)', { maxlength: 14, placeholder: '♪ BGM ON' })),
      ...D.widgets.filter(w => w.id === 'bgm').map(w => input(w, 'title', '칸 제목', { maxlength: 20 })), el('h2', { text: '재생' }), el('div', { class: 'checks', style: 'margin-bottom:6px' }, check(D.bgm, 'auto', '홈페이지에 들어오면 자동으로 틀기')), el('p', { class: 'hint', text: '브라우저가 소리를 막는 경우에는 방문자가 화면을 처음 누르는 순간 나와요. 방문자가 BGM을 직접 끄면 그 탭에서는 다시 틀지 않아요.' }),
      el('h2', { text: '음악' }), pick(D.bgm, 'from', '어떤 음악을 틀까요?', [['yt', '유튜브 노래'], ['file', '내 음악 파일'], ['tune', '내장 음악']]),
      ...(D.bgm.from === 'yt' ? tubeForm() : []), ...(D.bgm.from !== 'tune' ? [] : [el('p', { class: 'hint', text: '이 홈페이지를 위해 새로 만든 곡이에요. 들어보고 마음에 드는 걸 골라요.' }),
      ...[['hop', '폴짝폴짝 젤리', '미니게임처럼 빠르고 통통 튀어요'], ['dress', '꾸미기 놀이', '옷입히기 게임처럼 살랑살랑해요'], ['candy', '별사탕 오르골', '반짝반짝한 왈츠예요']].map(([k, n, d]) => el('div', { class: 'card' }, el('label', { class: 'check', style: 'margin:0 0 10px' }, el('input', { type: 'radio', name: 'tune', checked: (D.bgm.tune || 'hop') === k, onchange: () => { D.bgm.tune = k; touch(); } }), el('span', {}, el('b', { text: n }), ' ' + d)), el('audio', { controls: true, preload: 'none', style: 'width:100%', src: `../assets/bgm/${k}.mp3`, onplay: e => document.querySelectorAll('#panel audio').forEach(x => x !== e.target && x.pause()) }))), ]),
    ...(D.bgm.from !== 'file' ? [] : [el('label', {}, '음악 파일', el('small', { text: '비워두면 내장 음악이 나와요. mp3, 20MB까지. 직접 만들었거나 써도 되는 음악만 넣어주세요.' })),
    D.bgm.src ? el('audio', { controls: true, src: src(D.bgm.src) }) : null, el('div', { class: 'checks' }, el('label', { class: 'file' }, '음악 고르기', el('input', { type: 'file', accept: 'audio/*,.mp3,.m4a,.ogg', onchange: e => e.target.files[0] && tryAdd(async () => { const f = e.target.files[0], ext = (f.name.match(/\.(mp3|m4a|ogg|wav)$/i) || [])[1]; if (!ext) throw new Error('mp3, m4a, ogg, wav 파일만 넣을 수 있어요.'); if (f.size > 2e7) throw new Error('음악은 20MB까지 넣을 수 있어요.'); D.bgm.src = keep(f, 'bgm', ext.toLowerCase()); }) })),
      D.bgm.src ? el('button', { class: 'del', type: 'button', text: '빼기', onclick: () => { D.bgm.src = ''; draw(); touch(); } }) : null)])]],
  widget: ['메뉴·위젯', () => [el('h2', { text: '위쪽 메뉴' }), el('p', { class: 'hint', text: 'WIDGET은 휴대폰에서만 보이고, 누르면 아래 위젯들이 나와요.' }), ...D.menu.map(m => el('div', { class: 'card' + (m.show === false ? ' off' : '') }, input(m, 'label', { home: '홈', profile: '프로필', guestbook: '방명록', favorite: '즐겨찾기', widget: '위젯 (휴대폰)' }[m.id], { maxlength: 12 }), m.id === 'home' ? null : check(m, 'show', '보이기'))),
    el('h2', { text: '위젯' }), ...D.widgets.map(w => el('div', { class: 'card' + (w.show === false ? ' off' : '') }, el('div', { class: 'two' }, input(w, 'title', '제목', { maxlength: 20 }), input(w, 'tab', '휴대폰 버튼 이름', { maxlength: 6 })), check(w, 'show', '보이기'))),
    el('h2', { text: '운세 문구' }), el('p', { class: 'hint', text: '혈액형을 누르면 이 중 하나가 무작위로 나와요. 한 줄에 하나씩 적어요.' }), el('textarea', { style: 'height:180px;padding:12px', 'aria-label': '운세 문구', oninput: e => { D.fortunes = e.target.value.split('\n').map(s => s.trim()).filter(Boolean); touch(); } }, D.fortunes.join('\n'))]],
};
/* ---------- 방문 기록: 서버가 주인 토큰을 확인하고 보내줌. 저장 버튼과는 상관없음 ---------- */
let LOG = null;                                                       // null: 안 불러옴, {err}, {entries, visits, private}
const KR = { 11: '서울', 26: '부산', 27: '대구', 28: '인천', 29: '광주', 30: '대전', 31: '울산', 41: '경기', 42: '강원', 43: '충북', 44: '충남', 45: '전북', 46: '전남', 47: '경북', 48: '경남', 49: '제주', 50: '세종', 51: '강원', 52: '전북' };
const place = m => { let c = m.country; try { c = c && new Intl.DisplayNames(['ko'], { type: 'region' }).of(c); } catch {} const r = m.country === 'KR' ? KR[m.region] : ''; return [c, r, m.city].filter((x, i, a) => x && a.indexOf(x) === i).join(' ') || '알 수 없음'; };
const logApi = async (q, body) => {
  if (!D.guestbookApi) throw new Error('기본 탭의 방명록 서버 주소가 비어 있어요.');
  let r, d; try { r = await fetch(D.guestbookApi + q, { method: body ? 'POST' : 'GET', cache: 'no-store', headers: { 'x-admin-token': token }, body: body && JSON.stringify(body) }); d = await r.json(); } catch { throw new Error('방명록 서버에 연결하지 못했어요. 잠시 뒤에 다시 해주세요.'); }
  if (!r.ok) throw new Error(d.message || '잠시 뒤에 다시 해주세요.'); return d;
};
async function getLog() { LOG = { wait: true }; if (tab === 'log') draw(); try { LOG = await logApi('?log=1'); if (!LOG.visits) LOG = { err: '서버가 아직 새 버전이 아니에요. 1분 뒤에 다시 불러와 주세요.' }; } catch (e) { LOG = { err: e.message }; } if (tab === 'log') draw(); }
const when = d => new Date(d).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const facts = m => el('dl', { class: 'facts' }, ...[['IP', m.ip], ['지역', place(m)], ['기기', m.device]].map(([k, v]) => el('div', {}, el('dt', { text: k }), el('dd', { text: v || '알 수 없음' }))));
TABS.log = ['방문 기록', () => {
  if (!LOG) { getLog(); return []; }
  const again = el('button', { class: 'sub sm', type: 'button', text: '새로고침', onclick: getLog });
  if (LOG.wait) return [el('p', { class: 'hint', text: '불러오는 중이에요...' })];
  if (LOG.err) return [el('p', { class: 'status error', text: LOG.err }), again];
  const g = LOG.entries, v = LOG.visits;
  return [el('p', { class: 'hint', text: '나만 볼 수 있어요. 지역은 IP로 짐작한 것이라 실제와 다를 수 있고, 집 주소 같은 정확한 주소는 알 수 없어요. 내가 로그인한 브라우저는 방문자에 안 들어가요.' }),
    LOG.private ? null : el('p', { class: 'status error', text: '방명록 저장소가 공개로 되어 있어서 기록하지 않고 있어요. GitHub에서 그 저장소를 비공개로 바꿔주세요.' }), again,
    el('h2', { text: `방명록 쓴 사람 ${g.length}명` }), ...(g.length ? g.map(e => el('div', { class: 'card' }, el('div', { class: 'acts' }, el('b', { text: e.name + (e.secret ? ' 🔒' : '') }), el('time', { text: when(e.date) })), el('p', { class: 'said', text: e.text }), e.meta ? facts(e.meta) : el('p', { class: 'hint', text: '이 기능이 생기기 전에 쓴 글이라 기록이 없어요.' }))) : [el('p', { class: 'hint', text: '아직 글이 없어요.' })]),
    el('h2', { text: `방문자 ${v.length}명` }), el('p', { class: 'hint', text: '최근 30일, 최대 500명까지 보여요. 같은 IP와 기기는 한 사람으로 묶어요.' }), ...(v.length ? v.map(x => el('div', { class: 'card' }, el('div', { class: 'acts' }, el('b', { text: when(x.date) }), el('span', { text: `${x.count}번 방문` })), facts(x))) : [el('p', { class: 'hint', text: '아직 기록이 없어요.' })]),
    g.some(e => e.meta) || v.length ? el('button', { class: 'del', type: 'button', text: '접속 기록 모두 지우기', onclick: async e => { const b = e.target; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '정말 지우기 (방명록 글은 남아요)'; return; } b.disabled = true; try { await logApi('', { action: 'clearlog' }); await getLog(); } catch (x) { msg(x.message, 'error'); b.disabled = false; } } }) : null];
}];
function draw() {
  $('#nav').replaceChildren(...Object.entries(TABS).map(([k, [t]]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(k === tab), text: t, onclick: () => { tab = k; draw(); } })));
  $('#panel').replaceChildren(...TABS[tab][1]().filter(Boolean)); bar();
}
/* 미리보기: 저장 전 내용을 iframe 이 읽어 감 */
function draft() { window.SITE_DRAFT = JSON.parse(str()); window.SITE_DRAFT.links = window.SITE_DRAFT.links.map(l => publicLink({ ...l, url: url(l.url || '') || '#' }, l.lock || (l.secret ? {} : null))); window.SITE_DRAFT.banners.forEach(b => { b.url = url(b.url); if (b.src) b.src = url(b.src); }); window.DRAFT_FILES = Object.fromEntries(Object.entries(files).map(([p, f]) => [p, f.url])); }
function preview() { draft(); const w = $('#frame').contentWindow; if ($('#frame').src) w.location.reload(); else $('#frame').src = '../index.html'; }

/* ---------- 시작 ---------- */
const box = { get: () => { try { return localStorage.getItem('s2_token') || sessionStorage.getItem('s2_token') || ''; } catch { return ''; } }, set: (t, k) => { try { (k ? localStorage : sessionStorage).setItem('s2_token', t); } catch {} }, clear: () => { try { localStorage.removeItem('s2_token'); sessionStorage.removeItem('s2_token'); } catch {} } };
async function enter(t, fresh) {
  const m = $('#loginmsg'); token = t; m.className = 'status'; m.textContent = '확인하는 중이에요...'; $('#go').disabled = true;
  try { await load(); if (fresh) box.set(t, $('#keep').checked); m.textContent = ''; $('#token').value = ''; $('#login').hidden = true; $('#app').hidden = $('#bar').hidden = false; draw(); preview(); }
  catch (e) { if (e.status === 401) box.clear(); m.className = 'status error'; m.textContent = e.message; }
  $('#go').disabled = false;
}
$('#repo').textContent = G.repo;
$('#loginform').onsubmit = e => { e.preventDefault(); enter($('#token').value.trim(), true); };
$('#save').onclick = save;
$('#undo').onclick = e => { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = '정말 되돌리기'; setTimeout(() => { delete e.target.dataset.sure; e.target.textContent = '되돌리기'; }, 3000); return; } D = JSON.parse(saved); draw(); touch(); msg('마지막으로 저장한 내용으로 되돌렸어요.'); };
$('#peek').onclick = e => { const on = document.body.classList.toggle('peek'); e.target.textContent = on ? '고치기' : '미리보기'; };
let out = false;
$('#logout').onclick = () => { if (dirty() && !confirm('저장 안 한 내용이 사라져요. 로그아웃할까요?')) return; box.clear(); out = true; location.reload(); };
addEventListener('beforeunload', e => { if (!out && dirty()) e.preventDefault(); });
if (box.get()) enter(box.get());
})();
