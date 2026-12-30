/* 介面風格。只存在這支手機，放在 head 載入，開 App 時才不會先閃一下別的顏色。 */
(function () {
  const KEY = 'gymquest.skin', LIST = {
    '': [tr('原本'), tr('簡單的線條，跟著手機切換深淺色')],
    steel: [tr('暗夜鋼鐵'), tr('深色金屬與金色，像重裝 RPG'), '#0B0E13'],
    sport: [tr('明亮運動'), tr('乾淨的白底與亮色，像專業健身 App'), '#F3F5F9'],
    tale: [tr('冒險繪本'), tr('羊皮紙與墨色標題，像冒險故事書'), '#EFE3CB']
  };
  let cur = ''; try { cur = localStorage.getItem(KEY) || ''; } catch (e) { } if (!LIST[cur]) cur = '';
  const metas = [...document.querySelectorAll('meta[name=theme-color]')], base = metas.map(m => m.content);
  function apply() { const r = document.documentElement; cur ? r.dataset.skin = cur : delete r.dataset.skin; metas.forEach((m, i) => { m.content = cur ? LIST[cur][2] : base[i]; }); }
  apply();
  window.Skin = { LIST, get cur() { return cur; }, set(k) { if (!LIST[k]) return; cur = k; try { k ? localStorage.setItem(KEY, k) : localStorage.removeItem(KEY); } catch (e) { } apply(); } };
})();