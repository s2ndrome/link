/* 방명록 서버 (Vercel 이 /api/guestbook 주소로 돌려줌). 글은 GitHub 저장소의 guestbook.json 에 저장.
   Vercel 환경 변수
     GB_TOKEN  : 방명록 저장소에만 쓸 수 있는 GitHub 토큰 (Contents: Read and write)
     GB_REPO   : 방명록을 담을 저장소. 비밀글이 보이지 않게 비공개 저장소로. 예) 아이디/link-guestbook
     SITE_REPO : 홈페이지 저장소 (주인 확인용). 예) 아이디/link
     GB_BRANCH : (선택) 비우면 guestbook-data */
const crypto = require('crypto');

const API = 'https://api.github.com';
const FILE = 'guestbook.json';
const MAX_NAME = 20, MAX_TEXT = 1000, MAX_REPLY = 1000;

function gh(path, opt = {}) {
  return fetch(API + path, Object.assign({}, opt, {
    headers: Object.assign({ Authorization: 'Bearer ' + String(process.env.GB_TOKEN).trim(), Accept: 'application/vnd.github+json', 'User-Agent': 'homepage-guestbook' }, opt.headers || {})
  }));
}
// 빈칸이나 주소째 붙여넣은 것도 알아듣게
const clean = v => String(v || '').trim().replace(/^https?:\/\/github\.com\//, '').replace(/(\.git)?\/*$/, '');
const repo = () => clean(process.env.GB_REPO);
const setup = m => Object.assign(new Error(m), { setup: true });
const branch = () => process.env.GB_BRANCH || 'guestbook-data';

// 저장 브랜치가 없으면 기본 브랜치에서 하나 만들어요
async function ensureBranch() {
  const r = await gh(`/repos/${repo()}/git/ref/heads/${encodeURIComponent(branch())}`);
  if (r.ok) return;
  const i = await gh(`/repos/${repo()}`);
  if (i.status === 401) throw setup('방명록 토큰(GB_TOKEN)이 맞지 않거나 만료됐어요.');
  if (!i.ok) throw setup('방명록 저장소를 찾지 못했어요. GB_REPO 이름과, 토큰에서 그 저장소를 골랐는지 확인해 주세요.');
  const info = await i.json();
  const b = await gh(`/repos/${repo()}/git/ref/heads/${encodeURIComponent(info.default_branch || 'main')}`);
  if (b.status === 409 || b.status === 404) throw setup('방명록 저장소가 비어 있어요. README 파일을 하나 추가해 주세요.');
  if (!b.ok) throw setup('방명록 토큰에 Contents 권한이 없어요. Read and write로 바꿔주세요.');
  const base = await b.json();
  const c = await gh(`/repos/${repo()}/git/refs`, { method: 'POST', body: JSON.stringify({ ref: 'refs/heads/' + branch(), sha: base.object.sha }) });
  if (c.status === 403 || c.status === 404) throw setup('방명록 토큰이 읽기 전용이에요. Contents를 Read and write로 바꿔주세요.');
  if (!c.ok && c.status !== 422) throw new Error('branch ' + c.status);
}

async function load() {
  const r = await gh(`/repos/${repo()}/contents/${FILE}?ref=${encodeURIComponent(branch())}`, { cache: 'no-store' });
  if (r.status === 404) return { list: [], sha: null };
  if (!r.ok) throw new Error('read ' + r.status);
  const f = await r.json();
  return { list: JSON.parse(Buffer.from(f.content, 'base64').toString('utf8') || '[]'), sha: f.sha };
}

async function save(list, sha, message) {
  const body = { message, branch: branch(), content: Buffer.from(JSON.stringify(list, null, 1) + '\n').toString('base64') };
  if (sha) body.sha = sha;
  const r = await gh(`/repos/${repo()}/contents/${FILE}`, { method: 'PUT', body: JSON.stringify(body) });
  if (r.status === 409 || r.status === 422) { const e = new Error('conflict'); e.conflict = true; throw e; }
  if (!r.ok) throw new Error('write ' + r.status);
}

// 동시에 두 사람이 쓰면 다시 읽어서 한 번 더 시도해요
async function change(fn, message) {
  for (let i = 0; i < 3; i++) {
    const { list, sha } = await load();
    const out = fn(list);
    if (out && out.error) return out;
    try { await save(list, sha, message); return out || { ok: true }; }
    catch (e) { if (!e.conflict) throw e; }
  }
  throw new Error('busy');
}

function hash(pw, salt) { return crypto.scryptSync(String(pw), salt, 32).toString('hex'); }

/* ---------- 방문 기록 (주인만 봄) ----------
   방명록을 쓴 사람은 그 글에 meta 로, 구경만 한 사람은 visitors 브랜치의 visits.json 에 적음.
   비공개 저장소일 때만 적고, 방문 기록은 30일이 지나면 지움. 커밋을 쌓지 않고 매번 새로 써서 옛 기록이 이력에 남지 않게 함 */
const VB = 'visitors', VFILE = 'visits.json', DAY = 864e5, KEEP = 30 * DAY, MAX_VISITS = 500;
let priv;
async function isPrivate() {
  if (priv === undefined) { const r = await gh(`/repos/${repo()}`); if (!r.ok) return false; priv = (await r.json()).private === true; }
  return priv;
}
function device(ua) {
  const has = re => re.test(ua), num = re => (ua.match(re) || [])[1];
  const model = (ua.match(/Android [\d.]+; (?:[a-z]{2}[-_][a-z]{2}; )?([^;)]+?)(?: Build|\)|;)/i) || [])[1];
  const os = has(/iPhone/) ? '아이폰' : has(/iPad/) ? '아이패드' : has(/Android/) ? (has(/Mobile/) ? '안드로이드 폰' : '안드로이드 태블릿') + (model && model !== 'K' ? ` (${model.slice(0, 30)})` : '') : has(/Windows/) ? '윈도우 PC' : has(/Macintosh/) ? '맥' : has(/CrOS/) ? '크롬북' : has(/Linux/) ? '리눅스 PC' : '알 수 없는 기기';
  const app = has(/KAKAOTALK/i) ? '카카오톡' : has(/Instagram/) ? '인스타그램' : has(/NAVER\(/) ? '네이버 앱' : has(/Twitter/) ? 'X(트위터)' : has(/FBAN|FBAV/) ? '페이스북' : has(/SamsungBrowser/) ? '삼성 인터넷' : has(/Whale\//) ? '웨일' : has(/Edg(e|A|iOS)?\//) ? '엣지' : has(/OPR\//) ? '오페라' : has(/Firefox|FxiOS/) ? '파이어폭스' : has(/Chrome|CriOS/) ? '크롬' : has(/Safari/) ? '사파리' : '';
  return [os, app].filter(Boolean).join(' · ');
}
const bot = ua => !ua || /bot|crawl|spider|slurp|headless|preview|scrap|curl|wget|python|facebookexternalhit/i.test(ua);
function who(req) {
  const h = k => String(req.headers[k] || ''), un = v => { try { return decodeURIComponent(v); } catch (e) { return v; } };
  return { ip: (h('x-real-ip') || h('x-forwarded-for').split(',')[0]).trim().slice(0, 45), country: h('x-vercel-ip-country').slice(0, 2), region: h('x-vercel-ip-country-region').slice(0, 3), city: un(h('x-vercel-ip-city')).slice(0, 60), device: device(h('user-agent').slice(0, 600)) };
}
async function loadVisits() {
  const r = await gh(`/repos/${repo()}/git/ref/heads/${VB}`, { cache: 'no-store' });
  if (r.status === 404 || r.status === 409) return { list: [], head: null };
  if (!r.ok) throw new Error('visits ' + r.status);
  const head = (await r.json()).object.sha, f = await gh(`/repos/${repo()}/contents/${VFILE}?ref=${head}`, { cache: 'no-store' });
  if (!f.ok) throw new Error('visits read ' + f.status);
  const old = Date.now() - KEEP;
  return { head, list: JSON.parse(Buffer.from((await f.json()).content, 'base64').toString('utf8') || '[]').filter(v => Date.parse(v.date) > old) };
}
async function saveVisits(list, head) {
  const post = async (path, body, method = 'POST') => { const r = await gh(`/repos/${repo()}/git/${path}`, { method, body: JSON.stringify(body) }); if (!r.ok) throw new Error(`visits ${path} ${r.status}`); return r.json(); };
  const tree = await post('trees', { tree: [{ path: VFILE, mode: '100644', type: 'blob', content: JSON.stringify(list) }] });
  const c = await post('commits', { message: 'Visits', tree: tree.sha, parents: [] });
  if (!head) return post('refs', { ref: 'refs/heads/' + VB, sha: c.sha });
  return post('refs/heads/' + VB, { sha: c.sha, force: true }, 'PATCH');
}
async function visit(req) {
  if (bot(String(req.headers['user-agent'] || '')) || !(await isPrivate())) return;
  const me = who(req); if (!me.ip) return;
  const { list, head } = await loadVisits(), now = new Date(), i = list.findIndex(v => v.ip === me.ip && v.device === me.device), was = i >= 0 ? list.splice(i, 1)[0] : null;
  if (was && now - Date.parse(was.date) < 6e5) return;               // 10분 안에 또 오면 한 번으로 침
  list.unshift({ ...me, date: now.toISOString(), count: (was ? was.count : 0) + 1 });
  await saveVisits(list.slice(0, MAX_VISITS), head);
}

// 관리자 확인: 사이트 관리 메뉴에 쓰는 GitHub 토큰이 이 저장소에 쓸 수 있으면 주인이에요
async function isOwner(req) {
  const t = String(req.headers['x-admin-token'] || '').trim();
  if (!t) return false;
  try {
    const r = await fetch(`${API}/repos/${clean(process.env.SITE_REPO) || repo()}`, { headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json', 'User-Agent': 'homepage-guestbook' } });
    if (!r.ok) return false;
    const d = await r.json();
    return !!(d.permissions && d.permissions.push);
  } catch (e) { return false; }
}

// 화면에 보낼 모양: 비밀번호는 절대 안 보내고, 비밀글 내용은 주인에게만 보내요
function view(e, owner) {
  const hidden = e.secret && !owner;
  return { id: e.id, name: e.name, date: e.date, secret: !!e.secret, text: hidden ? null : e.text, reply: e.reply ? { date: e.reply.date, text: hidden ? null : e.reply.text } : null, ...(owner && { meta: e.meta || null }) };
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = []; for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

// 다른 주소에서 불러도 되는 곳. Vercel 주소는 Vercel 이 알려주는 값을 씀
const ALLOW = ['https://zzun.world', 'https://s2ndrome.web.app', ...[process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_URL].filter(Boolean).map(h => 'https://' + h)];
function cors(req, res) {
  const o = req.headers.origin;
  res.setHeader('Vary', 'Origin');
  if (!o) return true;
  if (!ALLOW.includes(o)) return o === 'https://' + req.headers.host; // 같은 주소면 그대로 허용
  res.setHeader('Access-Control-Allow-Origin', o);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Admin-Token');
  res.setHeader('Access-Control-Max-Age', '86400');
  return true;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const ok = cors(req, res);
  if (req.method === 'OPTIONS') { res.statusCode = ok ? 204 : 403; return res.end(); }
  if (!ok) return res.status(403).json({ error: 'origin', message: '이 주소에서는 방명록을 쓸 수 없어요.' });
  if (!process.env.GB_TOKEN || !process.env.GB_REPO) return res.status(503).json({ error: 'setup', message: '방명록 서버 설정(GB_TOKEN, GB_REPO)이 아직 없어요.' });
  try {
    const owner = await isOwner(req);
    if (req.method === 'GET') {
      if (/[?&]log=1/.test(req.url || '')) {
        if (!owner) return res.status(403).json({ error: 'owner', message: '주인만 볼 수 있어요.' });
        const [g, v] = await Promise.all([load(), loadVisits()]);
        return res.status(200).json({ private: await isPrivate(), entries: g.list.map(e => view(e, true)), visits: v.list });
      }
      const { list } = await load();
      return res.status(200).json({ owner, entries: list.map(e => view(e, owner)) });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
    const b = await readBody(req);

    if (b.action === 'visit') {
      if (!owner) await visit(req).catch(e => console.error('visit', e.message)); // 기록이 안 돼도 손님 화면에는 영향 없게
      return res.status(200).json({ ok: true });
    }

    if (b.action === 'clearlog') {
      if (!owner) return res.status(403).json({ error: 'owner', message: '주인만 지울 수 있어요.' });
      const { head } = await loadVisits(); if (head) await saveVisits([], head);
      const { list } = await load(); if (list.some(e => e.meta)) await change(l => { l.forEach(e => { delete e.meta; }); }, 'Guestbook: clear records');
      return res.status(200).json({ ok: true });
    }

    if (b.action === 'add') {
      if (b.website) return res.status(200).json({ ok: true }); // 스팸 봇이 채우는 숨은 칸
      const name = String(b.name || '').trim().slice(0, MAX_NAME);
      const text = String(b.text || '').trim().slice(0, MAX_TEXT);
      const pw = String(b.password || '');
      if (!name || !text) return res.status(400).json({ error: 'empty', message: '이름과 내용을 적어주세요.' });
      if (pw.length < 4) return res.status(400).json({ error: 'pw', message: '비밀번호는 4글자 이상이에요.' });
      await ensureBranch();
      const salt = crypto.randomBytes(8).toString('hex');
      const entry = { id: Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), name, text, secret: !!b.secret, date: new Date().toISOString(), salt, pw: hash(pw, salt), reply: null };
      if (await isPrivate()) entry.meta = who(req);
      await change(list => { list.unshift(entry); }, 'Guestbook: new message');
      return res.status(200).json({ ok: true });
    }

    if (b.action === 'delete') {
      const out = await change(list => {
        const i = list.findIndex(e => e.id === b.id);
        if (i < 0) return { error: 'gone', message: '이미 지워진 글이에요.' };
        if (!owner && !crypto.timingSafeEqual(Buffer.from(hash(String(b.password || ''), list[i].salt)), Buffer.from(list[i].pw))) return { error: 'pw', message: '비밀번호가 달라요.' };
        list.splice(i, 1);
      }, 'Guestbook: delete message');
      return res.status(out.error ? 400 : 200).json(out);
    }

    if (b.action === 'reply') {
      if (!owner) return res.status(403).json({ error: 'owner', message: '주인만 답글을 달 수 있어요.' });
      const text = String(b.text || '').trim().slice(0, MAX_REPLY);
      const out = await change(list => {
        const e = list.find(x => x.id === b.id);
        if (!e) return { error: 'gone', message: '이미 지워진 글이에요.' };
        e.reply = text ? { text, date: new Date().toISOString() } : null; // 빈 답글이면 답글 지우기
      }, 'Guestbook: reply');
      return res.status(out.error ? 400 : 200).json(out);
    }

    return res.status(400).json({ error: 'action' });
  } catch (e) {
    console.error('guestbook', e.message);
    if (e.setup) return res.status(503).json({ error: 'setup', message: e.message });
    return res.status(500).json({ error: 'server', message: '잠시 뒤에 다시 해주세요.' });
  }
};
