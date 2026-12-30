/* 客製課表引擎。
   流程：訓練天數決定分化 → 每天的動作模式挑出適合的動作 → 用每週各肌群目標組數與可用時間分配組數。
   組數以「主要肌群算 1、協同肌群算 0.5」計。標「設計」者為本 App 的取捨，不是文獻原文。 */
(function () {
  const MUS = { chest: tr('胸'), back: tr('背'), delt: tr('肩（前中）'), rear: tr('後三角'), bi: tr('二頭'), tri: tr('三頭'), quad: tr('大腿前側'), ham: tr('腿後側'), glute: tr('臀'), calf: tr('小腿'), core: tr('核心') };
  const V = {
    legpress: { quad: 1, glute: .5 }, squat: { quad: 1, glute: .5, core: .3 }, rdl: { ham: 1, glute: 1, back: .3 }, legext: { quad: 1 }, legcurl: { ham: 1 }, hipthrust: { glute: 1, ham: .5 },
    chestpress: { chest: 1, tri: .5, delt: .5 }, incline: { chest: 1, delt: .5, tri: .5 }, pushup: { chest: 1, tri: .5, delt: .5, core: .3 }, pulldown: { back: 1, bi: .5 }, row: { back: 1, bi: .5, rear: .5 }, dbrow: { back: 1, bi: .5, rear: .5 },
    shoulderpress: { delt: 1, tri: .5 }, lateral: { delt: 1 }, curl: { bi: 1 }, pushdown: { tri: 1 }, plank: { core: 1 }, deadbug: { core: 1 },
    bsquat: { quad: 1, glute: .5, core: .3 }, deadlift: { ham: 1, glute: 1, back: .5 }, bench: { chest: 1, tri: .5, delt: .5 }, ohp: { delt: 1, tri: .5, core: .3 }, bbrow: { back: 1, bi: .5, rear: .5 }, pullup: { back: 1, bi: .5 }, bss: { quad: 1, glute: 1 }, calf: { calf: 1 }, fly: { chest: 1 }, facepull: { rear: 1, back: .3 }, skull: { tri: 1 }, dip: { chest: 1, tri: 1 }, legraise: { core: 1 }, cablecrunch: { core: 1 },
    wallpush: { chest: 1, tri: .5, delt: .5 }, flpush: { chest: 1, tri: .5, delt: .5, core: .3 }, decline: { chest: 1, delt: .5, tri: .5, core: .3 }, pike: { delt: 1, tri: .5 }, diamond: { tri: 1, chest: .5, delt: .3 }, benchdip: { tri: 1, chest: .3 },
    doorrow: { back: 1, bi: .5, rear: .5 }, invrow: { back: 1, bi: .5, rear: .5 }, ytw: { rear: 1, back: .5 }, superman: { back: 1, glute: .5 }, towelcurl: { bi: 1 },
    chairsquat: { quad: 1, glute: .5 }, airsquat: { quad: 1, glute: .5 }, lunge: { quad: 1, glute: .5 }, glutebridge: { glute: 1, ham: .5 }, slglute: { glute: 1, ham: .5 }, slidecurl: { ham: 1, glute: .5 }, slrdl: { ham: 1, glute: 1 }, sideplank: { core: 1 }, birddog: { core: 1 }, mtclimb: { core: 1 }
  };
  const LVL = { easy: [tr('輕鬆'), .7, 1, tr('組數較少，每組留較多餘力')], std: [tr('標準'), 1, 0, tr('多數人適合')], hard: [tr('進階'), 1.25, -1, tr('組數較多，更接近力竭')], max: [tr('高強度'), 1.5, -1, tr('訓練量最高，恢復要跟得上')] };
  const STY = { auto: [tr('依目標安排'), ''], hyp: [tr('增肌'), tr('中等次數，接近力竭')], str: [tr('最大肌力'), tr('主項低次數、大重量、休息久')], end: [tr('肌耐力'), tr('高次數、休息短')], fit: [tr('均衡'), tr('每組 8–12 下')] };
  const RATIO = { chest: 1, back: 1.1, delt: .8, rear: .4, bi: .6, tri: .6, quad: 1, ham: .75, glute: .75, calf: .5, core: .5 };
  // 動作模式：前面優先；有經驗者先自由重量，新手先器械
  const PAT = {
    hp: ['bench', 'chestpress', 'pushup', 'dip'], ip: ['incline', 'dip', 'chestpress', 'pushup'], vp: ['ohp', 'shoulderpress'], vpull: ['pullup', 'pulldown', 'dbrow'], hpull: ['bbrow', 'row', 'dbrow'],
    knee: ['bsquat', 'legpress', 'squat'], hinge: ['deadlift', 'rdl', 'hipthrust'], hinge2: ['rdl', 'hipthrust', 'legcurl'], single: ['bss', 'legpress', 'squat', 'hipthrust'], glute: ['hipthrust', 'bss'], qiso: ['legext', 'bss', 'squat'], hiso: ['legcurl', 'rdl', 'hipthrust'],
    side: ['lateral'], rear: ['facepull', 'dbrow'], ciso: ['fly', 'pushup'], bi: ['curl'], tri: ['pushdown', 'skull'], tri2: ['skull', 'pushdown'], calf: ['calf'], core: ['plank', 'deadbug', 'cablecrunch', 'legraise']
  };
  // 徒手課表用的動作模式，難的排前面；實際用哪一級由經驗和紀錄決定
  const PATB = {
    hp: ['decline', 'flpush', 'pushup', 'wallpush'], ip: ['decline', 'flpush', 'pushup', 'wallpush'], vp: ['pike', 'flpush', 'pushup', 'wallpush'], vpull: ['invrow', 'doorrow', 'superman'], hpull: ['invrow', 'doorrow', 'ytw'],
    knee: ['bss', 'lunge', 'airsquat', 'chairsquat'], hinge: ['slrdl', 'slidecurl'], hinge2: ['slidecurl', 'slrdl'], single: ['bss', 'lunge', 'airsquat', 'chairsquat'], glute: ['slglute', 'glutebridge'], qiso: ['airsquat', 'lunge', 'bss', 'chairsquat'], hiso: ['slidecurl', 'slrdl'],
    side: ['pike', 'ytw'], rear: ['ytw', 'superman'], ciso: ['flpush', 'pushup', 'wallpush'], bi: ['towelcurl'], tri: ['diamond', 'benchdip'], tri2: ['benchdip', 'diamond'], calf: ['calf'], core: ['plank', 'sideplank', 'deadbug', 'birddog', 'mtclimb']
  };
  const BACKUP = { hinge: ['slglute', 'glutebridge'], hinge2: ['slglute', 'glutebridge'], hiso: ['glutebridge'] }; // 上面都不能做時才用
  // 徒手不靠加重進步：次數做滿就換下一級，做不到就退回上一級
  const LAD = [['wallpush', 'pushup', 'flpush', 'decline'], ['chairsquat', 'airsquat', 'lunge', 'bss'], ['glutebridge', 'slglute'], ['doorrow', 'invrow'], ['plank', 'sideplank']];
  const rung = (x, k) => { const l = LAD.find(l => l.includes(x)); return l ? l[l.indexOf(x) + k] : undefined; };
  const isBody = p => p.place === 'home' && p.db === 0; // 舊資料沒有 db，代表家裡有啞鈴
  const placeName = p => p.place !== 'home' ? tr('健身房') : isBody(p) ? tr('在家徒手') : tr('在家（啞鈴）');
  const passed = (x, L, ok) => { const n = rung(x, 1), a = L && L.ex[x], b = n && L && L.ex[n]; return n && ok(n) && a && a.top && !(b && b.low && b.date >= a.date) ? n : null; };
  /*i18n-off*/ const DAY = { // i18n-keys: 全身 A;全身 B;全身 C;上半身 A;下半身 A;上半身 B;下半身 B;推 A;拉 A;腿 A;推 B;拉 B;腿 B
    fa: ['全身 A', ['knee', 'hp', 'hpull', 'hiso', 'side', 'tri', 'core']], fb: ['全身 B', ['hinge', 'ip', 'vpull', 'qiso', 'bi', 'calf', 'core']], fc: ['全身 C', ['single', 'vp', 'hpull', 'glute', 'ciso', 'rear', 'core']],
    ua: ['上半身 A', ['hp', 'hpull', 'vp', 'vpull', 'tri', 'bi', 'side']], la: ['下半身 A', ['knee', 'hinge2', 'qiso', 'hiso', 'calf', 'core']], ub: ['上半身 B', ['ip', 'vpull', 'hpull', 'side', 'ciso', 'rear', 'bi', 'tri2']], lb: ['下半身 B', ['hinge', 'single', 'glute', 'hiso', 'calf', 'core']],
    ps: ['推 A', ['hp', 'vp', 'ip', 'side', 'tri']], pl: ['拉 A', ['vpull', 'hpull', 'rear', 'bi']], lg: ['腿 A', ['knee', 'hinge2', 'qiso', 'hiso', 'calf', 'core']], ps2: ['推 B', ['ip', 'vp', 'ciso', 'side', 'tri2']], pl2: ['拉 B', ['hpull', 'vpull', 'rear', 'bi']], lg2: ['腿 B', ['hinge', 'single', 'glute', 'hiso', 'calf', 'core']]
  };
  /*i18n-on*/ const SPLIT = { 2: ['fa', 'fb'], 3: ['fa', 'fb', 'fc'], 4: ['ua', 'la', 'ub', 'lb'], 5: ['ua', 'la', 'ps', 'pl', 'lg2'], 6: ['ps', 'pl', 'lg', 'ps2', 'pl2', 'lg2'] };
  const BAD = { knee: ['squat', 'legext', 'legpress', 'bsquat', 'bss', 'chairsquat', 'airsquat', 'lunge'], back: ['rdl', 'dbrow', 'squat', 'plank', 'deadlift', 'bbrow', 'bsquat', 'ohp', 'cablecrunch', 'slrdl', 'superman', 'mtclimb', 'sideplank'], shoulder: ['shoulderpress', 'incline', 'pushup', 'lateral', 'bench', 'ohp', 'dip', 'pullup', 'skull', 'fly', 'facepull', 'wallpush', 'flpush', 'decline', 'pike', 'diamond', 'benchdip', 'ytw', 'mtclimb', 'sideplank'] };
  const HEAVY = ['pushup', 'squat', 'bss', 'pullup', 'dip', 'legraise', 'hipthrust', 'plank', 'flpush', 'decline', 'pike', 'diamond', 'benchdip', 'invrow', 'superman', 'ytw', 'airsquat', 'lunge', 'slglute', 'slidecurl', 'slrdl', 'sideplank', 'mtclimb'];
  const COMP = ['legpress', 'squat', 'rdl', 'hipthrust', 'chestpress', 'incline', 'pushup', 'pulldown', 'row', 'dbrow', 'shoulderpress', 'bsquat', 'deadlift', 'bench', 'ohp', 'bbrow', 'pullup', 'bss', 'dip', 'wallpush', 'flpush', 'decline', 'pike', 'invrow', 'doorrow', 'chairsquat', 'airsquat', 'lunge', 'slrdl'];
  const comp = x => COMP.includes(x), big = x => ['bsquat', 'deadlift', 'bench', 'ohp', 'bbrow', 'legpress', 'pullup'].includes(x), main = x => ['bsquat', 'deadlift', 'bench', 'ohp'].includes(x);
  const PHASE = [.75, .85, 1, 1, 1.1, 1.1, 1.15, .55], PHASE_NEW = [.6, .7, .85, 1, 1, 1, 1.05, .6];

  function allowed(p, a) {
    const no = (p.limits || []).flatMap(l => BAD[l] || []), home = p.place === 'home', green = p.exp === 'new' || a.light || a.minor;
    const body = isBody(p);
    return x => EX[x] && !no.includes(x) && (body ? !!EX[x].body : !home || EX[x].tool === 'home') && !(green && EX[x].adv) && !(a.severe && HEAVY.includes(x)) && !(a.preg && ['superman', 'ytw'].includes(x));
  }
  const alternatives = (x, p, a) => { const ok = allowed(p, a), top = Object.keys(V[x]).filter(m => V[x][m] >= 1); return Object.keys(EX).filter(y => y !== x && ok(y) && Object.keys(V[y]).some(m => V[y][m] >= 1 && top.includes(m))); };
  const styleOf = (p, a) => { let s = p.style && p.style !== 'auto' ? p.style : a.goal === 'fit' ? 'fit' : 'hyp'; if (s === 'str' && (p.exp === 'new' || a.light || a.minor)) s = 'fit'; if (s === 'str' && isBody(p)) s = 'hyp'; return s; };
  function levelOf(p, a) { let l = LVL[p.lvl] ? p.lvl : 'std'; if (a.light) l = 'easy'; else if ((p.exp === 'new' || a.minor) && (l === 'hard' || l === 'max')) l = 'std'; return l; }
  function repsOf(x, st, p, a, week) {
    if (EX[x].time) return week <= 2 && p.exp === 'new' ? [15, 25] : p.exp === 'adv' ? [40, 60] : [25, 45];
    if (EX[x].g === 'core') return [10, 15];
    if (a.light || (p.exp === 'new' && week <= 2)) return [10, 15];
    if (isBody(p)) return st === 'end' ? [15, 25] : EX[x].d >= 3 ? [6, 12] : [10, 20]; // 不能加重，所以範圍放寬
    if (p.exp === 'new') return comp(x) ? [8, 12] : [10, 15];
    if (st === 'str') return main(x) ? [3, 6] : comp(x) ? [6, 10] : [8, 12];
    if (st === 'end') return [15, 20];
    if (x === 'deadlift') return [5, 8];
    if (st === 'hyp') return comp(x) ? [6, 10] : [10, 15];
    return [8, 12];
  }
  const restOf = (x, st) => st === 'end' ? 60 : EX[x].g === 'core' ? 60 : st === 'str' && main(x) ? 180 : big(x) ? 150 : comp(x) ? 105 : 75;
  const timeOf = i => i.sets * (40 + i.rest) + 90; // 秒，含換器材
  const dayMin = items => Math.round((items.reduce((a, i) => a + timeOf(i), 0) + 300) / 60);
  function volume(list) { const v = Object.fromEntries(Object.keys(MUS).map(m => [m, 0])); list.forEach(d => d.items.forEach(i => { for (const m in V[i.x]) v[m] += V[i.x][m] * i.sets; })); return v; }

  // ---- 從訓練紀錄學習（純計算，不另外存狀態，所以舊紀錄也適用） ----
  const effort = y => y.r + Math.min(4, y.rir === undefined ? 2 : y.rir), mean = l => l.reduce((s, v) => s + v, 0) / l.length;
  function learn(ss, o) { // o: {today, green, gated, items(name)}
    const L = { n: 0, ex: {}, mul: {}, cnt: {}, pace: 1, paceN: 0 }, acc = {}, pc = [];
    [...ss].filter(s => s.done && s.sets.length && Game.diff(s.date, o.today) >= 0 && Game.diff(s.date, o.today) <= 70).sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : x.id - y.id).forEach(s => {
      const plan = s.plan || o.items(s.name) || [], num = {}, den = {}; L.n++;
      [...new Set(s.sets.map(y => y.x))].forEach(x => {
        const sets = s.sets.filter(y => y.x === x), mx = Math.max(...sets.map(y => y.w)), work = sets.filter(y => y.w >= mx * .9), pr = L.ex[x], p = plan.find(i => i.x === x);
        const E = work.map(effort), e = mx ? mx * (1 + Math.min(24, mean(E)) / 30) : 0, sure = work.some(y => y.rir !== undefined && y.rir < 4);
        L.ex[x] = { e1: e, n: (pr ? pr.n : 0) + 1, date: s.date, top: pr && pr.top, low: pr && pr.low };
        if (s.mini || s.rd === 'low' || !p) return; // 迷你版和疲累日不用來判斷組數
        const drop = work.length > 1 ? 1 - E[E.length - 1] / E[0] : 0, ach = mean(E) - (p.rir === undefined ? 2 : p.rir), lv = EX[x].time ? mean(work.map(y => y.r)) : ach;
        L.ex[x].top = lv >= p.reps[1] && sets.length >= Math.min(2, p.sets) ? 1 : 0; L.ex[x].low = lv < p.reps[0] - 1 ? 1 : 0;
        let v = 0; if (sets.length > p.sets || (sets.length === p.sets && ach >= p.reps[1] && drop <= .2)) v = 1; else if (sets.length < p.sets) v = -.5; else if (ach >= p.reps[0] && drop <= .2) v = .4;
        if (drop >= .35 || (pr && pr.e1 && e && sure && e < pr.e1 * .93)) v = -1; // 後面幾組掉很多，或比上次明顯退步
        for (const m in V[x]) if (V[x][m] >= .5) { num[m] = (num[m] || 0) + v * V[x][m]; den[m] = (den[m] || 0) + V[x][m]; }
      });
      for (const m in den) (acc[m] = acc[m] || []).push(Math.max(-1, Math.min(1, num[m] / den[m] + (s.feel ? s.feel * .6 : 0))));
      const t = s.sets[s.sets.length - 1].t, real = t ? (t - s.id) / 6e4 + 3 : 0, all = plan.reduce((n, i) => n + i.sets, 0);
      if (!s.mini && real >= 15 && real <= 200 && s.sets.length >= all * .8) { const done = plan.map(i => ({ sets: s.sets.filter(y => y.x === i.x).length, rest: i.rest || 90 })).filter(i => i.sets); if (done.length) pc.push(real / dayMin(done)); }
    });
    for (const m in MUS) { const l = (acc[m] || []).slice(-6); L.cnt[m] = l.length; L.mul[m] = o.gated ? 1 : Math.max(.7, Math.min(o.green ? 1.1 : 1.3, 1 + .05 * l.reduce((s, v) => s + v, 0))); }
    if (pc.length) { const l = pc.slice(-4).sort((x, y) => x - y); L.paceN = l.length; L.pace = Math.max(.75, Math.min(1.35, l[Math.floor((l.length - 1) / 2)])); }
    return L;
  }
  // 適應期校準：課表裡有多少動作已經有紀錄。夠多而且沒有吃不消，就提早離開適應期（新手仍維持兩週練動作）
  function calib(L, plan, p, a, week) {
    const xs = [...new Set(plan.list.flatMap(d => d.items.map(i => i.x)))], have = xs.filter(x => L.ex[x]).length, tired = Object.keys(MUS).filter(m => L.mul[m] < .97).length;
    return { have, total: xs.length, skip: week <= 2 && p.exp !== 'new' && !a.light && !a.minor && !a.gated && have >= xs.length * .8 && tired < 3 };
  }

  function build(p, a, week, custom, L) {
    const base = Health.program({ ...p, days: Math.min(4, +p.days || 3) }, a, week), lvl = levelOf(p, a), st = styleOf(p, a), notes = [];
    let days = Math.max(2, Math.min(6, +p.days || 3)); if ((p.exp === 'new' || a.light || a.minor) && days > 4) { days = 4; notes.push(tr('先排每週 4 天，等動作和恢復都穩定後再往上加。')); }
    if (lvl !== (p.lvl || 'std')) notes.push(tr('難度已調整為「{0}」，配合你目前的經驗或身體狀況。', LVL[lvl][0]));
    if (p.style === 'str' && st !== 'str') notes.push(st === 'hyp' ? tr('徒手沒辦法一直加重，練不太到最大肌力，所以在家改排增肌的次數。去健身房時會恢復最大肌力課表。') : tr('最大肌力課表需要穩定的動作基礎，目前先安排均衡訓練。'));
    const mins = [30, 45, 60, 75, 90].includes(+p.mins) ? +p.mins : 60, pace = L ? L.pace : 1, budget = mins / pace, focus = (p.focus || []).filter(m => MUS[m]).slice(0, 2), can = allowed(p, a), body = isBody(p), cap = body ? a.light || a.minor || p.exp === 'new' ? 2 : 3 : 9;
    const open = x => EX[x].d <= cap || (rung(x, -1) && passed(rung(x, -1), L, can)); // 上一級做滿就解鎖
    const ok = body ? x => can(x) && open(x) && !passed(x, L, can) && !(a.light && x === 'slrdl') : x => can(x) && !EX[x].bo, fit = body && !a.light ? x => EX[x].d >= 2 : () => true, PT = body ? PATB : PAT;
    const wk = L && L.skip ? 3 : Math.max(1, Math.min(8, week)), mult = (p.exp === 'new' ? PHASE_NEW : PHASE)[wk - 1], baseSets = { new: 8, mid: 12, adv: 16 }[p.exp] || 8;
    const rirBase = [3, 3, 2, 2, 2, 1, 1, 3][wk - 1] + LVL[lvl][2], rir = a.gated ? 5 : Math.max(p.exp === 'new' || a.light || a.minor ? 2 : lvl === 'max' ? 0 : 1, rirBase + (p.exp === 'new' ? 1 : 0));
    const target = {}; for (const m in MUS) target[m] = Math.min(22, baseSets * LVL[lvl][1] * mult * RATIO[m] * (focus.includes(m) ? 1.35 : 1) * (L ? wk === 8 ? Math.min(1, L.mul[m]) : L.mul[m] : 1));
    const used = {}, list = SPLIT[days].map(k => {
      const [name, slots] = DAY[k], out = [], add = x => { out.push(x); used[x] = (used[x] || 0) + 1; };
      slots.forEach(s => { let c = PT[s].filter(x => ok(x) && !out.includes(x)); if (c.some(fit)) c = c.filter(fit); if (!c.length && body && !PT[s].some(ok)) c = (BACKUP[s] || []).filter(x => ok(x) && !out.includes(x)); if (!c.length) return; if (body && a.light) c.sort((x, y) => EX[x].d - EX[y].d); if (p.exp === 'new' && s !== 'core' && !body) c.sort((x, y) => (EX[y].machine || 0) - (EX[x].machine || 0)); add(c.find(x => !used[x]) || c.sort((x, y) => used[x] - used[y])[0]); });
      const lower = ['la', 'lb', 'lg', 'lg2'].includes(k), upper = ['ua', 'ub', 'ps', 'pl', 'ps2', 'pl2'].includes(k);
      Object.keys(EX).filter(x => ok(x) && fit(x) && !out.includes(x) && EX[x].g !== 'core' && !(lower && EX[x].g !== 'leg') && !(upper && EX[x].g === 'leg')).forEach(x => { if (out.length < 4) add(x); });
      if (out.length < 4) Object.keys(EX).filter(x => ok(x) && !out.includes(x)).forEach(x => { if (out.length < 4) add(x); });
      return { name, items: out.map(x => ({ x, sets: a.gated ? 1 : 2, reps: a.gated ? [12, 15] : repsOf(x, st, p, a, wk), rest: restOf(x, st), rir: comp(x) ? Math.max(1, rir) : rir })) };
    });
    if (!a.gated) {
      list.forEach(d => { while (dayMin(d.items) > budget && d.items.length > 3) { let i = d.items.length - 1; while (i > 1 && Object.keys(V[d.items[i].x]).some(m => focus.includes(m) && V[d.items[i].x][m] >= 1)) i--; d.items.splice(i, 1); } d.items.forEach(i => { while (dayMin(d.items) > budget && i.sets > 1) i.sets--; }); });
      const v = volume(list), capOf = x => x === 'deadlift' ? 3 : focus.some(m => V[x][m] >= 1) ? 5 : comp(x) ? (lvl === 'max' || (st === 'str' && main(x)) ? 5 : 4) : 4, roomOf = d => budget * 60 - (d.items.reduce((s, i) => s + timeOf(i), 0) + 300);
      const fill = () => { let guard = 0; while (guard++ < 200) { // 逐組加到最缺的肌群，直到達標或時間用完
        let best = null, bs = .3;
        list.forEach(d => { const room = roomOf(d); d.items.forEach(i => { if (i.sets >= capOf(i.x) || 40 + i.rest > room) return; let g = 0; for (const m in V[i.x]) { const w = V[i.x][m], lack = target[m] - v[m]; g += w * (lack >= 1 ? 1 : lack > 0 ? lack : lack > -target[m] * .25 ? -.1 : -.5) * (focus.includes(m) ? 1.3 : 1); } g -= i.sets * .04; if (g > bs) { bs = g; best = i; } }); });
        if (!best) break; best.sets++; for (const m in V[best.x]) v[m] += V[best.x][m];
      } };
      fill();
      // 組數已到單一動作上限、仍明顯不足的肌群：在練到它的日子多排一個動作（想加強的部位優先）
      for (let n = 0; n < 6; n++) {
        const lack = Object.keys(MUS).map(m => [m, (target[m] - v[m]) * (focus.includes(m) ? 2 : 1)]).filter(e => target[e[0]] - v[e[0]] >= 1.5).sort((x, y) => y[1] - x[1]); let done = false;
        for (const [m] of lack) { for (const d of [...list].sort((x, y) => roomOf(y) - roomOf(x))) {
          if (d.items.length >= 9 || !d.items.some(i => V[i.x][m] >= .5)) continue; const x = Object.keys(EX).filter(x => ok(x) && fit(x) && V[x][m] >= 1 && x !== 'deadlift' && !d.items.some(i => i.x === x)).sort((p1, p2) => comp(p1) - comp(p2) || (used[p1] || 0) - (used[p2] || 0))[0]; if (!x) continue;
          const it = { x, sets: 2, reps: repsOf(x, st, p, a, wk), rest: restOf(x, st), rir: comp(x) ? Math.max(1, rir) : rir }; if (timeOf(it) > roomOf(d)) continue;
          d.items.splice(EX[d.items[d.items.length - 1].x].g === 'core' ? d.items.length - 1 : d.items.length, 0, it); used[x] = (used[x] || 0) + 1; for (const k in V[x]) v[k] += V[x][k] * 2; done = true; break; } if (done) break; }
        if (!done) break; fill();
      }
      // 時間已滿時，從組數最充足的其他動作挪組數給想加強的部位
      for (let n = 0; n < 8; n++) {
        let sw = null, sb = -9; const hits = i => focus.some(m => V[i.x][m] >= 1);
        list.forEach(d => d.items.forEach(i => { const m = focus.find(m => V[i.x][m] >= 1 && target[m] - v[m] >= 1); if (!m || i.sets >= capOf(i.x)) return;
          d.items.forEach(o => { if (hits(o) || o.sets <= 2 || roomOf(d) + 40 + o.rest < 40 + i.rest) return; const s = Math.min(...Object.keys(V[o.x]).filter(k => V[o.x][k] >= 1).map(k => (v[k] - 1) / target[k])); if (s >= .7 && s > sb) { sb = s; sw = [i, o]; } }); }));
        if (!sw) break; sw[0].sets++; sw[1].sets--; for (const k in V[sw[0].x]) v[k] += V[sw[0].x][k]; for (const k in V[sw[1].x]) v[k] -= V[sw[1].x][k];
      }
      if (custom && custom.sig === sig(p)) for (const k in custom.days) if (list[k]) { list[k].items = custom.days[k].filter(i => EX[i.x]).map(i => ({ ...i, rest: restOf(i.x, st), rir: comp(i.x) ? Math.max(1, rir) : rir })); list[k].edited = 1; }
    }
    list.forEach(d => { d.min = Math.round(dayMin(d.items) * pace); });
    const vol = volume(list), short = Object.keys(MUS).filter(m => target[m] >= 4 && vol[m] < target[m] * .6);
    if (short.length && !a.gated) notes.push(tr('{0}的組數低於目標。{1}', short.map(m => MUS[m]).join(tr('、')), body ? tr('徒手動作比較難練到這些部位，去健身房的那幾天可以補上。') : tr('拉長每次時間、增加天數，或減少避開的部位可以補上。')));
    return { ...base, list, days, rir, lvl, style: st, mins, focus, vol, target, notes, deload: wk === 8, why: why(p, a, { lvl, st, days, rir, mins, focus }), phase: a.gated ? base.phase : L && L.skip ? tr('校準完成：已依你的紀錄提早進入累積期') : wk === 8 ? tr('恢復週：組數約減半，重量維持') : wk <= 2 ? (body ? tr('適應期：找到合適的動作難度') : tr('適應期：找到合適重量')) : wk <= 5 ? tr('累積期：逐步增加組數') : tr('進步期：更接近力竭') };
  }
  function why(p, a, o) {
    const r = [];
    r.push(tr('每週 {0} 天，{1}。', o.days, o.days <= 3 ? tr('採全身訓練，讓每個肌群一週練到 2–3 次') : o.days === 4 ? tr('分上下半身，每個肌群一週練 2 次') : o.days === 5 ? tr('採上下半身加推拉腿，每個肌群一週約 2 次') : tr('採推拉腿各兩輪，每個肌群一週 2 次')));
    r.push(tr('以「{0}」難度安排各肌群每週組數，8 週內逐步增加，第 8 週減量。', LVL[o.lvl][0]));
    if (a.gated) r.push(tr('先以很輕的重量熟悉動作，每個動作 1 組。')); else if (isBody(p)) r.push(tr('在家徒手不靠加重進步：每個動作先把次數做滿，下次會自動換成更難的版本，做不到就退回來。{0}', o.st === 'end' ? tr('每組 15–25 下。') : p.exp === 'new' || a.light ? tr('每組 10–20 下，保留餘力。') : tr('一般動作 10–20 下，較難的 6–12 下，做到接近力竭。'))); else if (p.exp === 'new' || a.light) r.push(tr('先用較輕的重量、較多次數練熟動作，每組保留餘力；動作穩定後再加重。')); else r.push({ str: tr('主項用 3–6 下的大重量，組間休息 2–3 分鐘；肌力進步和大重量關係較大，不需要做到力竭。'), hyp: tr('複合動作 6–10 下、單關節 10–15 下，每組做到接近力竭；增肌主要看總組數和用力程度。'), end: tr('每組 15–20 下、休息較短，提升肌耐力。'), fit: tr('每組 8–12 下，兼顧肌力與肌肉量。') }[o.st]);
    if (o.focus.length) r.push(tr('加強 {0}：目標組數多約三分之一。', o.focus.map(m => MUS[m]).join(tr('、'))));
    if ((p.limits || []).length) r.push(tr('已避開你標記不舒服部位的高負擔動作。'));
    if (a.heavy && a.goal === 'cut') r.push(tr('減脂期間保留足夠的重訓量，用來維持肌肉。'));
    r.push(tr('每次控制在約 {0} 分鐘內，時間不夠時優先保留多關節動作。', o.mins));
    return r;
  }
  const sig = p => `${p.days}|${isBody(p) ? 'body' : p.place}|${p.exp}`;
  // ---- 重量推算 ----
  const e1 = s => s.w * (1 + Math.min(20, s.r + Math.min(4, s.rir === undefined ? 2 : s.rir)) / 30);
  const step = (x, w) => Unit.us ? (w >= (EX[x].bb || EX[x].machine ? 20 : 10) ? 5 : 2.5) * Unit.LB : EX[x].bb || EX[x].machine ? (w >= 20 ? 2.5 : 1) : w >= 10 ? 2 : 1;
  function suggest(x, last, it, rir, o = {}) { // o.calib：剛開始練，允許較大調整；o.days：距離上次幾天
    const n = suggest0(x, last, it, rir, o); if (!n || !(o.days >= 21)) return n;
    const w = Math.max(...last.map(s => s.w)), v = Math.min(n.w, w) * .9; return { w: Math.max(step(x, v), Math.round(v / step(x, v)) * step(x, v)), brk: 1 }; // 停練 3 週以上先降一成
  }
  function suggest0(x, last, it, rir, o) { // → {w, up, down}；沒有資料回傳 null
    if (!last || !last.length) return null; const mx = Math.max(...last.map(s => s.w)); if (!mx) return null;
    const top = last.filter(s => s.w === mx), avg = top.reduce((a, s) => a + s.r, 0) / top.length, rd = v => Math.max(step(x, v), Math.round(v / step(x, v)) * step(x, v));
    if (avg < it.reps[0] - 3 || avg > it.reps[1] + 4) { const e = Math.max(...last.filter(s => s.w).map(e1)); return { w: rd(Math.min(mx * 1.25, e / (1 + ((it.reps[0] + it.reps[1]) / 2 + rir) / 30))), re: 1 }; } // 次數範圍改變：用估計 1RM 換算
    // 用「實際次數＋還能做幾下」推算：在目標餘力下，這個重量做得到幾下
    const E = mean(top.map(effort)), ach = E - rir, [lo, hi] = it.reps, want = n => mx * (1 + Math.min(24, E) / 30) / (1 + (n + rir) / 30), st = step(x, mx);
    if (ach >= hi + 2 || (ach >= hi && top.length > 1)) { const cap = ach >= hi + 2 ? o.calib ? 1.2 : 1.1 : 1.05; return { w: Math.max(mx + st, rd(Math.min(mx * cap, want(lo + (hi - lo) / 3)))), up: 1 }; }
    if (ach < lo - 1) return { w: Math.max(st, Math.min(mx - st, rd(Math.max(mx * .9, want(lo + 1))))), down: 1 };
    return { w: mx, hold: 1 };
  }
  const warmup = (x, w) => !EX[x].bb || w < 40 ? '' : tr('空槓 × 10、{0}', [.5, .7, .85].map((k, i) => tr('{0} {kg} × {1}', Unit.us ? Math.max(45, Math.round(Unit.w(w * k) / 5) * 5) : Math.max(20, Math.round(w * k / 2.5) * 2.5), [6, 4, 2][i])).join(tr('、')));
  const SRC = [
    [tr('Bartolomei 2024 依恢復感受調整組數的試驗（24 人，10 週）'), 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11343444/', tr('依恢復狀況調整組數，效果和固定課表相近、沒有比較好。所以 App 調整組數是為了配合你的負荷能力，不保證進步更快。'), 0],
    [tr('2024 成人身體活動能量消耗表'), 'https://pacompendium.com/conditioning-exercise', tr('一般重訓（多個動作、8–15 下）約 3.5 METs，用來估計傳到 Apple 健康的熱量。'), 0],
    [tr('Pelland 2026 訓練量與頻率的劑量反應（67 項研究）'), 'https://link.springer.com/10.1007/s40279-026-02432-5', tr('協同肌群以半組計算最能解釋結果；每週組數越多，增肌與肌力都越好但效益遞減，肌力遞減得更明顯。'), 0],
    [tr('Robinson 2024 接近力竭程度的統合迴歸'), 'https://rke.abertay.ac.uk/en/publications/exploring-the-dose-response-relationship-between-estimated-resist/', tr('越接近力竭，增肌越多；肌力進步則不太受影響。作者提醒屬探索性分析。'), 0],
    [tr('Lopez 2021 重量與次數的網絡統合分析（28 項研究）'), 'https://pubmed.ncbi.nlm.nih.gov/33433148/', tr('增肌在不同重量下效果相近；提升最大肌力以較大重量較好。'), 0],
    [tr('Singer 2024 組間休息統合分析（9 項研究）'), 'https://www.frontiersin.org/articles/10.3389/fspor.2024.1429789/full', tr('休息超過 60 秒對增肌略有利，超過 90 秒沒有明顯額外好處。'), 0],
    [tr('Hickmott 2022 自動調節重量與訓練量'), 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8762534', tr('依「還能做幾下」調整重量，肌力進步和固定百分比課表相近。'), 0],
    [tr('Coleman 2024 中途停練一週的試驗'), 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10809978/', tr('完全停練一週沒有增肌好處，下肢肌力進步較少，所以第 8 週採減量而不是停練。'), 0]];
  window.Plan = { learn, calib, effort, restOf, MUS, V, LVL, STY, SRC, build, volume, alternatives, suggest, warmup, sig, comp, dayMin, allowed, repsOf, styleOf, e1, isBody, placeName, passed, rung, LAD };
})();
