/* 레이스 편지지: 링크 줄 수에 맞춰 길이가 늘어나는 테두리를 그려서 SVG 로 돌려줌 */
window.lacePaper = (() => {
  const C = { laceblue: { l: '#7299b8', p: '#dceefb', i: '#f1f9ff', s: '#a9cde8', b: '#d3eafb' }, lacepink: { l: '#b98599', p: '#fde4ee', i: '#fff5f9', s: '#eebfd1', b: '#fcd9e6' } };
  const { PI, sin, cos, hypot } = Math, f = n => n.toFixed(1), P2 = p => f(p[0]) + ',' + f(p[1]);
  const box = (x, y, w, h, r) => {              // 둥근 네모 둘레의 점과 바깥 방향 (위 가운데부터 시계방향)
    const P = [], L = (a, b, dx, dy, len) => { for (let k = 0, n = len | 0; k < n; k++) P.push([a + dx * len * k / n, b + dy * len * k / n, dy, -dx]); };
    const A = (cx, cy, d) => { for (let k = 0, n = r * PI / 2 | 0; k < n; k++) { const t = (d + 90 * k / n) * PI / 180; P.push([cx + r * cos(t), cy + r * sin(t), cos(t), sin(t)]); } };
    L(x + w / 2, y, 1, 0, w / 2 - r); A(x + w - r, y + r, -90); L(x + w, y + r, 0, 1, h - 2 * r); A(x + w - r, y + h - r, 0); L(x + w - r, y + h, -1, 0, w - 2 * r); A(x + r, y + h - r, 90); L(x, y + h - r, 0, -1, h - 2 * r); A(x + r, y + r, 180); L(x + r, y, 1, 0, w / 2 - r);
    return P;
  };
  const at = (P, u, d) => { const p = P[Math.round(u * P.length) % P.length]; return [p[0] + p[2] * d, p[1] + p[3] * d]; };
  const arcs = pts => pts.slice(1).map((b, i) => { const a = pts[i], r = f(hypot(a[0] - b[0], a[1] - b[1]) * .54); return `A${r},${r} 0 0 1 ${P2(b)}`; }).join('');
  const wave = (P, n, m, h) => { const t = []; for (let k = 0; k < n; k++) for (let j = 0; j < m; j++) t.push(at(P, (k + j / m) / n, h * sin(PI * j / m) ** .7)); t.push(t[0]); return `M${P2(t[0])}${arcs(t)}Z`; };
  const seq = (n, fn) => Array.from({ length: n }, (_, k) => fn(k)).join('');
  /* 비밀번호 창: 도트로 찍은 흰 레이스 테두리 (고리 안에 하트, 구슬, 바느질선, 겹줄). 한 칸 = 화면 2px */
  window.laceNote = (skin, nx = 8, ny = 7) => {
    const c = C[skin] || C.laceblue, K = 12, W = K * 2 + 20 * nx, H = K * 2 + 20 * ny, line = new Set(), white = new Set();
    const HEART = ['.##.##.', '#..#..#', '#.....#', '.#...#.', '..#.#..', '...#...'], half = [[8, 0], [9, 0], [10, 0], [6, 1], [7, 1], [5, 2], [4, 3], [4, 4], [4, 5], [2, 6], [3, 6], [4, 6], [1, 7], [3, 8], [4, 8], [2, 9], [5, 9], [2, 10], [5, 10], [3, 11], [4, 11]];
    const motif = [...half, ...half.map(([x, y]) => [20 - x, y])]; HEART.forEach((r, y) => [...r].forEach((v, x) => v === '#' && motif.push([x + 7, y + 3])));
    const top = Array(21).fill(8); half.forEach(([x, y]) => { for (const k of [x, 20 - x]) top[k] = Math.min(top[k], y); });
    const sides = [[nx, (x, y) => [x, y]], [nx, (x, y) => [x, H - 1 - y]], [ny, (x, y) => [y, x]], [ny, (x, y) => [W - 1 - y, x]]];
    for (const [n, at] of sides) {
      const put = (set, x, y) => set.add(at(x, y).join());
      for (let k = 0; k < n; k++) { for (const [x, y] of motif) put(line, K + 20 * k + x, y); for (let x = 0; x <= 20; x++) for (let y = top[x]; y < 16; y++) put(white, K + 20 * k + x, y); if (k) for (let y = 8; y < 12; y++) put(line, K + 20 * k, y); }
      for (let x = 17; x < K * 2 + 20 * n - 17; x++) if ((x - 17) % 8 < 5) put(line, x, 14);
    }
    for (let k = 0; k < 5; k++) for (const [x, y] of [[12 - k, 8 + k]]) for (const [a, b] of [[x, y], [W - 1 - x, y], [x, H - 1 - y], [W - 1 - x, H - 1 - y]]) line.add(a + ',' + b);
    for (let x = 8; x < 17; x++) for (let y = 8; y < 17; y++) if (x + y >= 20) for (const [a, b] of [[x, y], [W - 1 - x, y], [x, H - 1 - y], [W - 1 - x, H - 1 - y]]) white.add(a + ',' + b);
    const dots = set => [...set].map(p => `M${p.replace(',', ' ')}h1v1h-1z`).join(''), r = (d, col) => `<rect x="${d}" y="${d}" width="${W - 2 * d}" height="${H - 2 * d}" fill="${col}"/>`;
    const deco = (nx < 8 ? [] : [[25, 25, 2], [25, 44, 1], [W - 32, H - 31, 1], [W - 33, 46, 1], [25, H - 31, 1]]).map(([x, y, z]) => HEART.map((q, b) => [...q].map((v, a) => v === '#' ? `M${x + a * z} ${y + b * z}h${z}v${z}h-${z}z` : '').join('')).join('')).join('');
    return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 2}" height="${H * 2}" shape-rendering="crispEdges"><path d="${dots(white)}" fill="#fff"/>${r(16, '#fff')}<path d="${dots(line)}" fill="${c.l}"/>${r(17, c.l)}${r(18, '#fff')}${r(20, c.l)}${r(21, c.p)}<path d="${deco}" fill="#fff" fill-opacity=".75"/></svg>`);
  };
  return (skin, H) => {
    const c = C[skin] || C.laceblue, l = c.l, W = 720, X = 74, d = fn => fn.map(p => `M${p[0]},${p[1]}h.01`).join('');
    const P = box(20, 20, W - 40, H - 40, 26), N = Math.round(P.length / 32), Q = box(52, 52, W - 104, H - 104, 16), M = Math.round(Q.length / 30);
    const dots = (n, r, col, fn) => `<path d="${seq(n, k => { const p = fn(k); return `M${P2(p)}h.01`; })}" stroke="${col}" stroke-width="${r * 2}" stroke-linecap="round"/>`;
    let o = `<filter id="s" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="1.5" stdDeviation="4" flood-color="${c.s}" flood-opacity=".9"/></filter>`;
    o += `<path d="${wave(P, N, 4, 8)}" fill="${c.p}" stroke="${l}" stroke-width="1.3"/>` + dots(N * 4, 1.25, l, k => at(P, (k + .5) / N / 4, 8 * sin(PI * (k % 4 + .5) / 4) ** .7 - 2.2)) + dots(N * 2, 2.6, '#fff', k => at(P, (k + .5) / N / 2, -7 - 5 * (k % 2)));
    o += `<path d="${wave(Q, M, 1, 0)}" fill="#fff" stroke="${l}" stroke-width="1.3" filter="url(#s)"/><path d="${seq(M, k => `M${P2(at(Q, k / M, -1))}L${P2(at(Q, k / M, -11))}`)}" stroke="${l}" stroke-opacity=".6"/>`;
    o += `<g fill="${c.i}" stroke="${l}" stroke-width="1.5">${seq(M, k => { const p = at(Q, (k + .5) / M, -4); return `<path transform="translate(${f(p[0])} ${f(p[1])}) scale(.62)" d="M0,7C-12,-1 -8,-9 -3,-7.5Q-.8,-6.8 0,-4Q.8,-6.8 3,-7.5C8,-9 12,-1 0,7Z"/>`; })}</g>`;
    o += `<path d="M${X},${X}H${W - X}V${H - X}H${X}Z" fill="${c.i}" stroke="${l}" stroke-width="1.1"/>`;
    const A = Array.from({ length: 10 }, (_, k) => [118 * (1 - k / 9) ** 1.15, 84 * (k / 9) ** 1.15]);
    const wing = '<path d="M5,-4C16,-17 30,-21 37,-17C41,-8 41,6 37,15C28,18 15,11 5,4Z"/><path d="M8,-2Q18,-7 25,-8M8,2Q16,5 22,5" fill="none" stroke-width=".9"/>';
    for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      o += `<g transform="translate(${x > 0 ? X : W - X} ${y > 0 ? X : H - X}) scale(${x} ${y})"><path d="M0,0L${P2(A[0])}${arcs(A)}Z" fill="#fff" stroke="${l}" stroke-width="1.2" filter="url(#s)"/>${dots(9, 1.3, l, k => [(A[k][0] + A[k + 1][0]) / 2 + 1.5, (A[k][1] + A[k + 1][1]) / 2 + 1.5])}<path d="M88,10Q50,30 12,62" fill="none" stroke="${c.s}" stroke-width="2" stroke-dasharray="6 5" stroke-linecap="round"/></g>`;
      o += `<g transform="translate(${x > 0 ? X + 8 : W - X - 8} ${y > 0 ? X + 7 : H - X - 7}) rotate(${-16 * x * y}) scale(.82)" fill="${c.b}" stroke="${l}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><g transform="scale(-1 1)">${wing}</g>${wing}<rect x="-6.5" y="-7" width="13" height="14" rx="4.5" fill="#fff"/></g>`;
    }
    return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" stroke-linejoin="round">${o}</svg>`);
  };
})();
