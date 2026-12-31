/* AI 畫風工坊：用使用者自己的 Google Gemini 金鑰產生怪物、場景、夥伴的圖。
   流程：先用文字和 AI 討論畫風 → 試畫一張 → 確認後才畫其他張 → 新圖先放草稿，按套用才會換掉。
   金鑰與圖片只存在這支手機；送出去的只有角色描述、討論畫風時打的字和試畫圖，不含身體或訓練資料。 */
(function () {
  const URL_ = 'https://generativelanguage.googleapis.com/v1beta/interactions', MODEL = 'gemini-nano-banana-3', PRICE = .0336, TALK = 'gemini-3.5-flash-lite', KEY = 'gymquest.aikey', SKEY = 'gymquest.style', MKEY = 'gymquest.artmeta';
  // 起點：名稱、給圖片模型的英文描述、給使用者看的特徵
  const STYLES = {
    paint: ['厚塗奇幻', 'highly detailed digital painting, fantasy RPG concept art, rich brushwork, dramatic rim light', ['厚重筆觸', '強烈的輪廓光', '細節多']],
    anime: ['日系動畫', 'polished Japanese anime RPG style, crisp line art, vibrant cel shading, soft gradients', ['俐落線條', '鮮豔上色', '柔和漸層']],
    pixel: ['精緻像素', 'detailed 32-bit pixel art, limited palette, crisp pixels, retro RPG battle sprite', ['清楚的像素顆粒', '限定色盤', '懷舊感']],
    water: ['水彩繪本', 'storybook watercolor and ink illustration, textured paper pigment, warm and whimsical', ['水彩暈染', '墨線', '溫暖']],
    clay: ['3D 黏土', 'cute 3D clay render, soft studio lighting, handmade plasticine texture', ['圓潤立體', '手捏質感', '柔和打光']]
  };  const MON = [ // 順序和 game.js 一致，先是日本妖怪
    'karakasa-kozo, an old oil-paper umbrella yokai standing closed on a single human leg with a wooden geta sandal, one huge eye, long red tongue, two thin arms',
    'chochin-obake, a glowing old paper lantern yokai whose torn side is a wide mouth with a long tongue, two big eyes, small blue spirit flames around it',
    'bake-danuki, a chubby Japanese raccoon dog yokai with a green leaf on its head, round pale belly, holding a white sake bottle',
    'kamaitachi, a fierce weasel yokai riding a whirlwind, both forelegs are curved sickle blades, red scarf, sharp red eyes',
    'kappa, a green river yokai with a turtle shell, yellow beak, water-filled dish on top of its head ringed with dark hair, holding a cucumber',
    'dorotabo, a one-eyed mud man yokai rising from a rice paddy, three-fingered hands raised, dripping mud, rice seedlings around it',
    'azukiarai, a small bald old man yokai with bulging eyes and a toothy grin, blue kimono, washing red azuki beans in a bamboo basket',
    'ushi-oni, a huge yokai with a horned ox demon head and the body and legs of a giant spider, golden nose ring, glowing orange eyes',
    'hitotsume-kozo, a cute one-eyed child monk yokai with a straw kasa hat and blue robe, sticking out his tongue, carrying a block of tofu on a tray',
    'nurikabe, a big plaster wall yokai with sleepy eyes, short legs and arms, moss and cracks, a paper talisman on its forehead',
    'rokurokubi, a graceful woman yokai in a rose floral kimono with an extremely long curving neck, black hair bun with golden hairpin',
    'wanyudo, a burning wooden ox-cart wheel yokai with the angry bearded face of a monk in the hub, flames all around the rim',
    'yuki-warashi, a cheerful snow child yokai wearing a straw raincoat and straw hood topped with snow, red scarf, pale blue skin',
    'yuki-nyudo, a giant one-eyed one-legged snow yokai covered in pale blue fur with a white beard',
    'inugami, a spectral white dog spirit with red face markings, golden eyes, sacred straw rope with white paper streamers around its neck, blue spirit flames',
    'yuki-onna, an elegant pale snow woman yokai with long dark blue hair, icy white and blue kimono, snowflakes swirling, ice crystal in her hand',
    'ungaikyo, an ancient round bronze mirror yokai with a sly face and long tongue inside the glass, resting on lilac clouds',
    'tesso, a grey rat monk yokai with iron front teeth, orange and purple Buddhist robe, prayer beads, holding a chewed scroll',
    'hannya, a female demon with a pale horned mask-like face, golden eyes, fanged red mouth, long black hair, dark crimson kimono, violet spirit flames',
    'gashadokuro, a gigantic skeleton yokai looming with huge skull, ribcage and bony hands, violet glowing eye sockets, not gory',
    'nekomata, a purple cat yokai sitting upright with two tails tipped with blue spirit flames, golden slit eyes, red collar with a golden bell',
    'ao-andon, a pale woman yokai with small horns and long black hair in a white kimono beside a glowing blue paper lantern',
    'jorogumo, a beautiful long-haired woman yokai in a magenta kimono whose lower body is a black and yellow spider, golden hairpins, spider silk',
    'nue, a chimera yokai with a red monkey face, tiger-striped body and limbs, a living green snake as its tail, standing on a dark thundercloud with lightning',
    'sazae-oni, a giant spiral turban sea snail yokai with angry eyes peering out of the shell opening and two clawed arms',
    'ningyo, a Japanese mermaid yokai with long teal hair, fin ears, modest white and red kimono top, shimmering turquoise fish tail, holding a pearl',
    'bake-kujira, a ghostly skeleton whale yokai with cyan glowing eye and pale bones, surrounded by faint cyan spirit light, not gory',
    'umibozu, a colossal smooth dark blue round-headed sea giant yokai rising from waves with big round pale yellow eyes, a tiny sailing boat beside it',
    'ao-oni, a muscular blue Japanese ogre with a single horn, pale wild hair, tiger-skin loincloth, holding a spiked iron kanabo club',
    'aka-oni, a muscular red Japanese ogre with two horns, black wild hair, tiger-skin loincloth, arms folded, small flames at his feet',
    'kasha, a blazing orange cat demon yokai with green slit eyes, flames along its back, front paws on two burning cart wheels',
    'shuten-doji, the king of oni, handsome red-skinned ogre lord with three horns, long crimson hair, dark robe with golden shoulder armour, sake gourd and red sake cup',
    'karasu-tengu, a crow-headed tengu warrior with black wings, yellow beak, small black tokin cap, cream robe with purple sash, holding a ringed shakujo staff',
    'dai-tengu, a majestic great tengu with red face and very long nose, white hair and beard, brown feathered wings, white mountain-ascetic robe, holding a green feather fan',
    'kyubi no kitsune, a regal golden nine-tailed fox yokai with all nine tails fanned out behind it, red forehead mark, red ear tips, jade magatama necklace',
    'yamata no orochi, a colossal green eight-headed eight-tailed serpent dragon, one large central head and seven smaller heads on long necks, red eyes, golden crest',
    // 西方奇幻
    'goblin, a small green-skinned goblin thief with huge pointed ears, leather tunic, short sword and a sack of coins',
    'mimic, a wooden treasure chest monster with angry eyes on the lid, rows of sharp teeth and a long red tongue, gold coins around it',
    'treant, an old walking tree with a sleepy face in its trunk, mossy moustache, leafy crown with red apples, branch arms',
    'werewolf, a grey muscular werewolf with golden eyes, long claws and torn blue trousers',
    'bridge troll, a big teal-skinned troll with a huge nose, two lower tusks, dark tuft of hair, holding a spiked wooden club',
    'stone golem, a giant made of mossy boulders with a glowing cyan crystal in its chest and glowing eyes',
    'cyclops, a giant with one large blue eye and a single horn, simple hide tunic, holding a boulder',
    'minotaur, a muscular bull-headed giant with golden nose ring, golden bracers and a huge double-bladed axe',
    'haunted armour, an empty suit of knight armour with glowing teal eyes inside the helmet, red plume, sword and red shield',
    'gargoyle, a grey stone gargoyle with bat wings and horns crouching on a pedestal, glowing orange eyes',
    'witch, a sly green-skinned witch with a big purple hat, orange hair, purple robe, magic broom and a bubbling green cauldron',
    'vampire count, an elegant pale vampire nobleman with slicked black hair, high red collar, black cape and a glass of tomato juice',
    'harpy, a woman with golden brown bird wings and talons, dark purple hair, teal feather collar, modest',
    'skeleton pirate, a skeleton pirate captain with tricorn hat, eye patch, blue coat, hook hand, wooden leg and cutlass, not gory',
    'medusa, a gorgon with living green snakes for hair, pale green skin, white Greek dress with golden belt and a green snake tail',
    'kraken, a colossal pink-red octopus-like sea monster with huge yellow eyes and curling tentacles rising from waves beside a tiny ship',
    'griffin, a proud griffin with white eagle head and wings, golden lion body and golden talons',
    'cerberus, a dark three-headed guard dog with glowing eyes, spiked red collar and small flames at its feet',
    'phoenix, a radiant orange and gold firebird with wings spread, flame crest and peacock-like tail feathers',
    'ancient red dragon, a mighty red dragon with ivory horns, golden belly scales, wide wings and fire in its mouth',
    // 未來都市
    'scout drone, a round blue flying surveillance drone with one glowing red lens, two propellers and a scanning light beam',
    'rogue vending machine, a red vending machine robot with angry pixel eyes on its screen, metal claw arms and teeth in its slot',
    'robot rat, a chrome robot rat with glowing yellow eyes, pink ring-light ears and a charging cable tail',
    'steel police dog, a blue armoured robot police dog with pointed ears, glowing red eyes, siren lights and a star badge',
    'welding robot arm, an orange industrial robot arm with one glowing red eye and a sparking welding tip',
    'compactor truck, a green recycling truck monster with a giant toothed crusher mouth and headlight eyes',
    'battery bug, a six-legged robot beetle whose body is a glowing green battery, big green eyes, sparking antennae',
    'giant claw mech, a massive yellow demolition mech on tank tracks with two huge steel pincers and exhaust pipes',
    'computer virus cube, a purple glitching cube monster with a pixel face and flying pink and cyan pixels',
    'hologram singer, a translucent virtual pop idol with long pink twin tails, headphones and microphone, cyan holographic light, modest stage dress',
    'firewall guard, a walking orange brick wall robot on fire with glowing yellow eyes and a padlock shield',
    'mainframe eye, a giant mechanical red eyeball in a dark blue armoured ring with server racks and cables',
    'cyber ninja, a dark armoured ninja with glowing cyan lines, red scarf and headband, glowing energy katana and a throwing star',
    'light-wheel rider, a rider in black suit and pink helmet on a glowing pink futuristic motorcycle',
    'nanobot swarm, thousands of tiny green beetle-like nanobots forming a big grinning face with glowing red eyes',
    'laser hawk, a silver mechanical hawk with blue crest, wide metal wings with laser emitters and glowing red eyes',
    'android guard, a white humanoid robot guard with a dark visor, blue lights and a glowing energy baton',
    'anti-gravity orb, a purple floating energy sphere with a mischievous face, a golden orbital ring and floating debris',
    'mechanical spider, a red eight-legged robot spider with steel legs and several glowing orange eyes',
    'Core Zero, a colossal teal cybernetic dragon, the city\'s artificial intelligence, with glowing magenta eyes and a magenta reactor in its chest'];
  const BG = ['misty Japanese bamboo forest at dusk with a large pale moon', 'quiet Japanese pond with lily pads, a weeping willow and a red torii gate, misty hills', 'old stone path lined with red torii gates and lanterns at purple sunset', 'snowy Japanese village below Mount Fuji with pine trees', 'abandoned Japanese temple with a pagoda and stone lanterns under a violet night sky, blue spirit flames', 'Heian-era Japanese city rooftops with rows of glowing lanterns under a huge full moon', 'underwater Japanese dragon palace with teal roofs, red pillars, corals and light rays', 'Japanese hell landscape with needle mountains, rivers of lava and a dark red torii', 'heavenly realm above the clouds with a great red torii, golden sun rays and floating pagodas',
    'enchanted European forest at dusk with tall pines, red mushrooms and fireflies', 'ancient stone labyrinth with a Greek temple gate under a bright sky', 'gothic castle on a hill under a huge moon with bats and gravestones', 'sunny bay with a shipwreck on the beach, rocky cliffs and a lighthouse', 'volcanic mountain peaks at sunset with piles of dragon gold', 'neon-lit alley in a futuristic city at night with glowing signs and wet ground', 'abandoned robot factory with chimneys, a crane and a conveyor belt at sunset', 'futuristic data center with rows of glowing servers and a holographic globe', 'orbital sky station above the clouds with a glass city, a sky train and a ringed planet', 'towering futuristic skyscraper core with a glowing magenta reactor, violet sky and flying cars'];
  const PET = { mouse: 'tiny brown mouse lifting a dumbbell', cat: 'orange cat with a kettlebell', snake: 'friendly green snake coiled like a battle rope', panda: 'calm panda in a yoga pose with bamboo' };
  // 主角 6 種造型：0 便服，1–5 對應最高的裝備階級
  const LOOK = ['teal training shirt, dark training trousers and hand wraps, no armour', 'simple grey iron gloves, belt and boots with a short grey cape', 'well-made green armour pieces, gloves, boots and a green cape', 'fine blue armour with a horned helmet and blue cape', 'epic purple armour with a horned helmet, glowing gems and purple cape', 'legendary golden armour with a horned helmet, radiant gems and golden cape'];
  const LIST = [...MON.map((_, i) => 'yo-' + i), ...BG.map((_, i) => 'jp-' + i), ...Object.keys(PET).map(k => 'pet-' + k), ...LOOK.map((_, i) => 'hero-' + i)];
  function prompt(slot, st, who = '') {
    const [t, k] = slot.split('-');
    if (t === 'hero') return `The player's hero in a mobile fitness RPG. ${who ? `Appearance requested by the user (may be in Chinese): ${who}` : 'Appearance: an athletic young adventurer with short dark hair and a red headband'}. Outfit: ${LOOK[k]}. Single character, full body, centered, confident battle-ready stance, facing slightly right, friendly for all ages, transparent background, no text, no frame, no ground. Style: ${st}.`;
    if (t === 'jp') return `${BG[k]}. Wide empty battle background for a mobile game, ground plane in the lower third, no characters, no text. Style: ${st}.`;
    return `${t === 'yo' ? `Game enemy, ${k < 36 ? 'a yokai from Japanese folklore' : k < 56 ? 'a creature from western fantasy and myth' : 'a rogue machine from a futuristic neon city'}: ` + MON[k] : 'Small companion pet: ' + PET[k]}. Single character, full body, centered, facing slightly left, friendly for all ages, transparent background, no text, no frame, no ground. Style: ${st}.`;
  }
  // ---- 圖片存放（IndexedDB） ----
  const urls = {}, blobs = {}; let dbp;
  const db = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('gymquest-art', 1); r.onupgradeneeded = () => r.result.createObjectStore('img'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
  const run = (mode, f) => db().then(d => new Promise((ok, no) => { const t = d.transaction('img', mode), r = f(t.objectStore('img')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); }));
  const setUrl = (k, b) => { if (urls[k]) URL.revokeObjectURL(urls[k]); urls[k] = URL.createObjectURL(b); };
  // 存放的格子：正式圖用格子名稱，草稿是「new:格子」，試畫是 sample
  const known = k => k === 'sample' || LIST.includes(k.replace(/^new:/, ''));
  let old = []; // 1.5 以前的 AI 圖畫的是舊怪物，不再顯示，由使用者決定要不要刪
  async function load() { try { const ks = await run('readonly', s => s.getAllKeys()), vs = await run('readonly', s => s.getAll()); old = ks.filter(k => /^(new:)?(mon|bg)-\d+$/.test(k)); ks.forEach((k, i) => { if (typeof k === 'string' && known(k) && vs[i] instanceof Blob) { setUrl(k, vs[i]); blobs[k] = vs[i]; } }); } catch (e) { } return Object.keys(urls).length; }
  // 每張圖記住是用哪個畫風畫的，才知道還缺哪些、可以從哪裡接著畫
  let meta = {}; try { meta = JSON.parse(localStorage.getItem(MKEY)) || {}; } catch (e) { }
  const saveMeta = () => { try { localStorage.setItem(MKEY, JSON.stringify(meta)); } catch (e) { } };
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const styleId = (k, st) => hash(st.brief + (k.startsWith('hero') ? '|' + (st.who || '') : ''));
  const done = (k, st) => ['new:' + k, k].some(q => urls[q] && meta[q] === styleId(k, st));
  const undo = ks => { ks.forEach(k => { for (const q of [k, 'new:' + k]) if (urls[q]) meta[q] = '-'; }); saveMeta(); }; // 記成「-」而不是刪掉，重開 App 才不會被當成畫好了
  function adopt(st) { let n = 0; for (const q in urls) if (q !== 'sample' && !(q in meta)) { meta[q] = styleId(q.replace(/^new:/, ''), st); n++; } if (n) saveMeta(); } // 1.6 以前畫好的圖沒有記錄，當成目前的畫風
  async function put(k, b, id) { setUrl(k, b); blobs[k] = b; if (id !== undefined) { meta[k] = id; saveMeta(); } try { await run('readwrite', s => s.put(b, k)); } catch (e) { throw err('圖片存不進手機，可能是空間不足', 1); } }
  async function del(ks) { ks.forEach(k => { if (urls[k]) URL.revokeObjectURL(urls[k]); delete urls[k]; delete blobs[k]; delete meta[k]; }); saveMeta(); try { await run('readwrite', s => { ks.forEach(k => s.delete(k)); }); } catch (e) { } }
  const drafts = () => LIST.filter(k => urls['new:' + k]), count = () => LIST.filter(k => urls[k]).length;
  const dropOld = () => { const ks = old; old = []; return del(ks); };
  const clear = all => del([...Object.keys(urls).filter(k => all || LIST.includes(k)), ...(all ? old.splice(0) : [])]);
  async function apply(ks) { for (const k of ks) { const b = blobs['new:' + k]; if (b) { await put(k, b, meta['new:' + k] || ''); await del(['new:' + k]); } } }
  // ---- 呼叫 API ----
  function findImage(o) { // 回應格式可能微調，逐層找 type=image 的資料
    if (!o || typeof o !== 'object') return null;
    if (typeof o.data === 'string' && o.data.length > 100 && (o.type === 'image' || /^image\//.test(o.mime_type || ''))) return { data: o.data, mime: /^image\/(png|jpeg|webp)$/.test(o.mime_type || '') ? o.mime_type : 'image/png' };
    for (const k in o) { const r = findImage(o[k]); if (r) return r; } return null;
  }
  async function shrink(blob, w, h, trim) { // 縮小後再存，避免塞滿手機；角色圖順便裁掉透明邊，大小才會一致
    const u = URL.createObjectURL(blob); try {
      const im = new Image(); im.src = u; await im.decode(); const mk = (a, b) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(a)), height: Math.max(1, Math.round(b)) }), W = im.naturalWidth, H = im.naturalHeight; let x = 0, y = 0, cw = W, ch = H;
      if (trim) { const s = Math.min(1, 256 / Math.max(W, H)), t = mk(W * s, H * s), g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, t.width, t.height); const d = g.getImageData(0, 0, t.width, t.height).data; let l = t.width, r = -1, a = t.height, b = -1; for (let q = 0, i = 3; i < d.length; i += 4, q++) if (d[i] > 24) { const px = q % t.width, py = q / t.width | 0; if (px < l) l = px; if (px > r) r = px; if (py < a) a = py; if (py > b) b = py; }
        if (r - l > 8 && b - a > 8) { x = Math.max(0, (l - 2) / s); y = Math.max(0, (a - 2) / s); cw = Math.min(W - x, (r - l + 5) / s); ch = Math.min(H - y, (b - a + 5) / s); } }
      const k = Math.min(1, w / cw, h / ch), c = mk(cw * k, ch * k); c.getContext('2d').drawImage(im, x, y, cw, ch, 0, 0, c.width, c.height); return await new Promise(r => c.toBlob(b => r(b || blob), 'image/webp', .88)); } finally { URL.revokeObjectURL(u); }
  }
  // stop=整批都不用再試；wait=可以自動重試，數字是每次等幾秒
  const err = (t, stop, wait) => Object.assign(new Error(t), { stop, wait });
  async function steady(f, signal, note) { // 遇到限速、忙碌或斷線就等一下再繼續
    for (let n = 0; ;) try { return await f(); } catch (e) {
      if (signal.aborted || !e.wait || n >= e.wait.length) throw e;
      for (let s = e.wait[n++]; s > 0 || document.hidden; s--) { if (signal.aborted) throw err('已停止', 1); note(`${e.message}，${Math.max(1, s)} 秒後自動繼續`); await new Promise(r => setTimeout(r, AIArt.tick)); }
      if (signal.aborted) throw err('已停止', 1); note('');
    }
  }
  const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(b); });
  const imgPart = async b => ({ type: 'image', mime_type: b.type || 'image/webp', data: await b64(b) });
  async function call(body, signal, pic) {
    const key = getKey(); if (!key) throw err('請先貼上金鑰', 1);
    const ctl = new AbortController(), off = () => ctl.abort(), tm = setTimeout(off, 3e5); if (signal) { if (signal.aborted) off(); signal.addEventListener('abort', off); }
    let r, j; try { r = await fetch(URL_, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body) }); j = await r.json().catch(e => { if (r.ok) throw e; return null; }); }
    catch (e) { throw signal && signal.aborted ? err('已停止', 1) : err(ctl.signal.aborted ? 'Google 太久沒回應' : '連不上 Google，請確認網路', 1, [3, 8, 20]); }
    finally { clearTimeout(tm); if (signal) signal.removeEventListener('abort', off); }
    if (!r.ok) {
      const x = (j && (j.error || (j[0] && j[0].error))) || {}, m = String(x.message || ''), code = String(x.code || ''), s = r.status;
      if (/api key/i.test(m) || s === 401 || s === 403) throw err('金鑰無效或沒有權限', 1);
      if (s === 402 || /prepay|credit/i.test(m)) throw err('Google 帳戶的預付餘額用完了，請到 Google AI Studio 加值', 1);
      if (s === 429 && (code === 'quota_exceeded' || /per ?day|daily/i.test(m))) throw err('Google 今天的額度用完了，台灣時間下午 3–4 點重置', 1);
      if (s === 429) throw err(pic ? 'Google 說畫太快了，或額度不足' : 'Google 說太快了，或額度不足', 1, [10, 20, 40, 60]);
      if (s === 408 || s >= 500) throw err('Google 暫時忙不過來', 1, [5, 10, 20, 40]);
      throw err(`Google 沒接受這個要求（${s}）：${m.slice(0, 120)}`, !pic); // 單張被拒絕時，整批照樣往下畫
    }
    return j;
  }
  // 畫一張。ref＝沿用這張圖的畫風；edit＋img＝照文字修改這張圖
  // hero＝主角的另一種造型，用來保持同一張臉
  async function draw(slot, brief, { ref, img, edit, who, hero, signal } = {}) {
    const bg = slot.startsWith('jp'), input = [];
    const fmt = bg ? { type: 'image', mime_type: 'image/jpeg', aspect_ratio: '16:9', image_size: '1K' } : { type: 'image', mime_type: 'image/png', background: 'transparent', aspect_ratio: '1:1', image_size: '1K' };
    if (img && edit) input.push({ type: 'text', text: `Edit the attached image as requested. Keep the same subject, pose and framing unless asked otherwise. ${bg ? 'No characters, no text.' : 'Keep the background transparent, no text.'} Overall style: ${brief}. Request (may be in Chinese): ${edit}` }, await imgPart(img));
    else {
      input.push({ type: 'text', text: prompt(slot, brief, who) + (ref ? ' The first attached image is only a style reference: match its line quality, colouring, shading and level of detail, but do not copy its subject.' : '') + (hero ? ' The last attached image is this same hero in another outfit: keep the same face, hair and body, change only the outfit.' : '') });
      if (ref) input.push(await imgPart(ref)); if (hero) input.push(await imgPart(hero));
    }
    const im = findImage(await call({ model: MODEL, input, response_format: fmt }, signal, 1)); if (!im) throw err('Google 沒有畫出這張', 0, [2]);
    const bin = atob(im.data), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return shrink(new Blob([a], { type: im.mime }), bg ? 960 : 420, bg ? 540 : 420, !bg);
  }
  // ---- 和 AI 討論畫風：只回文字，不畫圖 ----
  const SCHEMA = { type: 'object', properties: { reply: { type: 'string' }, name: { type: 'string' }, points: { type: 'array', items: { type: 'string' } }, brief: { type: 'string' }, ask: { type: 'array', items: { type: 'string' } } }, required: ['reply', 'name', 'points', 'brief', 'ask'] };
  const RULE = `You are an art director helping the owner of a mobile fitness RPG decide the art style for the hero, monsters, pets and battle backgrounds. The game has three worlds that share one art style: 36 yokai from Japanese folklore in Japanese landscapes, 20 western fantasy creatures (goblin, werewolf, griffin, dragon) in castles and forests, and 20 rogue machines in a futuristic neon city. You only discuss; you never draw. Read the conversation and update the style.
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
  const blank = () => ({ name: '', brief: '', points: [], ask: [], msgs: [], tried: '', slot: '', who: '' });
  function getStyle() { try { const o = JSON.parse(localStorage.getItem(SKEY)) || {}; return { name: cut(o.name, 12), brief: cut(o.brief, 900), points: list(o.points, 5, 24), ask: list(o.ask, 3, 30), tried: cut(o.tried, 900), slot: LIST.includes(o.slot) ? o.slot : '', who: cut(o.who, 120), msgs: arr(o.msgs).filter(m => m && typeof m.t === 'string').map(m => ({ me: m.me ? 1 : 0, t: m.t.slice(0, 400) })).slice(-30) }; } catch (e) { return blank(); } }
  const setStyle = s => { try { s ? localStorage.setItem(SKEY, JSON.stringify({ ...s, msgs: s.msgs.slice(-30) })) : localStorage.removeItem(SKEY); } catch (e) { } };
  const getKey = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  const setKey = k => { try { k ? localStorage.setItem(KEY, k) : localStorage.removeItem(KEY); } catch (e) { } };
  window.AIArt = { STYLES, LIST, PRICE, prompt, url: k => urls[k], blob: k => blobs[k], count, drafts, old: () => old.length, dropOld, tick: 1000, steady, styleId, done, undo, adopt, load, put, del, clear, apply, draw, talk, blank, getStyle, setStyle, getKey, setKey };
})();
