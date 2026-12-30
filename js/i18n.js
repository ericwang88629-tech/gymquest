/* 語言包。程式裡的中文就是索引：tr("第 {0} 週", 3)；找不到翻譯時直接顯示中文原文。
   - 「|」後面是給翻譯看的說明，不會顯示，用來區分同字不同義。
   - 譯文可以寫單複數：{0:day|days} 會依第 0 個參數是不是 1 來選。
   - {kg}、{cm} 會換成目前單位的名稱（公斤或磅、公分或英吋）。
   字典在 js/lang/*.js，由 tools/i18n.py 從 lang/*.txt 產生，全部放在 App 裡，離線也能用。 */
(function () {
  const KEY = 'gymquest.lang', LIST = { 'zh-Hant': '繁體中文', 'zh-Hans': '简体中文', en: 'English', ja: '日本語', ko: '한국어', es: 'Español', fr: 'Français', de: 'Deutsch', pt: 'Português' };
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const match = l => { l = String(l).toLowerCase(); if (l.startsWith('zh')) return /hans|cn|sg|my/.test(l) ? 'zh-Hans' : 'zh-Hant'; const k = l.split('-')[0]; return LIST[k] ? k : ''; };
  let lang = get(KEY); // 沒選過：舊使用者維持繁中，新使用者跟著手機語言
  if (!LIST[lang]) lang = get('gymquest.v1') ? 'zh-Hant' : (navigator.languages || [navigator.language]).map(match).find(Boolean) || 'en';
  const UKEY = 'gymquest.unit'; let unit = get(UKEY); if (unit !== 'us' && unit !== 'si') unit = !get('gymquest.v1') && /-US$/i.test(navigator.language || '') ? 'us' : 'si';
  let D = {}, U = null; const miss = new Set();
  window.tr = (k, ...a) => {
    let s = D[k]; if (s === undefined) { if (lang !== 'zh-Hant') miss.add(k); s = String(k).split('|')[0]; }
    if (s.includes('{kg}') || s.includes('{cm}')) { U = U || (unit === 'us' ? [tr('磅'), tr('英吋')] : [tr('公斤'), tr('公分')]); s = s.replace(/\{kg\}/g, U[0]).replace(/\{cm\}/g, U[1]); }
    return s.replace(/\{(\d+)(?::([^{}|]*)\|([^{}]*))?\}/g, (m, i, one, many) => one === undefined ? a[i] : +a[i] === 1 ? one : many);
  };
  window.I18N = { LIST, miss, get lang() { return lang; }, add(l, d) { if (l === lang) D = d; }, set(l) { if (LIST[l]) try { localStorage.setItem(KEY, l); } catch (e) { } } };
  // 存檔一律用公斤和公分，只在顯示和輸入時換算
  const r1 = v => Math.round(v * 10) / 10, us = unit === 'us', LB = .45359237;
  window.Unit = { us, LB, w: k => us ? r1(k / LB) : k, kg: v => us ? v * LB : v, len: c => us ? r1(c / 2.54) : c, cm: v => us ? v * 2.54 : v, set(u) { try { localStorage.setItem(UKEY, u === 'us' ? 'us' : 'si'); } catch (e) { } } };
  try { localStorage.setItem(KEY, lang); localStorage.setItem(UKEY, unit); } catch (e) { } // 記住第一次的判斷，之後不會自己變
  document.documentElement.lang = lang;
  if (lang !== 'zh-Hant') document.write(`<script src="${document.currentScript.src.replace(/i18n\.js.*$/, `lang/${lang}.js`)}"><\/script>`); // 用 document.write 才會排在其他程式之前載入
})();
