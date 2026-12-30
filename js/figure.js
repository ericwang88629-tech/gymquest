/* 人形圖引擎：固定骨長 + 兩段 IK 算關節，再用有粗細變化的輪廓畫出身體。
   肌肉由藍綠（拉伸）漸變到紅（出力）。顏色都走 CSS 變數，換介面風格時會跟著變。 */
(function () {
  const LEN = { torso: 52, ua: 28, fa: 26, th: 42, sh: 42 };
  const R = Math.PI / 180;
  const at = (p, deg, l) => [p[0] + Math.cos(deg * R) * l, p[1] + Math.sin(deg * R) * l];
  const lerp = (a, b, p) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * p) : a + (b - a) * p;
  function ik(A, T, a, b, s) {
    let dx = T[0] - A[0], dy = T[1] - A[1], d = Math.hypot(dx, dy);
    d = Math.max(Math.abs(a - b) + .5, Math.min(a + b - .5, d));
    const base = Math.atan2(dy, dx) / R, off = Math.acos((a * a + d * d - b * b) / (2 * a * d)) / R;
    return [at(A, base + s * off, a), at(A, base, d)];
  }
  function mix(p) { // teal → 中性 → red
    const c0 = [18, 150, 140], c1 = [214, 176, 120], c2 = [222, 52, 40];
    const c = p < .5 ? lerp(c0, c1, p * 2) : lerp(c1, c2, p * 2 - 1);
    return `rgb(${c.map(Math.round)})`;
  }
  function solve(ex, p) {
    let q;
    if (ex.poseFn) q = ex.poseFn(p * Math.PI * 2);
    else { q = {}; for (const k in ex.pose[0]) q[k] = lerp(ex.pose[0][k], ex.pose[1][k], p); }
    const j = { hip: q.hip, toe: q.toe, sho: at(q.hip, q.t, LEN.torso) };
    j.head = at(j.sho, q.t, 19);
    const limb = (root, tgt, a1, a2, l1, l2, s) => tgt ? ik(root, tgt, l1, l2, s) : (() => { const m = at(root, a1, l1); return [m, at(m, a2, l2)]; })();
    [j.knee, j.foot] = limb(j.hip, q.foot, q.th, q.sh, LEN.th, LEN.sh, q.kb);
    [j.elb, j.hand] = limb(j.sho, q.hand, q.ua, q.fa, LEN.ua, LEN.fa, q.eb);
    if (q.foot2 || q.th2 !== undefined) [j.knee2, j.foot2] = limb(j.hip, q.foot2, q.th2, q.sh2, LEN.th, LEN.sh, q.kb);
    if (q.hand2 || q.ua2 !== undefined) [j.elb2, j.hand2] = limb(j.sho, q.hand2, q.ua2, q.fa2, LEN.ua, LEN.fa, q.eb2 || 1);
    return j;
  }
  const f = v => v[0].toFixed(1) + ' ' + v[1].toFixed(1);
  // 骨段座標系：t 沿骨頭 0–1，off 往身體前側為正
  function frame(A, B, side = 1) {
    const d = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, u = [(B[0] - A[0]) / d, (B[1] - A[1]) / d], n = [u[1] * side, -u[0] * side];
    return (t, off) => [A[0] + u[0] * d * t + n[0] * off, A[1] + u[1] * d * t + n[1] * off];
  }
  // 兩端粗細不同、前後可以各自鼓起的肢體；sh 往前側平移，用來疊亮面
  function limb(A, B, ra, rb, bf, bb, cls, k = 1, sh = 0) {
    const P = frame(A, B), a = ra * k, b = rb * k;
    return `<path class="${cls}" d="M${f(P(0, a + sh))}C${f(P(.3, a + bf + sh))} ${f(P(.68, b + bf * .7 + sh))} ${f(P(1, b + sh))}A${b.toFixed(1)} ${b.toFixed(1)} 0 0 1 ${f(P(1, -b + sh))}C${f(P(.68, -b - bb * .7 + sh))} ${f(P(.3, -a - bb + sh))} ${f(P(0, -a + sh))}A${a.toFixed(1)} ${a.toFixed(1)} 0 0 1 ${f(P(0, a + sh))}Z"/>`;
  }
  const part = (A, B, ra, rb, bf, bb, far) => limb(A, B, ra, rb, bf, bb, far ? 'sk3' : 'sk') + (far ? '' : limb(A, B, ra, rb, bf * .7, bb * .3, 'sk2', .58, ra * .2));
  function blob(pts, cls, attr = '') { // 通過所有點的平滑封閉曲線
    const n = pts.length, g = i => pts[(i + n) % n]; let s = 'M' + f(pts[0]);
    for (let i = 0; i < n; i++) { const a = g(i - 1), b = g(i), c = g(i + 1), e = g(i + 2); s += `C${f([b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6])} ${f([c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6])} ${f(c)}`; }
    return `<path class="${cls}" ${attr} d="${s}Z"/>`;
  }
  function shoe(F, K, T, far) { // 鞋底永遠朝向膝蓋的反方向
    const d = Math.hypot(T[0] - F[0], T[1] - F[1]) || 1, e = [(T[0] - F[0]) / d, (T[1] - F[1]) / d]; let m = [-e[1], e[0]];
    if (m[0] * (K[0] - F[0]) + m[1] * (K[1] - F[1]) > 0) m = [-m[0], -m[1]];
    return `<g transform="matrix(${[...e, ...m, ...F].map(v => v.toFixed(3)).join(' ')})"><path class="${far ? 'sho3' : 'sho'}" d="M-5.4 -5.6C-7.6 -1 -7.4 4 -6.4 5H17C17.6 2 14.6 .4 11.4 -.4C8 -1.4 6 -3.6 5.2 -6Z"/><path class="sole" d="M-6.8 4H17.4C18 6 16.8 6.8 15 6.8H-5C-6.6 6.8 -7.2 5.6 -6.8 4Z"/>${far ? '' : '<path class="lace" d="M4.6 -2.6L7.6 -4.2M7 -1L9.8 -2.6"/>'}</g>`;
  }
  const toe = (k, ft, fixed) => { if (fixed) return fixed; const a = Math.atan2(ft[1] - k[1], ft[0] - k[0]) / R - 90; return at(ft, a, 13); };
  const leg = (H, K, F, T, far) => part(K, F, 5.9, 3.7, .4, 3.4, far) + part(H, K, 9.4, 6.2, 1.8, 1.2, far) + limb(H, lerp(H, K, .4), 10.6, 9.6, .8, .6, far ? 'pt3' : 'pt') + shoe(F, K, T, far);
  const arm = (S, E, H, far) => part(S, E, 6.4, 4.5, .9, 1.1, far) + part(E, H, 4.7, 3, 1, 1.2, far) + `<circle cx="${H[0].toFixed(1)}" cy="${H[1].toFixed(1)}" r="4.3" class="${far ? 'sk3' : 'sk'}"/>`;
  function torso(H, S) {
    const P = frame(H, S, -1), p = a => a.map(q => P(q[0], q[1]));
    return blob(p([[-.12, 6.5], [.08, 8.6], [.34, 7.6], [.58, 9.8], [.78, 11], [.96, 7.6], [1.06, 1], [1, -6.6], [.8, -10.2], [.55, -8.6], [.32, -6.6], [.08, -9.6], [-.12, -8]]), 'ct')
      + blob(p([[.12, 6.4], [.36, 5.4], [.6, 7.6], [.8, 8.6], [.92, 5], [.7, 1], [.4, 0], [.16, 1]]), 'ct2')
      + blob(p([[-.14, 6.6], [.06, 9], [.13, 8.6], [.13, -9.2], [.04, -10.6], [-.12, -9]]), 'pt');
  }
  const head = (h, t) => `<g transform="translate(${f(h)}) rotate(${(t + 90).toFixed(1)})"><path class="sk" d="M-9 -2C-9.4 -12 7.6 -13.4 9 -4.4C9.2 -2.6 9 -1 10.7 1.4C11 2.3 9.5 2.7 9.3 3.4C9.6 4.6 9.2 5.8 8.9 7C8.4 10.4 4.6 11 1.2 10.2C-4 9 -8.4 5 -9 -2Z"/><path class="sk2" d="M3 -5C6 -6.4 8 -5 8.2 -3.4C8.4 -1.4 8.2 0 9 1.6C8.2 3.4 8.6 5 7.6 7.4C5 8 3 5 2.6 1Z"/><path class="hr" d="M-9.8 .4C-12 -14.4 8 -16.6 9.6 -4.8C5.6 -7.6 1 -6.6 -.4 -2C-1.4 1.6 -4 4.8 -7 5C-8.8 3.6 -9.6 2 -9.8 .4Z"/><ellipse cx="-1.2" cy="1.4" rx="1.9" ry="2.7" class="sk"/></g>`;
  // ---- 肌肉：紡錘形加上肌纖維紋路，出力越多外圍光暈越明顯 ----
  function belly(P, t0, t1, off, w, c, fib = 3) {
    const k = (t1 - t0) * .3, h = w * .68, len = (a, b) => `M${f(P(t0, off))}C${f(P(t0 + k, off + a))} ${f(P(t1 - k, off + a))} ${f(P(t1, off))}${b === undefined ? '' : `C${f(P(t1 - k, off + b))} ${f(P(t0 + k, off + b))} ${f(P(t0, off))}Z`}`;
    return `<path d="${len(h * 1.5, -h * 1.5)}" fill="${c.v}" opacity="${c.g}"/><path d="${len(h, -h)}" fill="${c.v}"/><path d="${len(h * .82, h * .1)}" fill="#fff" opacity=".2"/><path class="fib" d="${Array.from({ length: fib }, (_, i) => len(h * (.5 - i / (fib - 1 || 1)))).join('')}"/>`;
  }
  const cap = (x, y, r, c) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r * 1.45}" fill="${c.v}" opacity="${c.g}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${c.v}"/><ellipse cx="${(x + r * .2).toFixed(1)}" cy="${(y - r * .35).toFixed(1)}" rx="${r * .5}" ry="${r * .36}" fill="#fff" opacity=".28"/>`;
  function mass(pts, fib, c) { // 臀部、三角肌這種塊狀肌肉
    const m = [0, 1].map(i => pts.reduce((a, q) => a + q[i], 0) / pts.length), big = k => pts.map(q => [m[0] + (q[0] - m[0]) * k, m[1] + (q[1] - m[1]) * k]);
    return blob(big(1.28), '', `fill="${c.v}" opacity="${c.g}"`) + blob(pts, '', `fill="${c.v}"`) + blob(big(.6), '', 'fill="#fff" opacity=".16"') + `<path class="fib" d="${fib.map(q => `M${f(q[0])}L${f(q[1])}`).join('')}"/>`;
  }
  function muscles(j, ms, c) {
    const T = frame(j.hip, j.sho, -1), th = frame(j.hip, j.knee), sh = frame(j.knee, j.foot), ua = frame(j.sho, j.elb);
    const M = {
      quad: () => belly(th, .16, .95, 3.6, 9.5, c), ham: () => belly(th, .18, .96, -3.8, 9, c), calf: () => belly(sh, .02, .62, -3.2, 8, c),
      glute: () => mass([T(.2, -4), T(.1, -9.8), T(-.03, -11), th(.1, -10.4), th(.27, -7), th(.12, -1.5)], [[T(.12, -8.6), th(.2, -7.6)], [T(.15, -6.4), th(.19, -5)], [T(.16, -4), th(.15, -2.8)]], c),
      chest: () => belly(T, .56, 1, 5.2, 11, c), lat: () => belly(T, .32, .96, -4.4, 11, c),
      abs: () => belly(T, .08, .62, 4.4, 8, c, 1) + `<path class="fib" d="${[.22, .34, .46].map(t => `M${f(T(t, 1.6))}L${f(T(t, 7.2))}`).join('')}"/>`,
      delt: () => mass([ua(-.27, 0), ua(-.12, 6.4), ua(.18, 7), ua(.54, 1), ua(.18, -7), ua(-.12, -6.4)], [[ua(-.1, 4), ua(.42, 1.4)], [ua(-.16, 0), ua(.44, .2)], [ua(-.1, -4), ua(.42, -1)]], c), bi: () => belly(ua, .16, .92, 2, 7, c, 2), tri: () => belly(ua, .12, .92, -2, 7.2, c, 2)
    };
    return ms.map(m => M[m] ? M[m]() : '').join('');
  }
  const tone = p => ({ v: mix(p), g: (.08 + .24 * Math.max(0, Math.min(1, p))).toFixed(2) });
  const gear = s => s ? `<g class="eq eqs" transform="translate(1.3 1.8)">${s}</g><g class="eq">${s}</g>` : '';
  function side(ex, p) {
    const j = solve(ex, p), c = tone(ex.poseFn ? (1 + Math.sin(p * Math.PI * 2)) / 2 : p), onArm = m => /^(bi|tri|delt)$/.test(m), sh2 = v => [v[0] + 2.6, v[1] - 1.4], T1 = toe(j.knee, j.foot, j.toe);
    // 沒有另外指定遠側手腳時，把近側往後錯開一點畫暗面，做出厚度
    const far = (j.foot2 ? leg(sh2(j.hip), j.knee2, j.foot2, toe(j.knee2, j.foot2), 1) : leg(sh2(j.hip), sh2(j.knee), sh2(j.foot), sh2(T1), 1)) + (j.hand2 ? arm(j.sho, j.elb2, j.hand2, 1) : arm(sh2(j.sho), sh2(j.elb), sh2(j.hand), 1));
    const t = Math.atan2(j.sho[1] - j.hip[1], j.sho[0] - j.hip[0]) / R;
    return gear(ex.eq(j, p)) + far + limb(j.sho, j.head, 5.4, 4.6, 0, 0, 'sk') + head(j.head, t) + torso(j.hip, j.sho) + leg(j.hip, j.knee, j.foot, T1) + muscles(j, ex.m.filter(m => !onArm(m)), c) + arm(j.sho, j.elb, j.hand) + muscles(j, ex.m.filter(onArm), c);
  }
  function front(ex, p) {
    const q = { ua: lerp(ex.pose[0].ua, ex.pose[1].ua, p), fa: lerp(ex.pose[0].fa, ex.pose[1].fa, p) }, cx = 130, c = tone(p);
    const s1 = [cx + 19, 53], e1 = at(s1, q.ua, 28), h1 = at(e1, q.fa, 26), mir = P => [2 * cx - P[0], P[1]], j = { hand: h1, hand2: mir(h1) }, two = s => s + `<g transform="matrix(-1 0 0 1 ${2 * cx} 0)">${s}</g>`, W = a => [...a.map(v => [cx + v[0], v[1]]), ...a.slice().reverse().map(v => [cx - v[0], v[1]])];
    const chest = ex.m.includes('chest');
    return two(part([cx + 9, 102], [cx + 13, 140], 8.8, 5.8, 1.6, .8) + part([cx + 13, 140], [cx + 14, 176], 5.6, 3.6, 1.8, 1.4) + `<path class="sho" d="M${cx + 9} 177C${cx + 8} 184 ${cx + 9} 187 ${cx + 12} 187H${cx + 19}C${cx + 22} 187 ${cx + 21} 181 ${cx + 18} 176Z"/>` + limb([cx + 8, 101], [cx + 11.5, 122], 10.4, 9.4, 0, 0, 'pt'))
      + limb([cx, 50], [cx, 30], 6, 5, 0, 0, 'sk') + blob(W([[7, 44], [17, 47], [20, 56], [17, 70], [12.5, 86], [14.5, 102]]), 'ct') + blob(W([[4, 52], [12, 54], [13, 66], [8, 84]]), 'ct2')
      + `<ellipse cx="${cx}" cy="27" rx="9" ry="11.4" class="sk"/><ellipse cx="${cx}" cy="29" rx="6.4" ry="7.8" class="sk2"/><path class="hr" d="M${cx - 9.8} 27C${cx - 12} 9 ${cx + 12} 9 ${cx + 9.8} 27C${cx + 8} 19 ${cx + 4} 18.6 ${cx} 18.6S${cx - 8} 19 ${cx - 9.8} 27Z"/>`
      + two(part(s1, e1, 6.6, 4.7, 1, 1) + part(e1, h1, 4.8, 3.1, 1, 1) + `<circle cx="${h1[0].toFixed(1)}" cy="${h1[1].toFixed(1)}" r="4.3" class="sk"/>` + (chest ? `<path d="M${cx + 1.4} 55C${cx + 9} 51 ${cx + 17} 54 ${cx + 17.6} 60C${cx + 17} 70 ${cx + 6} 73 ${cx + 1.4} 68Z" fill="${c.v}"/><path class="fib" d="M${cx + 3} 59Q${cx + 10} 57 ${cx + 16} 58M${cx + 3} 63Q${cx + 10} 63 ${cx + 16} 61M${cx + 3} 67Q${cx + 9} 68 ${cx + 14} 65"/>` : cap(s1[0], s1[1], 7.4, c)))
      + gear(ex.eq(j));
  }
  window.Figure = {
    solve, LEN,
    svg(ex, p, marks) {
      const g = ex.gy || 187, mk = marks ? ex.setup.map((s, i) => `<g class="mk"><circle cx="${s[1][0]}" cy="${s[1][1]}" r="9"/><text x="${s[1][0]}" y="${s[1][1] + 4}">${i + 1}</text></g>`).join('') : '';
      return `<path class="gd" d="M10 ${g}H250V${g + 9}H10Z"/><line x1="10" y1="${g}" x2="250" y2="${g}" class="gr"/>${ex.front ? front(ex, p) : side(ex, p)}${mk}`;
    }
  };
})();