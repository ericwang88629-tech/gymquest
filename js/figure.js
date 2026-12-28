/* 人形圖引擎：固定骨長 + 兩段 IK，肌肉由藍綠（拉伸）漸變到紅（出力） */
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
  const f = v => v.map(n => n.toFixed(1)).join(',');
  const bone = (pts, w, cls = 'bd') => `<polyline points="${pts.map(f).join(' ')}" class="${cls}" stroke-width="${w}"/>`;
  function patch(A, B, side, t0, t1, off, w, col) { // 沿骨段偏移的肌肉塊
    const d = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, u = [(B[0] - A[0]) / d, (B[1] - A[1]) / d];
    const n = [u[1] * side, -u[0] * side], P = t => [A[0] + u[0] * d * t + n[0] * off, A[1] + u[1] * d * t + n[1] * off];
    return `<polyline points="${f(P(t0))} ${f(P(t1))}" class="mus" stroke="${col}" stroke-width="${w}"/>`;
  }
  const toe = (k, ft, fixed) => { if (fixed) return fixed; const a = Math.atan2(ft[1] - k[1], ft[0] - k[0]) / R - 90; return at(ft, a, 13); };
  function muscles(j, ms, col) {
    const M = {
      quad: () => patch(j.hip, j.knee, 1, .22, .85, 4, 9, col), ham: () => patch(j.hip, j.knee, -1, .25, .88, 4, 9, col),
      glute: () => patch(j.hip, j.sho, 1, -.08, .1, 7, 13, col), calf: () => patch(j.knee, j.foot, -1, .12, .5, 3, 8, col),
      chest: () => patch(j.hip, j.sho, -1, .66, .9, 5, 11, col), abs: () => patch(j.hip, j.sho, -1, .18, .55, 5, 9, col),
      lat: () => patch(j.hip, j.sho, 1, .42, .85, 5, 11, col), delt: () => `<circle cx="${j.sho[0]}" cy="${j.sho[1]}" r="8" fill="${col}"/>`,
      bi: () => patch(j.sho, j.elb, 1, .3, .8, 2.5, 7, col), tri: () => patch(j.sho, j.elb, -1, .25, .8, 2.5, 7, col)
    };
    return ms.map(m => M[m] ? M[m]() : '').join('');
  }
  function side(ex, p) {
    const j = solve(ex, p), col = mix(ex.poseFn ? (1 + Math.sin(p * Math.PI * 2)) / 2 : p), arm = ex.m.filter(m => /bi|tri|delt/.test(m)), body = ex.m.filter(m => !/bi|tri|delt/.test(m));
    let far = '';
    if (j.foot2) far += bone([j.hip, j.knee2, j.foot2, toe(j.knee2, j.foot2)], 11, 'bd far');
    if (j.hand2) far += bone([j.sho, j.elb2, j.hand2], 8, 'bd far');
    return `<g class="eq">${ex.eq(j, p)}</g>${far}${bone([j.hip, j.knee, j.foot, toe(j.knee, j.foot, j.toe)], 13)}${bone([j.hip, j.sho], 20)}${muscles(j, body, col)}<circle cx="${j.head[0]}" cy="${j.head[1]}" r="11" class="hd"/>${bone([j.sho, j.elb, j.hand], 10)}${muscles(j, arm, col)}`;
  }
  function front(ex, p) {
    const q = { ua: lerp(ex.pose[0].ua, ex.pose[1].ua, p), fa: lerp(ex.pose[0].fa, ex.pose[1].fa, p) }, cx = 130, col = mix(p);
    const s1 = [cx + 19, 52], s2 = [cx - 19, 52], e1 = at(s1, q.ua, 28), h1 = at(e1, q.fa, 26), mir = P => [2 * cx - P[0], P[1]];
    const j = { hand: h1, hand2: mir(h1) };
    return `${bone([[cx + 9, 100], [cx + 14, 140], [cx + 15, 178]], 13)}${bone([[cx - 9, 100], [cx - 14, 140], [cx - 15, 178]], 13)}<path d="M${cx - 20} 48 H${cx + 20} L${cx + 13} 102 H${cx - 13}Z" class="bdf"/><circle cx="${cx}" cy="28" r="11" class="hd"/>${bone([s1, e1, h1], 10)}${bone([s2, mir(e1), mir(h1)], 10)}${ex.m.includes('chest') ? `<ellipse cx="${cx - 9}" cy="64" rx="8" ry="9" fill="${col}"/><ellipse cx="${cx + 9}" cy="64" rx="8" ry="9" fill="${col}"/>` : `<circle cx="${s1[0]}" cy="${s1[1]}" r="8" fill="${col}"/><circle cx="${s2[0]}" cy="${s2[1]}" r="8" fill="${col}"/>`}<g class="eq">${ex.eq(j)}</g>`;
  }
  window.Figure = {
    solve, LEN,
    svg(ex, p, marks) {
      const mk = marks ? ex.setup.map((s, i) => `<g class="mk"><circle cx="${s[1][0]}" cy="${s[1][1]}" r="9"/><text x="${s[1][0]}" y="${s[1][1] + 4}">${i + 1}</text></g>`).join('') : '';
      return `<line x1="14" y1="${ex.gy || 187}" x2="246" y2="${ex.gy || 187}" class="gr"/>${ex.front ? front(ex, p) : side(ex, p)}${mk}`;
    }
  };
})();
