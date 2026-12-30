/* 連線共鬥：最多 4 人合力打一隻團隊首領。
   PeerJS 公用伺服器只負責用房間代碼牽線，之後手機之間直接傳輸（WebRTC）。
   房主的手機是唯一裁判；收到的資料一律當成不可信，逐欄檢查後才使用。 */
(function () {
  const PRE = 'gymquest-r1-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', MAX = 4, FREE = 5;
  const SAY = [tr('加油！'), tr('漂亮！'), tr('一起上'), tr('等我一下'), tr('休息一下'), tr('今天也有練')];
  const int = (v, lo, hi) => { v = Math.round(Number(v)); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo; };
  /*i18n-off*/ const FULL = '房間滿了', BUSY = '這場已經開打，等下一場'; /*i18n-on*/ // i18n-keys: 房間滿了;這場已經開打，等下一場 （要傳給對方的字，所以送原文、顯示時才翻譯）
  let R = null, cb = () => { }, lib;
  const loadLib = () => window.Peer ? Promise.resolve() : lib || (lib = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/vendor/peerjs.min.js'; s.onload = ok; s.onerror = () => { lib = null; no(new Error(tr('載入連線元件失敗'))); }; document.head.append(s); }));
  const code = () => [...crypto.getRandomValues(new Uint32Array(6))].map(n => ABC[n % ABC.length]).join('');
  const person = (o, id) => ({ id, name: String((o && o.name) || tr('勇者')).replace(/[\u0000-\u001f\u007f<>]/g, '').slice(0, 12) || tr('勇者'), lv: int(o && o.lv, 1, 999), streak: int(o && o.streak, 0, 999), hit: int(o && o.hit, 1, 1e6), dmg: 0,
    gear: ['glove', 'helm', 'cape', 'belt', 'boots', 'charm'].reduce((a, k) => { a[k] = int(o && o.gear && o.gear[k], -1, 4); return a; }, {}) });
  const emit = (t, x) => cb(t, x);
  const errText = e => ({ 'peer-unavailable': tr('找不到這個房間，請確認代碼，或請房主重開'), network: tr('連不上配對伺服器，請檢查網路'), 'server-error': tr('配對伺服器暫時無法使用'), 'browser-incompatible': tr('這個瀏覽器不支援連線'), 'socket-error': tr('網路中斷'), 'unavailable-id': tr('房間代碼重複，請再試一次') }[e && e.type] || tr('連線失敗，請再試一次'));

  // ---- 房主 ----
  function pub() { return { t: 'state', phase: R.phase, boss: R.boss, say: R.say, players: R.players.map(p => ({ id: p.id, name: p.name, lv: p.lv, streak: p.streak, gear: p.gear, dmg: p.dmg })) }; }
  function cast() { const m = pub(); R.conns.forEach(c => { try { c.open && c.send(m); } catch (e) { } }); R.view = m; emit('state', m); }
  function hostStart() { if (!R || !R.host || R.phase === 'fight') return; R.players.forEach(p => { p.dmg = 0; }); const hp = Math.round(R.players.reduce((a, p) => a + p.hit * 11, 0)); R.boss = { i: R.bossI, hp, max: hp }; R.phase = 'fight'; R.round = (R.round || 0) + 1; cast(); }
  function hurt(id, dmg, cost) {
    const p = R.players.find(p => p.id === id); if (!p || R.phase !== 'fight') return;
    const d = int(dmg, 0, p.hit * int(cost, 1, 5) * 8); // 單次傷害上限，避免竄改
    const real = Math.min(R.boss.hp, d); p.dmg += real; R.boss.hp -= real; if (R.boss.hp <= 0) R.phase = 'win'; cast();
  }
  function onGuest(c) {
    let id = null, n = 0, t0 = Date.now(); const drop = () => { R && R.conns.delete(c); if (R && id) { R.players = R.players.filter(p => p.id !== id); if (R.host) cast(); } };
    c.on('data', m => {
      if (!R || !m || typeof m !== 'object') return; if (Date.now() - t0 > 1000) { t0 = Date.now(); n = 0; } if (++n > 12) return; // 限流
      if (m.t === 'hello' && !id) { if (R.players.length >= MAX || R.phase === 'fight') { c.send({ t: 'no', why: R.phase === 'fight' ? BUSY : FULL }); setTimeout(() => c.close(), 400); return; } id = 'p' + (++R.seq); R.conns.add(c); R.players.push(person(m.me, id)); c.send({ t: 'you', id }); cast(); }
      else if (id && m.t === 'atk') hurt(id, m.dmg, m.cost); else if (id && m.t === 'say') say(id, m.k);
    });
    c.on('close', drop); c.on('error', drop);
  }
  function say(id, k) { const p = R.players.find(p => p.id === id); if (!p) return; R.say = { n: (R.say ? R.say.n : 0) + 1, name: p.name, k: int(k, 0, SAY.length - 1) }; cast(); }
  async function host(me, bossI) {
    await open(); return new Promise((ok, no) => {
      const c = code(), P = new Peer(PRE + c, { debug: 0 }); R = { host: true, peer: P, code: c, conns: new Set(), players: [], seq: 0, phase: 'lobby', bossI, boss: null, say: null, me: 'p0', view: null };
      const to = setTimeout(() => fail(new Error(tr('配對伺服器沒有回應，請稍後再試'))), 15000); const fail = e => { clearTimeout(to); leave(); no(e); };
      P.on('open', () => { clearTimeout(to); R.players.push(person(me, 'p0')); cast(); ok(c); }); P.on('connection', onGuest); P.on('disconnected', () => { if (R && R.peer === P && !P.destroyed) try { P.reconnect(); } catch (e) { } });
      P.on('error', e => { if (R && R.view) { if (e.type !== 'peer-unavailable') emit('note', errText(e)); } else fail(new Error(errText(e))); });
    });
  }
  // ---- 隊員：只接受房主送來、檢查過格式的畫面資料 ----
  function cleanState(m) {
    const b = m.boss && typeof m.boss === 'object' ? { i: int(m.boss.i, 0, Game.MON.length - 1), max: int(m.boss.max, 1, 1e9), hp: 0 } : null; if (b) b.hp = int(m.boss.hp, 0, b.max);
    return { phase: ['lobby', 'fight', 'win'].includes(m.phase) ? m.phase : 'lobby', boss: b, say: m.say && typeof m.say === 'object' ? { n: int(m.say.n, 0, 1e6), name: person(m.say).name, k: int(m.say.k, 0, SAY.length - 1) } : null, players: (Array.isArray(m.players) ? m.players : []).slice(0, MAX).map(p => ({ ...person(p, 'p' + int(String(p && p.id).slice(1), 0, 9999)), dmg: int(p && p.dmg, 0, 1e9) })) };
  }
  async function join(raw, me) {
    const c = String(raw).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 6) throw new Error(tr('房間代碼是 6 個英數字'));
    await open(); return new Promise((ok, no) => {
      const P = new Peer({ debug: 0 }); let done = false; R = { host: false, peer: P, code: c, view: null, me: null, phase: 'lobby' };
      const fail = e => { clearTimeout(to); if (done) return; done = true; leave(); no(e); }, to = setTimeout(() => fail(new Error(tr('連不上房主。雙方可換到 Wi-Fi 再試'))), 20000);
      P.on('error', e => fail(new Error(errText(e))));
      P.on('open', () => { const k = P.connect(PRE + c, { reliable: true }); R.conn = k; k.on('open', () => k.send({ t: 'hello', me }));
        k.on('data', m => { if (!R || !m || typeof m !== 'object') return; if (m.t === 'no') return fail(new Error(tr(m.why === FULL ? FULL : BUSY))); if (m.t === 'you') { R.me = 'p' + int(String(m.id).slice(1), 0, 9999); } if (m.t === 'state') { R.view = cleanState(m); if (!done) { done = true; clearTimeout(to); ok(c); } emit('state', R.view); } });
        k.on('close', () => { if (done && R && R.conn === k) { leave(); emit('end', tr('房主離開了，房間已關閉')); } else fail(new Error(tr('房間已關閉'))); }); });
    });
  }
  async function open() { if (R) leave(); if (!navigator.onLine) throw new Error(tr('目前沒有網路')); await loadLib(); }
  function leave() { const r = R; R = null; if (r) try { r.peer.destroy(); } catch (e) { } }
  function attack(dmg, cost) { if (!R || !R.view || R.view.phase !== 'fight') return false; if (R.host) hurt('p0', dmg, cost); else try { if (!R.conn.open) return false; R.conn.send({ t: 'atk', dmg, cost }); } catch (e) { return false; } return true; }
  function speak(k) { if (!R) return; if (R.host) say('p0', k); else if (R.conn && R.conn.open) R.conn.send({ t: 'say', k }); }
  window.Online = { SAY, MAX, FREE, host, join, leave, start: hostStart, attack, speak, on: f => cb = f, cleanState, person, get room() { return R && { host: R.host, code: R.code, me: R.me, view: R.view }; } };
})();
