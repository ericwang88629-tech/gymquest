/* AI 畫風工坊：用使用者自己的 Google Gemini 金鑰產生怪物、場景、夥伴的圖。
   金鑰與圖片只存在這支手機；送出去的只有下方的角色描述，不含任何個人或訓練資料。 */
(function () {
  const URL_ = 'https://generativelanguage.googleapis.com/v1beta/interactions', MODEL = 'gemini-nano-banana-3', PRICE = .0336, KEY = 'gymquest.aikey';
  const STYLES = {
    paint: ['厚塗奇幻', 'highly detailed digital painting, fantasy RPG concept art, rich brushwork, dramatic rim light'],
    anime: ['日系動畫', 'polished Japanese anime RPG style, crisp line art, vibrant cel shading, soft gradients'],
    pixel: ['精緻像素', 'detailed 32-bit pixel art, limited palette, crisp pixels, retro RPG battle sprite'],
    water: ['水彩繪本', 'storybook watercolor and ink illustration, textured paper pigment, warm and whimsical'],
    clay: ['3D 黏土', 'cute 3D clay render, soft studio lighting, handmade plasticine texture']
  };
  const MON = ['green slime lounging on a red sofa', 'purple bat whose body is a TV remote control', 'ghost made of a blue quilt wearing a pillow as a hat', 'huge sleepy brown bear-like beast merged with a wooden bed, wearing a nightcap', 'teal jellyfish with a clock inside its bell', 'swarm of three angry flying notification bells with mosquito wings', 'green office zombie in a suit and red tie holding coffee and a laptop', 'stone golem made of filing cabinets with a glowing monitor for a head', 'golden fairy sprite hugging a calendar page', 'grumpy blue rain cloud spirit with a lightning bolt', 'pink living towel monster looking forgetful', 'red dragon with a big clock set in its belly', 'icy yeti standing on a flat snowy plateau', 'enchanted ornate mirror with a sly violet face', 'orange fox with a burning flame tail', 'blue ice dragon with crystal wings', 'dark purple armored knight whose shield shows a question mark', 'grey ghost whose lower half is dissolving away unfinished', 'pink perfectionist wizard with round glasses and a ruler staff', 'majestic purple demon king with horns and golden crown in a red cape',
    'sleepy violet cat glued to a glowing smartphone at night', 'living retro television monster holding popcorn', 'neon octopus multitasking with phone and papers', 'sleepless vampire count with dark eye bags holding coffee', 'forgetful goldfish in a round bowl with a question mark', 'grumpy red crab walking sideways', 'stressed spiky pufferfish', 'giant exhausted whale wearing a small captain hat', 'rusty weight plate monster with a face', 'overconfident lava rock giant with flaming hair', 'sore cactus with an adhesive bandage in a pot', 'exhausted phoenix with drooping eyes', 'magical hourglass creature that keeps restarting', 'lost astronaut holding a map', 'black hole creature with a glowing ring and floating papers', 'cosmic god of eternal procrastination with a clock halo and beard'];
  const BG = ['sunny green meadow plains with soft hills and round trees', 'misty teal swamp with twisted dead trees and lily pads', 'warm orange canyon valley with cactus at sunset', 'frozen tundra with snowy mountains and aurora', 'night sky over a dark purple castle with glowing windows', 'neon city street at midnight', 'deep blue underwater reef with light rays', 'volcanic land with lava rivers', 'starry cosmic temple with pillars and planets'];
  const PET = { mouse: 'tiny brown mouse lifting a dumbbell', cat: 'orange cat with a kettlebell', snake: 'friendly green snake coiled like a battle rope', panda: 'calm panda in a yoga pose with bamboo' };
  const LIST = [...MON.map((_, i) => 'mon-' + i), ...BG.map((_, i) => 'bg-' + i), ...Object.keys(PET).map(k => 'pet-' + k)];
  function prompt(slot, style) {
    const [t, k] = slot.split('-'), st = STYLES[style][1];
    if (t === 'bg') return `${BG[k]}. Wide empty battle background for a mobile game, ground plane in the lower third, no characters, no text. Style: ${st}.`;
    return `${t === 'mon' ? 'Game enemy: ' + MON[k] : 'Small companion pet: ' + PET[k]}. Single character, full body, centered, facing slightly left, friendly for all ages, transparent background, no text, no frame, no ground. Style: ${st}.`;
  }
  // ---- 圖片存放（IndexedDB） ----
  const urls = {}; let dbp;
  const db = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('gymquest-art', 1); r.onupgradeneeded = () => r.result.createObjectStore('img'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
  const run = (mode, f) => db().then(d => new Promise((ok, no) => { const t = d.transaction('img', mode), r = f(t.objectStore('img')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); }));
  const setUrl = (k, b) => { if (urls[k]) URL.revokeObjectURL(urls[k]); urls[k] = URL.createObjectURL(b); };
  async function load() { try { const ks = await run('readonly', s => s.getAllKeys()), vs = await run('readonly', s => s.getAll()); ks.forEach((k, i) => { if (LIST.includes(k) && vs[i] instanceof Blob) setUrl(k, vs[i]); }); } catch (e) { } return Object.keys(urls).length; }
  async function clear() { for (const k in urls) { URL.revokeObjectURL(urls[k]); delete urls[k]; } try { await run('readwrite', s => s.clear()); } catch (e) { } }
  // ---- 呼叫 API ----
  function findImage(o) { // 回應格式可能微調，逐層找 type=image 的資料
    if (!o || typeof o !== 'object') return null;
    if (typeof o.data === 'string' && o.data.length > 100 && (o.type === 'image' || /^image\//.test(o.mime_type || ''))) return { data: o.data, mime: /^image\/(png|jpeg|webp)$/.test(o.mime_type || '') ? o.mime_type : 'image/png' };
    for (const k in o) { const r = findImage(o[k]); if (r) return r; } return null;
  }
  async function shrink(blob, w, h) { // 縮小後再存，避免塞滿手機
    const u = URL.createObjectURL(blob); try { const im = new Image(); im.src = u; await im.decode(); const k = Math.min(1, w / im.naturalWidth, h / im.naturalHeight), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return await new Promise(r => c.toBlob(b => r(b || blob), 'image/webp', .88)); } finally { URL.revokeObjectURL(u); }
  }
  const err = (t, stop) => Object.assign(new Error(t), { stop });
  async function make(slot, style, signal) {
    const bg = slot.startsWith('bg'), key = getKey(); if (!key) throw err('請先貼上金鑰', 1);
    const fmt = bg ? { type: 'image', mime_type: 'image/jpeg', aspect_ratio: '16:9', image_size: '1K' } : { type: 'image', mime_type: 'image/png', background: 'transparent', aspect_ratio: '1:1', image_size: '1K' };
    let r; try { r = await fetch(URL_, { method: 'POST', signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ model: MODEL, input: [{ type: 'text', text: prompt(slot, style) }], response_format: fmt }) }); }
    catch (e) { throw err(e.name === 'AbortError' ? '已停止' : '連不上 Google，請確認網路', 1); }
    const j = await r.json().catch(() => null);
    if (!r.ok) { const m = String((j && (j.error || (j[0] && j[0].error)) || {}).message || ''); throw err(/api key/i.test(m) || r.status === 401 || r.status === 403 ? '金鑰無效或沒有權限' : r.status === 429 ? '額度用完或太頻繁。圖片模型沒有免費額度，請確認已開啟付費' : `Google 回傳錯誤 ${r.status}：${m.slice(0, 120)}`, 1); }
    const im = findImage(j); if (!im) throw err('這張沒有產生圖片');
    const bin = atob(im.data), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    const b = await shrink(new Blob([a], { type: im.mime }), bg ? 960 : 420, bg ? 540 : 420);
    setUrl(slot, b); try { await run('readwrite', s => s.put(b, slot)); } catch (e) { throw err('圖片存不進手機，可能是空間不足', 1); }
  }
  const getKey = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  const setKey = k => { try { k ? localStorage.setItem(KEY, k) : localStorage.removeItem(KEY); } catch (e) { } };
  window.AIArt = { STYLES, LIST, PRICE, prompt, url: k => urls[k], count: () => Object.keys(urls).length, load, clear, make, getKey, setKey };
})();
