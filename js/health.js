/* 身體評估與課表產生。純函式，不碰畫面。
   標「設計」的數字是本 App 的保守取捨，不是指引原文。 */
(function () {
  // 第 4 欄：1 = 已讀過原頁面；0 = 網站擋自動讀取，只核對過搜尋摘要
  const SOURCES = [
    [tr('衛福部：肥胖是慢性疾病'), 'https://www.mohw.gov.tw/fp-16-42429-1.html', tr('BMI 24 以上過重、27 以上輕度肥胖、30 以上中度、35 以上重度；每週累積 150 分鐘中等強度活動，加上至少 2 天大肌肉群肌力運動。'), 1, 'tw'],
    [tr('國民健康署：維持健康體位'), 'https://mohw.gov.tw/cp-16-81687-1.html', tr('過重或肥胖者建議每週累計 250–300 分鐘活動量。'), 1, 'tw'],
    [tr('國民健康署：腰圍警戒值'), 'https://www.mohw.gov.tw/fp-16-72293-1.html', tr('男性超過 90 公分、女性超過 80 公分，要留意內臟脂肪；BMI 正常的人也約有 2 成腰圍過大。'), 1, 'tw'],
    [tr('WHO 肥胖與過重'), 'https://www.who.int/News-Room/Fact-Sheets/Detail/Obesity-and-Overweight', tr('成人 BMI 25 以上過重、30 以上肥胖。亞洲人在較低的 BMI 就可能有健康風險。'), 0, 'who'],
    [tr('NHLBI 體重與腰圍風險分級'), 'https://www.nhlbi.nih.gov/health/educational/lose_wt/BMI/bmi_dis', tr('肥胖分三級，以 BMI 30、35、40 為界。腰圍採 WHO 較嚴格的警戒值：男性 94 公分、女性 80 公分。'), 0, 'who'],
    [tr('日本肥胖學會肥胖分級（健康長壽網）'), 'https://www.tyojyu.or.jp/net/byouki/rounensei/himan.html', tr('BMI 25 以上為肥胖，30、35、40 起分別為 2、3、4 度。腰圍警戒值採代謝症候群標準：男性 85 公分、女性 90 公分。'), 0, 'jp'],
    [tr('韓國疾病管理廳健康資訊：肥胖'), 'https://health.kdca.go.kr/healthinfo/biz/health/ntcnInfo/healthSourc/thtimtCntnts/thtimtCntntsView.do?thtimt_cntnts_sn=39', tr('BMI 23 以上為肥胖前期，25、30、35 起分別為 1、2、3 級肥胖。腰圍警戒值：男性 90 公分、女性 85 公分。'), 0, 'kr'],
    [tr('中國大陸肥胖症診療指南（2024 年版）'), 'https://www.gov.cn/zhengce/zhengceku/202410/P020241020715873679737.pdf', tr('BMI 24 以上超重、28 以上肥胖，32.5、37.5 起為中度、重度。腰圍警戒值：男性 90 公分、女性 85 公分。'), 0, 'cn'],
    [tr('ACSM 2024 體重與身體活動共識（Jakicic 等）'), 'https://hsrc.himmelfarb.gwu.edu/gwhpubs/5914', tr('活動量逐步增加到每週至少 150 分鐘；沒有單一運動種類特別優越；高強度間歇不比中高強度活動更能控制體重。'), 1],
    [tr('Lopez 2022 過重與肥胖者的阻力訓練統合分析（114 項試驗）'), 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9285060', tr('和沒有訓練相比，只做阻力訓練平均增加瘦體重 0.8 公斤、減少脂肪 1.0 公斤；合併有氧減少脂肪 1.4 公斤。'), 1],
    [tr('WHO 2020 身體活動指引'), 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7719906/', tr('成人每週 150–300 分鐘中等強度活動；65 歲以上另做平衡與肌力的多元活動，每週 3 天以上。'), 0],
    [tr('ACSM 2026 阻力訓練立場聲明'), 'https://acsm.org/resistance-training-guidelines-update-2026/', tr('規律比完美課表重要；主要肌群每週至少練 2 次；增肌約每週每肌群 10 組；不必做到力竭，機械或自由重量都可以。'), 0],
    [tr('Morton 2018 蛋白質與阻力訓練（49 篇研究）'), 'https://pubmed.ncbi.nlm.nih.gov/28698222/', tr('總蛋白質超過每天每公斤體重約 1.6 公克後，瘦體重沒有進一步增加。'), 0],
    [tr('2024 減重期間蛋白質攝取統合分析'), 'https://pubmed.ncbi.nlm.nih.gov/39002131/', tr('過重或肥胖者減重時，蛋白質較高有助減少肌肉流失。'), 0],
    [tr('Mifflin-St Jeor 公式驗證（337 人）'), 'https://pubmed.ncbi.nlm.nih.gov/23631843/', tr('整體沒有系統性偏差，但個人仍可能有誤差，肥胖者的準確度較低。'), 0],
    [tr('Mazeas 2022 遊戲化介入統合分析'), 'https://www.jmir.org/2022/1/e26779/', tr('16 篇隨機試驗、2,407 人，遊戲化對身體活動有小到中等的正向效果。'), 0]
  ];
  const SCREEN = [
    ['heart', tr('曾被診斷心臟病、高血壓或中風')], ['chest', tr('休息、日常活動或運動時會胸痛')], ['dizzy', tr('最近一年曾因頭暈失去平衡或昏倒')],
    ['chronic', tr('有糖尿病、腎臟病或其他需要長期追蹤的疾病')], ['joint', tr('有骨骼、關節或肌肉問題，活動後會惡化')], ['preg', tr('目前懷孕，或產後 6 個月內')], ['sup', tr('醫師曾說只能在醫療監督下運動')]];
  const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };

  // 各地的成人標準。cut：過重、第 1／2／3 級肥胖的起點；waist：男、女腰圍警戒值（公分）
  const STD = {
    tw: { n: tr('台灣標準'), cut: [24, 27, 30, 35], waist: [90, 80] }, who: { n: tr('WHO 國際標準'), cut: [25, 30, 35, 40], waist: [94, 80] }, jp: { n: tr('日本標準'), cut: [25, 25, 30, 35], waist: [85, 90] },
    kr: { n: tr('韓國標準'), cut: [23, 25, 30, 35], waist: [90, 85] }, cn: { n: tr('中國大陸標準'), cut: [24, 28, 32.5, 37.5], waist: [90, 85] } };
  const stdOf = p => STD[p && p.std] || STD[{ 'zh-Hant': 'tw', 'zh-Hans': 'cn', ja: 'jp', ko: 'kr' }[I18N.lang] || 'who'];
  function category(bmi, std = STD.tw) {
    const [over, o1, o2, o3] = std.cut;
    if (bmi < 18.5) return { k: 'under', n: tr('過輕') }; if (bmi < over) return { k: 'normal', n: tr('健康體位') };
    if (bmi < o1) return { k: 'over', n: tr('過重') }; if (bmi < o2) return { k: 'obese', n: tr('輕度肥胖') };
    if (bmi < o3) return { k: 'obese', n: tr('中度肥胖') }; return { k: 'obese', n: tr('重度肥胖') };
  }
  function validate(p) {
    const e = [], h = num(p.h), w = num(p.w), a = num(p.age), ws = num(p.waist);
    if (h < 120 || h > 230) e.push(tr('身高請填 {0}–{1} {cm}', Math.ceil(Unit.len(120)), Math.floor(Unit.len(230)))); if (w < 25 || w > 300) e.push(tr('體重請填 {0}–{1} {kg}', Math.ceil(Unit.w(25)), Math.floor(Unit.w(300))));
    if (a < 13 || a > 100) e.push(tr('年齡請填 13–100 歲')); if (p.waist && (ws < 40 || ws > 220)) e.push(tr('腰圍請填 {0}–{1} {cm}，或留空', Math.ceil(Unit.len(40)), Math.floor(Unit.len(220))));
    return e;
  }
  function assess(p) {
    const h = num(p.h), w = num(p.w), age = num(p.age), waist = num(p.waist), m = h / 100, bmi = w / (m * m);
    const std = stdOf(p), flags = (p.flags || []).slice(), minor = age < 18, senior = age >= 65, preg = flags.includes('preg');
    const cat = minor || preg ? { k: 'na', n: minor ? tr('未成年不適用成人分級') : tr('孕產期不適用') } : category(bmi, std), severe = cat.k !== 'na' && bmi >= 35, big = cat.k !== 'na' && bmi >= 30; // 動作安排看實際 BMI，不隨各國分級改變
    const waistHigh = !minor && !preg && waist > 0 && (p.sex === 'm' ? waist >= std.waist[0] : p.sex === 'f' ? waist >= std.waist[1] : false);
    // 有訓練經驗、BMI 略高（台灣標準是 24–27）且腰圍正常：可能是肌肉量較高，不自動導向減脂
    const muscular = (cat.k === 'over' || (cat.k === 'obese' && bmi < 27)) && waist > 0 && p.sex !== 'x' && !waistHigh && p.exp !== 'new';
    let goal = p.goal, note = '';
    const auto = { under: 'gain', normal: 'fit', over: muscular ? 'fit' : 'cut', obese: muscular ? 'fit' : 'cut', na: 'fit' }[cat.k];
    if (goal === 'auto' || !goal) goal = auto;
    if (goal === 'cut' && (cat.k === 'under' || cat.k === 'na')) { goal = auto; note = tr('以你目前的狀況，不適合由 App 安排減脂，已改成「{0}」。', GOALS[goal]); }
    else if (goal === 'cut' && cat.k === 'normal' && !waistHigh) { goal = 'fit'; note = tr('你的 BMI 在健康範圍，已改成「維持健康」：靠訓練改善體態，不需要刻意少吃。'); }
    const gated = flags.length > 0 && !p.cleared;
    // 有氧：從低起點逐週加到目標
    const heavy = cat.k === 'over' || cat.k === 'obese';
    const aim = heavy && goal === 'cut' ? 250 : cat.k === 'under' ? 90 : 150;
    const start = p.exp === 'new' ? 60 : p.exp === 'mid' ? 90 : 120;
    const nutri = !minor && !preg && !flags.includes('chronic');
    let energy = null, protein = null;
    if (nutri) {
      const s = p.sex === 'm' ? 5 : p.sex === 'f' ? -161 : -78, bmr = 10 * w + 6.25 * h - 5 * age + s;
      const tdee = bmr * (p.days >= 4 ? 1.5 : 1.4);
      const r = v => Math.round(v / 50) * 50;
      if (goal === 'cut') energy = { lo: r(Math.max(bmr, tdee - 500, tdee * .8)), hi: r(tdee * .9), txt: tr('溫和減少約 10–20%，每天最多少 500 大卡，且不低於估計的基礎代謝。') };
      else if (goal === 'gain') energy = { lo: r(tdee * 1.05), hi: r(tdee * 1.12), txt: tr('比估計消耗多一點，慢慢增加體重和肌肉。') };
      else energy = { lo: r(tdee * .97), hi: r(tdee * 1.03), txt: tr('大致維持目前體重。') };
      if (energy.lo > energy.hi) energy.hi = energy.lo;
      const ref = bmi >= 27 ? 24 * m * m + .25 * (w - 24 * m * m) : w; // 設計：BMI 27 以上用調整體重
      protein = { lo: Math.round(ref * 1.2), hi: Math.round(ref * 1.6) };
    }
    const tips = [], body = new Set(), say = t => { tips.push(t); body.add(t); }; // body：提到身體數字的建議，隱藏數字時不顯示
    if (cat.k === 'under') tips.push(tr('先把肌力和食量建立起來，有氧維持輕鬆就好。若體重是無意間下降，請找醫師檢查。'));
    if (cat.k === 'normal') tips.push(tr('重點放在規律：主要肌群每週練到兩次，加上每週 150 分鐘中等強度活動。'));
    if (cat.k === 'over' && !muscular) tips.push(tr('重訓加有氧一起做。重訓幫你留住肌肉，有氧從低量慢慢加上去。'));
    if (cat.k === 'obese' && !muscular) tips.push(tr('從穩定的器械和低衝擊有氧開始，先建立習慣。也建議找醫師或營養師討論完整的體重管理。'));
    if (muscular) say(tr('你有訓練經驗且腰圍正常，BMI 偏高可能來自肌肉，所以沒有自動安排減脂。'));
    if (waistHigh) tips.push(tr('腰圍已到警戒值，建議追蹤血壓、血糖和血脂。{0}', heavy ? tr('腰圍下降比體重數字更值得看。') : ''));
    if (heavy && goal === 'cut') say(tr('第一階段先看 {0} {kg}（減 5%），不需要一開始就設定很遠的目標。', Math.round(Unit.w(w * .95) * 10) / 10));
    if (senior) say(tr('每週安排 3 天平衡練習，例如扶著椅背單腳站。BMI 對年長者的參考性較低，肌力和行動能力更重要。'));
    if (minor) tips.push(tr('未滿 18 歲請和家長、教練一起安排，以學會動作為主，App 不提供熱量建議。'));
    if (preg) tips.push(tr('孕產期的運動請依產檢醫師的建議調整，App 不提供體重與熱量建議。'));
    if (flags.includes('chronic')) tips.push(tr('你有長期追蹤的疾病，熱量和蛋白質請直接問醫師或營養師，所以這裡不顯示數字。'));
    return { bmi, cat, waistHigh, muscular, goal, note, gated, minor, senior, preg, energy, protein, aim, start, tips, body, heavy,
      range: [18.5 * m * m, (std.cut[0] - .1) * m * m], std, severe, light: gated || senior || big };
  }
  const GOALS = { cut: tr('減脂並保留肌肉'), gain: tr('增肌與增重'), fit: tr('維持健康與體能') };

  /*i18n-off*/ const TPL = { // 名稱會存進紀錄，所以保留原文，顯示時才翻譯
    2: [['全身 A', ['legpress', 'chestpress', 'row', 'rdl', 'shoulderpress', 'plank']], ['全身 B', ['squat', 'incline', 'pulldown', 'legcurl', 'lateral', 'deadbug']]],
    3: [['全身 A', ['legpress', 'chestpress', 'row', 'legcurl', 'lateral', 'plank']], ['全身 B', ['hipthrust', 'incline', 'pulldown', 'legext', 'curl', 'deadbug']], ['全身 C', ['squat', 'shoulderpress', 'dbrow', 'rdl', 'pushdown', 'plank']]],
    4: [['上半身 A', ['chestpress', 'row', 'shoulderpress', 'pulldown', 'curl', 'pushdown']], ['下半身 A', ['legpress', 'rdl', 'legext', 'legcurl', 'plank']], ['上半身 B', ['incline', 'pulldown', 'lateral', 'dbrow', 'pushup', 'curl']], ['下半身 B', ['squat', 'hipthrust', 'legcurl', 'legext', 'deadbug']]]
  };
  /*i18n-on*/ const HOME = { legpress: 'squat', legext: 'hipthrust', legcurl: 'rdl', chestpress: 'pushup', incline: 'pushup', pulldown: 'dbrow', row: 'dbrow', pushdown: 'pushup' };
  const AVOID = { knee: { squat: 'hipthrust', legext: 'legcurl', legpress: 'hipthrust' }, back: { rdl: 'hipthrust', dbrow: 'row', squat: 'legpress', plank: 'deadbug' }, shoulder: { shoulderpress: 'curl', incline: 'chestpress', pushup: 'chestpress', lateral: 'curl' } };
  const HOMEAVOID = { back: { rdl: 'hipthrust', squat: 'hipthrust', dbrow: 'curl', plank: 'deadbug' }, knee: { squat: 'hipthrust' }, shoulder: { shoulderpress: 'curl', pushup: 'curl', lateral: 'curl' } };

  const BAD = { knee: ['squat', 'legext', 'legpress'], back: ['rdl', 'dbrow', 'squat', 'plank'], shoulder: ['shoulderpress', 'incline', 'pushup', 'lateral'] };
  const FILL = ['hipthrust', 'row', 'chestpress', 'legcurl', 'pulldown', 'dbrow', 'squat', 'rdl', 'pushup', 'curl', 'shoulderpress', 'lateral', 'deadbug', 'plank'];

  function program(p, a, week) { // week 1..8
    const days = Math.max(2, Math.min(4, num(p.days) || 3)), home = p.place === 'home';
    const beginner = p.exp === 'new';
    const deload = week === 8, setN = a.gated ? 1 : deload || week <= 2 ? 2 : (p.exp === 'adv' && week >= 5 ? 4 : 3);
    const reps = a.gated ? [12, 15] : a.goal === 'gain' && !beginner ? [8, 12] : beginner && week <= 2 || a.light ? [12, 15] : [8, 12];
    const rir = a.gated ? 5 : week <= 2 || a.light || deload ? 3 : 2;
    const list = TPL[days].map(([name, ids]) => {
      const out = [];
      ids.forEach(id => {
        let x = home ? HOME[id] || id : id;
        for (let i = 0; i < 3; i++) (p.limits || []).forEach(l => { x = ((home ? HOMEAVOID : AVOID)[l] || {})[x] || x; });
        // 中重度肥胖：地板與撐體動作先換成較好上手的版本
        if (a.severe && !home) x = { pushup: 'chestpress', hipthrust: (p.limits || []).includes('knee') ? 'legcurl' : 'legpress', squat: (p.limits || []).includes('knee') ? 'legcurl' : 'legpress' }[x] || x;
        if (!out.includes(x)) out.push(x);
      });
      if (!out.some(x => EX[x].g === 'core')) out.push('deadbug');
      // 避開部位太多時補到至少 4 個動作（在家且多處不適時，可做的動作可能更少）
      const no = (p.limits || []).flatMap(l => BAD[l]);
      FILL.forEach(x => { if (out.length < 4 && !out.includes(x) && !no.includes(x) && (!home || EX[x].tool === 'home') && !(a.severe && ['pushup', 'squat'].includes(x))) out.splice(out.length - 1, 0, x); });
      return { name, items: out.map(x => ({ x, sets: EX[x].g === 'core' ? Math.min(3, setN) : setN, reps: EX[x].time ? (week <= 2 ? [15, 25] : [25, 45]) : reps })) };
    });
    const ramp = Math.min(1, (week - 1) / 6), cardioMin = Math.round((Math.min(a.start, a.aim) + (a.aim - Math.min(a.start, a.aim)) * ramp) / 10) * 10;
    let cIds = home ? ['brisk'] : (p.limits || []).includes('knee') ? ['bike', 'brisk'] : a.heavy ? ['treadmill', 'bike', 'brisk'] : ['treadmill', 'bike', 'rope', 'brisk'];
    return { list, cardioMin: a.gated ? 60 : cardioMin, cardio: cIds, rir, deload, days,
      phase: a.gated ? tr('先問過醫師的輕量期') : deload ? tr('恢復週：組數減少，讓身體跟上') : week <= 2 ? tr('適應期：學動作，留很多餘力') : week <= 5 ? tr('累積期：穩定增加組數') : tr('進步期：達標就小幅加重') };
  }
  // 下次建議重量：上次全部做到上限且還有餘力才加
  function nextLoad(lastSets, repHi, rir) {
    if (!lastSets || !lastSets.length) return null;
    const w = Math.max(...lastSets.map(s => s.w)); if (!w) return null;
    const top = lastSets.filter(s => s.w === w);
    const ready = top.length >= 2 && top.every(s => s.r >= repHi && (s.rir === undefined || s.rir >= Math.min(2, rir)));
    const hard = lastSets.filter(s => s.rir === 0).length >= 2;
    if (ready) return { w: Math.round((w + Math.max(1, Math.min(5, w * .05))) * 2) / 2, up: 1 };
    if (hard) return { w: Math.max(.5, Math.round(w * .95 * 2) / 2), down: 1 };
    return { w };
  }
  window.Health = { STD, SOURCES, SCREEN, GOALS, validate, assess, category, program, nextLoad };
})();
