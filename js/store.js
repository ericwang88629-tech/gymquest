/* 存檔：只存在這支手機。匯入的資料會逐欄清理，不信任原始內容。 */
(function () {
  const KEY = 'gymquest.v1', BAK = 'gymquest.v1.bak';
  const n = (v, lo, hi, d = lo) => { v = Number(v); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  const int = (v, lo, hi, d) => Math.round(n(v, lo, hi, d));
  const str = (v, l = 40) => String(v === undefined || v === null ? '' : v).slice(0, l);
  const date = v => /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Game.parse(v)) ? v : null;
  const arr = v => Array.isArray(v) ? v : [], pick = (v, o, d) => o.includes(v) ? v : d;
  const obj = v => v && typeof v === 'object' ? v : {}, has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const item = i => ({ x: i.x, sets: int(i.sets, 1, 8, 2), reps: [int(arr(i.reps)[0], 1, 300, 8), int(arr(i.reps)[1], 1, 300, 12)] });
  const fresh = () => ({ v: 1, profile: null, set: { sound: 1, vib: 1, hide: 0, auto: 0, migrated: 0, hk: 0 }, start: Game.dkey(), next: 0, sessions: [], cardio: [], weights: [], rests: [], active: null, gated: false, custom: null, stash: null, base: {}, game: Game.freshGame() });
  function clean(o) {
    o = obj(o); const s = fresh(), p = o.profile;
    if (p && typeof p === 'object') {
      const q = { name: str(p.name, 12), h: n(p.h, 0, 300), w: n(p.w, 0, 400), age: int(p.age, 0, 120), sex: pick(p.sex, ['m', 'f', 'x'], 'x'), waist: p.waist ? n(p.waist, 0, 300) : '', exp: pick(p.exp, ['new', 'mid', 'adv'], 'new'),
        days: int(p.days, 2, 6, 3), lvl: pick(p.lvl, ['easy', 'std', 'hard', 'max'], 'std'), style: pick(p.style, ['auto', 'hyp', 'str', 'end', 'fit'], 'auto'), mins: pick(Number(p.mins), [30, 45, 60, 75, 90], 60), focus: arr(p.focus).filter(m => has(Plan.MUS, m)).slice(0, 2), goal: pick(p.goal, ['auto', 'cut', 'gain', 'fit'], 'auto'), place: pick(p.place, ['gym', 'home'], 'gym'), db: p.db === undefined ? (p.place === 'home' ? 1 : 0) : Number(p.db) ? 1 : 0, flags: arr(p.flags).filter(f => Health.SCREEN.some(x => x[0] === f)), limits: arr(p.limits).filter(l => ['knee', 'back', 'shoulder'].includes(l)), cleared: !!p.cleared, ...(has(Health.STD, p.std) ? { std: p.std } : {}) };
      if (!Health.validate(q).length) s.profile = q;
    }
    for (const k in s.set) s.set[k] = obj(o.set)[k] ? 1 : k in obj(o.set) ? 0 : s.set[k];
    s.start = date(o.start) || s.start; s.next = int(o.next, 0, 1e6, 0);
    s.sessions = arr(o.sessions).map(x => obj(x)).filter(x => date(x.date)).map(x => ({ id: int(x.id, 0, 1e15, 0), date: x.date, name: str(x.name, 20), mini: !!x.mini, done: !!x.done, ...(['gym', 'home', 'body'].includes(x.place) ? { place: x.place } : {}), hk: x.hk ? 1 : 0, feel: int(x.feel, -1, 1, 0), rd: pick(x.rd, ['good', 'ok', 'low'], 'ok'),
      ...(Array.isArray(x.plan) ? { plan: x.plan.map(obj).filter(i => has(EX, i.x)).slice(0, 14).map(i => ({ ...item(i), rest: int(i.rest, 20, 400, 90), rir: int(i.rir, 0, 6, 2) })) } : {}),
      sets: arr(x.sets).map(obj).filter(y => Object.prototype.hasOwnProperty.call(EX, y.x)).map(y => ({ x: y.x, w: n(y.w, 0, 999), r: int(y.r, 0, 999, 0), rir: y.rir === undefined ? undefined : int(y.rir, 0, 4, 2), rw: y.rw ? 1 : 0, ...(y.t ? { t: int(y.t, 0, 1e15, 0) } : {}) })) }));
    s.cardio = arr(o.cardio).map(obj).filter(x => date(x.date) && Object.prototype.hasOwnProperty.call(CARDIO, x.x)).map(x => ({ date: x.date, x: x.x, min: int(x.min, 0, 600, 0), rpe: int(x.rpe, 1, 3, 2) }));
    s.weights = arr(o.weights).map(obj).filter(x => date(x.date)).map(x => ({ date: x.date, kg: n(x.kg, 25, 300, 60), waist: x.waist ? n(x.waist, 40, 220) : '' }));
    s.rests = [...new Set(arr(o.rests).filter(date))];
    for (const c of ['custom', 'stash']) { const cu = obj(o[c]); if (typeof cu.sig === 'string') { s[c] = { sig: cu.sig.slice(0, 40), days: {} }; for (let k = 0; k < 6; k++) { const l = arr(obj(cu.days)[k]).map(obj).filter(i => has(EX, i.x)).slice(0, 14).map(item); if (l.length) s[c].days[k] = l; } } } // stash：另一個場地手動改過的課表
    ['bsquat', 'bench', 'deadlift', 'ohp'].forEach(k => { const b = obj(obj(o.base)[k]); if (n(b.w, 0, 500, 0) > 0) s.base[k] = { w: n(b.w, 1, 500), r: int(b.r, 1, 20, 5) }; });
    const a = obj(o.active); if (s.sessions.some(x => x.id === a.id && !x.done)) {
      const items = arr(a.items).map(obj).filter(i => Object.prototype.hasOwnProperty.call(EX, i.x)).map(i => ({ ...item(i), rest: int(i.rest, 20, 400, 90), rir: int(i.rir, 0, 5, 2) }));
      if (items.length) s.active = { id: a.id, items, cur: int(a.cur, 0, items.length - 1, 0), total: int(a.total, 1, 99, 6) };
    }
    const g = obj(o.game), t = s.game;
    ['xp', 'gold', 'stone', 'essence', 'energy', 'snack', 'tp', 'streak', 'best', 'kills', 'raids'].forEach(k => t[k] = int(g[k], 0, 1e7, t[k]));
    t.lv = int(g.lv, 1, 999, 1); // 1.9 以前只有日本一個世界，用 stage、round 記錄
    if (Array.isArray(g.at)) { t.at = t.at.map((_, i) => int(g.at[i], 0, Game.WORLDS[i].len - 1, 0)); t.clear = t.clear.map((_, i) => int(arr(g.clear)[i], 0, 99, 0)); if (!t.clear.some(Boolean)) t.at = [t.at[0], 0, 0]; t.world = Game.canWarp(s) ? int(g.world, 0, 2, 0) : 0; }
    else { t.at[0] = int(g.stage, 0, Game.WORLDS[0].len - 1, 0); t.clear[0] = int(g.round, 1, 99, 1) - 1; }
    t.guard = int(g.guard, 0, 2, 1);
    t.hp = g.hp === null || g.hp === undefined ? null : n(g.hp, 1, 1e9); t.shield = t.hp === null ? null : n(g.shield, 0, 1e9, 0);
    for (const k in t.gems) t.gems[k] = t.gems[k].map((_, i) => int(arr(obj(g.gems)[k])[i], 0, 9999, 0));
    for (const k in t.gear) { const e = obj(obj(g.gear)[k]), m = obj(e.gem), r = int(e.rar, 0, 4, 0); t.gear[k] = { rar: r, lv: int(e.lv, 0, 4 + r * 4, 0), gem: Object.prototype.hasOwnProperty.call(Game.GEMS, m.t) ? { t: m.t, l: int(m.l, 1, 5, 1) } : null }; }
    for (const k in t.tal) t.tal[k] = int(obj(g.tal)[k], 0, 5, 0);
    for (const k in Game.PETS) if (obj(g.pets)[k]) t.pets[k] = { lv: int(g.pets[k].lv, 1, 10, 1) };
    t.pet = t.pets[g.pet] ? g.pet : Object.keys(t.pets)[0] || null;
    Game.achState(s).forEach(x => { if (obj(g.ach)[x.id]) t.ach[x.id] = 1; });
    t.raidDay = date(g.raidDay); t.wk = date(g.wk); t.wkDone = !!g.wkDone; t.wkChest = !!g.wkChest;
    const d = obj(g.daily); if (date(d.d)) { t.daily = { d: d.d, hit: int(d.hit, 0, 999, 0), up: int(d.up, 0, 999, 0), read: int(d.read, 0, 999, 0), got: {} }; ['move', 'hit', 'up', 'read'].forEach(k => { if (obj(d.got)[k]) t.daily.got[k] = 1; }); }
    return s;
  }
  const read = k => { try { const t = localStorage.getItem(k); return t ? clean(JSON.parse(t)) : null; } catch (e) { return null; } };
  let bakDay = null;
  window.Store = {
    clean, fresh, KEY,
    load() { return read(KEY) || read(BAK) || fresh(); },
    save(s) { try { const t = JSON.stringify(s), d = Game.dkey(); if (bakDay !== d) { const old = localStorage.getItem(KEY); if (old) localStorage.setItem(BAK, old); bakDay = d; } localStorage.setItem(KEY, t); return true; } catch (e) { return false; } },
    wipe() { try { localStorage.removeItem(KEY); localStorage.removeItem(BAK); } catch (e) { } }
  };
})();
