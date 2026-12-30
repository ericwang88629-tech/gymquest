/* AI 畫風工坊：用使用者自己的 Google Gemini 金鑰產生怪物、場景、夥伴的圖。
   流程：先用文字和 AI 討論畫風 → 試畫一張 → 確認後才畫其他張 → 新圖先放草稿，按套用才會換掉。
   金鑰與圖片只存在這支手機；送出去的只有角色描述、討論畫風時打的字和試畫圖，不含身體或訓練資料。 */
(function () {
  const URL_ = 'https://generativelanguage.googleapis.com/v1beta/interactions', MODEL = 'gemini-nano-banana-3', PRICE = .0336, TALK = 'gemini-3.5-flash-lite', KEY = 'gymquest.aikey', SKEY = 'gymquest.style';
  // 起點：名稱、給圖片模型的英文描述、給使用者看的特徵
  const STYLES = {
    paint: ['厚塗奇幻', 'highly detailed digital painting, fantasy RPG concept art, rich brushwork, dramatic rim light', ['厚重筆觸', '強烈的輪廓光', '細節多']],
    anime: ['日系動畫', 'polished Japanese anime RPG style, crisp line art, vibrant cel shading, soft gradients', ['俐落線條', '鮮豔上色', '柔和漸層']],
    pixel: ['精緻像素', 'detailed 32-bit pixel art, limited palette, crisp pixels, retro RPG battle sprite', ['清楚的像素顆粒', '限定色盤', '懷舊感']],
    water: ['水彩繪本', 'storybook watercolor and ink illustration, textured paper pigment, warm and whimsical', ['水彩暈染', '墨線', '溫暖']],
    clay: ['3D 黏土', 'cute 3D clay render, soft studio lighting, handmade plasticine texture', ['圓潤立體', '手捏質感', '柔和打光']]
  };  const MON = ['green slime lounging on a red sofa', 'purple bat whose body is a TV remote control', 'ghost made of a blue quilt wearing a pillow as a hat', 'huge sleepy brown bear-like beast merged with a wooden bed, wearing a nightcap', 'teal jellyfish with a clock inside its bell', 'swarm of three angry flying notification bells with mosquito wings', 'green office zombie in a suit and red tie holding coffee and a laptop', 'stone golem made of filing cabinets with a glowing monitor for a head', 'golden fairy sprite hugging a calendar page', 'grumpy blue rain cloud spirit with a lightning bolt', 'pink living towel monster looking forgetful', 'red dragon with a big clock set in its belly', 'icy yeti standing on a flat snowy plateau', 'enchanted ornate mirror with a sly violet face', 'orange fox with a burning flame tail', 'blue ice dragon with crystal wings', 'dark purple armored knight whose shield shows a question mark', 'grey ghost whose lower half is dissolving away unfinished', 'pink perfectionist wizard with round glasses and a ruler staff', 'majestic purple demon king with horns and golden crown in a red cape',
    'sleepy violet cat glued to a glowing smartphone at night', 'living retro television monster holding popcorn', 'neon octopus multitasking with phone and papers', 'sleepless vampire count with dark eye bags holding coffee', 'forgetful goldfish in a round bowl with a question mark', 'grumpy red crab walking sideways', 'stressed spiky pufferfish', 'giant exhausted whale wearing a small captain hat', 'rusty weight plate monster with a face', 'overconfident lava rock giant with flaming hair', 'sore cactus with an adhesive bandage in a pot', 'exhausted phoenix with drooping eyes', 'magical hourglass creature that keeps restarting', 'lost astronaut holding a map', 'black hole creature with a glowing ring and floating papers', 'cosmic god of eternal procrastination with a clock halo and beard'];
  const BG = ['sunny green meadow plains with soft hills and round trees', 'misty teal swamp with twisted dead trees and lily pads', 'warm orange canyon valley with cactus at sunset', 'frozen tundra with snowy mountains and aurora', 'night sky over a dark purple castle with glowing windows', 'neon city street at midnight', 'deep blue underwater reef with light rays', 'volcanic land with lava rivers', 'starry cosmic temple with pillars and planets'];
  const PET = { mouse: 'tiny brown mouse lifting a dumbbell', cat: 'orange cat with a kettlebell', snake: 'friendly green snake coiled like a battle rope', panda: 'calm panda in a yoga pose with bamboo' };
  const LIST = [...MON.map((_, i) => 'mon-' + i), ...BG.map((_, i) => 'bg-' + i), ...Object.keys(PET).map(k => 'pet-' + k)];
  function prompt(slot, st) {
    const [t, k] = slot.split('-');
    if (t === 'bg') return `${BG[k]}. Wide empty battle background for a mobile game, ground plane in the lower third, no characters, no text. Style: ${st}.`;
    return `${t === 'mon' ? 'Game enemy: ' + MON[k] : 'Small companion pet: ' + PET[k]}. Single character, full body, centered, facing slightly left, friendly for all ages, transparent background, no text, no frame, no ground. Style: ${st}.`;
  }
  // ---- 圖片存放（IndexedDB） ----
  const urls = {}, blobs = {}; let dbp;
  const db = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('gymquest-art', 1); r.onupgradeneeded = () => r.result.createObjectStore('img'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
  const run = (mode, f) => db().then(d => new Promise((ok, no) => { const t = d.transaction('img', mode), r = f(t.objectStore('img')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); }));
  const setUrl = (k, b) => { if (urls[k]) URL.revokeObjectURL(urls[k]); urls[k] = URL.createObjectURL(b); };
  // 存放的格子：正式圖用格子名稱，草稿是「new:格子」，試畫是 sample
  const known = k => k === 'sample' || LIST.includes(k.replace(/^new:/, ''));
  async function load() { try { const ks = await run('readonly', s => s.getAllKeys()), vs = await run('readonly', s => s.getAll()); ks.forEach((k, i) => { if (typeof k === 'string' && known(k) && vs[i] instanceof Blob) { setUrl(k, vs[i]); blobs[k] = vs[i]; } }); } catch (e) { } return Object.keys(urls).length; }
  async function put(k, b) { setUrl(k, b); blobs[k] = b; try { await run('readwrite', s => s.put(b, k)); } catch (e) { throw err('圖片存不進手機，可能是空間不足', 1); } }
  async function del(ks) { ks.forEach(k => { if (urls[k]) URL.revokeObjectURL(urls[k]); delete urls[k]; delete blobs[k]; }); try { await run('readwrite', s => { ks.forEach(k => s.delete(k)); }); } catch (e) { } }
  const drafts = () => LIST.filter(k => urls['new:' + k]), count = () => LIST.filter(k => urls[k]).length;
  const clear = all => del(Object.keys(urls).filter(k => all || LIST.includes(k)));
  async function apply(ks) { for (const k of ks) { const b = blobs['new:' + k]; if (b) { await put(k, b); await del(['new:' + k]); } } }  // ---- 呼叫 API ----
  function findImage(o) { // 回應格式可能微調，逐層找 type=image 的資料
    if (!o || typeof o !== 'object') return null;
    if (typeof o.data === 'string' && o.data.length > 100 && (o.type === 'image' || /^image\//.test(o.mime_type || ''))) return { data: o.data, mime: /^image\/(png|jpeg|webp)$/.test(o.mime_type || '') ? o.mime_type : 'image/png' };
    for (const k in o) { const r = findImage(o[k]); if (r) return r; } return null;
  }
  async function shrink(blob, w, h) { // 縮小後再存，避免塞滿手機
    const u = URL.createObjectURL(blob); try { const im = new Image(); im.src = u; await im.decode(); const k = Math.min(1, w / im.naturalWidth, h / im.naturalHeight), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return await new Promise(r => c.toBlob(b => r(b || blob), 'image/webp', .88)); } finally { URL.revokeObjectURL(u); }
  }
  const err = (t, stop) => Object.assign(new Error(t), { stop });
  const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(b); });
  const imgPart = async b => ({ type: 'image', mime_type: b.type || 'image/webp', data: await b64(b) });
  async function call(body, signal, pic) {
    const key = getKey(); if (!key) throw err('請先貼上金鑰', 1);
    let r; try { r = await fetch(URL_, { method: 'POST', signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body) }); }
    catch (e) { throw err(e.name === 'AbortError' ? '已停止' : '連不上 Google，請確認網路', 1); }
    const j = await r.json().catch(() => null);
    if (!r.ok) { const m = String((j && (j.error || (j[0] && j[0].error)) || {}).message || ''); throw err(/api key/i.test(m) || r.status === 401 || r.status === 403 ? '金鑰無效或沒有權限' : r.status === 429 ? (pic ? '額度用完或太頻繁。圖片模型沒有免費額度，請確認已開啟付費' : '額度用完或太頻繁，請等一下再試') : `Google 回傳錯誤 ${r.status}：${m.slice(0, 120)}`, 1); }
    return j;
  }
  // 畫一張。ref＝沿用這張圖的畫風；edit＋img＝照文字修改這張圖
  async function draw(slot, brief, { ref, img, edit, signal } = {}) {
    const bg = slot.startsWith('bg'), input = [];
    const fmt = bg ? { type: 'image', mime_type: 'image/jpeg', aspect_ratio: '16:9', image_size: '1K' } : { type: 'image', mime_type: 'image/png', background: 'transparent', aspect_ratio: '1:1', image_size: '1K' };
    if (img && edit) input.push({ type: 'text', text: `Edit the attached image as requested. Keep the same subject, pose and framing unless asked otherwise. ${bg ? 'No characters, no text.' : 'Keep the background transparent, no text.'} Overall style: ${brief}. Request (may be in Chinese): ${edit}` }, await imgPart(img));
    else { input.push({ type: 'text', text: prompt(slot, brief) + (ref ? ' The attached image is only a style reference: match its line quality, colouring, shading and level of detail, but do not copy its subject.' : '') }); if (ref) input.push(await imgPart(ref)); }
    const im = findImage(await call({ model: MODEL, input, response_format: fmt }, signal, 1)); if (!im) throw err('這張沒有產生圖片');
    const bin = atob(im.data), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return shrink(new Blob([a], { type: im.mime }), bg ? 960 : 420, bg ? 540 : 420);
  }
  // ---- 和 AI 討論畫風：只回文字，不畫圖 ----
  const SCHEMA = { type: 'object', properties: { reply: { type: 'string' }, name: { type: 'string' }, points: { type: 'array', items: { type: 'string' } }, brief: { type: 'string' }, ask: { type: 'array', items: { type: 'string' } } }, required: ['reply', 'name', 'points', 'brief', 'ask'] };
  const RULE = `You are an art director helping the owner of a mobile fitness RPG decide the art style for monsters, pets and battle backgrounds. You only discuss; you never draw. Read the conversation and update the style.
Return JSON: reply = Traditional Chinese (Taiwan), at most 3 short sentences, say what you changed in the style, and ask one question if something important is still unclear; name = Traditional Chinese style name, at most 8 characters; points = 3 to 5 Traditional Chinese phrases, each at most 12 characters, describing line, colour, light, texture, mood; brief = English art direction for an image model, at most 80 words, only about style, never about a specific character; ask = 2 or 3 short Traditional Chinese replies the user may want to tap next.
Keep everything the user already agreed to unless they change it. If they name an artist, studio or game, translate it into general visual traits and do not put the name in brief. Keep it friendly for all ages. If a picture is attached, it is the latest test drawing in the current style; use it to understand the feedback.`;
  function findText(o) { let s = ''; const go = v => { if (!v || typeof v !== 'object') return; if (v.type === 'thought') return; if (v.type === 'text' && typeof v.text === 'string') { s += v.text; return; } for (const k in v) go(v[k]); }; go(o && o.steps || o); return s; }
  const cut = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '', arr = v => Array.isArray(v) ? v : [];
  const list = (v, n, m) => arr(v).map(x => cut(x, m)).filter(Boolean).slice(0, n);
  async function talk(st, signal) {
    const text = `${RULE}\n\nCurrent style: ${JSON.stringify({ name: st.name, points: st.points, brief: st.brief })}\n\nConversation:\n${st.msgs.slice(-14).map(m => (m.me ? 'User: ' : 'You: ') + m.t).join('\n')}`, input = [{ type: 'text', text }];
    if (blobs.sample && st.tried && st.tried === st.brief) input.push(await imgPart(blobs.sample));
    const j = await call({ model: TALK, input, store: false, response_format: { type: 'text', mime_type: 'application/json', schema: SCHEMA } }, signal);
    let o; try { o = JSON.parse(findText(j).replace(/^\s*```(?:json)?|```\s*$/g, '')); } catch (e) { throw err('AI 的回覆看不懂，請再送一次'); }
    const r = { reply: cut(o && o.reply, 400), name: cut(o && o.name, 12), brief: cut(o && o.brief, 900), points: list(o && o.points, 5, 24), ask: list(o && o.ask, 3, 30) };
    if (!r.reply || !r.brief) throw err('AI 的回覆不完整，請再送一次'); return r;
  }
  const blank = () => ({ name: '', brief: '', points: [], ask: [], msgs: [], tried: '', slot: '' });
  function getStyle() { try { const o = JSON.parse(localStorage.getItem(SKEY)) || {}; return { name: cut(o.name, 12), brief: cut(o.brief, 900), points: list(o.points, 5, 24), ask: list(o.ask, 3, 30), tried: cut(o.tried, 900), slot: LIST.includes(o.slot) ? o.slot : '', msgs: arr(o.msgs).filter(m => m && typeof m.t === 'string').map(m => ({ me: m.me ? 1 : 0, t: m.t.slice(0, 400) })).slice(-30) }; } catch (e) { return blank(); } }
  const setStyle = s => { try { s ? localStorage.setItem(SKEY, JSON.stringify({ ...s, msgs: s.msgs.slice(-30) })) : localStorage.removeItem(SKEY); } catch (e) { } };  const getKey = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  const setKey = k => { try { k ? localStorage.setItem(KEY, k) : localStorage.removeItem(KEY); } catch (e) { } };
  window.AIArt = { STYLES, LIST, PRICE, prompt, url: k => urls[k], blob: k => blobs[k], count, drafts, load, put, del, clear, apply, draw, talk, blank, getStyle, setStyle, getKey, setKey };
})();
