/* 角色、夥伴、圖示的 SVG，以及畫圖用的小工具；妖怪和場景在 yokai.js。
   若「AI 畫風工坊」產生過同一格的圖，會優先使用（見 ai.js）。 */
(function () {
  const RC = ['#8D9AA3', '#3E9B6E', '#3C7FC0', '#8A56C2', '#D9921A'];
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const sh = (c, k) => '#' + hex(c).map(v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, '0')).join(''); // k>0 變亮、k<0 變暗
  const grad = (id, c) => `<radialGradient id="${id}" cx=".34" cy=".22" r=".95"><stop offset="0" stop-color="${sh(c, .55)}"/><stop offset=".42" stop-color="${c}"/><stop offset="1" stop-color="${sh(c, -.45)}"/></radialGradient>`;
  const P = (d, f, s, w = 2.4, x = '') => `<path d="${d}" fill="${f}"${s ? ` stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"` : ''} ${x}/>`;
  const C = (x, y, r, f, s, w = 2.4, o = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"${s ? ` stroke="${s}" stroke-width="${w}"` : ''} ${o}/>`;
  const E = (x, y, a, b, f, o = 1) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" opacity="${o}"/>`;
  const RR = (x, y, w, h, r, f, s, sw = 2.4) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"${s ? ` stroke="${s}" stroke-width="${sw}"` : ''}/>`;
  const G = (t, b) => `<g transform="${t}">${b}</g>`;
  // 眼睛：眼白、虹膜、瞳孔、兩點高光；mood -1 生氣、1 想睡
  function eyes(x1, x2, y, r, iris, dark, mood = 0) {
    const one = (x, s) => C(x, y, r, '#FDFBF4', dark, 1.8) + C(x + s * r * .12, y + r * .1, r * .62, iris) + C(x + s * r * .12, y + r * .12, r * .34, '#14191d') + C(x - r * .2, y - r * .28, r * .22, '#fff') + C(x + r * .32, y + r * .36, r * .11, '#fff')
      + (mood < 0 ? P(`M${x - r * 1.25} ${y - r * (s > 0 ? 1.45 : .65)} L${x + r * 1.25} ${y - r * (s > 0 ? .65 : 1.45)}`, 'none', dark, 3.4) : mood > 0 ? P(`M${x - r} ${y - r * .1} A${r} ${r} 0 0 1 ${x + r} ${y - r * .1}Z`, sh(iris, .1), dark, 1.8) : '');
    return one(x1, 1) + one(x2, -1);
  }
  const fang = (x, y, w = 4, h = 6) => P(`M${x} ${y} l${w / 2} ${h} l${w / 2} ${-h}Z`, '#FFFDF2', '#3b2b2b', 1);

  const M = [], BG = []; // 妖怪和場景的圖在 yokai.js
  const ai = (k, cls, alt) => { const u = window.AIArt && AIArt.url(k); return u ? `<img src="${u}" class="${cls}" alt="${alt}" draggable="false">` : ''; };
  function mon(m) {
    const c = m.color, id = 'mg' + m.i;
    return ai('yo-' + m.i, 'mon', m.n) || `<svg viewBox="0 -12 160 150" class="mon" role="img" aria-label="${m.n}"><defs>${grad(id, c)}</defs>${E(80, 131, 62, 6, '#000', .25)}${M[m.i](`url(#${id})`, c, sh(c, -.68), sh(c, .5))}</svg>`;
  }

  // ---- 場景 ----
  const hill = (y, a, f, o = 1) => `<path d="M0 ${y} Q45 ${y - a} 90 ${y} T180 ${y} T270 ${y} T360 ${y} V220 H0Z" fill="${f}" opacity="${o}"/>`;
  function scene(i) { const [a, b, f] = BG[i]; return ai('jp-' + i, 'scene', '') || `<svg viewBox="0 0 360 210" preserveAspectRatio="xMidYMax slice" class="scene" aria-hidden="true"><defs><linearGradient id="sky${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="360" height="220" fill="url(#sky${i})"/>${f()}</svg>`; }

  // ---- 主角：外觀跟著 6 件裝備的階級變化 ----
  const look = g => { const on = Object.values(g.gear).filter(x => x.lv > 0); return on.length ? 1 + Math.max(...on.map(x => x.rar)) : 0; }; // 造型 0–5，給 AI 主角用
  function hero(g, plain) { // plain：一律用內建圖（連線時的隊友）
    if (!plain) for (let k = look(g); k >= 0; k--) { const h = ai('hero-' + k, 'hero', tr('你的角色')); if (h) return h; } // 這個階級還沒畫，就先用前一階的
    const e = k => g.gear[k], on = k => e(k).lv > 0, r = k => RC[e(k).rar], D = '#1d2a33', sk = '#EDBE94', id = 'h' + Object.values(g.gear).map(x => x.rar + (x.lv > 0 ? 'a' : 'b')).join('');
    const top = Math.max(...Object.values(g.gear).map(x => x.rar)), F = k => `url(#${id}${k})`;
    const fist = (x, y) => on('glove') ? C(x, y, 9.500, F('glove'), D, 2) + P(`M${x - 6} ${y - 3} q6 -5 12 0`, 'none', sh(r('glove'), .6), 2) + (e('glove').rar > 1 ? C(x, y + 1, 2.6, '#FFE68A', D, 1) : '') : C(x, y, 7, sk, D, 2) + P(`M${x - 5} ${y - 4} h10`, 'none', '#F5F0E4', 3.4);
    return `<svg viewBox="0 -4 100 136" class="hero" role="img" aria-label="${tr('你的角色')}"><defs>${Object.keys(g.gear).map(k => grad(id + k, r(k))).join('')}${grad(id + 's', sk)}${grad(id + 't', '#1A968C')}</defs>${top > 2 ? E(50, 66, 47, 60, RC[top], .2) : ''}${E(50, 126, 34, 5, '#000', .25)}
      ${on('cape') ? P('M35 48 Q10 80 12 116 Q22 110 30 119 Q40 112 50 120 Q60 112 70 119 Q78 110 88 116 Q90 80 65 48Z', F('cape'), D) + P('M32 62 Q24 88 25 110 M68 62 Q76 88 75 110', 'none', sh(r('cape'), -.4), 2) + (e('cape').rar > 1 ? P('M14 112 Q22 106 30 114 Q40 107 50 115 Q60 107 70 114 Q78 106 86 112', 'none', '#FFE68A', 2) : '') : ''}
      ${P('M36 84 L34 116 H46 L50 92 L54 116 H66 L64 84Z', '#33505F', D)}${P('M40 92 L39 112 M60 92 L61 112', 'none', '#557686', 2)}
      ${on('boots') ? P('M32 106 H47 V122 H26 Q26 114 32 113Z M53 106 H68 V113 Q74 114 74 122 H53Z', F('boots'), D) + P('M32 110 H47 M53 110 H68', 'none', sh(r('boots'), .6), 2) : P('M34 113 H46 V122 H27 Q28 115 34 115Z M54 113 H66 V115 Q72 115 73 122 H54Z', '#22303a', D) + P('M29 121 h16 M55 121 h16', 'none', '#fff', 2)}
      ${P('M35 52 Q22 56 18 74 L27 78 Q31 68 38 66Z M65 52 Q80 54 86 66 L78 73 Q72 66 62 66Z', F('s'), D)}
      ${P('M33 50 Q50 44 67 50 L65 74 Q64 88 50 88 Q36 88 35 74Z', F('t'), D)}${P('M42 48 Q50 57 58 48', F('s'), D, 1.8)}${P('M39 62 Q50 68 61 62 M50 66 V80', 'none', '#0f665f', 1.8)}
      ${on('belt') ? RR(33, 78, 34, 9, 3, F('belt'), D, 2) + RR(45, 76, 10, 13, 2, '#FFE08A', D, 1.8) : P('M35 82 H65', 'none', '#0f665f', 3)}
      ${on('charm') ? P('M41 50 Q50 64 59 50', 'none', '#E8D9A8', 1.8) + P('M50 57 l5 6 l-5 7 l-5 -7Z', F('charm'), D, 1.6) + C(48.500, 61, 1.2, '#fff') : ''}
      ${fist(21, 80)}${fist(84, 70)}
      ${P('M31 30 Q30 10 50 10 Q70 10 69 30 Q68 47 50 48 Q32 47 31 30Z', F('s'), D)}${P('M29 32 Q26 8 48 5 Q58 0 66 8 Q76 14 71 32 Q68 22 60 20 Q52 24 44 19 Q34 22 29 32Z', '#3A2A22', D)}${P('M38 12 Q46 8 54 10', 'none', '#7a5a48', 2.4)}
      ${on('helm') ? P('M27 31 Q26 4 50 3 Q74 4 73 31 L66 33 Q66 21 50 21 Q34 21 34 33Z', F('helm'), D) + P('M50 3 V21', 'none', sh(r('helm'), .6), 3) + (e('helm').rar > 1 ? P('M27 22 Q14 14 16 2 Q26 6 32 14Z M73 22 Q86 14 84 2 Q74 6 68 14Z', '#F3E3BE', D, 2) : '') : P('M29 26 Q50 17 71 26 L70 20 Q50 11 30 20Z', '#DE3428', D, 1.8)}
      ${E(42, 32, 3, 3.8, '#fff')}${E(58, 32, 3, 3.8, '#fff')}${C(42.500, 32.500, 2.2, '#2b1a12')}${C(57.500, 32.500, 2.2, '#2b1a12')}${C(43.200, 31.400, .8, '#fff')}${C(58.200, 31.400, .8, '#fff')}${P('M37 26 L46 28 M63 26 L54 28', 'none', '#3A2A22', 2.4)}${P('M44 40 Q50 45 57 39', 'none', '#7b2f1c', 2.2)}${E(37, 38, 3, 1.8, '#E8876C', .5)}${E(63, 38, 3, 1.8, '#E8876C', .5)}</svg>`;
  }
  // ---- 夥伴 ----
  const pf = (y = 36, m = '#5b3a2a') => [24, 40].map(x => E(x, y, 3.6, 4.4, '#1d1512') + C(x - 1, y - 1.6, 1.4, '#fff')).join('') + E(32, y + 6, 2.4, 1.8, m) + P(`M27 ${y + 9} Q32 ${y + 13} 37 ${y + 9}`, 'none', m, 1.6) + E(17, y + 6, 3, 1.8, '#F08F8F', .6) + E(47, y + 6, 3, 1.8, '#F08F8F', .6);
  const PET = {
    mouse: ['#CFA688', f => C(16, 18, 11, f, '#5b3a2a', 2) + C(48, 18, 11, f, '#5b3a2a', 2) + C(16, 19, 6, '#F3B9B0') + C(48, 19, 6, '#F3B9B0') + P('M12 40 Q12 18 32 18 Q52 18 52 40 Q52 58 32 58 Q12 58 12 40Z', f, '#5b3a2a', 2) + pf() + P('M20 56 H44', 'none', '#4d5b64', 3) + RR(13, 50, 7, 12, 2, '#33424c', '#141c22', 1.4) + RR(44, 50, 7, 12, 2, '#33424c', '#141c22', 1.4)],
    cat: ['#EFA24E', f => P('M12 28 L12 4 L28 15Z M52 28 L52 4 L36 15Z', f, '#6e3a0c', 2) + P('M15 20 L16 10 L23 16Z M49 20 L48 10 L41 16Z', '#F6B6A6') + P('M10 38 Q10 14 32 14 Q54 14 54 38 Q54 58 32 58 Q10 58 10 38Z', f, '#6e3a0c', 2) + P('M32 15 V24 M25 16 L27 23 M39 16 L37 23', 'none', '#A85A17', 2.4) + pf() + P('M6 38 h8 M6 43 h8 M50 38 h8 M50 43 h8', 'none', '#6e3a0c', 1.2) + P('M26 54 a6 6 0 0 1 12 0', 'none', '#33424c', 2.4) + C(32, 58, 5, '#33424c', '#141c22', 1.4)],
    snake: ['#5DBB7B', f => P('M8 54 Q4 40 22 42 Q48 48 56 38 Q62 54 44 58 Q22 62 8 54Z', f, '#1f5533', 2) + P('M16 52 l6 -4 M28 54 l6 -4 M40 53 l6 -4', 'none', '#D7F0A8', 2.4) + P('M12 28 Q12 8 32 8 Q52 8 52 28 Q52 46 32 46 Q12 46 12 28Z', f, '#1f5533', 2) + P('M26 12 l6 5 l6 -5', 'none', '#D7F0A8', 2.6) + pf(27, '#1f5533') + P('M32 40 v7 l-3 4 M32 47 l3 4', 'none', '#D2301F', 1.8)],
    panda: ['#F5F6F2', f => C(14, 16, 9, '#26323A', '#0f161a', 2) + C(50, 16, 9, '#26323A', '#0f161a', 2) + P('M9 38 Q9 14 32 14 Q55 14 55 38 Q55 58 32 58 Q9 58 9 38Z', f, '#26323A', 2) + G('rotate(18 23 36)', E(23, 36, 7, 9, '#26323A')) + G('rotate(-18 41 36)', E(41, 36, 7, 9, '#26323A')) + pf(36, '#26323A') + P('M52 58 Q56 36 60 22 M57 38 l6 -4 M58 30 l-6 -4', 'none', '#4E9A4E', 3)]
  };
  const pet = k => ai('pet-' + k, 'pet', '') || `<svg viewBox="0 0 64 64" class="pet" aria-hidden="true"><defs>${grad('pt' + k, PET[k][0])}</defs>${E(32, 60, 20, 3, '#000', .2)}${PET[k][1](`url(#pt${k})`)}</svg>`;

  const I = {
    home: 'M3 11 L12 4 L21 11 M6 9 V20 H18 V9', book: 'M4 5 Q8 3 12 6 Q16 3 20 5 V19 Q16 17 12 20 Q8 17 4 19Z M12 6 V20', sword: 'M20 4 L9 15 M20 4 V8 L11 17 M20 4 H16 L7 13 M5 13 L11 19 M4 20 L8 16',
    gear: 'M12 3 L20 6 V12 Q19 18 12 21 Q5 18 4 12 V6Z M9 12 L11 14 L15 9', me: 'M12 4 a4 4 0 1 0 .01 0 M4 21 Q5 14 12 14 Q19 14 20 21', x: 'M6 6 L18 18 M18 6 L6 18', gold: 'M12 3 a9 9 0 1 0 .01 0 M12 8 V16 M9.5 12 H14.5',
    stone: 'M7 4 H17 L21 10 L12 21 L3 10Z M3 10 H21', essence: 'M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5Z', energy: 'M13 2 L5 14 H11 L10 22 L19 9 H13Z', snack: 'M12 7 Q6 3 4 10 Q4 18 9 21 Q12 19 15 21 Q20 18 20 10 Q18 3 12 7 M12 7 Q12 4 15 2',
    xp: 'M5 15 L12 8 L19 15 M5 20 L12 13 L19 20', check: 'M5 12 L10 17 L19 7', next: 'M9 5 L16 12 L9 19', down: 'M5 9 L12 16 L19 9', back: 'M15 5 L8 12 L15 19', moon: 'M19 14 A8 8 0 1 1 10 5 A7 7 0 0 0 19 14Z', run: 'M14 4 a1.6 1.6 0 1 0 .01 0 M7 10 L12 8 L15 12 L19 12 M12 8 L10 14 L14 17 L13 21 M10 14 L8 18 L4 18', lock: 'M6 11 H18 V20 H6Z M8.5 11 V8 a3.5 3.5 0 0 1 7 0 V11', play: 'M7 4 L20 12 L7 20Z', pause: 'M8 5 V19 M16 5 V19'
  };
  const ic = (k, c = '') => `<svg viewBox="0 0 24 24" class="ic ${c}" aria-hidden="true"><path d="${I[k]}"/></svg>`;
  window.Art = { RC, mon, look, hero, pet, scene, ic, _: { P, C, E, RR, G, sh, eyes, fang, hill, M, BG } };
})();
