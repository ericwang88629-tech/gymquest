(function () {
  const $ = q => document.querySelector(q), { ic } = Art, G = Game;
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fx = (n, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toString(), clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  let S = Store.load(), tab = 'home', from = 'home', gearTab = 'gear', libF = 'all', A = null, P = null, L = null, saveOk = true, ob = null, ready = 'ok';
  const today = () => G.dkey(), ZH = I18N.lang === 'zh-Hant', SP = /^(zh|ja)/.test(I18N.lang) ? '' : ' ', dn = n => tr(n); // dn：課表名稱存的是中文原文，顯示時才翻譯
  const langPick = () => `<select data-c="lang" aria-label="Language">${Object.entries(I18N.LIST).map(([k, n]) => `<option value="${k}" ${I18N.lang === k ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  const unitPick = () => `<select data-c="unit" aria-label="${tr('單位')}"><option value="si" ${Unit.us ? '' : 'selected'}>${tr('公斤')}, ${tr('公分')}</option><option value="us" ${Unit.us ? 'selected' : ''}>${tr('磅')}, ${tr('英吋')}</option></select>`;
  const inApp = () => !!window.Capacitor || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

  // ---------- 基礎 ----------
  function save() { const ok = Store.save(S); if (!ok && saveOk) toast(tr('存檔失敗：瀏覽器空間不足或是私密模式，請先匯出備份')); saveOk = ok; }
  function toast(t) { const d = document.createElement('div'); d.textContent = t; $('#toast').append(d); while ($('#toast').children.length > 3) $('#toast').firstChild.remove(); setTimeout(() => d.remove(), 3200); }
  const setT = (y, u = '') => y.w ? tr('{0} {kg} × {1}{2}', fx(Unit.w(y.w)), y.r, u) : `${y.r}${u}`; // 一組的寫法：60 公斤 × 8
  const NM = { xp: tr('經驗'), gold: tr('金幣'), stone: tr('強化石'), essence: tr('精華'), energy: tr('鬥氣'), snack: tr('點心') };
  function sum(...rs) { const o = {}; rs.flat().filter(Boolean).forEach(r => { for (const k in NM) if (r[k]) o[k] = (o[k] || 0) + r[k]; o.up = (o.up || 0) + (r.up || 0); if (r.gem) (o.gems = o.gems || {})[r.gem] = (o.gems[r.gem] || 0) + r.gemN; }); return o; }
  const lootText = o => [...Object.keys(NM).filter(k => o[k]).map(k => `${NM[k]} +${o[k]}`), ...Object.keys(o.gems || {}).map(k => `${G.GEMS[k].n} +${o.gems[k]}`)].join(tr('、'));
  const lootHtml = o => `<div class="res">${Object.keys(NM).filter(k => o[k]).map(k => `<span>${ic(k, 's')}${NM[k]} +${o[k]}</span>`).join('')}${Object.keys(o.gems || {}).map(k => `<span>${gem(k)}${G.GEMS[k].n} +${o.gems[k]}</span>`).join('')}</div>`;
  const GC = { push: '#D9483A', pull: '#3C7FC0', leg: '#E3A82B', core: '#35A07A' };
  const gem = t => `<i class="gem" style="background:${GC[t]}"></i>`;
  function after() { // 每次有進度後的共同檢查
    if (G.checkWeek(S)) toast(tr('本週目標達成，連續 {0} 週。週寶箱可以開了', S.game.streak));
    G.unlocks(S).forEach(n => toast(tr('新夥伴加入：{0}', n))); save();
  }
  let ac;
  function beep(f = 880, t = .18) { if (S.set.sound) try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.18, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + t); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + t); } catch (e) { } }
  const buzz = p => { if (S.set.vib && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { } };
  let wl; async function wake(on) { try { if (on && navigator.wakeLock && !wl) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => wl = null); } else if (!on && wl) { await wl.release(); wl = null; } } catch (e) { } }

  function refresh() {
    if (!S.profile) { A = P = null; return; }
    A = Health.assess(S.profile); S.gated = A.gated;
    const w = week(), P0 = Plan.build(S.profile, A, w, S.custom); // 沒有存目標的舊紀錄，用同名課表當目標
    L = Plan.learn(S.sessions, { today: today(), green: S.profile.exp === 'new' || A.light || A.minor, gated: A.gated, items: n => (P0.list.find(d => d.name === n) || {}).items });
    const c = Plan.calib(L, P0, S.profile, A, w); L.skip = c.skip; P = Plan.build(S.profile, A, w, S.custom, L); P.calib = c;
    if (w <= 2 && !c.skip && !A.gated) P.phase = tr('{0}，已記錄 {1}／{2} 個動作', P.phase, c.have, c.total);
  }
  const week = () => (((Math.floor(G.diff(G.wkey(S.start), today()) / 7) % 8) + 8) % 8) + 1;
  // ---------- 場地：健身房和在家各有一套課表，輪到第幾天是共用的 ----------
  const placeKey = p => p.place !== 'home' ? 'gym' : Plan.isBody(p) ? 'body' : 'home', PLN = { gym: tr('健身房'), body: tr('在家徒手'), home: tr('在家（啞鈴）') };
  const placeSeg = () => `<div class="seg" role="group" aria-label="${tr('今天在哪裡練')}">${[['gym', tr('健身房')], ['home', S.profile.db ? tr('在家（啞鈴）') : tr('在家徒手')]].map(o => `<button data-a="place" data-v="${o[0]}" aria-pressed="${S.profile.place === o[0]}">${o[1]}</button>`).join('')}</div>`;
  const swapStash = () => { [S.custom, S.stash] = [S.stash, S.custom]; };
  const here = () => { const k = (sess() || {}).place; return k ? { ...S.profile, place: k === 'gym' ? 'gym' : 'home', db: k === 'home' ? 1 : 0 } : S.profile; }; // 訓練中換動作，以開始時的場地為準
  const planOf = i => P.list[((i % P.list.length) + P.list.length) % P.list.length];

  // ---------- 面板（支援 Android 返回鍵） ----------
  let sheetOn = false, sheetLock = false, lastFocus;
  function sheet(title, html, opt = {}) {
    if (!sheetOn) { lastFocus = document.activeElement; history.pushState({ sheet: 1 }, ''); }
    sheetOn = true; sheetLock = !!opt.lock;
    const el = $('#sheet'); el.classList.add('on'); el.setAttribute('aria-label', title); document.body.style.overflow = 'hidden';
    el.firstElementChild.innerHTML = `<div class="shh"><h2>${esc(title)}</h2>${opt.lock ? '' : `<button class="xb" data-a="close" aria-label="${tr('關閉')}">${ic('x')}</button>`}</div>${html}`;
    el.firstElementChild.scrollTop = 0; const b = el.querySelector('button'); if (b) b.focus({ preventScroll: true }); figs();
  }
  function hideSheet() { if (!sheetOn) return; sheetOn = false; sheetLock = false; $('#sheet').classList.remove('on'); $('#sheet').firstElementChild.innerHTML = ''; document.body.style.overflow = ''; if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true }); render(1); }
  function close() { if (!sheetOn) return; const had = history.state && history.state.sheet; hideSheet(); if (had) history.back(); }
  addEventListener('popstate', () => { if (sheetOn) hideSheet(); });

  // ---------- 折疊：關著的時候內容不畫出來 ----------
  const folds = {};
  const fold = (id, t, body, o = {}) => { const on = folds[id] === undefined ? !!o.on : folds[id]; return `<div class="fold ${o.c || ''}"><button class="fh" data-a="fold" data-id="${id}" data-on="${on ? 1 : ''}" aria-expanded="${on}"><span class="g1">${t}</span>${o.v ? `<span class="sub num">${o.v}</span>` : ''}${ic('down', 's')}</button>${on ? `<div class="fb">${body()}</div>` : ''}</div>`; };

  // ---------- 圖解動畫 ----------
  let anim = [];
  function figs() {
    anim = [...document.querySelectorAll('svg[data-fig]')].filter(e => e.closest('#sheet') || !sheetOn).map(el => ({ el, x: ALLX[el.dataset.fig], p: 0, on: !matchMedia('(prefers-reduced-motion:reduce)').matches, t0: performance.now(), rg: el.parentElement.querySelector('input[type=range]') }));
    anim.forEach(f => draw(f, 0));
  }
  function draw(f, p) { f.p = p; f.el.innerHTML = Figure.svg(f.x, p, true); if (f.rg && f.on) f.rg.value = Math.round(p * 100); }
  function loop(t) {
    anim.forEach(f => { if (!f.on || !f.el.isConnected) return; const k = ((t - f.t0) % 4200) / 4200; draw(f, f.x.cyc ? (t - f.t0) % 1800 / 1800 : k < .38 ? ease(k / .38) : k < .48 ? 1 : ease(1 - (k - .48) / .52)); });
    if (aim.on && $('.aim .n')) { const c = (t % aim.T) / aim.T; aim.v = c < .5 ? c * 2 : 2 - c * 2; $('.aim .n').style.left = aim.v * 100 + '%'; }
    requestAnimationFrame(loop);
  }
  const ease = k => k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2, aim = { on: false, v: 0, T: 1700 };
  const figBlock = id => `<div><svg class="fig" viewBox="${ALLX[id].vb || '0 0 260 200'}" data-fig="${id}" role="img" aria-label="${tr('{0}動作圖解', ALLX[id].n)}"></svg><div class="row fc"><button class="xb" data-a="fplay" aria-label="${tr('播放或暫停')}">${ic('pause')}</button><span class="sub">${tr('拉伸')}</span><input type="range" min="0" max="100" value="0" aria-label="${tr('動作位置')}" data-r="fig"><span class="sub">${tr('出力')}</span></div></div>`;
  const exInfo = id => { const x = ALLX[id]; return `<div class="feel a"><b class="teal">${tr('拉伸時')}</b><br>${x.stretch}</div><div class="feel b2"><b class="red">${tr('出力時')}</b><br>${x.squeeze}</div><h3 class="mt">${tr('調整步驟')}</h3><ol class="steps">${x.setup.map(s => `<li><b>${s[0]}</b>${tr('：{0}', s[2])}</li>`).join('')}</ol><h3 class="mt">${tr('感覺不對時')}</h3><p>${x.fix}</p><h3 class="mt">${tr('常見錯誤')}</h3><p>${x.wrong.join(tr('、'))}</p><a class="btn w mt" style="display:block;text-decoration:none" target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/results?search_query=${encodeURIComponent(tr('{0} 教學 正確姿勢', x.n.replace(/\s*[（(].*[）)]/, '')))}">${tr('看 YouTube 教學影片')}</a>`; };

  // ---------- 今日 ----------
  function vHome() {
    const g = S.game, wi = G.weekInfo(S, g.wk), goal = G.weekGoal(S), next = planOf(S.next), qs = G.daily(S, today()), wk0 = g.wk;
    const doneToday = S.sessions.some(x => x.done && x.date === today()), rested = S.rests.includes(today());
    let run = 0; for (let d = today(), i = 0; i < 7; i++, d = G.addD(d, -1)) { if (S.sessions.some(x => x.date === d && x.sets.length)) run++; else if (i) break; }
    const days = tr('一,二,三,四,五,六,日').split(',').map((n, i) => { const d = G.addD(wk0, i), t = S.sessions.some(x => x.done && x.date === d), c = S.cardio.some(x => x.date === d), r = S.rests.includes(d); return `<div>${n}<b class="${t ? 't' : c ? 'c' : r ? 'r' : ''} ${d === today() ? 'now' : ''}" aria-label="${d}${t ? tr(' 重訓') : c ? tr(' 有氧') : r ? tr(' 恢復') : ''}">${t ? ic('check', 's') : c ? ic('run', 's') : r ? ic('moon', 's') : G.parse(d).getDate()}</b></div>`; }).join('');
    const main = S.active ? `<div class="card"><h2 class="big">${tr('訓練進行中')}</h2><p class="sub mt6">${tr('紀錄都還在，隨時可以接著做。')}</p><button class="btn r w mt" data-a="resume">${tr('繼續訓練')}</button></div>`
      : A.gated ? `<div class="card warn"><h2>${tr('先問過醫師再開始重訓')}</h2><p class="mt6">${tr('你勾選了需要留意的健康狀況。取得醫師同意前，先用輕鬆走路和恢復打卡累積進度，這些也算每週目標。')}</p><button class="btn p w mt" data-a="cardio" data-x="brisk">${tr('記錄輕鬆走路')}</button><button class="lnk" data-a="cleared">${tr('醫師已同意我做重訓')}</button></div>`
        : `<div class="card"><h2 class="big">${doneToday ? tr('今天練完了') : dn(next.name)}</h2><p class="sub">${doneToday ? tr('下一份是「{0}」。同一天的第二份課表不會再給獎勵，好好休息。', dn(next.name)) : `${tr('約 {0} 分鐘', next.min)} · ${tr('第 {0} 週', week())}`}</p>${placeSeg()}
          ${!doneToday && ready !== 'ok' ? `<p class="sub mt">${readyNote()}</p>` : ''}<button class="btn ${doneToday ? '' : 'r'} w mt" data-a="start">${doneToday ? tr('仍要再練一份') : tr('開始訓練')}</button><div class="row sp lnks"><button class="lnk" data-a="opts">${tr('調整這次訓練')}</button><button class="lnk" data-a="tab" data-v="plan">${tr('我的課表')}</button></div></div>`;
    return `<div class="row top mini"><div>${Art.hero(g)}</div><div class="g1"><div class="row sp"><h1>${esc(S.profile.name || tr('勇者'))}</h1><b class="num sm nrg">${ic('energy', 's')}${tr('鬥氣 {0}', g.energy)}</b></div><div class="row mt6"><span class="sub">${tr('等級 {0}', g.lv)}</span><div class="bar xp g1"><i style="width:${g.xp / G.xpNeed(g.lv) * 100}%"></i></div></div></div></div>
      ${main}
      ${run >= 3 && !rested ? `<div class="hint">${tr('你已經連續 {0} 天重訓。今天做恢復打卡，也有鬥氣和夥伴點心。', run)}</div>` : ''}
      <div class="sec row sp"><h2>${tr('本週 {0} / {1} 天', wi.days, goal)}</h2><span class="sub">${tr('連續 {0} 週{1}', g.streak, g.guard ? ` ${tr('· 護符 {0}', g.guard)}` : '')}</span></div><div class="wk mt">${days}</div>
      <div class="row mt sm"><span class="sub">${tr('有氧')}</span><div class="bar g1"><i style="width:${Math.min(100, wi.cardio / P.cardioMin * 100)}%"></i></div><span class="sub num">${tr('{0} / {1} 分鐘', wi.cardio, P.cardioMin)}</span></div>
      ${g.wkDone && !g.wkChest ? `<button class="btn p w mt" data-a="chest">${tr('開啟週寶箱')}</button>` : ''}
      <div class="row mt"><button class="btn w s" data-a="cardio">${tr('記錄有氧')}</button><button class="btn w s" data-a="rest" ${rested ? 'disabled' : ''}>${rested ? tr('已恢復打卡') : tr('恢復打卡')}</button></div>
      <h2 class="sec">${tr('今日任務')}</h2><div class="stack thin">${qs.map(q => `<div class="li ${q.got ? 'got' : ''}"><span class="tick ${q.ok ? 'on' : ''}">${ic('check', 's')}</span><span class="g1">${q.n}</span>${q.ok && !q.got ? `<button class="btn s" data-a="daily" data-id="${q.id}">${tr('領取')}</button>` : ''}</div>`).join('')}</div>`;
  }
  const readyNote = () => ready === 'low' ? tr('每個動作少 1 組，多留 1 下餘力。') : ready === 'good' ? tr('前 2 個動作多 1 組。') : tr('{0}。每組留 {1} 下餘力，約 {2} 分鐘。', P.phase, P.rir, planOf(S.next).min);
  function optSheet() {
    const d = planOf(S.next);
    sheet(tr('調整這次訓練'), `<p class="b sm">${tr('今天狀態')}</p><div class="chips mt6">${[['good', tr('很好')], ['ok', tr('普通|狀態')], ['low', tr('疲累')]].map(o => `<button class="chip" data-a="ready" data-v="${o[0]}" aria-pressed="${ready === o[0]}">${o[1]}</button>`).join('')}</div><p class="sub mt">${readyNote()}</p>
      <h3 class="sec">${dn(d.name)}</h3><div class="thin">${d.items.map(i => `<div class="li"><span class="g1">${EX[i.x].n}</span><span class="sub num">${tr('{0} 組', i.sets)}</span></div>`).join('')}</div>
      <div class="row mt"><button class="btn w s" data-a="swap">${tr('換一份課表')}</button><button class="btn w s" data-a="tune">${tr('調整難度')}</button></div><button class="btn w s mt6" data-a="mini">${tr('10 分鐘迷你版')}</button>`);
  }

  // ---------- 訓練 ----------
  const sess = () => S.active && S.sessions.find(x => x.id === S.active.id);
  function lastOf(id, not) { for (let i = S.sessions.length - 1; i >= 0; i--) { const x = S.sessions[i]; if (x.id === not) continue; const a = x.sets.filter(y => y.x === id); if (a.length) return { date: x.date, sets: a }; } return null; }
  const baseOf = id => S.base[id] ? { sets: [{ w: S.base[id].w, r: S.base[id].r, rir: 1 }], base: 1 } : null;
  const sug = (x, l, it) => l && Plan.suggest(x, l.sets, it, it.rir === undefined ? P.rir : it.rir, { calib: !L.ex[x] || L.ex[x].n <= 2, days: l.date ? G.diff(l.date, today()) : 0 });
  let inp = {}, editing = null;
  function defaults(it) {
    const x = EX[it.x], cur = sess().sets.filter(y => y.x === it.x), l = lastOf(it.x, S.active.id) || baseOf(it.x), n = sug(it.x, l, it), c = cur[cur.length - 1];
    return { w: Unit.w(c ? c.w : n ? n.w : 0), r: c ? c.r : it.reps[0], rir: 2, bw: x.bw };
  }
  function vTrain() {
    const a = S.active, s = sess(), it = a.items[a.cur], x = EX[it.x], rirT = it.rir === undefined ? P.rir : it.rir, ds = s.sets.filter(y => y.x === it.x), l = lastOf(it.x, a.id) || baseOf(it.x), n = sug(it.x, l, it), u = x.time ? tr('秒') : tr('下');
    if (!inp[it.x]) inp[it.x] = defaults(it); const v = inp[it.x], full = ds.length >= it.sets && editing === null;
    const adv = !l ? (x.bw ? tr('第一次做：先求動作穩定。') : tr('第一次做：選一個做完 {0} 下，還能再做 3 下以上的重量。', it.reps[0])) : n && n.brk ? tr('隔了一段時間，今天先用 {0} {kg}找回手感。', Unit.w(n.w)) : n && n.re ? l.base ? tr('依你填的重量推算，{0}–{1} 下建議用 {2} {kg}。', it.reps[0], it.reps[1], Unit.w(n.w)) : tr('依上次成績推算，{0}–{1} 下建議用 {2} {kg}。', it.reps[0], it.reps[1], Unit.w(n.w)) : n && n.up ? tr('上次做得比目標輕鬆，今天試 {0} {kg}。', Unit.w(n.w)) : n && n.down ? tr('上次次數低於目標，今天先用 {0} {kg}。', Unit.w(n.w)) : tr('上次：{0}。{1}', l.sets.map(y => setT(y, ' ' + u)).join(tr('、')), n && n.hold ? tr('重量剛好，今天每組試著多做 1 下。') : '');
    return `<div class="row sp"><div><h1>${x.n}</h1><p class="sub">${x.mt}${x.note ? ' · ' + x.note : ''}</p></div><button class="btn s" data-a="leave">${tr('離開')}</button></div>
      <div class="exn">${a.items.map((i, k) => { const c = s.sets.filter(y => y.x === i.x).length; return `<button data-a="goto" data-i="${k}" class="${k === a.cur ? 'on' : ''} ${c >= i.sets ? 'dn' : ''}">${EX[i.x].n} ${c}/${i.sets}</button>`; }).join('')}</div>
      <div class="mt tf">${figBlock(it.x)}</div><button class="lnk" data-a="info" data-x="${it.x}">${tr('調整步驟與發力感受')}</button>
      <div class="card"><div class="row sp"><h2>${editing !== null ? tr('修改第 {0} 組', editing + 1) : full ? tr('這個動作完成了') : tr('第 {0} 組，共 {1} 組', ds.length + 1, it.sets)}</h2><span class="tag">${it.reps[0]}–${it.reps[1]} ${u}</span></div><p class="sm mt6">${adv}${SP}${x.time ? '' : tr('目標：做完還能再做 {0} 下。', rirT === 0 ? '0–1' : rirT)}</p>${!ds.length && Plan.warmup(it.x, Unit.kg(+v.w)) ? `<p class="sub mt6">${tr('暖身：{0}', Plan.warmup(it.x, Unit.kg(+v.w)))}</p>` : ''}
        ${full ? '' : `<div class="two">${step('w', x.bw ? tr('加重（{kg}）') : tr('重量（{kg}）'), v.w)}${step('r', x.time ? tr('秒數') : tr('次數'), v.r)}</div><p class="sm b mt">${tr('做完還能再做幾下？')}</p><div class="chips mt6">${[[0, tr('到極限')], [1, tr('1 下')], [2, tr('2–3 下')], [4, tr('4 下以上')]].map(o => `<button class="chip" data-a="rir" data-v="${o[0]}" aria-pressed="${v.rir === o[0]}">${o[1]}</button>`).join('')}</div>
        <button class="btn r w mt" data-a="set">${editing !== null ? tr('儲存修改') : tr('完成這一組')}</button>`}
        ${full && a.cur < a.items.length - 1 ? `<button class="btn p w mt" data-a="nextx">${tr('下一個動作')}</button>` : ''}
        <div class="mt">${ds.map((y, k) => `<div class="dset"><span class="tick on">${ic('check', 's')}</span><span class="g1 num">${setT(y, ' ' + u)}</span><button class="btn s" data-a="edit" data-i="${k}">${tr('修改')}</button></div>`).join('')}</div>${fold('more', tr('更多選項'), () => `<div class="row wrap"><button class="btn s" data-a="setn" data-d="1">${tr('加 1 組')}</button><button class="btn s" data-a="setn" data-d="-1" ${it.sets <= Math.max(1, ds.length) ? 'disabled' : ''}>${tr('減 1 組')}</button><button class="btn s" data-a="swapx" ${ds.length ? 'disabled' : ''}>${tr('換動作')}</button></div>`)}</div>
      <button class="btn ${a.items.every(i => s.sets.filter(y => y.x === i.x).length >= i.sets) ? 'r' : ''} w mt" data-a="finish">${tr('結束訓練')}</button><button class="lnk red" data-a="stop">${tr('身體不舒服？先看這裡')}</button>`;
  }
  const step = (k, n, v) => `<label class="mt sm b">${n}<span class="stp"><button data-a="st" data-k="${k}" data-d="-1" aria-label="${tr('減少')}">−</button><input class="num" inputmode="decimal" data-n="${k}" value="${v}" aria-label="${n}"><button data-a="st" data-k="${k}" data-d="1" aria-label="${tr('增加')}">+</button></span></label>`;
  function begin(mini) {
    const t = planOf(S.next); let items = t.items.map((i, k) => ({ x: i.x, sets: Math.max(1, i.sets + (mini ? 0 : ready === 'low' ? -1 : ready === 'good' && k < 2 ? 1 : 0)), reps: [...i.reps], rest: i.rest, rir: i.rir + (ready === 'low' ? 1 : 0) }));
    if (mini) { const seen = new Set(); items = items.filter(i => { const k = EX[i.x].g; if (seen.has(k) || k === 'core') return false; seen.add(k); return true; }).slice(0, 3); while (items.length < 3) { const m = t.items.find(i => !items.some(j => j.x === i.x)); if (!m) break; items.push({ ...m }); } items.forEach(i => i.sets = 1); }
    const id = Date.now(); S.sessions.push({ id, date: today(), name: t.name, mini: !!mini, done: false, place: placeKey(S.profile), rd: ready, feel: 0, hk: 0, plan: items.map(i => ({ ...i, reps: [...i.reps] })), sets: [] });
    S.active = { id, items, cur: 0, total: items.reduce((a, i) => a + i.sets, 0) }; inp = {}; editing = null; save(); tab = 'train'; render();
  }
  function logSet() {
    const it = S.active.items[S.active.cur], v = inp[it.x], x = EX[it.x], s = sess(), w = Unit.kg(+v.w), r = +v.r;
    if (!isFinite(w) || w < 0 || w > 999 || !isFinite(r) || r < 1 || r > 999) return toast(tr('請填正確的重量和次數'));
    if (!w && !x.bw) return toast(tr('請先填這次用的重量'));
    if (editing !== null) { const y = s.sets.filter(y => y.x === it.x)[editing]; Object.assign(y, { w, r: Math.round(r), rir: v.rir }); editing = null; save(); return render(1); }
    const set = { x: it.x, w, r: Math.round(r), rir: v.rir, t: Date.now() }; s.sets.push(set); const got = G.onSet(S, s, set);
    toast(got ? lootText(got) + (got.up ? tr('，升到等級 {0}', S.game.lv) : '') : tr('已記錄。今天的獎勵已達上限')); beep(660); buzz(30); after();
    if (s.sets.filter(y => y.x === it.x).length >= it.sets && S.active.cur < S.active.items.length - 1) S.active.cur++;
    if (!S.active.items.every(i => s.sets.filter(y => y.x === i.x).length >= i.sets)) startRest(it.rest || x.rest); save(); render();
  }
  function finish() {
    const s = sess(), n = s.sets.length; stopRest();
    if (n < 3) { if (!n) S.sessions = S.sessions.filter(x => x !== s); S.active = null; save(); close(); tab = 'home'; render(); return toast(n ? tr('已保存。做滿 3 組才算一次訓練') : tr('沒有紀錄，已取消這次訓練')); }
    const partial = !s.mini && n < S.active.total * .6; if (partial) s.mini = true;
    s.done = true; const r = sum(G.onSession(S, s)), first = Object.keys(r).length > 1, prs = [];
    new Set(s.sets.map(y => y.x)).forEach(id => { const best = a => Math.max(0, ...a.filter(y => y.w > 0).map(y => y.w * (1 + Math.min(y.r, 15) / 30))); const old = S.sessions.filter(z => z !== s).flatMap(z => z.sets.filter(y => y.x === id)), now = best(s.sets.filter(y => y.x === id)); if (old.length && now > best(old) && best(old) > 0) prs.push(EX[id].n); });
    if (!s.mini) S.next++; S.active = null; const P0 = P; refresh(); after(); tab = 'home'; render();
    fin = { s, P0, top: `<div style="text-align:center">${Art.hero(S.game)}</div><p>${tr('完成 {0} 組，{1} 個動作。{2}', n, new Set(s.sets.map(y => y.x)).size, partial ? tr('組數較少，所以算迷你版，同樣計入本週天數。') : '')}</p>${prs.length ? `<p class="mt6"><b class="teal">${tr('個人新高：')}</b>${prs.join(tr('、'))}</p>` : ''}<div class="hint">${first ? lootHtml(r) : tr('今天已經領過課表獎勵，這次只保留紀錄。')}</div>${r.up ? `<p class="mt b red">${tr('升到等級 {0}，得到天賦點 {1} 點', S.game.lv, r.up)}</p>` : ''}` }; finSheet();
  }
  // ---- 依紀錄調整下次 ----
  let fin = null;
  function finSheet() {
    const { s, P0, top } = fin;
    sheet(tr('訓練完成'), `${top}<h2 class="sec">${tr('今天的份量')}</h2><div class="chips mt6">${[[1, tr('太輕鬆')], [0, tr('剛好')], [-1, tr('太吃力')]].map(o => `<button class="chip" data-a="feel" data-v="${o[0]}" aria-pressed="${s.feel === o[0]}">${o[1]}</button>`).join('')}</div>${adjHtml(s, P0)}
      <button class="btn r w mt" data-a="tofight">${tr('去打怪，鬥氣 {0}', S.game.energy)}</button>${isIOS() && ZH ? `<button class="btn w mt" data-a="hk" data-id="${s.id}">${tr('傳到 Apple 健康')}</button>` : ''}<button class="btn w mt" data-a="close">${tr('先休息')}</button>`);
  }
  function adjHtml(s, P0) {
    const all = P.list.flatMap(d => d.items), rows = [...new Set(s.sets.map(y => y.x))].map(x => {
      const it = all.find(i => i.x === x) || (s.plan || []).find(i => i.x === x); if (!it) return '';
      const sets = s.sets.filter(y => y.x === x), mx = Math.max(...sets.map(y => y.w)), n = sug(x, { sets, date: s.date }, it), u = EX[x].time ? tr('秒') : tr('下');
      if (!n) { const easy = sets.reduce((a, y) => a + (EX[x].time ? y.r : Plan.effort(y) - it.rir), 0) / sets.length >= it.reps[1]; const nx = Plan.isBody(S.profile) && Plan.passed(x, L, Plan.allowed(S.profile, A)); return `<div class="li"><span class="g1"><b>${EX[x].n}</b><br><span class="sub">${nx ? tr('次數做滿了，下次換成「{0}」', EX[nx].n) : easy ? EX[x].time ? tr('已達目標上限，換較難的動作或加重') : tr('已達目標上限，下次可以加一點重量') : tr('每組往 {0} {1}前進', it.reps[1], u)}</span></span></div>`; }
      return `<div class="li"><span class="g1"><b>${EX[x].n}</b><br><span class="sub">${n.brk ? tr('隔了一段時間，先降一點') : n.re ? tr('下次次數範圍不同，重新換算') : n.up ? tr('比目標輕鬆') : n.down ? tr('次數低於目標') : tr('重量剛好，先多做 1 下')}</span></span><b class="num">${tr('{0}{1} {kg}', n.w === mx ? '' : fx(Unit.w(mx)) + ' → ', fx(Unit.w(n.w)))}</b></div>`;
    }).join('');
    const tot = p => { const o = {}; p.list.forEach(d => d.items.forEach(i => o[i.x] = (o[i.x] || 0) + i.sets)); return o; }, a = P0 ? tot(P0) : {}, b = tot(P), diff = P0 ? [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(x => (a[x] || 0) !== (b[x] || 0)) : [];
    return `<h2 class="sec">${tr('下次的重量')}</h2>${rows}${P0 ? `<h2 class="sec">${tr('每週組數')}</h2>${diff.length ? diff.map(x => `<div class="li"><span class="g1">${EX[x].n}</span><b class="num">${tr('{0} → {1} 組', a[x] || 0, b[x] || 0)}</b></div>`).join('') : `<p class="mt6">${tr('維持不變。{0}', P.list.some(d => d.edited) ? tr('你手動改過的課表不會自動調整組數。') : tr('持續練幾次，組數會依你的表現慢慢增減。'))}</p>`}` : ''}`;
  }
  function learnHtml() {
    if (A.gated || !L.n) return A.gated ? '' : `<div class="card"><h2>${tr('依你的紀錄調整')}</h2><p class="mt6">${tr('完成第一次訓練後，這裡會依實際重量、次數和餘力更新課表。')}</p></div>`;
    const up = [], dn = []; for (const m in Plan.MUS) { const v = Math.round((L.mul[m] - 1) * 100); if (v >= 3) up.push(`${Plan.MUS[m]} +${v}%`); else if (v <= -3) dn.push(`${Plan.MUS[m]} ${v}%`); }
    const q = Object.keys(Plan.MUS).filter(m => L.cnt[m] >= 3), av = q.length >= 5 ? q.reduce((s, m) => s + L.mul[m], 0) / q.length : 1, green = S.profile.exp === 'new' || A.light || A.minor;
    return `<div class="card"><h2>${tr('依你的紀錄調整')}</h2><p class="mt6">${tr('參考最近 {0} 次訓練，課表裡 {1}／{2} 個動作有紀錄。', L.n, P.calib.have, P.calib.total)}</p><div class="bar mt6"><i style="width:${P.calib.have / P.calib.total * 100}%"></i></div>
      ${up.length ? `<p class="mt6"><b class="teal">${tr('目標組數增加：')}</b>${up.join(tr('、'))}</p>` : ''}${dn.length ? `<p class="mt6"><b class="red">${tr('目標組數減少：')}</b>${dn.join(tr('、'))}</p>` : ''}${!up.length && !dn.length ? `<p class="mt6">${tr('各部位組數目前維持原本安排。')}</p>` : ''}
      ${L.paceN && Math.abs(L.pace - 1) >= .08 ? `<p class="mt6">${tr('你的實際時間約是預估的 {0}%，課表長度已照你的步調重排。', Math.round(L.pace * 100))}</p>` : ''}
      ${av >= 1.15 && !green && S.profile.lvl !== 'max' ? `<div class="hint">${tr('最近的訓練你都還有餘裕，可以考慮把難度調高一級。')}</div>` : av <= .87 && S.profile.lvl !== 'easy' ? `<div class="hint">${tr('最近的訓練偏吃力，建議把難度調低一級，或多休息一天。')}</div>` : ''}</div>`;
  }
  // ---- Apple 健康：網頁不能直接寫入，交給 iPhone 內建的「捷徑」 ----
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), HK = 'GymQuest';
  let hk = null;
  function hkData(s) {
    const t = (s.sets[s.sets.length - 1] || {}).t, xs = [...new Set(s.sets.map(y => y.x))], est = Math.round(s.sets.reduce((a, y) => a + 40 + Plan.restOf(y.x, P.style), 0) / 60 + xs.length * 1.5 + 5);
    const min = t ? clamp(Math.round((t - s.id) / 6e4) + 1, 5, 240) : clamp(est, 5, 240); return { min, est: !t, kcal: hkCal(min) };
  }
  const hkCal = min => A.energy && !S.set.hide ? Math.round((3.5 - 1) * S.profile.w * min / 60) : 0; // 重訓 3.5 METs，扣掉休息本來就會消耗的 1 MET
  /*i18n-off*/ const hkUrl = () => `shortcuts://run-shortcut?name=${HK}&input=text&text=${encodeURIComponent(JSON.stringify({ ago: Math.max(0, Math.round((Date.now() - hk.s.id) / 6e4)), minutes: hk.min, kcal: hk.kcal }))}`;
  function hkSheet() {
    const s = hk.s, d = new Date(s.id), show = A.energy && !S.set.hide;
    sheet('傳到 Apple 健康', `<p>${esc(dn(s.name))}，${s.date} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} 開始</p>${s.hk ? '<div class="hint">這次訓練已經傳過，再傳一次會重複記錄。</div>' : ''}
      <label class="f">時間（分鐘）<input inputmode="numeric" data-h="min" value="${hk.min}"></label>${show ? `<label class="f">活動熱量（大卡，估計值）<input inputmode="numeric" data-h="kcal" value="${hk.kcal}"></label>` : ''}${hk.est ? '<p class="sub mt6">這是舊紀錄，沒有存結束時間，分鐘數是推估的，可以自己改。</p>' : ''}
      <a class="btn r w mt" id="hkgo" style="display:block;text-decoration:none;text-align:center" href="${hkUrl()}" data-a="hksent">用捷徑傳送</a><p class="sub mt">會開啟「捷徑」App，寫入一筆「傳統肌力訓練」。健康 App 沒有重量和次數的欄位，那些紀錄只留在這裡。如果 Apple Watch 已經記錄這次訓練，就不用再傳。</p><button class="lnk" data-a="hkhelp">查看捷徑設定步驟</button>`);
  }
  function hkHelp() {
    sheet('設定 Apple 健康', `${isIOS() ? '' : '<div class="hint">這個功能只能在 iPhone 使用。</div>'}<p>Apple 不讓網頁 App 直接寫入健康資料，所以要在 iPhone 內建的「捷徑」App 建立一次捷徑，之後每次按一下就能傳。</p><ol class="steps mt">
      <li>打開「捷徑」，按右上角 +，把名稱改成 <b>${HK}</b>，大小寫要一樣。</li>
      <li>加入動作<b>「從輸入取得辭典」</b>（Get Dictionary from Input），輸入選「捷徑輸入」。</li>
      <li>加入<b>「取得辭典值」</b>（Get Dictionary Value），鍵值填 <b>ago</b>。</li>
      <li>加入<b>「調整日期」</b>（Adjust Date）：日期選「目前的日期」，選「減去」，數量選上一步的「辭典值」，單位選「分鐘」。</li>
      <li>再加入「取得辭典值」，鍵值填 <b>minutes</b>，來源改選第 2 步的「辭典」。</li>
      <li>再加入「取得辭典值」，鍵值填 <b>kcal</b>，來源同樣選第 2 步的「辭典」。</li>
      <li>加入<b>「記錄體能訓練」</b>（Log Workout）並展開所有欄位：類型選「傳統肌力訓練」，日期選第 4 步「調整後的日期」，持續時間選 minutes 的值、單位「分鐘」，熱量選 kcal 的值、單位「大卡」，距離填 <b>0</b>。每一格都要有值，空白會執行失敗。</li></ol>
      <p class="mt">第一次傳送時，iPhone 會詢問是否允許寫入健康資料，請選允許。沒有出現紀錄時，到「設定」→「健康」→「資料取用與裝置」→「捷徑」，打開體能訓練和動態能量。</p><p class="sub mt6">不同 iOS 版本的動作名稱可能略有不同，找不到時用括號內的英文搜尋。</p>
      <button class="btn w mt" data-a="hkname">複製名稱 ${HK}</button><button class="btn r w mt" data-a="hkok">設定好了</button>`);
  }
  /*i18n-on*/ // 休息倒數
  let rt = null;
  function startRest(sec) { rt = { end: Date.now() + sec * 1000 }; drawRest(); }
  function stopRest() { rt = null; $('#rest').classList.remove('on'); }
  function drawRest() { if (!rt) return; const l = Math.ceil((rt.end - Date.now()) / 1000); if (l <= 0) { stopRest(); beep(990, .4); buzz([120, 80, 120]); return toast(tr('休息結束，下一組')); } const el = $('#rest'); if (!el.classList.contains('on')) { el.innerHTML = `<div><b></b><span class="g1 b">${tr('組間休息')}</span><button class="btn s" data-a="rest15">${tr('加 15 秒')}</button><button class="btn s" data-a="restx">${tr('跳過')}</button></div>`; el.classList.add('on'); } el.querySelector('b').textContent = `${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}`; }
  setInterval(drawRest, 250);

  // ---------- 圖鑑 ----------
  function vLib() {
    const ids = Object.keys(ALLX).filter(k => libF === 'all' || (libF === 'body' ? ALLX[k].body : ALLX[k].g === libF));
    return `<h1>${tr('動作圖鑑')}</h1><div class="chips line mt">${[['all', tr('全部')], ['body', tr('徒手')], ...Object.entries(GROUPS)].map(([k, n]) => `<button class="chip" data-a="libf" data-v="${k}" aria-pressed="${libF === k}">${n}</button>`).join('')}</div><div class="lib">${ids.map(k => { const c = S.sessions.reduce((a, s) => a + s.sets.filter(y => y.x === k).length, 0); return `<button data-a="ex" data-x="${k}"><svg class="fig" viewBox="${ALLX[k].vb || '0 0 260 200'}" aria-hidden="true">${Figure.svg(ALLX[k], ALLX[k].cyc ? .1 : .85)}</svg><b>${ALLX[k].n}</b><span class="sub">${ALLX[k].g === 'cardio' ? tr('有氧') : c ? tr('練過 {0} 組', c) : ''}</span></button>`; }).join('')}</div>`;
  }
  function openEx(id) { const x = ALLX[id]; if (!x) return; G.daily(S, today()); S.game.daily.read++; save(); const l = EX[id] && lastOf(id); sheet(x.n, `<p class="sub">${x.mt}${x.note ? ' · ' + x.note : ''}</p><div class="mt">${figBlock(id)}</div>${l ? `<div class="hint">${tr('上次 {0}：{1}', l.date, l.sets.map(y => setT(y)).join(tr('、')))}</div>` : ''}${exInfo(id)}<p class="sub mt">${tr('示意圖經過簡化，調整時以機器上的標示和現場教練為準。')}</p>`); }

  // ---------- 冒險 ----------
  const zone = () => clamp(.24 * (1 + G.stats(S).zone), .1, .6);
  function vFight() {
    G.ensure(S); const g = S.game, m = G.monster(S), st = G.stats(S), wk = G.element(S, today()).has(m.weak), z = zone() * 100;
    const w = G.WORLDS[g.world], k = m.i - w.from + 1, n = g.clear[g.world];
    return `<div class="row sp"><div><p class="sub">${w.n}</p><h1>${m.region}</h1></div><span class="tag">${n ? tr('第 {0} 輪 · {1}/{2}', n + 1, k, w.len) : `${k}/${w.len}`}</span></div>
      <div class="arena">${Art.scene(Math.floor(m.i / 4))}<div class="hud"><div class="row sp"><b>${m.boss ? tr('首領　{0}', m.n) : m.n}</b><span class="num b sm">${Math.ceil(g.hp)} / ${m.hp}</span></div><div class="bar hp mt6"><i style="width:${g.hp / m.hp * 100}%"></i></div>${m.shield ? `<div class="bar mt6"><i style="width:${g.shield / m.shield * 100}%;background:#3C7FC0"></i></div>` : ''}</div><div class="stg"><div class="row" style="align-items:flex-end;gap:0">${Art.hero(g)}${g.pet ? Art.pet(g.pet) : ''}</div>${Art.mon(m)}</div></div>
      <p class="mt sm">${tr('弱點：')}<b>${GROUPS[m.weak]}</b>${tr('。{0}{1}', wk ? `<b class="teal">${tr('你最近練過，傷害提高。')}</b>` : tr('最近 2 天練過{0}的動作，傷害會提高。', GROUPS[m.weak]), m.shield && g.shield > 0 ? tr(' 護盾會吸收一半傷害，「破甲」可以直接打碎。') : '')}</p>
      ${S.set.auto ? '' : `<div class="aim" aria-hidden="true"><div class="z" style="left:${50 - z / 2}%;width:${z}%"></div><div class="n"></div></div>${g.lv < 5 ? `<p class="sub mt6">${tr('指針在黃色區間時出招會爆擊。')}</p>` : ''}`}
      <div class="row sp mt"><b>${ic('energy', 's')} ${tr('鬥氣 {0}', g.energy)}</b><span class="sub">${tr('戰力 {0}', st.power)}</span></div>
      <div class="sk">${Object.entries(G.SKILLS).map(([k, s]) => g.lv < s.lv ? `<button class="btn" disabled>${ic('lock', 's')} ${s.n}<small>${tr('等級 {0} 解鎖', s.lv)}</small></button>` : `<button class="btn ${k === 'hit' ? 'r' : ''}" data-a="atk" data-k="${k}" ${g.energy < s.c ? 'disabled' : ''}>${tr('{0}　{1} 鬥氣', s.n, s.c)}<small>${s.d}</small></button>`).join('')}</div>
      ${g.energy < 1 ? `<div class="hint">${tr('鬥氣用完了。做一組重訓得 1 點，有氧每 5 分鐘 1 點，恢復打卡 2 點。')}</div>` : ''}
      <button class="btn w mt" data-a="tab" data-v="raid">${tr('和朋友連線共鬥')}</button>
      ${G.canWarp(S) ? `<div class="stack mt">${nav('data-a="warp"', tr('躍遷到其他世界'), w.n)}</div>` : ''}
      ${fold('dex', tr('怪物圖鑑'), () => `${dexBody()}${ZH ? `<button class="btn w s mt" data-a="ai">${tr('AI 畫風工坊')}</button>` : ''}`, { v: `${G.MON.filter((_, i) => G.seen(S, i)).length}/${G.STG}`, c: 'mt' })}`;
  }
  let dexW = -1; // 圖鑑目前看的世界，-1 是跟著冒險走
  function dexBody() {
    const g = S.game, v = dexW < 0 ? g.world : dexW, w = G.WORLDS[v], now = v === g.world ? w.from + g.at[v] : -1;
    return `<div class="chips line">${G.WORLDS.map((x, i) => `<button class="chip" data-a="dexw" data-v="${i}" aria-pressed="${i === v}">${x.n}</button>`).join('')}</div>${v && !G.canWarp(S) ? `<p class="sub mt">${tr('打倒八岐大蛇後，傳送門就會打開。')}</p>` : ''}
      <div class="map">${G.MON.slice(w.from, w.from + w.len).map((q, k) => { const i = w.from + k, seen = G.seen(S, i); return `<button data-a="yo" data-i="${i}" ${seen ? '' : 'disabled'} class="${i === now ? 'now' : k < g.at[v] ? 'x' : seen ? '' : 'lk'}">${Art.mon({ i, n: seen ? q[0] : tr('未知'), color: q[3] })}<br>${seen ? q[0] : tr('未知')}</button>`; }).join('')}</div>`;
  }
  // 世界卡片：傳送門打開時和「躍遷」面板共用
  const warpHtml = () => `<div class="wds">${G.WORLDS.map((w, i) => { const here = i === S.game.world, at = S.game.at[i], n = S.game.clear[i]; return `<button data-a="wgo" data-v="${i}" ${here ? 'disabled' : ''}><span class="wp">${Art.scene(w.from / 4)}${Art.mon({ i: w.from + w.len - 1, n: '', color: G.MON[w.from + w.len - 1][3] })}</span><span class="wt"><b>${w.n}</b>${here ? `<span class="tag">${tr('現在在這裡')}</span>` : ''}<br><span class="sub">${w.d}</span><br><span class="sub num">${at}/${w.len}${n ? ` · ${tr('打完 {0} 次', n)}` : ''}</span></span></button>`; }).join('')}</div>`;
  const warpSheet = () => sheet(tr('躍遷'), `<p>${tr('選一個世界。每個世界的進度都會保留，隨時可以再換。')}</p>${warpHtml()}`);
  let atkN = 0, cool = 0;
  function atk(k) {
    if (Date.now() < cool) return; cool = Date.now() + 260;
    const t = S.set.auto ? (++atkN % 3 === 0 ? 1 : 0) : Math.abs(aim.v - .5) <= zone() / 2 ? 1 : 0, r = G.attack(S, k, t, today()); if (!r) return;
    buzz(r.crit ? [30, 30, 60] : 20); beep(r.crit ? 520 : 300, .12); after();
    if (r.dead) {
      render(1); return sheet(tr('擊敗{0}', r.mon.n), `<div style="text-align:center;padding-top:14px"><div style="opacity:.5">${Art.mon(r.mon)}</div></div><div class="hint">${lootHtml(sum(r.loot))}</div>${r.loot.up ? `<p class="mt b red">${tr('升到等級 {0}', S.game.lv)}</p>` : ''}<p class="mt">${r.clear ? `<b>${tr('傳送門打開了！')}</b><br>${tr('{0}的怪物都被你打倒了，接下來想去哪個世界？', G.WORLDS[S.game.world].n)}</p>${warpHtml()}<p class="sub mt">${tr('留在這裡也可以，怪物會變得更強。')}` : r.mon.boss ? tr('首領掉落精華，可以替裝備升階，提高強化上限。') : tr('下一隻：{0}', G.monster(S).n)}</p>${r.clear ? `<button class="btn w mt" data-a="close">${tr('留在這裡')}</button>` : `<button class="btn r w mt" data-a="close">${tr('繼續')}</button><button class="btn w mt" data-a="togear">${tr('去強化裝備')}</button>`}`);
    }
    render(1); const mo = $('.arena .mon'), ar = $('.arena'); if (mo) { mo.classList.add('hit'); const d = document.createElement('div'); d.className = 'pop'; d.textContent = r.crit ? tr('爆擊 {0}', r.dmg) : r.dmg; ar.append(d); setTimeout(() => d.remove(), 850); } if (r.broke) toast(tr('護盾碎了'));
  }

  // ---------- 裝備 ----------
  const pct = v => `${fx(v * 100)}%`;
  function vGear() {
    const g = S.game, st = G.stats(S); let h = '';
    if (gearTab === 'gear') {
      const cost = c => `<small>${c.map(([k, n]) => `${ic(k, 's')}${n}`).join(' ')}</small>`;
      h = `<div class="stack gear mt">` + Object.entries(G.GEAR).map(([k, x]) => {
        const e = g.gear[k], cap = e.lv >= G.gearCap(e), c = G.upCost(e), rc = G.rarCost(e), val = x.per * e.lv * (1 + e.rar * .25), max = e.rar >= 4 && cap;
        return `<div class="li" style="--rc:${Art.RC[e.rar]}"><button class="gi g1" data-a="sock" data-k="${k}"><b>${x.n} +${e.lv}</b> ${e.gem ? gem(e.gem.t) : ''}<br><span class="sub">${x.d} +${pct(val)}</span></button>${max ? `<span class="sub">${tr('已達最高')}</span>`
          : cap ? `<button class="btn s" data-a="prom" data-k="${k}" aria-label="${tr('升階為{0}　精華 {1}、金幣 {2}', G.RAR[e.rar + 1], rc.essence, rc.gold)}" ${g.essence < rc.essence || g.gold < rc.gold ? 'disabled' : ''}>${tr('升階')}${cost([['essence', rc.essence], ['gold', rc.gold]])}</button>`
          : `<button class="btn s" data-a="upg" data-k="${k}" aria-label="${tr('強化　強化石 {0}、金幣 {1}', c.stone, c.gold)}" ${g.stone < c.stone || g.gold < c.gold ? 'disabled' : ''}>${tr('強化')}${cost([['stone', c.stone], ['gold', c.gold]])}</button>`}</div>`;
      }).join('') + `</div><div class="stack gear mt"><div class="li"><span class="g1"><b>${tr('精華鍛造')}</b><br><span class="sub">${tr('用多的材料換 1 顆精華，拿來升階。')}</span></span><button class="btn s" data-a="forge" aria-label="${tr('鍛造　強化石 {0}、金幣 {1}', G.FORGE.stone, G.FORGE.gold)}" ${g.gold < G.FORGE.gold || g.stone < G.FORGE.stone ? 'disabled' : ''}>${tr('鍛造')}${cost([['stone', G.FORGE.stone], ['gold', G.FORGE.gold]])}</button></div></div>`;
    } else if (gearTab === 'gem') h = `<p class="sub mt">${tr('完成課表時，練到哪些部位就拿到哪種晶石。3 顆同級可以合成 1 顆高一級。')}</p>` + Object.entries(G.GEMS).map(([t, x]) => `<div class="card"><h2>${gem(t)} ${x.n} <span class="sub">${tr('練{0}取得', GROUPS[t])}</span></h2><p class="sm">${tr('每級 {0} +{1}', x.d, pct(x.per))}</p>${g.gems[t].map((n, i) => n ? `<div class="li"><span class="g1">${tr('等級 {0}，擁有 {1} 顆', i + 1, n)}</span>${i < 4 ? `<button class="btn s" data-a="merge" data-t="${t}" data-l="${i + 1}" ${n < 3 ? 'disabled' : ''}>${tr('3 合 1')}</button>` : ''}</div>` : '').join('') || `<p class="sub mt6">${tr('還沒有。')}</p>`}</div>`).join('');
    else if (gearTab === 'tal') h = `<div class="row sp mt"><b>${tr('可用天賦點 {0}', g.tp)}</b><button class="btn s" data-a="talr">${tr('免費重置')}</button></div>` + [tr('力量'), tr('紀律'), tr('恢復')].map(b => `<h2 class="sec">${b}</h2>` + Object.entries(G.TAL).filter(e => e[1].b === b).map(([k, x]) => `<div class="li"><span class="g1"><b>${x.n} ${g.tal[k]}/5</b><br><span class="sub">${x.d}</span></span><button class="btn s" data-a="tal" data-k="${k}" ${g.tp < 1 || g.tal[k] >= 5 ? 'disabled' : ''}>${tr('加 1 點')}</button></div>`).join('')).join('');
    else h = `<p class="sub mt">${tr('點心來自有氧、恢復打卡和週寶箱。')}</p>` + Object.entries(G.PETS).map(([k, x]) => { const p = g.pets[k]; return `<div class="card"><div class="row"><div style="${p ? '' : 'filter:brightness(0) opacity(.3)'}">${Art.pet(k)}</div><div class="g1"><h2>${x.n}${p ? ` ${tr('等級 {0}', p.lv)}` : ''}</h2><p class="sm">${p ? `${x.d} +${pct(x.per * p.lv * (1 + st.bond))}` : tr('取得方式：') + x.how}</p></div></div>${p ? `<div class="row mt"><button class="btn w s" data-a="pet" data-k="${k}" ${g.pet === k ? 'disabled' : ''}>${g.pet === k ? tr('同行中') : tr('一起出發')}</button><button class="btn w s" data-a="feed" data-k="${k}" ${p.lv >= 10 || g.snack < G.petCost(p.lv) ? 'disabled' : ''}>${p.lv >= 10 ? tr('已滿級') : tr('餵食　點心 {0}', G.petCost(p.lv))}</button></div>` : ''}</div>`; }).join('');
    return `<div class="row top mini"><div>${Art.hero(g)}</div><div class="g1"><h1>${tr('戰力 {0}', st.power)}</h1><div class="res mt6 num"><span>${ic('gold', 's')}${tr('金幣 {0}', g.gold)}</span><span>${ic('stone', 's')}${tr('強化石 {0}', g.stone)}</span><span>${ic('essence', 's')}${tr('精華 {0}', g.essence)}</span><span>${ic('snack', 's')}${tr('點心 {0}', g.snack)}</span></div></div></div><div class="seg">${[['gear', tr('裝備')], ['gem', tr('晶石')], ['tal', tr('天賦')], ['pet', tr('夥伴')]].map(t => `<button data-a="gt" data-v="${t[0]}" aria-pressed="${gearTab === t[0]}">${t[1]}</button>`).join('')}</div>${h}`;
  }
  function sockSheet(k) {
    const g = S.game, e = g.gear[k], x = G.GEAR[k], f = 1 + e.rar * .25, min = Math.min(...Object.values(g.gear).map(e => e.lv)), nx = [5, 10, 15].find(v => v > min), info = `<p><b style="color:${Art.RC[e.rar]}">${G.RAR[e.rar]}</b> <span class="sub">${tr('上限 +{0}', G.gearCap(e))}</span></p><p class="mt6">${x.d} +${pct(x.per * e.lv * f)}${e.lv >= G.gearCap(e) ? '' : ` <span class="sub">${tr('下一級 +{0}', pct(x.per * (e.lv + 1) * f))}</span>`}</p><p class="sub mt6">${tr('強化一定成功。達到上限後用首領掉落的精華升階，上限加 4。{0}', nx ? tr('全部裝備到 +{0}，攻擊力再加 10%。', nx) : tr('全套共鳴已達最高。'))}</p>`;
    if (e.rar < 1) return sheet(`${x.n} +${e.lv}`, `${info}<p class="mt">${tr('精良可鑲嵌')}</p>`);
    const l = Object.entries(G.GEMS).flatMap(([t, x]) => g.gems[t].map((n, i) => n ? `<div class="li"><span class="g1">${gem(t)} <b>${tr('{0} 等級 {1}', x.n, i + 1)}</b><br><span class="sub">${tr('{0} +{1}，擁有 {2} 顆', x.d, pct(x.per * (i + 1)), n)}</span></span><button class="btn s" data-a="dosock" data-k="${k}" data-t="${t}" data-l="${i + 1}">${tr('鑲上')}</button></div>` : '')).join(''); sheet(`${x.n} +${e.lv}`, `${info}<h3 class="sec">${tr('鑲嵌晶石')}</h3>${e.gem ? `<div class="row sp hint"><span>${gem(e.gem.t)} ${tr('{0} 等級 {1}', G.GEMS[e.gem.t].n, e.gem.l)}</span><button class="btn s" data-a="unsock" data-k="${k}">${tr('取下')}</button></div>` : ''}${l || `<p>${tr('還沒有晶石。完成課表或擊敗怪物就會拿到。')}</p>`}<p class="sub mt">${tr('更換和取下都不會損失晶石。')}</p>`);
  }

  // ---------- 我的 ----------
  const back = (v = 'me') => `<button class="xb bk" data-a="tab" data-v="${v}" aria-label="${tr('返回')}">${ic('back')}</button>`, head = (t, v) => `<div class="row hd">${back(v)}<h1>${t}</h1></div>`;
  const nav = (a, n, v = '', dot) => `<button class="li" ${a}><span class="g1">${n}</span>${dot ? '<i class="dot"></i>' : ''}${v ? `<span class="sub num">${v}</span>` : ''}${ic('next', 's')}</button>`;
  function vMe() {
    const w = S.weights[S.weights.length - 1], hide = S.set.hide, ach = G.achState(S);
    return `<div class="row sp"><h1>${tr('我的')}</h1><button class="btn s" data-a="prof">${tr('修改資料')}</button></div>
      <div class="card">${hide ? '' : `<div class="row sp"><span class="sub">${tr('BMI')} <b class="num bn">${fx(A.bmi)}</b></span><span class="tag ${A.cat.k === 'normal' ? 't' : ''}" style="white-space:normal">${A.cat.n}</span></div>`}<h2 class="mt6">${Health.GOALS[A.goal]}</h2><p class="sub mt6">${tr('重訓')} ${A.gated ? tr('先問醫師') : tr('每週 {0} 天', P.days)} · ${tr('有氧')} ${tr('{0} 分鐘', P.cardioMin)}</p><button class="lnk" data-a="advice">${tr('看完整建議')}</button></div>
      <div class="stack mt">${nav('data-a="tab" data-v="plan"', tr('我的課表'))}${nav('data-a="tune"', tr('調整難度'), Plan.LVL[P.lvl][0])}${nav('data-a="tab" data-v="log"', tr('訓練紀錄'))}${nav('data-a="tab" data-v="body"', tr('體重與腰圍'), hide || !w ? '' : tr('{0} {kg}', fx(Unit.w(w.kg))))}${nav('data-a="tab" data-v="ach"', tr('成就 {0}/{1}', ach.filter(a => a.got).length, ach.length), '', ach.some(a => a.ok && !a.got))}</div>
      <div class="stack mt">${inApp() ? '' : nav('data-a="install"', tr('安裝到手機主畫面'))}${nav('data-a="tab" data-v="set"', tr('設定'))}${nav('data-a="src"', tr('建議的依據與來源'))}</div>`;
  }
  const adviceSheet = () => sheet(tr('我的建議'), `<div class="plain">${assessHtml()}</div>`);
  function vBody() {
    return `${head(tr('體重與腰圍'))}${S.set.hide ? `<p class="sub mt">${tr('已隱藏身體數字，可以到設定重新開啟。')}</p>` : `<button class="btn r w mt" data-a="weigh">${tr('記錄體重')}</button>${S.weights.length ? `<table class="mt num"><tr><th>${tr('日期')}</th><th>${tr('體重')}</th><th>${tr('變化')}</th><th>${tr('腰圍')}</th></tr>${S.weights.slice(-13).reverse().slice(0, 12).map((x, i) => { const o = S.weights[S.weights.length - 2 - i]; return `<tr><td>${x.date.slice(5).replace('-', '/')}</td><td>${tr('{0} {kg}', fx(Unit.w(x.kg)))}</td><td>${o ? (x.kg - o.kg > 0 ? '+' : '') + fx(Unit.w(x.kg) - Unit.w(o.kg)) : '–'}</td><td>${x.waist ? tr('{0} {cm}', fx(Unit.len(x.waist))) : '–'}</td></tr>`; }).join('')}</table>` : ''}<p class="sub mt">${tr('體重每天會上下浮動，一週量 1 次、看長期方向就好。')}</p>`}`;
  }
  function vLog() {
    const c = G.cnt(S), hist = [...S.sessions.filter(x => x.sets.length).map(x => ({ d: x.date, id: x.id, n: x.mini ? tr('{0}（迷你）', dn(x.name)) : dn(x.name), t: tr('{0} 組', x.sets.length) })), ...S.cardio.map(x => ({ d: x.date, n: CARDIO[x.x].n, t: tr('{0} 分鐘', x.min) }))].sort((a, b) => a.d < b.d ? 1 : -1);
    return `${head(tr('訓練紀錄'))}<p class="sub mt6">${tr('共 {0} 份課表、{1} 組、有氧 {2} 分鐘', c.sess, c.sets, c.cardio)}</p><div class="stack mt">${hist.slice(0, 30).map(x => `<${x.id ? `button data-a="hist" data-id="${x.id}"` : 'div'} class="li"><span class="g1"><b>${esc(x.n)}</b><br><span class="sub">${x.d}</span></span><span class="num sub">${x.t}</span>${x.id ? ic('next', 's') : ''}</${x.id ? 'button' : 'div'}>`).join('') || `<p class="li">${tr('完成第一組後會出現在這裡。')}</p>`}</div>`;
  }
  function vAch() {
    const ach = G.achState(S);
    return `${head(tr('成就 {0}/{1}', ach.filter(a => a.got).length, ach.length))}<div class="stack mt">${ach.sort((a, b) => (b.ok && !b.got) - (a.ok && !a.got) || a.got - b.got).map(a => `<div class="li ${a.got ? 'got' : ''}"><span class="tick ${a.ok ? 'on' : ''}">${ic('check', 's')}</span><span class="g1"><b>${a.n}</b><br><span class="sub">${a.d}</span></span>${a.ok && !a.got ? `<button class="btn s" data-a="ach" data-id="${a.id}">${tr('金幣 {0}', a.gold)}</button>` : a.got ? '' : `<span class="sub num">${tr('金幣 {0}', a.gold)}</span>`}</div>`).join('')}</div>`;
  }
  function vSet() {
    return `${head(tr('設定'))}
      <div class="stack mt">${[['sound', tr('音效')], ['vib', tr('震動')], ['auto', tr('不用抓時機，自動每 3 招爆擊 1 次')], ['hide', tr('隱藏體重、BMI 與熱量')]].map(x => `<label class="li"><span class="g1">${x[1]}</span><input type="checkbox" class="sw" data-s="${x[0]}" ${S.set[x[0]] ? 'checked' : ''}></label>`).join('')}</div>
      <div class="stack mt">${nav('data-a="skin"', tr('介面風格'), Skin.LIST[Skin.cur][0])}${ZH ? nav('data-a="ai"', tr('怪物與場景畫風')) : ''}<label class="li"><span class="g1">${tr('語言')}</span>${langPick()}</label><label class="li"><span class="g1">${tr('單位')}</span>${unitPick()}</label><label class="li"><span class="g1">${tr('BMI 標準')}</span><select data-c="std">${Object.entries(Health.STD).map(([k, v]) => `<option value="${k}" ${A.std === v ? 'selected' : ''}>${v.n}</option>`).join('')}</select></label><label class="li"><span class="g1">${tr('課表開始日')}</span><input type="date" data-c="start" value="${S.start}"></label></div>
      <div class="stack mt">${nav('data-a="export"', tr('匯出備份'))}${nav('data-a="import"', tr('匯入備份'))}${S.set.migrated ? '' : nav('data-a="old"', tr('從舊版接續等級'))}${ZH ? nav('data-a="hkset"', tr('Apple 健康')) : ''}</div><p class="sub mt6">${tr('紀錄只存在這支手機的這個瀏覽器或 App 裡。換手機或清除資料前，先匯出備份。')}</p>
      <div class="row sp mt"><span class="sub">${tr('版本 {0}', APP_VERSION)}</span><button class="btn s" data-a="chk">${tr('檢查更新')}</button></div><button class="lnk red" data-a="wipe">${tr('清除所有資料')}</button>`;
  }
  function assessHtml() {
    const p = S.profile, a = A, hide = S.set.hide, pos = clamp((a.bmi - 12) / 30 * 100, 1, 99);
    return `<div class="card">${hide ? '' : `<div class="row sp"><div><span class="sub">${tr('BMI')}</span><br><b style="font-size:32px;line-height:1.1" class="num">${fx(a.bmi)}</b></div><span class="tag ${a.cat.k === 'normal' ? 't' : ''}" style="font-size:15px;white-space:normal">${a.cat.n}</span></div>${a.cat.k === 'na' ? '' : `<div class="bmi" aria-hidden="true"><i style="left:${pos}%"></i>${[18.5, ...new Set(a.std.cut.slice(0, 2))].map(v => `<span style="left:${(v - 12) / 30 * 100}%">${v}</span>`).join('')}</div><p class="sub">${tr('依你的身高，健康範圍約 {0}–{1} {kg}。BMI 分不出肌肉和脂肪，請搭配腰圍一起看。', fx(Unit.w(a.range[0])), fx(Unit.w(a.range[1])))}</p>`}`}
      <h2 class="mt">${Health.GOALS[a.goal]}</h2>${a.note ? `<div class="hint">${a.note}</div>` : ''}${a.tips.filter(t => !hide || !a.body.has(t)).map(t => `<p class="mt6">${t}</p>`).join('')}
      <div class="kv"><div><span class="sub">${tr('重訓')}</span><b>${a.gated ? tr('先問醫師') : tr('每週 {0} 天', P.days)}</b><span class="sub">${a.gated ? '' : tr('{0} 下，留 {1} 下餘力', P.list[0].items[0].reps.join('–'), P.rir)}</span></div><div><span class="sub">${tr('有氧（本週）')}</span><b>${tr('{0} 分鐘', P.cardioMin)}</b><span class="sub">${tr('逐步加到 {0}', a.gated ? tr('醫師建議的量') : a.aim + tr(' 分鐘'))}</span></div>
      ${!hide && a.energy ? `<div><span class="sub">${tr('每日熱量（估計）')}</span><b class="num">${a.energy.lo}–${a.energy.hi}</b><span class="sub">${a.energy.txt}</span></div><div><span class="sub">${tr('每日蛋白質')}</span><b class="num">${tr('{0}–{1} 公克', a.protein.lo, a.protein.hi)}</b><span class="sub">${tr('平均分到三餐')}</span></div>` : ''}</div>
      <p class="sm mt">${tr('適合的有氧：{0}', P.cardio.map(c => CARDIO[c].n).join(tr('、')))}</p><p class="sub mt">${tr('這是一般健康建議，不能取代醫師診斷。')}${SP}<button class="lnk" style="padding:0;min-height:0" data-a="src">${tr('查看來源')}</button></p></div>`;
  }

  // ---------- 建立／修改資料 ----------
  const OB0 = () => ({ step: 0, name: '', h: '', hft: '', hin: '', w: '', age: '', sex: '', waist: '', exp: 'new', days: 3, goal: 'auto', lvl: 'std', style: 'auto', mins: 60, focus: [], place: 'gym', db: 0, flags: [], limits: [], cleared: false });
  const chips = (k, os, multi) => `<div class="chips mt6">${os.map(o => `<button class="chip" data-a="ob" data-k="${k}" data-v="${o[0]}" ${multi ? 'data-m="1"' : ''} aria-pressed="${multi ? ob[k].includes(o[0]) : String(ob[k]) === String(o[0])}">${o[1]}</button>`).join('')}</div>`;
  const fld = (k, n, u, t = 'decimal') => `<label class="f">${n}${u ? tr('（{0}）', u) : ''}<input data-o="${k}" ${t === 'text' ? 'maxlength="12" autocomplete="nickname"' : `inputmode="${t}" autocomplete="off"`} value="${esc(ob[k])}"></label>`;
  function vOb(err) {
    const s = ob.step, H = [
      () => `<h1>${S.profile ? tr('修改你的資料') : tr('重訓打怪手冊')}</h1><p class="mt6">${S.profile ? tr('儲存後會重新計算建議和課表。') : tr('填好身體資料，我會排出適合你的 8 週課表。每練一組，就能打一次怪。')}</p>${fld('name', tr('暱稱'), tr('可不填'), 'text')}<div class="two">${Unit.us ? `${fld('hft', tr('身高'), tr('英尺'), 'numeric')}${fld('hin', tr('身高'), tr('英吋'))}` : fld('h', tr('身高'), tr('公分'))}${fld('w', tr('體重'), tr('{kg}'))}${fld('age', tr('年齡'), tr('歲'), 'numeric')}${fld('waist', tr('腰圍'), tr('{cm}，可不填'))}</div><p class="b sm mt">${tr('生理性別')} <span class="sub">${tr('用來估算熱量和腰圍標準')}</span></p>${chips('sex', [['m', tr('男')], ['f', tr('女')], ['x', tr('不提供')]])}<p class="sub mt">${tr('資料只存在你的手機，不會上傳。')}</p>`,
      () => `<h1>${tr('你的訓練習慣')}</h1><p class="b sm mt">${tr('重訓經驗')}</p>${chips('exp', [['new', tr('沒有或不到 6 個月')], ['mid', tr('6 個月到 2 年')], ['adv', tr('2 年以上')]])}<p class="b sm mt">${tr('每週想重訓幾天')}</p>${chips('days', [[2, tr('2 天')], [3, tr('3 天')], [4, tr('4 天')], [5, tr('5 天')], [6, tr('6 天')]])}<p class="b sm mt">${tr('每次多久')}</p>${chips('mins', [[30, tr('30 分')], [45, tr('45 分')], [60, tr('60 分')], [75, tr('75 分')], [90, tr('90 分')]])}<p class="b sm mt">${tr('訓練難度')} <span class="sub">${tr('之後隨時可以調')}</span></p>${chips('lvl', Object.entries(Plan.LVL).map(([k, v]) => [k, v[0]]))}<p class="b sm mt">${tr('主要在哪裡練')} <span class="sub">${tr('每次訓練前都能切換')}</span></p>${chips('place', [['gym', tr('健身房')], ['home', tr('家裡')]])}<p class="b sm mt">${tr('家裡的器材')}</p>${chips('db', [[0, tr('沒有，徒手練')], [1, tr('有啞鈴')]])}<p class="b sm mt">${tr('目標')}</p>${chips('goal', [['auto', tr('依身體狀況建議')], ['cut', tr('減脂')], ['gain', tr('增肌')], ['fit', tr('維持健康')]])}<p class="b sm mt">${tr('容易不舒服的部位，可複選')}</p>${chips('limits', [['knee', tr('膝蓋')], ['back', tr('下背')], ['shoulder', tr('肩膀')]], 1)}`,
      () => `<h1>${tr('健康確認')}</h1><p class="mt6">${tr('以下有符合的請點選，可複選。都沒有就直接完成。')}</p>${Health.SCREEN.map(q => `<button class="li" data-a="ob" data-k="flags" data-v="${q[0]}" data-m="1" aria-pressed="${ob.flags.includes(q[0])}"><span class="tick ${ob.flags.includes(q[0]) ? 'on' : ''}">${ic('check', 's')}</span><span class="g1">${q[1]}</span></button>`).join('')}${ob.flags.length ? `<div class="hint">${tr('建議先問過醫師，再開始重訓。')}<div class="chips mt">${[[false, tr('還沒問')], [true, tr('醫師已同意')]].map(o => `<button class="chip" data-a="obc" data-v="${o[0]}" aria-pressed="${ob.cleared === o[0]}">${o[1]}</button>`).join('')}</div></div>` : ''}`][s]();
    return `${S.profile || s ? '' : `<div class="lang">${langPick()}${unitPick()}</div>`}<p class="sub">${tr('第 {0} 步，共 3 步', s + 1)}</p>${H}${err ? `<div class="err" role="alert">${err}</div>` : ''}<div class="row mt">${s ? `<button class="btn" data-a="obb">${tr('上一步')}</button>` : S.profile ? `<button class="btn" data-a="obx">${tr('取消')}</button>` : ''}<button class="btn r w" data-a="obn">${s < 2 ? tr('下一步') : S.profile ? tr('儲存') : tr('完成')}</button></div>${!S.profile && !s ? `<button class="lnk" data-a="import">${tr('我有備份，直接匯入')}</button>` : ''}`;
  }
  // 表單用目前的單位填，這裡換回公斤和公分；數字沒動過就沿用原值，避免來回換算越差越多
  function obSI() {
    if (!Unit.us) return ob; const old = S.profile || {}, same = (k, f) => old[k] && String(f(old[k])) === String(ob[k]), ft = +ob.hft || 0, inch = +ob.hin || 0;
    return { ...ob, h: old.h && String(ob.hft) + '|' + ob.hin === ftIn(old.h).join('|') ? old.h : (ft * 12 + inch) * 2.54, w: same('w', Unit.w) ? old.w : Unit.kg(+ob.w), waist: !ob.waist ? '' : same('waist', Unit.len) ? old.waist : Unit.cm(+ob.waist) };
  }
  const ftIn = h => { const t = Math.round(h / 2.54 * 2) / 2; return [String(Math.floor(t / 12)), String(t % 12)]; };
  function obNext() {
    if (ob.step === 0) { ['h', 'hft', 'hin', 'w', 'age', 'waist'].forEach(k => ob[k] = String(ob[k]).trim().replace(',', '.')); const e = Health.validate(obSI()); if (!ob.sex) e.push(tr('請選擇生理性別，或選「不提供」')); if (e.length) return render(1, e.join('<br>')); }
    if (ob.step < 2) { ob.step++; return render(); }
    const first = !S.profile, { step: _, hft: _1, hin: _2, ...p } = obSI(); p.h = +p.h; p.w = +p.w; p.age = Math.round(+p.age); p.waist = p.waist ? +p.waist : ''; p.days = +p.days; p.mins = +p.mins; p.db = +p.db; if (!p.flags.length) p.cleared = false;
    const old = S.profile; if (old && old.place !== p.place) swapStash(); S.profile = p; if (!old || old.w !== p.w || old.waist !== p.waist) putWeight(p.w, p.waist);
    if (first) S.start = today(); if (!old || old.days !== p.days) S.next = 0; ob = null; refresh(); G.tick(S, today()); after(); tab = first ? 'home' : 'me'; render();
    if (first) { sheet(tr('你的專屬建議'), assessHtml() + `<button class="btn r w mt" data-a="close">${tr('開始第一天')}</button>`); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { }); }
  }
  function putWeight(kg, waist) { const d = today(), o = S.weights.find(x => x.date === d); if (o) { o.kg = kg; if (waist) o.waist = waist; } else S.weights.push({ date: d, kg, waist: waist || '' }); S.weights.sort((a, b) => a.date < b.date ? -1 : 1); }

  // ---------- 其他面板 ----------
  let cf;
  function cardioSheet(x) { if (x) cf = { x, min: 20, rpe: 2 }; const ids = A.gated ? ['brisk'] : Object.keys(CARDIO); sheet(tr('記錄有氧'), `<div class="chips">${ids.map(k => `<button class="chip" data-a="cx" data-v="${k}" aria-pressed="${cf.x === k}">${CARDIO[k].n}</button>`).join('')}</div><label class="f">${tr('時間（分鐘）')}<input inputmode="numeric" id="cmin" value="${cf.min}"></label><p class="b sm mt">${tr('強度')}</p><div class="chips mt6">${[[1, tr('輕鬆，可以唱歌')], [2, tr('中等，可以說話')], [3, tr('費力，只能說短句')]].map(o => `<button class="chip" data-a="cr" data-v="${o[0]}" aria-pressed="${cf.rpe === o[0]}">${o[1]}</button>`).join('')}</div><p class="sub mt">${tr('每天前 45 分鐘有獎勵，強度不影響獎勵。')}</p><button class="btn r w mt" data-a="csave">${tr('記錄')}</button>`); }
  const restSheet = () => sheet(tr('恢復打卡'), `<p>${tr('肌肉是在休息時變強的。做完下面任一項就可以打卡：')}</p><ul><li>${tr('伸展或散步 5 分鐘')}</li><li>${tr('昨晚睡滿 7 小時')}</li><li>${tr('今天刻意安排休息')}</li></ul><button class="btn r w mt" data-a="dorest">${tr('我做到了')}</button>`);
  const stopSheet = () => sheet(tr('先停下來'), `<div class="err">${tr('胸痛或胸悶、喘不過氣、快昏倒、冒冷汗、單側無力或說話不清：立刻停止，請旁人協助並撥打 119。')}</div><h3 class="mt">${tr('關節刺痛')}</h3><p>${tr('停止這個動作，不要忍痛做完。換成不會痛的動作，持續疼痛就去看醫師。')}</p><h3 class="mt">${tr('肌肉痠脹')}</h3><p>${tr('練的部位發熱、痠脹通常是正常的，休息久一點再做下一組。')}</p><button class="btn w mt" data-a="close">${tr('回到訓練')}</button><button class="btn r w mt" data-a="dofinish">${tr('結束今天的訓練')}</button>`);
  const srcSheet = () => sheet(tr('建議的依據'), `<p>${tr('BMI 分級採用{0}。App 只用下列資料決定方向，實際的組數、週次和熱量幅度是保守的設計取捨。', A ? A.std.n : Health.STD.who.n)}</p>${[...Health.SOURCES.filter(s => !s[4] || (A && A.std === Health.STD[s[4]])), ...Plan.SRC].map(s => `<div class="li"><span class="g1"><a href="${s[1]}" target="_blank" rel="noopener noreferrer"><b>${s[0]}</b></a><br>${s[2]}${s[3] ? '' : `<br><span class="sub">${tr('只核對過搜尋摘要，尚未讀到原文。')}</span>`}</span></div>`).join('')}`);
  const installSheet = () => { const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); sheet(tr('安裝到手機主畫面'), `${dip ? `<button class="btn r w" data-a="dip">${tr('立即安裝')}</button>` : ''}<h3 class="mt">${ios ? tr('iPhone／iPad（你的裝置）') : tr('iPhone／iPad')}</h3><p>${tr('用 Safari 開啟，點「分享」，再選「加入主畫面」。')}</p><h3 class="mt">Android</h3><p>${tr('用 Chrome 開啟，點右上角選單，再選「安裝應用程式」或「加到主畫面」。')}</p><div class="hint">${tr('在 iPhone 上，主畫面版和 Safari 的紀錄可能是分開的。已經有紀錄的話，先匯出備份，安裝後再匯入。')}</div>`); };
  let dip; addEventListener('beforeinstallprompt', e => { e.preventDefault(); dip = e; });
  async function exportData() {
    const txt = JSON.stringify(S), name = tr('重訓打怪手冊-{0}.json', today());
    try { const f = new File([txt], name, { type: 'application/json' }); if (/android|iphone|ipad/i.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    sheet(tr('匯出備份'), `<p>${tr('下載檔案，或複製文字存到備忘錄。')}</p><a class="btn p w mt" style="display:block;text-decoration:none" download="${name}" href="${URL.createObjectURL(new Blob([txt], { type: 'application/json' }))}">${tr('下載備份檔')}</a><button class="btn w mt" data-a="copy">${tr('複製備份文字')}</button><textarea id="bk" rows="4" readonly class="mt sm">${esc(txt)}</textarea>`);
  }
  function doImport(t) { let o; try { o = JSON.parse(t); } catch (e) { return toast(tr('讀不懂這份備份，請確認內容完整')); } if (!o || o.v !== 1 || !o.game) return toast(tr('這不是重訓打怪手冊的備份')); const n = Store.clean(o); if (!n.profile) return toast(tr('備份裡沒有個人資料，沒有匯入')); S = n; ob = null; inp = {}; refresh(); G.tick(S, today()); save(); tab = 'home'; close(); render(); toast(tr('已匯入備份')); }
  const confirmSheet = (t, b, a, lbl) => sheet(t, `<p>${b}</p><button class="btn r w mt" data-a="${a}">${lbl}</button><button class="btn w mt" data-a="close">${tr('取消')}</button>`);

  // ---------- 我的課表 ----------
  const REPS = [[3, 6], [5, 8], [6, 10], [8, 12], [10, 15], [15, 20]];
  const unit = x => EX[x].time ? tr('秒') : tr('下');
  function vPlan() {
    const done = Object.fromEntries(Object.keys(Plan.MUS).map(m => [m, 0])); S.sessions.filter(s => G.wkey(s.date) === S.game.wk).forEach(s => s.sets.forEach(y => { for (const m in Plan.V[y.x] || {}) done[m] += Plan.V[y.x][m]; }));
    const edited = P.list.some(d => d.edited);
    return `${head(tr('我的課表'), from)}${A.gated ? '' : placeSeg()}
      <div class="card"><div class="row sp"><h2>${Plan.LVL[P.lvl][0]}・${Plan.STY[P.style][0]}</h2><span class="tag">${tr('第 {0} 週，共 8 週', week())}</span></div><p class="mt6">${P.phase}</p>${P.notes.map(n => `<div class="hint">${n}</div>`).join('')}<button class="btn w mt" data-a="tune">${tr('調整難度與目標')}</button></div>
      ${A.gated ? '' : P.list.map((d, k) => fold('d' + k, dn(d.name), () => `${d.items.map((i, j) => `<button class="li" data-a="pi" data-k="${k}" data-j="${j}"><span class="g1"><b>${EX[i.x].n}</b><br><span class="sub">${tr('{0}–{1} {2}，留 {3} 下，休息 {4} 秒', i.reps[0], i.reps[1], unit(i.x), i.rir, i.rest)}${(n => n ? `<br><b class="teal">${tr('建議 {0} {kg}', fx(Unit.w(n.w)))}</b>` : '')(sug(i.x, lastOf(i.x) || baseOf(i.x), i))}</span></span><b class="num">${tr('{0} 組', i.sets)}</b></button>`).join('')}<button class="btn w s mt6" data-a="padd" data-k="${k}">${tr('加動作')}</button>`, { on: k === S.next % P.list.length, v: tr('約 {0} 分鐘', d.min), c: 'day' })).join('')}
      ${edited ? `<button class="lnk" data-a="preset">${tr('恢復成自動安排')}</button>` : `<p class="sub mt">${tr('點任何動作可以改組數、次數或換動作。改過的那一天會固定，不再隨週數自動調整組數。')}</p>`}
      ${learnHtml()}
      ${fold('why', tr('為什麼這樣排'), () => `${P.why.map(w => `<p class="mt6">${w}</p>`).join('')}<button class="lnk" data-a="src">${tr('查看研究來源')}</button>`, { c: 'day' })}
      ${fold('vol', tr('每週各肌群組數'), () => `<p class="sub">${tr('本週完成／課表安排。協同出力的肌群以半組計。')}</p>${Object.entries(Plan.MUS).map(([m, n]) => `<div class="vol"><b>${n}</b><div class="bar"><i style="width:${P.vol[m] ? Math.min(100, done[m] / P.vol[m] * 100) : 0}%"></i></div><span class="num">${tr('{0}／{1}', fx(done[m]), fx(P.vol[m]))}</span></div>`).join('')}`, { c: 'day' })}`;
  }
  function editDay(k) { const sg = Plan.sig(S.profile); if (!S.custom || S.custom.sig !== sg) S.custom = { sig: sg, days: {} }; if (!S.custom.days[k]) S.custom.days[k] = P.list[k].items.map(i => ({ x: i.x, sets: i.sets, reps: [...i.reps] })); return S.custom.days[k]; }
  const planSave = () => { refresh(); save(); };
  function piSheet(k, j) { const i = P.list[k].items[j]; if (!i) return close(); const a = `data-k="${k}" data-j="${j}"`; sheet(EX[i.x].n, `<p class="sub">${EX[i.x].mt}</p><div class="row sp mt"><b>${tr('組數')}</b><div class="row"><button class="btn s" data-a="ps" ${a} data-d="-1" ${i.sets < 2 ? 'disabled' : ''} aria-label="${tr('減 1 組')}">−</button><b class="num" style="min-width:52px;text-align:center">${tr('{0} 組', i.sets)}</b><button class="btn s" data-a="ps" ${a} data-d="1" ${i.sets > 7 ? 'disabled' : ''} aria-label="${tr('加 1 組')}">+</button></div></div>${EX[i.x].time ? '' : `<p class="b sm mt">${tr('次數')}</p><div class="chips mt6">${REPS.map(r => `<button class="chip" data-a="pr" ${a} data-v="${r.join('-')}" aria-pressed="${i.reps.join('-') === r.join('-')}">${r.join('–')}</button>`).join('')}</div>`}<div class="row mt"><button class="btn w s" data-a="pup" ${a} ${j ? '' : 'disabled'}>${tr('往前移')}</button><button class="btn w s" data-a="pdel" ${a} ${P.list[k].items.length < 2 ? 'disabled' : ''}>${tr('移除')}</button><button class="btn w s" data-a="ex" data-x="${i.x}">${tr('看圖解')}</button></div><h3 class="mt">${tr('換成其他動作')}</h3>${pickList(Plan.alternatives(i.x, S.profile, A), 'psw', a)}`); }
  const pickList = (ids, act, a) => ids.map(x => `<button class="li" data-a="${act}" ${a} data-x="${x}"><span class="g1"><b>${EX[x].n}</b><br><span class="sub">${EX[x].mt}</span></span></button>`).join('') || `<p class="sub mt6">${tr('目前沒有合適的替代動作。')}</p>`;
  // ---- 難度 ----
  let tn = null;
  const BASE = [['bsquat', tr('背蹲舉')], ['bench', tr('臥推')], ['deadlift', tr('硬舉')], ['ohp', tr('肩推')]];
  function tuneSheet() {
    const chip = (k, o, m) => `<div class="chips mt6">${o.map(x => `<button class="chip" data-a="tv" data-k="${k}" data-v="${x[0]}" ${m ? 'data-m="1"' : ''} aria-pressed="${m ? tn[k].includes(x[0]) : String(tn[k]) === String(x[0])}">${x[1]}</button>`).join('')}</div>`;
    const lift = tn.exp !== 'new' && tn.place === 'gym', y = sheetOn ? $('#sheet').firstElementChild.scrollTop : 0;
    sheet(tr('調整訓練難度'), `<p class="b sm">${tr('難度')}</p>${chip('lvl', Object.entries(Plan.LVL).map(([k, v]) => [k, v[0]]))}<p class="sub mt6">${Plan.LVL[tn.lvl][3]}</p><p class="b sm mt">${tr('訓練重點')}</p>${chip('style', Object.entries(Plan.STY).map(([k, v]) => [k, v[0]]))}<p class="sub mt6">${Plan.STY[tn.style][1]}</p>
      <p class="b sm mt">${tr('每週天數')}</p>${chip('days', [2, 3, 4, 5, 6].map(d => [d, tr('{0} 天', d)]))}<p class="b sm mt">${tr('每次時間')}</p>${chip('mins', [30, 45, 60, 75, 90].map(d => [d, tr('{0} 分', d)]))}<p class="b sm mt">${tr('重訓經驗')}</p>${chip('exp', [['new', tr('6 個月內')], ['mid', tr('6 個月到 2 年')], ['adv', tr('2 年以上')]])}<p class="b sm mt">${tr('家裡的器材')}</p>${chip('db', [[0, tr('沒有，徒手練')], [1, tr('有啞鈴')]])}<p class="b sm mt">${tr('想加強的部位，最多 2 個')}</p>${chip('focus', Object.entries(Plan.MUS), 1)}
      ${lift ? `<h3 class="mt">${tr('你目前的重量')}</h3><p class="sub">${tr('填最近做得到的重量和次數，第一次訓練就會用它推算建議重量。可以留空。')}</p>${BASE.map(([k, n]) => `<div class="row mt6"><b class="sm" style="width:64px">${n}</b><input class="g1" inputmode="decimal" data-t="${k}.w" value="${tn.base[k] ? tn.base[k].w : ''}" placeholder="${tr('{kg}')}" aria-label="${n} ${tr('{kg}')}"><span>×</span><input style="width:76px" inputmode="numeric" data-t="${k}.r" value="${tn.base[k] ? tn.base[k].r : ''}" placeholder="${tr('次數')}" aria-label="${n} ${tr('次數')}"></div>`).join('')}` : ''}
      ${tn.lvl === 'max' ? `<div class="hint">${tr('高強度適合睡眠、飲食和恢復都穩定的人。關節持續痠痛，或連續兩次表現下滑，就調回標準。')}</div>` : ''}<button class="btn r w mt" data-a="tsave">${tr('套用到課表')}</button>`);
    $('#sheet').firstElementChild.scrollTop = y;
  }

  // ---------- 連線共鬥 ----------
  const raid = { free: 0, round: 0, paid: 0, busy: '', err: '', code: '', loot: null, said: 0 };
  const raidPhase = () => { const r = Online.room; return r && r.view ? r.view.phase : ''; };
  const meCard = () => ({ name: S.profile.name || tr('勇者'), lv: S.game.lv, streak: S.game.streak, hit: G.raidPower(S), gear: Object.fromEntries(Object.entries(S.game.gear).map(([k, e]) => [k, e.lv ? e.rar : -1])) });
  const heroOf = p => Art.hero({ gear: Object.fromEntries(Object.entries(p.gear).map(([k, v]) => [k, { lv: v < 0 ? 0 : 1, rar: Math.max(0, v) }])) }, 1);
  const raidBoss = () => { const n = G.BOSS.length; return G.BOSS[(Math.floor(G.diff('2026-12-28', S.game.wk || today()) / 7) % n + n) % n]; };
  const plist = (v, me) => { const sum = Math.max(1, v.players.reduce((a, p) => a + p.dmg, 0)); return v.players.map(p => `<div class="pl">${heroOf(p)}<div class="g1"><b>${esc(p.name)}${p.id === me ? tr('（你）') : ''}</b> <span class="sub">${tr('等級 {0}・連續 {1} 週', p.lv, p.streak)}</span>${v.phase === 'lobby' ? '' : `<div class="bar mt6"><i style="width:${p.dmg / sum * 100}%"></i></div>`}</div>${v.phase === 'lobby' ? '' : `<b class="num">${p.dmg}</b>`}</div>`).join(''); };
  function vRaid() {
    const r = Online.room, v = r && r.view, bi = v && v.boss ? v.boss.i : raidBoss(), q = G.MON[bi], top = `<div class="row sp"><h1>${tr('連線共鬥')}</h1><button class="btn s" data-a="${r ? 'rleave' : 'tab'}" data-v="fight">${r ? tr('離開房間') : tr('返回')}</button></div>`;
    if (!r || !v) return `${top}<div class="arena">${Art.scene(Math.floor(bi / 4))}<div class="hud"><b>${tr('本週團隊首領：{0}', q[0])}</b></div><div class="stg" style="justify-content:center">${Art.mon({ i: bi, n: q[0], color: q[3] })}</div></div>
      <p class="mt">${tr('2 到 4 人同時在線，一起打倒首領。強弱不同也能玩，首領血量會依隊伍實力調整。')}</p>${raid.busy ? `<div class="hint" role="status">${raid.busy}</div>` : ''}${raid.err ? `<div class="err" role="alert">${esc(raid.err)}</div>` : ''}
      <button class="btn r w mt" data-a="rhost" ${raid.busy ? 'disabled' : ''}>${tr('建立房間')}</button><label class="f">${tr('或輸入朋友的房間代碼')}<input id="rcode" maxlength="8" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${esc(raid.code)}" placeholder="${tr('6 個英數字')}"></label><button class="btn w mt" data-a="rjoin" ${raid.busy ? 'disabled' : ''}>${tr('加入房間')}</button>
      <p class="sub mt">${tr('每天第一次獲勝有完整獎勵。連線時，隊友會看到你的暱稱、等級、裝備外觀和連續週數，看不到身體資料和訓練紀錄。手機之間是直接連線，對方技術上能得知你的 IP 位址，所以只和認識的人玩。')}</p>`;
    if (v.phase === 'lobby') return `${top}<div class="card"><p class="sub" style="text-align:center">${tr('房間代碼')}</p><div class="code">${r.code}</div><button class="btn w mt" data-a="rshare">${tr('傳給朋友')}</button></div><h2 class="sec">${tr('隊伍 {0} / {1}', v.players.length, Online.MAX)}</h2><div id="rpl" class="mt6">${plist(v, r.me)}</div>${r.host ? `<button class="btn r w mt" data-a="rstart">${v.players.length < 2 ? tr('先自己試打') : tr('開始戰鬥')}</button>` : `<div class="hint">${tr('等房主開始。')}</div>`}<p class="sub mt">${tr('等待時請讓 App 停在畫面上，切到其他 App 可能會斷線。')}</p>`;
    const win = v.phase === 'win', z = zone() * 100;
    return `${top}<div class="arena">${Art.scene(Math.floor(bi / 4))}<div class="hud"><div class="row sp"><b>${q[0]}</b><span class="num b sm" id="rhn">${v.boss.hp} / ${v.boss.max}</span></div><div class="bar hp mt6"><i id="rhp" style="width:${v.boss.hp / v.boss.max * 100}%"></i></div></div><div class="stg">${Art.hero(S.game)}<div style="${win ? 'opacity:.35' : ''}">${Art.mon({ i: bi, n: q[0], color: q[3] })}</div></div></div>
      ${win ? `<div class="card"><h2>${tr('合力獲勝')}</h2>${raid.loot ? `<div class="mt6">${lootHtml(sum(raid.loot))}</div>${raid.loot.first ? '' : `<p class="sub mt6">${tr('今天已經領過完整獎勵。')}</p>`}` : ''}${r.host ? `<button class="btn r w mt" data-a="rstart">${tr('再打一場')}</button>` : `<p class="sub mt6">${tr('等房主開下一場，或離開房間。')}</p>`}</div>`
        : `${S.set.auto ? '' : `<div class="aim" aria-hidden="true"><div class="z" style="left:${50 - z / 2}%;width:${z}%"></div><div class="n"></div></div>`}<div class="row sp mt"><b>${ic('energy', 's')} <span id="ren">${raidEn()}</span></b></div><div class="sk">${Object.entries(G.SKILLS).filter(([k, s]) => S.game.lv >= s.lv && k !== 'pierce').map(([k, s]) => `<button class="btn ${k === 'hit' ? 'r' : ''}" data-a="ratk" data-k="${k}">${tr('{0}　{1} 鬥氣', s.n, s.c)}<small>${s.d}</small></button>`).join('')}</div>`}
      <h2 class="sec">${tr('隊伍傷害')}</h2><div id="rpl" class="mt6">${plist(v, r.me)}</div><div class="chips mt">${Online.SAY.map((t, i) => `<button class="chip" data-a="rsay" data-v="${i}">${t}</button>`).join('')}</div>`;
  }
  const raidEn = () => tr('鬥氣 {0}{1}', S.game.energy, raid.free ? tr('，另有免費 {0}', raid.free) : '');
  Online.on((t, x) => {
    if (t === 'end') { raid.err = x; raid.code = ''; if (tab === 'raid') render(1); else toast(x); return; } if (t === 'note') return toast(x);
    const was = raid.phase; raid.phase = x.phase;
    if (x.say && x.say.n > raid.said) { raid.said = x.say.n; toast(tr('{0}：{1}', x.say.name, Online.SAY[x.say.k])); }
    if (x.phase === 'fight' && was !== 'fight') { raid.free = Online.FREE; raid.loot = null; raid.mine = 0; if (tab !== 'raid') toast(tr('共鬥開始了')); }
    if (x.phase === 'win' && was === 'fight') { const me = x.players.find(p => p.id === Online.room.me); if (me && me.dmg > 0) { raid.loot = G.raidReward(S, today()); after(); } beep(990, .4); buzz([60, 40, 120]); }
    if (tab !== 'raid' || sheetOn || ob) return; if (was !== x.phase || x.phase !== 'fight' || !$('#rhp')) return render(1);
    $('#rhp').style.width = x.boss.hp / x.boss.max * 100 + '%'; $('#rhn').textContent = `${x.boss.hp} / ${x.boss.max}`; $('#rpl').innerHTML = plist(x, Online.room.me); // 只更新變動處，避免吃掉正在按的按鈕
  });
  async function raidGo(f, msg) { raid.busy = msg; raid.err = ''; raid.phase = ''; raid.said = 0; render(1); try { await f(); } catch (e) { raid.err = e.message; } raid.busy = ''; if (tab === 'raid') render(1); }

  // ---------- 版本更新 ----------
  let swr = null;
  function showUpd() { if (Online.room) return; $('#upd').innerHTML = `<div><span class="g1">${tr('有新版本')}</span><button class="btn s" data-a="upnow">${tr('點一下更新')}</button></div>`; $('#upd').classList.add('on'); }
  async function initSW() {
    try {
      swr = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); const had = !!navigator.serviceWorker.controller; let once = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !once && raid.upd) { once = true; location.reload(); } });
      const watch = w => { if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) showUpd(); }); };
      if (swr.waiting && navigator.serviceWorker.controller) showUpd(); watch(swr.installing); swr.addEventListener('updatefound', () => watch(swr.installing));
      const chk = () => { if (!document.hidden && navigator.onLine) swr.update().catch(() => { }); }; document.addEventListener('visibilitychange', chk); setInterval(chk, 18e5);
    } catch (e) { }
  }
  function whatsNew() { try { const k = 'gymquest.ver', o = localStorage.getItem(k); localStorage.setItem(k, APP_VERSION); if (S.profile && o !== APP_VERSION && !S.active) sheet(tr('已更新到 {0}', APP_VERSION), `<ul>${APP_NEWS.map(n => `<li>${n}</li>`).join('')}</ul><button class="btn r w mt" data-a="skin">${tr('挑選介面風格')}</button><button class="btn w mt6" data-a="close">${tr('先不用')}</button>`); } catch (e) { } }

  // ---------- 介面風格 ----------
  function skinSheet() {
    const on = $('#sheet').firstElementChild, y = sheetOn && $('.skins') ? on.scrollTop : 0;
    sheet(tr('介面風格'), `<p>${tr('按一下就會換上，隨時可以改回來。動作圖解的配色也會跟著換。')}</p><div class="skins">${Object.entries(Skin.LIST).map(([k, v]) => `<button data-a="skinv" data-v="${k}" aria-pressed="${Skin.cur === k}"><span class="pv" data-skin="${k || 'base'}" aria-hidden="true"><span class="pc"><svg class="fig" viewBox="50 22 130 172">${Figure.svg(EX.bsquat, .45)}</svg><i></i><em></em></span></span><b>${v[0]}</b><span class="sub">${v[1]}</span></button>`).join('')}</div><button class="btn r w mt" data-a="close">${tr('完成')}</button>${ZH ? `<button class="lnk" data-a="ai">${tr('怪物和場景想換畫風？和 AI 討論')}</button>` : ''}`); on.scrollTop = y;
  }

  /*i18n-off*/ // 只有繁體中文版會出現，不需要翻譯
  // ---------- AI 畫風工坊：討論 → 試畫 → 畫其他張 → 套用 ----------
  const ws = { scope: 'reg', busy: false, stop: null, msg: '', txt: '', pick: '', fix: '', sure: '' };
  let st = AIArt.getStyle();
  const putSt = o => { st = { ...st, ...o }; AIArt.setStyle(st); };
  const USD = n => (n * AIArt.PRICE).toFixed(2), tried = () => !!st.brief && st.tried === st.brief && !!AIArt.url('sample');
  const HERO = [0, 1, 2, 3, 4, 5].map(k => 'hero-' + k), SCOPE = [['one', '目前這隻怪物'], ['reg', '目前區域'], ['bg', '這個世界的場景'], ['me', '主角目前造型'], ['hero', '主角全部造型'], ['pet', '全部夥伴'], ['all', '這個世界全部']];
  const nowI = () => G.WORLDS[S.game.world].from + S.game.at[S.game.world], inW = k => { const [t, n] = k.split('-'), j = t === 'yo' ? +n : t === 'jp' ? n * 4 : -1; return j < 0 || G.worldOf(j) === S.game.world; }; // 一次只畫目前世界的怪物和場景，免得一口氣花太多錢
  function wsSlots() { const i = nowI(), r = Math.floor(i / 4), reg = ['jp-' + r, ...[0, 1, 2, 3].map(k => 'yo-' + (r * 4 + k))]; return { one: ['yo-' + i], reg, bg: AIArt.LIST.filter(k => k.startsWith('jp') && inW(k)), me: ['hero-' + Art.look(S.game)], hero: HERO, pet: AIArt.LIST.filter(k => k.startsWith('pet')), all: [...new Set([...reg, 'hero-' + Art.look(S.game), ...AIArt.LIST.filter(inW)])] }[ws.scope]; }
  const wsTodo = () => wsSlots().filter(k => !AIArt.done(k, st)), wsPay = l => l.filter(k => k !== st.slot); // 試畫過的那張直接沿用，不重複收費
  function picOf(slot) { const [k, i] = slot.split('-'); return k === 'yo' ? Art.mon({ i: +i, n: G.MON[i][0], color: G.MON[i][3] }) : k === 'jp' ? Art.scene(+i) : k === 'hero' ? Art.hero({ gear: Object.fromEntries(Object.keys(S.game.gear).map(g => [g, { lv: +i ? 1 : 0, rar: Math.max(0, i - 1) }])) }) : Art.pet(i); }
  const nameOf = slot => { const [k, i] = slot.split('-'); return k === 'yo' ? G.MON[i][0] : k === 'jp' ? `${G.REG[i]}場景` : k === 'hero' ? (+i ? `主角 ${G.RAR[i - 1]}裝` : '主角 便服') : G.PETS[i].n; };
  const cmp = (slot, key, t) => `<div class="cmp"><div>${picOf(slot)}現在</div><div><img src="${AIArt.url(key)}" alt="">${t}</div></div>`;
  function aiSheet() {
    const key = AIArt.getKey(), dis = ws.busy ? 'disabled' : '', off = ws.busy || !key ? 'disabled' : '', dr = AIArt.drafts(), all = wsSlots(), todo = wsTodo(), n = wsPay(todo).length, had = all.length - todo.length, full = wsPay(all).length, el = $('#sheet').firstElementChild, y = $('#wsm') ? el.scrollTop : 0;
    if (ws.pick && !dr.includes(ws.pick)) ws.pick = '';
    const slot0 = 'yo-' + nowI();
    sheet('AI 畫風工坊', `<p>先跟 AI 說你想要的畫風，試畫滿意了再畫其他張。<b>按「套用」之前，遊戲裡的圖都不會變。</b></p>
      ${key ? `<div class="row sp hint"><span>金鑰已儲存（結尾 ${esc(key.slice(-4))}）</span><button class="btn s" data-a="wskd" ${dis}>移除</button></div>` : `<label class="f">Gemini API 金鑰<input id="wsk" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="貼上金鑰"></label><button class="btn p w mt" data-a="wsks">儲存金鑰</button><p class="sub mt">到 <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a> 建立。畫圖需要開啟付費，請先設定消費上限。</p>`}
      <h2 class="sec">1. 說說你要的畫風</h2>
      ${st.msgs.length ? `<div class="log">${st.msgs.slice(-12).map(m => `<p class="${m.me ? 'u' : 'a'}">${esc(m.t)}</p>`).join('')}</div>` : `<p class="sub mt6">用自己的話說就好，例如「像黑暗奇幻，但怪物不要太可怕」。也可以先選一個起點：</p><div class="chips mt6">${Object.entries(AIArt.STYLES).map(([k, v]) => `<button class="chip" data-a="wsp" data-k="${k}" ${dis}>${v[0]}</button>`).join('')}</div>`}
      ${st.ask.length ? `<div class="chips mt">${st.ask.map((a, i) => `<button class="chip" data-a="wsq" data-i="${i}" ${off}>${esc(a)}</button>`).join('')}</div>` : ''}
      <textarea id="wst" class="mt" rows="2" maxlength="400" data-w="txt" aria-label="想要的畫風" placeholder="${st.msgs.length ? '還想調整什麼？' : '我想要的畫風是…'}">${esc(ws.txt)}</textarea><button class="btn p w mt6" data-a="wsay" ${off}>送出</button>
      ${st.msgs.length ? `<button class="lnk" data-a="wsn" ${dis}>重新開始討論</button>` : ''}
      ${st.brief ? `<h2 class="sec">2. 試畫一張</h2><div class="hint"><b>${esc(st.name || '目前的畫風')}</b><div class="chips mt6" style="gap:6px">${st.points.map(p => `<span class="tag" style="background:var(--card)">${esc(p)}</span>`).join('')}</div></div>
        ${AIArt.url('sample') && st.slot && st.tried ? cmp(st.slot, 'sample', '試畫') + `<p class="sub mt6">${tried() ? '還差一點的話，回到上面告訴 AI 哪裡要改，它看得到這張圖。' : '畫風改過了，這是上一版的試畫。'}</p>` : ''}
        <button class="btn ${tried() ? '' : 'r'} w mt" data-a="wstry" ${off}>${tried() ? '同樣畫風再試一張' : `試畫「${nameOf(slot0)}」`}（約 ${USD(1)} 美元）</button>` : ''}
      ${tried() ? `<h2 class="sec">3. 滿意了，畫其他張</h2><div class="chips mt6">${SCOPE.map(x => `<button class="chip" data-a="wsv" data-v="${x[0]}" aria-pressed="${ws.scope === x[0]}" ${dis}>${x[1]}</button>`).join('')}</div>
        ${['me', 'hero', 'all'].includes(ws.scope) ? `<label class="f">主角的樣子（可不填）<input maxlength="120" data-w="who" value="${esc(st.who)}" placeholder="例如：短髮、戴眼鏡、武士風" ${dis}></label><p class="sub mt6">主角有 6 種造型，跟著你最高的裝備階級換。還沒畫的階級，會先用前一階的圖。</p>` : ''}
        <p class="mt">${had ? `<b>共 ${all.length} 張，已畫好 ${had} 張，還剩 ${todo.length} 張。</b>` : `共 ${all.length} 張。`}${n ? `${had ? '繼續畫' : ''}約 ${USD(n)} 美元，由 Google 向你收費。` : ''}<span class="sub">${n ? '實際以 Google 帳單為準。' : ''}${todo.includes(st.slot) ? '試畫的那張會直接沿用。' : ''}</span></p>
        ${todo.length ? `<button class="btn r w mt" data-a="wsgo" ${off}>${!n ? '放進新圖' : had ? `繼續畫剩下的 ${n} 張` : `開始畫 ${n} 張`}</button><p class="sub mt6">畫的時候請讓 App 留在螢幕上。遇到限速或斷線會自動等待再繼續，停掉也能接著畫，畫好的不會重複收費。</p>` : '<p class="b teal mt6">這個範圍都畫好了。</p>'}
        ${had && full ? `<button class="lnk" data-a="wsredo" ${off}>${ws.sure === 'redo' ? `${full} 張會重新收費，再按一次確定` : `整個範圍重新畫（${full} 張，約 ${USD(full)} 美元）`}</button>` : ''}` : ''}
      ${dr.length ? `<h2 class="sec">新圖，還沒套用（${dr.length} 張）</h2><p class="sub">點一張可以比較、修改或丟掉。</p><div class="drf">${dr.map(k => `<button data-a="wspk" data-k="${k}" aria-pressed="${ws.pick === k}"><img src="${AIArt.url('new:' + k)}" alt="">${nameOf(k)}</button>`).join('')}</div>
        ${ws.pick ? `<div class="card">${cmp(ws.pick, 'new:' + ws.pick, '新圖')}<textarea class="mt" rows="2" maxlength="300" data-w="fix" aria-label="這張想改什麼" placeholder="這張想改什麼？例如：眼睛小一點">${esc(ws.fix)}</textarea><button class="btn w mt6" data-a="wsfix" ${off}>照這樣改這張（約 ${USD(1)} 美元）</button><div class="row mt6"><button class="btn w s" data-a="wsone" ${dis}>只套用這張</button><button class="btn w s" data-a="wsdel" ${dis}>不要這張</button></div></div>` : ''}
        <button class="btn r w mt" data-a="wsok" ${dis}>全部套用到遊戲</button><button class="lnk" data-a="wsno" ${dis}>${ws.sure === 'no' ? `確定丟掉 ${dr.length} 張？再按一次` : '全部不要'}</button>` : ''}
      ${AIArt.count() ? `<div><button class="lnk" data-a="wsr" ${dis}>${ws.sure === 'r' ? 'AI 圖會刪除，再按一次確定' : '全部換回內建畫風'}</button></div>` : ''}
      ${AIArt.old() ? `<div class="hint">怪物已經換過設定，之前的 ${AIArt.old()} 張 AI 圖畫的是舊怪物，不會再顯示。<br><button class="lnk" data-a="wsold" ${dis}>${ws.sure === 'old' ? '會永久刪除，再按一次確定' : '刪除舊圖，釋放空間'}</button></div>` : ''}
      <p class="sub mt">會送給 Google 的是你在這裡打的字、角色描述和試畫圖，不含身體資料和訓練紀錄。金鑰、對話和圖片只存在這支手機，不會放進備份。</p><p class="sub mt6">動作圖解不交給 AI 畫，避免姿勢畫錯誤導訓練。連線共鬥時，隊友看到的你還是內建造型。</p>
      <div class="wsb" id="wsm" role="status" ${ws.msg ? '' : 'hidden style="display:none"'}><span>${esc(ws.msg)}</span>${ws.busy ? '<button class="btn s" data-a="wsx">停止</button>' : ''}</div>`);
    el.scrollTop = y; const lg = $('.log'); if (lg && ws.jump) { ws.jump = 0; lg.lastElementChild.scrollIntoView({ block: 'center' }); }
  }
  const aiShow = () => { if ($('#wsm')) aiSheet(); else { if (ws.msg) toast(ws.msg); if (!sheetOn && !ob) render(1); } };
  async function wsJob(msg, f) { // 同時間只做一件事
    if (ws.busy) return; const ctl = new AbortController(); ws.busy = true; ws.stop = ctl; ws.sure = ''; ws.msg = msg; wake(true); aiShow();
    try { ws.msg = await f(ctl.signal) || ''; } catch (e) { ws.msg = e.message; } ws.busy = false; ws.stop = null; if (tab !== 'train') wake(false); aiShow();
  }
  const wsNote = t => { ws.msg = t; const e = $('#wsm span'); if (e) e.textContent = t; };
  const patient = (signal, msg, f) => AIArt.steady(f, signal, t => wsNote(t || msg)); // 等待時顯示倒數，恢復後換回原本的訊息
  function wsSay(t) {
    t = t.trim(); if (!t) return toast('先打幾個字，說說你要的畫風'); if (!AIArt.getKey()) return toast('請先貼上金鑰'); if (ws.busy) return;
    const old = st; ws.txt = ''; ws.jump = 1; putSt({ msgs: [...st.msgs, { me: 1, t: t.slice(0, 400) }], ask: [] });
    wsJob('AI 正在想…', async sig => { try { const r = await patient(sig, 'AI 正在想…', () => AIArt.talk(st, sig)); putSt({ name: r.name || st.name, brief: r.brief, points: r.points, ask: r.ask, msgs: [...st.msgs, { me: 0, t: r.reply }] }); ws.jump = 1; } catch (e) { putSt({ msgs: old.msgs, ask: old.ask }); ws.txt = t; throw e; } });
  }
  const wsTry = () => { const slot = 'yo-' + nowI(), brief = st.brief; wsJob('正在試畫…', async signal => { const b = await patient(signal, '正在試畫…', () => AIArt.draw(slot, brief, { signal })); await AIArt.put('sample', b); putSt({ tried: brief, slot }); return '試畫好了，看看喜不喜歡'; }); };
  const heroRef = not => { for (const k of HERO) if (k !== not && AIArt.done(k, st)) return AIArt.blob('new:' + k) || AIArt.blob(k); };
  function wsRun(redo) { // 只畫這個範圍裡還沒畫的；每畫好一張就存起來，所以隨時停掉都能接著畫
    if (ws.busy) return; if (redo) AIArt.undo(wsSlots()); const todo = wsTodo(), list = wsPay(todo), { brief, who } = st, ref = AIArt.blob('sample'); if (!todo.length) return aiSheet();
    wsJob(list.length ? '準備開始…' : '', async signal => {
      if (todo.includes(st.slot)) await AIArt.put('new:' + st.slot, ref, AIArt.styleId(st.slot, st)); let ok = 0, row = 0, why = ''; const bad = [];
      for (const s of list) {
        const msg = `正在畫「${nameOf(s)}」，第 ${ok + bad.length + 1} 張，共 ${list.length} 張`; ws.msg = msg; if ($('#wsm')) aiSheet();
        try { const hero = s.startsWith('hero') ? heroRef(s) : null; await AIArt.put('new:' + s, await patient(signal, msg, () => AIArt.draw(s, brief, { ref, who, hero, signal })), AIArt.styleId(s, st)); ok++; row = 0; }
        catch (e) { why = e.message; if (e.stop) break; bad.push(nameOf(s)); if (++row > 2) break; } // 連續 3 張都失敗就先停，避免白花錢
        if (signal.aborted) break;
      }
      const left = list.length - ok; if (!list.length) return '已放進新圖，按「套用」才會換上';
      return left ? `畫好 ${ok} 張，還剩 ${left} 張。${bad.length ? `沒畫成：${bad.slice(0, 4).join('、')}。` : ''}${why}。按「繼續畫」會從這裡接著畫` : `畫好 ${ok} 張，按「套用」才會換上`;
    });
  }
  const wsApply = ks => wsJob('', async () => { await AIArt.apply(ks); return `已套用 ${ks.length} 張`; });
  /*i18n-on*/
  // ---------- 事件 ----------
  const act = {
    close, tab: d => { if (d.v === 'plan') from = tab === 'me' ? 'me' : 'home'; tab = d.v; render(); }, fold: d => { folds[d.id] = !d.on; render(1); }, opts: optSheet, advice: adviceSheet, resume: () => { tab = 'train'; render(); }, start: () => begin(0), mini: () => { close(); begin(1); }, swap: () => { S.next++; save(); render(1); if (sheetOn) optSheet(); },
    cleared: () => confirmSheet(tr('醫師已同意你做重訓？'), tr('請確認已經和醫師談過你的狀況。之後覺得不適，隨時停止並回診。'), 'docleared', tr('是，已經同意')), docleared: () => { S.profile.cleared = true; refresh(); save(); close(); },
    goto: d => { S.active.cur = +d.i; editing = null; save(); render(); }, nextx: () => { S.active.cur++; editing = null; save(); render(); }, leave: () => { tab = 'home'; render(); }, info: d => sheet(ALLX[d.x].n, exInfo(d.x)), stop: stopSheet,
    st: d => { const it = S.active.items[S.active.cur], v = inp[it.x], s = d.k === 'w' ? (Unit.us ? v.w < 20 ? 2.5 : 5 : v.w < 10 ? 1 : 2.5) : EX[it.x].time ? 5 : 1; v[d.k] = clamp(Math.round(((+v[d.k] || 0) + s * d.d) * 10) / 10, d.k === 'w' ? 0 : 1, 999); $(`[data-n=${d.k}]`).value = v[d.k]; }, rir: (d, el) => { inp[S.active.items[S.active.cur].x].rir = +d.v; el.parentElement.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c === el)); },
    set: logSet, edit: d => { const it = S.active.items[S.active.cur], y = sess().sets.filter(y => y.x === it.x)[+d.i]; editing = +d.i; inp[it.x] = { w: y.w, r: y.r, rir: y.rir }; render(1); },
    finish: () => { const s = sess(), left = S.active.items.reduce((a, i) => a + Math.max(0, i.sets - s.sets.filter(y => y.x === i.x).length), 0); left ? confirmSheet(tr('要結束訓練嗎？'), tr('還有 {0} 組沒做。已完成的 {1} 組會保留。{2}', left, s.sets.length, s.sets.length < 3 ? tr('做滿 3 組才會算進本週天數。') : ''), 'dofinish', tr('結束訓練')) : finish(); }, dofinish: () => { const n = sess().sets.length; if (n < 3) return finish(); finish(); },
    rest15: () => { if (rt) { rt.end += 15000; drawRest(); } }, restx: stopRest, libf: d => { libF = d.v; render(1); }, ex: d => openEx(d.x),
    fplay: (d, el) => { const f = anim.find(f => f.el === el.closest('div').parentElement.querySelector('svg[data-fig]')); if (!f) return; f.on = !f.on; f.t0 = performance.now(); el.innerHTML = ic(f.on ? 'pause' : 'play'); },
    atk: d => atk(d.k), tofight: () => { tab = 'fight'; close(); render(); }, togear: () => { tab = 'gear'; close(); render(); },
    chest: () => { const c = G.openChest(S); if (!c) return; save(); render(1); sheet(tr('週寶箱'), `<p>${tr('連續達標 {0} 週。連續越久，內容越多。', S.game.streak)}</p><div class="hint">${lootHtml(c)}</div><button class="btn r w mt" data-a="close">${tr('收下')}</button>`); },
    daily: d => { const r = G.claimDaily(S, today(), d.id); if (r) { toast(lootText(r)); save(); render(1); } }, ach: d => { const r = G.claimAch(S, d.id); if (r) { toast(lootText(r)); save(); render(1); } },
    cardio: d => cardioSheet(d.x || P.cardio[0]), cx: d => { cf.min = $('#cmin').value; cf.x = d.v; cardioSheet(); }, cr: d => { cf.min = $('#cmin').value; cf.rpe = +d.v; cardioSheet(); },
    csave: () => { const m = Math.round(+$('#cmin').value); if (!(m >= 1 && m <= 600)) return toast(tr('時間請填 1–600 分鐘')); const c = { date: today(), x: cf.x, min: m, rpe: cf.rpe }; S.cardio.push(c); const r = G.onCardio(S, c); after(); close(); render(1); toast(r ? lootText(r) : tr('已記錄。今天的有氧獎勵已達上限')); },
    rest: restSheet, dorest: () => { if (S.rests.includes(today())) return close(); S.rests.push(today()); const r = G.onRest(S); after(); close(); toast(lootText(r)); },
    gt: d => { gearTab = d.v; render(1); }, upg: d => { if (G.upgrade(S, d.k)) { beep(740, .1); buzz(20); save(); render(1); } }, prom: d => { if (G.promote(S, d.k)) { beep(990, .3); toast(tr('{0}升為{1}', G.GEAR[d.k].n, G.RAR[S.game.gear[d.k].rar])); save(); render(1); } }, sock: d => sockSheet(d.k), forge: () => { if (G.forge(S)) { beep(880, .2); toast(tr('精華 +1')); save(); render(1); } },
    dosock: d => { G.socket(S, d.k, d.t, +d.l); save(); close(); }, unsock: d => { G.unsocket(S, d.k); save(); close(); }, merge: d => { if (G.merge(S, d.t, +d.l)) { save(); render(1); } }, tal: d => { if (G.talent(S, d.k)) { save(); render(1); } }, talr: () => { G.resetTal(S); save(); render(1); },
    pet: d => { if (S.game.pets[d.k]) { S.game.pet = d.k; save(); render(1); } }, feed: d => { if (G.feed(S, d.k)) { save(); render(1); } },
    prof: () => { ob = { ...OB0(), ...S.profile, ...(Unit.us ? { hft: ftIn(S.profile.h)[0], hin: ftIn(S.profile.h)[1], w: Unit.w(S.profile.w), waist: S.profile.waist ? Unit.len(S.profile.waist) : '' } : {}), flags: [...S.profile.flags], focus: [...S.profile.focus], limits: [...S.profile.limits], step: 0 }; render(); }, obx: () => { ob = null; render(); }, obb: () => { ob.step--; render(); }, obn: obNext, obc: d => { ob.cleared = d.v === 'true'; render(1); },
    ob: d => { if (d.m) { const a = ob[d.k], i = a.indexOf(d.v); i < 0 ? a.push(d.v) : a.splice(i, 1); } else ob[d.k] = d.v; render(1); },
    weigh: () => sheet(tr('記錄體重'), `<label class="f">${tr('體重（{kg}）')}<input inputmode="decimal" id="wkg" value="${fx(Unit.w(S.profile.w))}"></label><label class="f">${tr('腰圍（{cm}，可不填）')}<input inputmode="decimal" id="wws" value=""></label><p class="sub mt6">${tr('在肚臍高度附近、骨盆上緣與肋骨下緣中間，自然吐氣後量。')}</p><button class="btn r w mt" data-a="wsave">${tr('儲存')}</button>`),
    wsave: () => { const kg = Unit.kg(+$('#wkg').value.replace(',', '.')), wv = $('#wws').value.trim().replace(',', '.'), ws = wv && Unit.cm(+wv), e = Health.validate({ ...S.profile, w: kg, waist: ws || S.profile.waist }); if (e.length) return toast(e[0]); S.profile.w = kg; if (ws) S.profile.waist = +ws; putWeight(kg, ws ? +ws : ''); refresh(); save(); close(); toast(tr('已更新，建議也重新計算了')); },
    hist: d => { const x = S.sessions.find(x => x.id === +d.id); if (!x) return; const by = {}; x.sets.forEach(y => (by[y.x] = by[y.x] || []).push(y)); sheet(dn(x.name), `<p class="sub">${x.date}${x.place ? tr('，{0}', PLN[x.place]) : ''}</p>${Object.entries(by).map(([k, a]) => `<div class="li"><span class="g1"><b>${EX[k].n}</b><br><span class="num">${a.map(y => setT(y, EX[k].time ? ' ' + unit(k) : '')).join(tr('、'))}</span></span></div>`).join('')}${x.done && !A.gated ? adjHtml(x) : ''}${x.done && isIOS() && ZH ? `<button class="btn w mt" data-a="hk" data-id="${x.id}">${x.hk ? tr('再次傳到 Apple 健康') : tr('傳到 Apple 健康')}</button>` : ''}`); },
    install: installSheet, dip: async () => { if (dip) { dip.prompt(); await dip.userChoice; dip = null; close(); } }, src: srcSheet, export: exportData, copy: async () => { try { await navigator.clipboard.writeText($('#bk').value); toast(tr('已複製')); } catch (e) { $('#bk').select(); toast(tr('請長按文字手動複製')); } },
    import: () => sheet(tr('匯入備份'), `<p>${S.profile ? tr('匯入後會取代這支手機目前的紀錄。') : tr('選擇備份檔，或貼上備份文字。')}</p><input type="file" id="bf" accept=".json,application/json,text/plain" class="mt" style="width:100%"><textarea id="bt" rows="4" class="mt" placeholder="${tr('或在這裡貼上備份文字')}"></textarea><button class="btn r w mt" data-a="doimp">${tr('匯入')}</button>`), doimp: async () => { const f = $('#bf').files[0]; if (f && f.size > 2e7) return toast(tr('檔案太大')); const t = f ? await f.text() : $('#bt').value; t.trim() ? doImport(t) : toast(tr('請選擇檔案或貼上文字')); },
    old: () => sheet(tr('從舊版接續等級'), `<p>${tr('填入舊版顯示的等級，會補上對應的強化石和天賦點。只能使用一次，舊版的訓練紀錄不會一起帶過來。')}</p><label class="f">${tr('舊版等級')}<input inputmode="numeric" id="olv"></label><button class="btn r w mt" data-a="doold">${tr('接續')}</button>`), doold: () => { const l = Math.round(+$('#olv').value); if (!(l >= 2 && l <= 60)) return toast(tr('等級請填 2–60')); const g = S.game; if (l > g.lv) { g.stone += (l - g.lv) * 3; g.tp += l - g.lv; g.lv = l; } S.set.migrated = 1; save(); close(); toast(tr('已接續到等級 {0}', g.lv)); },
    feel: d => { if (!fin) return; fin.s.feel = +d.v; refresh(); save(); const y = $('#sheet').firstElementChild.scrollTop; finSheet(); $('#sheet').firstElementChild.scrollTop = y; },
    hk: d => { const s = S.sessions.find(x => x.id === +d.id); if (!s || !s.sets.length) return; hk = { s, ...hkData(s) }; S.set.hk ? hkSheet() : hkHelp(); }, hkhelp: hkHelp, hkok: () => { S.set.hk = 1; save(); hk ? hkSheet() : close(); }, hkset: () => { hk = null; hkHelp(); },
    hkname: async () => { try { await navigator.clipboard.writeText(HK); toast(tr('已複製')); } catch (e) { toast(tr('請手動輸入 {0}', HK)); } },
    hksent: (d, el) => { el.href = hkUrl(); hk.s.hk = 1; save(); },
    place: d => { if (d.v === S.profile.place) return; S.profile.place = d.v === 'home' ? 'home' : 'gym'; swapStash(); planSave(); render(1); toast(tr('已換成{0}課表', Plan.placeName(S.profile))); },
    ready: d => { ready = d.v; render(1); if (sheetOn) optSheet(); },
    setn: d => { const it = S.active.items[S.active.cur], n = sess().sets.filter(y => y.x === it.x).length, v = clamp(it.sets + +d.d, Math.max(1, n), 8); S.active.total += v - it.sets; it.sets = v; save(); render(1); },
    swapx: () => { const it = S.active.items[S.active.cur]; sheet(tr('換成其他動作'), pickList(Plan.alternatives(it.x, here(), A).filter(x => !S.active.items.some(i => i.x === x)), 'doswap', '')); },
    doswap: d => { const a = S.active, it = a.items[a.cur]; if (!EX[d.x] || sess().sets.some(y => y.x === it.x)) return close(); const q = (sess().plan || []).find(i => i.x === it.x); it.x = d.x; it.reps = Plan.repsOf(d.x, P.style, here(), A, week()); if (q) { q.x = d.x; q.reps = [...it.reps]; } save(); close(); },
    pi: d => piSheet(+d.k, +d.j), ps: d => { const l = editDay(d.k); l[d.j].sets = clamp(l[d.j].sets + +d.d, 1, 8); planSave(); piSheet(+d.k, +d.j); }, pr: d => { editDay(d.k)[d.j].reps = d.v.split('-').map(Number); planSave(); piSheet(+d.k, +d.j); },
    pup: d => { const l = editDay(d.k), j = +d.j; [l[j - 1], l[j]] = [l[j], l[j - 1]]; planSave(); piSheet(+d.k, j - 1); }, pdel: d => { const l = editDay(d.k); if (l.length > 1) l.splice(+d.j, 1); planSave(); close(); },
    psw: d => { const l = editDay(d.k); if (l.some(i => i.x === d.x)) return toast(tr('這一天已經有這個動作')); l[d.j] = { x: d.x, sets: l[d.j].sets, reps: Plan.repsOf(d.x, P.style, S.profile, A, week()) }; planSave(); close(); },
    padd: d => { const has = P.list[d.k].items.map(i => i.x), ok = Plan.allowed(S.profile, A); sheet(tr('加動作'), pickList(Object.keys(EX).filter(x => ok(x) && !has.includes(x)), 'doadd', `data-k="${d.k}"`)); }, doadd: d => { const l = editDay(d.k); if (l.length < 12) l.push({ x: d.x, sets: 3, reps: Plan.repsOf(d.x, P.style, S.profile, A, week()) }); planSave(); close(); },
    preset: () => { S.custom = null; planSave(); render(1); toast(tr('已恢復自動安排')); },
    tune: () => { tn = { ...S.profile, focus: [...S.profile.focus], base: Object.fromEntries(Object.entries(S.base).map(([k, b]) => [k, { w: Unit.w(b.w), r: b.r }])) }; if (sheetOn) hideSheet(); tuneSheet(); },
    tv: d => { if (d.m) { const a = tn[d.k], i = a.indexOf(d.v); if (i >= 0) a.splice(i, 1); else if (a.length < 2) a.push(d.v); else return toast(tr('最多選 2 個部位')); } else tn[d.k] = ['days', 'mins', 'db'].includes(d.k) ? +d.v : d.v; tuneSheet(); },
    tsave: () => { const { base, ...p } = tn, b = {}; for (const [k, n] of BASE) { const w = Unit.kg(+(base[k] || {}).w), r = +(base[k] || {}).r; if (!w && !r) continue; if (!(w >= 20 && w <= 500 && r >= 1 && r <= 20)) return toast(tr('{0}請填 {1}–{2} {kg}、1–20 下，或兩格都留空', n, Math.ceil(Unit.w(20)), Math.floor(Unit.w(500)))); b[k] = { w, r: Math.round(r) }; } if (p.days !== S.profile.days) S.next = 0; const other = { ...p, place: p.place === 'gym' ? 'home' : 'gym' }, gone = (c, q) => c && Object.keys(c.days).length && c.sig !== Plan.sig(q), l1 = gone(S.custom, p), l2 = gone(S.stash, other), lost = l1 || l2; if (l1) S.custom = null; if (l2) S.stash = null; S.profile = p; S.base = b; planSave(); tab = 'plan'; close(); render(); toast(lost ? tr('課表已重新安排，先前手動修改的部分已清除') : tr('課表已更新')); },
    rhost: () => raidGo(() => Online.host(meCard(), raidBoss()), tr('正在建立房間…')), rjoin: () => { raid.code = $('#rcode').value; raidGo(() => Online.join(raid.code, meCard()), tr('正在連線，最多等 20 秒…')); }, rleave: () => { Online.leave(); raid.err = ''; raid.phase = ''; render(); }, rstart: () => Online.start(), rsay: d => Online.speak(+d.v),
    rshare: async () => { const t = tr('來重訓打怪手冊一起打首領，房間代碼 {0}', Online.room.code) + '\n' + location.origin + location.pathname; try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); toast(tr('已複製，貼給朋友就可以')); } } catch (e) { if (e.name !== 'AbortError') toast(tr('代碼是 {0}', Online.room.code)); } },
    ratk: d => { if (Date.now() < cool) return; cool = Date.now() + 260; const k = G.SKILLS[d.k], g = S.game; if (!k || g.lv < k.lv) return; if (raid.free + g.energy < k.c) return toast(tr('鬥氣不夠，去練一組再回來')); const crit = S.set.auto ? ++atkN % 3 === 0 : Math.abs(aim.v - .5) <= zone() / 2, dmg = G.raidHit(S, d.k, crit), f = Math.min(raid.free, k.c); raid.free -= f; g.energy -= k.c - f; if (!Online.attack(dmg, k.c)) { raid.free += f; g.energy += k.c - f; return; } save(); buzz(crit ? [30, 30, 60] : 20); beep(crit ? 520 : 300, .12); const en = $('#ren'), ar = $('.arena'), mo = $('.arena .mon'); if (en) en.textContent = raidEn(); if (mo) { mo.classList.remove('hit'); void mo.offsetWidth; mo.classList.add('hit'); } if (ar) { const p = document.createElement('div'); p.className = 'pop'; p.textContent = crit ? tr('爆擊 {0}', dmg) : dmg; ar.append(p); setTimeout(() => p.remove(), 850); } },
    upnow: () => { raid.upd = 1; if (swr && swr.waiting) swr.waiting.postMessage('skip'); else location.reload(); }, chk: async () => { if (!swr) return toast(tr('這個開啟方式不支援自動更新')); toast(tr('正在檢查…')); try { await swr.update(); setTimeout(() => { if (!swr.waiting && !swr.installing) toast(tr('已經是最新版')); }, 1500); } catch (e) { toast(tr('檢查失敗，請確認網路')); } },
    warp: warpSheet, wgo: d => { if (!G.warp(S, +d.v)) return; dexW = -1; save(); close(); tab = 'fight'; render(); beep(880, .3); buzz([30, 40, 90]); toast(tr('抵達{0}', G.WORLDS[S.game.world].n)); }, dexw: d => { dexW = +d.v; render(1); },
    yo: d => { const i = +d.i, q = G.MON[i]; if (!q || !G.seen(S, i)) return; sheet(q[0], `<div class="arena yo">${Art.scene(Math.floor(i / 4))}<div class="stg" style="justify-content:center">${Art.mon({ i, n: q[0], color: q[3] })}</div></div><div class="chips mt" style="gap:6px"><span class="tag">${G.REG[Math.floor(i / 4)]}</span>${i % 4 === 3 ? `<span class="tag r">${tr('首領')}</span>` : ''}<span class="tag">${tr('弱點：{0}', GROUPS[q[1]])}</span></div><p class="mt">${q[2]}</p><button class="btn w mt" data-a="close">${tr('關閉')}</button>`); },
    skin: skinSheet, skinv: d => { Skin.set(d.v); skinSheet(); },
    /*i18n-off*/ ai: () => { if (!ws.busy) ws.msg = ''; ws.sure = ''; aiSheet(); $('#sheet').firstElementChild.scrollTop = 0; }, wsv: d => { ws.scope = d.v; ws.msg = ''; ws.sure = ''; aiSheet(); }, wsks: () => { const k = $('#wsk').value.trim(); if (!/^[\w.\-]{20,200}$/.test(k)) return toast('金鑰格式不對，請重新複製'); AIArt.setKey(k); aiSheet(); }, wskd: () => { AIArt.setKey(''); aiSheet(); },
    wsp: d => { const v = AIArt.STYLES[d.k]; ws.jump = 1; putSt({ name: v[0], brief: v[1], points: v[2], ask: ['顏色再鮮豔一點', '線條再細一點', '不要太可愛'], msgs: [{ me: 1, t: `從「${v[0]}」開始` }, { me: 0, t: '好，先用這個當底。想改線條、顏色、光影或氣氛，直接告訴我；也可以先試畫一張看看。' }] }); aiSheet(); },
    wsay: () => wsSay(ws.txt), wsq: d => wsSay(st.ask[+d.i] || ''), wsn: () => { st = AIArt.blank(); AIArt.setStyle(null); AIArt.del(['sample']); ws.msg = ''; aiSheet(); },
    wstry: wsTry, wsgo: () => wsRun(), wsredo: () => { if (ws.sure !== 'redo') { ws.sure = 'redo'; return aiSheet(); } wsRun(1); }, wsx: () => ws.stop && ws.stop.abort(), wspk: d => { ws.pick = ws.pick === d.k ? '' : d.k; ws.fix = ''; ws.msg = ws.busy ? ws.msg : ''; aiSheet(); },
    wsfix: () => { const k = ws.pick, edit = ws.fix.trim(); if (!edit) return toast('先說說這張想改什麼'); wsJob('正在修改這張…', async signal => { await AIArt.put('new:' + k, await patient(signal, '正在修改這張…', () => AIArt.draw(k, st.brief || 'same as the attached image', { img: AIArt.blob('new:' + k), edit, signal }))); ws.fix = ''; return '改好了'; }); },
    wsone: () => wsApply([ws.pick]), wsok: () => wsApply(AIArt.drafts()), wsdel: async () => { await AIArt.del(['new:' + ws.pick]); ws.pick = ''; aiSheet(); },
    wsold: async () => { if (ws.sure !== 'old') { ws.sure = 'old'; return aiSheet(); } ws.sure = ''; await AIArt.dropOld(); ws.msg = '舊圖已刪除'; aiSheet(); },
    wsno: async () => { if (ws.sure !== 'no') { ws.sure = 'no'; return aiSheet(); } ws.sure = ''; await AIArt.del(AIArt.drafts().map(k => 'new:' + k)); ws.msg = ''; aiSheet(); }, wsr: async () => { if (ws.sure !== 'r') { ws.sure = 'r'; return aiSheet(); } ws.sure = ''; await AIArt.clear(); ws.msg = '已換回內建畫風'; aiSheet(); },
    /*i18n-on*/ wipe: () => confirmSheet(tr('清除所有資料？'), tr('訓練紀錄、角色和裝備都會刪除，無法復原。建議先匯出備份。'), 'dowipe', tr('全部清除')), dowipe: () => { if (ws.stop) ws.stop.abort(); AIArt.setKey(''); AIArt.setStyle(null); st = AIArt.blank(); AIArt.clear(true); Store.wipe(); S = Store.fresh(); ob = OB0(); A = P = null; stopRest(); close(); tab = 'home'; render(); }
  };
  document.addEventListener('click', e => { if (e.target.id === 'sheet' && !sheetLock) return close(); const b = e.target.closest('[data-a]'); if (b && !b.disabled && act[b.dataset.a]) act[b.dataset.a](b.dataset, b); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetOn && !sheetLock) close(); });
  document.addEventListener('input', e => { const t = e.target, d = t.dataset; if (d.o) ob[d.o] = t.value; else if (d.w === 'who') putSt({ who: t.value.replace(/\s+/g, ' ').trim().slice(0, 120) }); else if (d.w) ws[d.w] = t.value; else if (d.t) { const [k, f] = d.t.split('.'); (tn.base[k] = tn.base[k] || {})[f] = t.value.trim().replace(',', '.'); } else if (d.h) { const v = Math.round(+t.value); if (t.value.trim() && v >= (d.h === 'min' ? 1 : 0) && v <= 5000) { hk[d.h] = d.h === 'min' ? clamp(v, 1, 600) : v; if (d.h === 'min' && $('[data-h=kcal]')) { hk.kcal = hkCal(hk.min); $('[data-h=kcal]').value = hk.kcal; } } } else if (d.n) inp[S.active.items[S.active.cur].x][d.n] = t.value.replace(',', '.'); else if (d.r) { const f = anim.find(f => f.rg === t); if (f) { f.on = false; draw(f, t.value / 100); const b = t.parentElement.querySelector('[data-a=fplay]'); if (b) b.innerHTML = ic('play'); } } });
  document.addEventListener('change', e => { const d = e.target.dataset; if (d.c === 'lang' || d.c === 'unit') { if (S.profile) save(); (d.c === 'lang' ? I18N : Unit).set(e.target.value); return location.reload(); } if (d.c === 'std') { S.profile.std = e.target.value; refresh(); save(); return render(1); } if (d.w === 'who' && $('#wsm')) setTimeout(() => { if (!ws.busy && $('#wsm')) aiSheet(); }, 150); if (d.s) { S.set[d.s] = e.target.checked ? 1 : 0; save(); render(1); } if (d.c === 'start' && /^\d{4}-\d\d-\d\d$/.test(e.target.value)) { S.start = e.target.value; refresh(); save(); render(1); } });

  // ---------- 畫面 ----------
  function render(keep, err) {
    const y = scrollY; if (!S.profile && !ob) ob = OB0();
    if (tab === 'train' && !S.active) tab = 'home';
    const full = !!ob || tab === 'train'; $('#nav').style.display = full ? 'none' : '';
    $('#view').innerHTML = ob ? vOb(err) : ({ home: vHome, train: vTrain, lib: vLib, fight: vFight, gear: vGear, me: vMe, body: vBody, log: vLog, ach: vAch, set: vSet, plan: vPlan, raid: vRaid })[tab]();
    if (!full) { const g = S.game, dot = { home: G.daily(S, today()).some(q => q.ok && !q.got) || (g.wkDone && !g.wkChest), me: G.achState(S).some(a => a.ok && !a.got), gear: g.tp > 0 }; $('#nav').innerHTML = `<div>${[['home', tr('今日'), 'home'], ['lib', tr('圖鑑'), 'book'], ['fight', tr('冒險'), 'sword'], ['gear', tr('裝備'), 'gear'], ['me', tr('我的'), 'me']].map(t => `<button data-a="tab" data-v="${t[0]}" ${({ plan: from, raid: 'fight', body: 'me', log: 'me', ach: 'me', set: 'me' }[tab] || tab) === t[0] ? 'aria-current="page"' : ''}>${ic(t[2])}${t[1]}${dot[t[0]] ? '<span class="dot"></span>' : ''}</button>`).join('')}</div>`; }
    aim.on = (tab === 'fight' || (tab === 'raid' && raidPhase() === 'fight')) && !ob && !S.set.auto; wake((tab === 'train' && !ob) || ws.busy); figs(); scrollTo(0, keep ? y : 0);
  }
  let lastDay = today();
  function wakeUp() { if (S.profile && !ob) { const msg = G.tick(S, today()); refresh(); save(); if (msg.length) toast(msg.includes('half') ? tr('歡迎回來。連續紀錄保留一半，現在是 {0} 週', S.game.streak) : tr('歡迎回來。護符保住了你的連續紀錄')); } }
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (today() !== lastDay) { lastDay = today(); wakeUp(); if (!sheetOn) render(1); } else if (tab === 'train' || ws.busy) wake(true); });
  if (history.state && history.state.sheet) history.replaceState(null, '');
  document.title = tr('重訓打怪手冊'); $('#nav').setAttribute('aria-label', tr('主選單')); refresh(); wakeUp(); render(); requestAnimationFrame(loop); AIArt.load().then(n => { if (n && st.brief) AIArt.adopt(st); if (n && !sheetOn && !ob) render(1); });
  if ('serviceWorker' in navigator && !window.Capacitor && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) initSW();
  whatsNew();
  window.__app = { ver: APP_VERSION, get S() { return S; }, get A() { return A; }, get P() { return P; }, get L() { return L; }, get hkUrl() { return hk && hkUrl(); }, folds, act, render, setTab: t => { tab = t; render(); }, aim };
})();
