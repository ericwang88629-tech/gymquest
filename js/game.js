/* 遊戲引擎。原則：
   - 只獎勵「有練、有恢復」，不獎勵重量；每日獎勵有上限。
   - 強化 100% 成功，沒有抽獎、沒有付費、沒有懲罰式登入。
   - 連續紀錄以「週」計，休息日不會斷。 */
(function () {
  const CAP = { sets: 20, cardio: 45 };
  const RAR = [tr('普通'), tr('精良'), tr('稀有'), tr('史詩'), tr('傳說')];
  const GEAR = {
    glove: { n: tr('拳套'), stat: 'atk', per: .03, d: tr('攻擊力') }, helm: { n: tr('頭盔'), stat: 'crit', per: .02, d: tr('爆擊傷害') },
    cape: { n: tr('披風'), stat: 'gold', per: .02, d: tr('金幣獲得') }, belt: { n: tr('腰帶'), stat: 'skill', per: .025, d: tr('技能傷害') },
    boots: { n: tr('戰靴'), stat: 'weak', per: .025, d: tr('弱點傷害') }, charm: { n: tr('護符'), stat: 'xp', per: .01, d: tr('經驗獲得') }
  };
  const GEMS = {
    push: { n: tr('紅晶'), stat: 'atk', per: .04, d: tr('攻擊力') }, pull: { n: tr('藍晶'), stat: 'crit', per: .05, d: tr('爆擊傷害') },
    leg: { n: tr('黃晶'), stat: 'skill', per: .05, d: tr('技能傷害') }, core: { n: tr('綠晶'), stat: 'weak', per: .05, d: tr('弱點傷害') }
  };
  const TAL = {
    fist: { b: tr('力量'), n: tr('鐵拳'), stat: 'atk', per: .03, d: tr('攻擊力 +3%') }, eye: { b: tr('力量'), n: tr('弱點洞察'), stat: 'weak', per: .05, d: tr('弱點傷害 +5%') }, burst: { b: tr('力量'), n: tr('必殺直覺'), stat: 'skill', per: .05, d: tr('技能傷害 +5%') },
    bank: { b: tr('紀律'), n: tr('理財'), stat: 'gold', per: .04, d: tr('金幣 +4%') }, learn: { b: tr('紀律'), n: tr('筆記狂'), stat: 'xp', per: .02, d: tr('經驗 +2%') }, chest: { b: tr('紀律'), n: tr('週寶箱專家'), stat: 'chest', per: .1, d: tr('週寶箱內容 +10%') },
    rest: { b: tr('恢復'), n: tr('休息達人'), stat: 'rest', per: .4, d: tr('恢復打卡的鬥氣，每 5 級 +2') }, bond: { b: tr('恢復'), n: tr('夥伴默契'), stat: 'bond', per: .1, d: tr('夥伴效果 +10%') }, calm: { b: tr('恢復'), n: tr('沉著'), stat: 'zone', per: .05, d: tr('爆擊區間 +5%') }
  };
  const PETS = {
    mouse: { n: tr('啞鈴鼠'), stat: 'atk', per: .02, d: tr('攻擊力'), how: tr('完成第 1 份課表'), ok: s => cnt(s).sess >= 1 },
    cat: { n: tr('壺鈴貓'), stat: 'gold', per: .03, d: tr('金幣獲得'), how: tr('完成 6 份課表'), ok: s => cnt(s).sess >= 6 },
    snake: { n: tr('戰繩蛇'), stat: 'crit', per: .04, d: tr('爆擊傷害'), how: tr('有氧累積 180 分鐘'), ok: s => cnt(s).cardio >= 180 },
    panda: { n: tr('瑜伽熊貓'), stat: 'zone', per: .03, d: tr('爆擊區間'), how: tr('恢復打卡 8 次'), ok: s => cnt(s).rest >= 8 }
  };
  const SKILLS = {
    hit: { n: tr('直拳'), c: 1, m: 1, lv: 1, d: tr('基本攻擊') }, smash: { n: tr('重擊'), c: 3, m: 3.5, lv: 3, d: tr('比三次直拳更痛'), skill: 1 },
    pierce: { n: tr('破甲'), c: 2, m: 1.7, lv: 5, d: tr('打碎護盾'), skill: 1, brk: 1 }, rush: { n: tr('全力連打'), c: 5, m: 6.4, lv: 8, d: tr('最高單次傷害'), skill: 1 }
  };
  const REG = [tr('霧隱竹林'), tr('河童沼澤'), tr('百鬼古道'), tr('雪女冰原'), tr('荒廢古寺'), tr('夜行之都'), tr('深海龍宮'), tr('地獄火山'), tr('高天原'),
    tr('低語森林'), tr('巨石迷宮'), tr('幽暗古堡'), tr('沉船海灣'), tr('巨龍山脈'), tr('霓虹後巷'), tr('廢棄工廠'), tr('資料中心'), tr('天空軌道站'), tr('核心高塔')];
  // 名稱、弱點部位、傳說、主色。順序和 yokai.js、worlds.js 的圖、ai.js 的英文描述一致；每 4 隻的最後一隻是首領
  const MON = [
    [tr('唐傘小僧'), 'leg', tr('放了一百年的舊油紙傘變成的妖怪。一隻眼、一條腿，最愛突然跳出來吐舌頭嚇人。'), '#B5483A'],
    [tr('提燈鬼'), 'pull', tr('破掉的紙燈籠成了精，裂口就是嘴巴。夜裡會忽明忽暗，等人靠近。'), '#E0803A'],
    [tr('化狸'), 'push', tr('頭上放片葉子就能變身的狸貓。愛喝酒、愛惡作劇，拍肚皮當鼓打。'), '#9A6B43'],
    [tr('鎌鼬'), 'leg', tr('乘著旋風的鼬鼠，前腳是鐮刀。人只覺得一陣風，低頭才發現衣服被劃開。'), '#8C9BB0'],
    [tr('河童'), 'core', tr('住在水邊，頭頂的盤子裝著力量之水，水灑了就沒力。喜歡小黃瓜和相撲。'), '#5FA86B'],
    [tr('泥田坊'), 'push', tr('被荒廢的水田生出來的獨眼泥人，半夜舉手大喊「把田還來」。'), '#8A6E4E'],
    [tr('小豆洗'), 'pull', tr('躲在溪邊洗紅豆的小老頭，只聽得到沙沙聲，走近就不見了。'), '#D9AE86'],
    [tr('牛鬼'), 'push', tr('牛頭加上蜘蛛身體，守在水邊的大妖怪。力氣大又記仇，正面硬拼要小心。'), '#6A568F'],
    [tr('一目小僧'), 'pull', tr('只有一隻大眼睛的小和尚，端著豆腐在路上走，看到人就吐舌頭。'), '#EBC39C'],
    [tr('塗壁'), 'leg', tr('走夜路時忽然擋在前面的隱形牆。往上打沒用，敲它的腳就會消失。'), '#A6A795'],
    [tr('轆轤首'), 'core', tr('白天和常人一樣，睡著後脖子會越伸越長，到處飄去偷喝燈油。'), '#C7486A'],
    [tr('輪入道'), 'pull', tr('燃燒的車輪中間嵌著一張大臉，沿著古道狂奔。門關好，別偷看。'), '#C9583A'],
    [tr('雪童子'), 'push', tr('下雪天才會出現的小孩，穿著稻草簑衣，雪停了就融化不見。'), '#CDE7F3'],
    [tr('雪入道'), 'core', tr('獨眼獨腳的雪地大個子，天亮後只留下一排大腳印。'), '#9CC3D9'],
    [tr('犬神'), 'leg', tr('忠心的白犬化成的靈，脖子綁著注連繩。忠誠，但也非常執著。'), '#E9EDF2'],
    [tr('雪女'), 'leg', tr('暴風雪裡的白衣女子，吐一口氣就能結冰。美麗，但別答應她任何約定。'), '#A9D6EE'],
    [tr('雲外鏡'), 'pull', tr('用了一百年的銅鏡成了精，照得出妖怪的真面目，還會對你吐舌頭。'), '#8FB8C9'],
    [tr('鐵鼠'), 'push', tr('怨念化成的老鼠和尚，牙齒硬得像鐵，專門啃光寺裡的經書。'), '#8A8C9A'],
    [tr('般若'), 'core', tr('嫉妒太深，臉變成了長角的鬼面。金色的眼睛裡其實藏著悲傷。'), '#E9DCC0'],
    [tr('餓者髑髏'), 'leg', tr('無數白骨聚成的巨大骷髏，半夜在寺外走動，會聽到咯咯的聲音。'), '#E4DDC8'],
    [tr('貓又'), 'push', tr('活太久的貓，尾巴分成兩條，會站起來跳舞，還會操縱鬼火。'), '#7B69C4'],
    [tr('青行燈'), 'pull', tr('說完第一百個鬼故事，燈一滅，她就提著青色的燈出現。'), '#5FB6E0'],
    [tr('絡新婦'), 'core', tr('活了四百年的蜘蛛化成美人，用琴聲引人靠近，再用絲線纏住。'), '#B5486E'],
    [tr('鵺'), 'leg', tr('猴臉、虎身、蛇尾，乘著黑雲停在皇宮屋頂，叫聲讓人做惡夢。'), '#C98545'],
    [tr('蠑螺鬼'), 'pull', tr('活了三十年的大蠑螺，月夜會浮上海面跳舞，還會長出手和眼睛。'), '#6FA08C'],
    [tr('人魚'), 'leg', tr('日本傳說中的人魚，據說吃了牠的肉會長生不老。心情不好時會掀起大浪。'), '#4FB5A8'],
    [tr('化鯨'), 'push', tr('只剩骨頭的巨鯨，雨夜游向岸邊，後面跟著一群沒見過的怪魚。'), '#DDE3E0'],
    [tr('海坊主'), 'core', tr('平靜的海面突然隆起的黑色巨人。遇到時別出聲，悄悄划開。'), '#35527F'],
    [tr('青鬼'), 'leg', tr('地獄的守門人，獨角、扛著狼牙棒。代表沒完沒了的怨氣。'), '#4C86C6'],
    [tr('赤鬼'), 'core', tr('地獄的大力士，雙角、雙手抱胸等你挑戰。代表停不下來的貪心。'), '#D2483A'],
    [tr('火車'), 'pull', tr('全身著火的貓妖，推著火輪車在暴風雨夜出沒。'), '#E8782E'],
    [tr('酒吞童子'), 'push', tr('大江山的鬼王，三支角、一頭紅髮，一次能喝乾整缸酒。'), '#D24A3E'],
    [tr('烏天狗'), 'core', tr('長著烏鴉嘴和黑翅膀的山中劍客，速度極快，會教有緣人武藝。'), '#46526B'],
    [tr('大天狗'), 'leg', tr('紅臉長鼻的山神，羽扇一揮就是狂風。看不慣自大的人。'), '#C8432F'],
    [tr('九尾狐'), 'push', tr('活了千年的狐狸，九條尾巴像火焰散開，聰明到能騙過國王。'), '#F0C46A'],
    [tr('八岐大蛇'), 'pull', tr('八個頭、八條尾巴的巨蛇，身體橫跨八座山谷。神話裡被灌醉後才被打倒。'), '#4E8C5A'],
    // 西方奇幻
    [tr('哥布林'), 'leg', tr('森林裡的綠皮小賊，專偷亮晶晶的東西。腿短跑不遠，卻總以為自己跑得掉。'), '#7FA84A'],
    [tr('寶箱怪'), 'pull', tr('假裝成寶箱等人來開。蓋子一掀開，迎接你的是一排牙齒。'), '#A8652F'],
    [tr('樹人'), 'core', tr('守護森林的老樹，走一步要想半天。只要不亂折樹枝，它就很和氣。'), '#7A5A38'],
    [tr('狼人'), 'leg', tr('滿月一出來就變身的獵人，跑得比風快。天亮後，他完全不記得昨晚的事。'), '#7C8798'],
    [tr('山怪'), 'push', tr('住在石橋下的大塊頭，要過橋的人都得先跟他比力氣。最怕太陽。'), '#6E9A8A'],
    [tr('石巨人'), 'pull', tr('用古老符文喚醒的石頭守衛。胸口的水晶不熄，它就不會停下來。'), '#9C9A8C'],
    [tr('獨眼巨人'), 'core', tr('只有一隻大眼睛的牧羊人，抬手就能丟出巨石，但距離感不太好。'), '#D9A06A'],
    [tr('米諾陶洛斯'), 'push', tr('牛頭人身的迷宮之主。來挑戰的人很多，走得出去的很少。'), '#9A5B3A'],
    [tr('幽靈盔甲'), 'push', tr('裡面沒有人，卻還在城堡裡巡邏。騎士離開了，誓言留了下來。'), '#8FA0B5'],
    [tr('石像鬼'), 'pull', tr('白天是屋頂上的雕像，太陽下山就張開翅膀。下雨天會兼差當排水口。'), '#8088A0'],
    [tr('女巫'), 'core', tr('騎著掃帚、養著一鍋綠色魔藥。她說那只是湯，但沒人敢喝。'), '#7A4FA0'],
    [tr('吸血鬼伯爵'), 'leg', tr('活了六百年的城堡主人，彬彬有禮，怕陽光也怕大蒜。別答應他的晚餐邀約。'), '#4A4058'],
    [tr('鷹身女妖'), 'pull', tr('有著鳥翅膀的海風精靈，尖叫聲比暴風還響，最愛搶水手的午餐。'), '#C98A4A'],
    [tr('骷髏海盜'), 'leg', tr('船沉了三百年，他還在找藏寶圖。其實地圖一直放在他的帽子裡。'), '#E8DFC8'],
    [tr('美杜莎'), 'core', tr('頭髮是一群蛇，和她對看會變成石頭。挑戰她，要看著盾牌上的倒影。'), '#6FAE6A'],
    [tr('克拉肯'), 'pull', tr('北方深海的巨大海怪，觸手比船桅還高。水手常把牠的背當成小島。'), '#B5486E'],
    [tr('獅鷲'), 'push', tr('鷹的頭和翅膀、獅子的身體，專門看守山裡的黃金。只服從勇敢的人。'), '#D9A441'],
    [tr('三頭犬'), 'leg', tr('看守冥界大門的狗，三個頭輪流睡覺。聽到音樂會一起打瞌睡。'), '#5A5468'],
    [tr('鳳凰'), 'core', tr('燒成灰也能重生的火鳥。每次倒下，都會變得更明亮。'), '#F07A2E'],
    [tr('遠古紅龍'), 'push', tr('睡在金山上的千年巨龍，一口氣就能融化城門。連巨人都不敢吵醒牠。'), '#C23A2E'],
    // 未來都市
    [tr('偵查無人機'), 'core', tr('整晚在巷子裡巡邏的飛行機器，看到人就開燈拍照，還會自己修圖。'), '#5B8DEF'],
    [tr('暴走販賣機'), 'push', tr('被駭客改過程式的販賣機。投錢不給飲料，還會追著人跑。'), '#E0483E'],
    [tr('機械鼠'), 'leg', tr('啃電線長大的機器老鼠，尾巴就是充電線。跑得快，電量也掉得快。'), '#8C98A8'],
    [tr('鋼鐵警犬'), 'leg', tr('失控的警用機器犬，鼻子能分辨一萬種氣味。最討厭有人在巷子裡亂跑。'), '#3F6FB5'],
    [tr('焊接機械臂'), 'push', tr('工廠關門十年了，它還在焊同一個零件。火花是它打招呼的方式。'), '#F0A52E'],
    [tr('壓縮回收車'), 'core', tr('什麼都吃的回收車，會把垃圾壓成整齊的方塊。拜託你別站在它前面。'), '#4FA36A'],
    [tr('電池蟲'), 'pull', tr('靠偷電過活的六腳蟲，吃飽會發綠光。千萬別用溼的手去碰。'), '#B6D336'],
    [tr('巨鉗機甲'), 'pull', tr('拆樓用的重型機器人，兩隻大鉗子能夾彎鋼梁。自從聽說要被退役，脾氣就很差。'), '#E8B52E'],
    [tr('病毒方塊'), 'core', tr('在網路裡不停複製的方塊。你刪掉一個，它就多出兩個。'), '#9B4DE0'],
    [tr('全像歌姬'), 'pull', tr('只存在光裡的虛擬歌手。演唱會結束了，她的歌還在循環播放。'), '#4FD8E8'],
    [tr('防火牆守衛'), 'push', tr('一面會走路、還著火的牆。沒有密碼就別想過去，猜錯三次會更生氣。'), '#F0653A'],
    [tr('主機之眼'), 'leg', tr('盯著整座城市的巨大眼睛，每個螢幕都是它的視線。它從來不眨眼。'), '#3A4A7A'],
    [tr('電光忍者'), 'leg', tr('穿著隱形裝甲的暗影刺客，光刀出鞘時才看得見他。動作快到留下殘影。'), '#454B70'],
    [tr('光輪騎士'), 'core', tr('在高架軌道上飆車的騎士，沒有人看過頭盔底下的臉，因為底下是空的。'), '#E0407A'],
    [tr('奈米蟲群'), 'push', tr('幾百萬隻小機器人聚成的怪物，打散了又會自己拼回來。'), '#58C9A0'],
    [tr('雷射獵鷹'), 'pull', tr('守護軌道站的機械猛禽，翅膀一張就遮住半個天空。眼睛鎖定你，就不會放開。'), '#C9D2DC'],
    [tr('仿生衛兵'), 'push', tr('和人類一模一樣的衛兵，只是不會累，也聽不懂笑話。'), '#DCE4EE'],
    [tr('反重力球'), 'pull', tr('飄在空中的能量球，靠近它的東西都會浮起來，連你的壺鈴也一樣。'), '#6A5AE0'],
    [tr('機械蜘蛛'), 'leg', tr('八隻鋼腳能爬上任何大樓，用雷射當蜘蛛絲。負責看守高塔的每一層。'), '#D0483A'],
    [tr('零號核心'), 'core', tr('管理未來都市的人工智慧，自己打造了一具龍的身體。它算過所有結果，唯獨沒算到你會變強。'), '#2FB8D0']];
  const STG = MON.length;
  // 三個世界：from 是第一隻在 MON 的位置，n 是隻數。日本打完一次就能躍遷，各世界的進度分開記
  const WORLDS = [{ n: tr('百鬼日本'), from: 0, len: 36, d: tr('妖怪和鬼神出沒的古老島國') }, { n: tr('西方奇幻'), from: 36, len: 20, d: tr('騎士、女巫和巨龍的傳說大陸') }, { n: tr('未來都市'), from: 56, len: 20, d: tr('霓虹燈下，機器人失控的城市') }];
  const worldOf = i => WORLDS.findIndex(w => i < w.from + w.len);
  const BOSS = []; for (let k = 3; k < 36; k += 4) WORLDS.forEach(w => { if (k < w.len) BOSS.push(w.from + k); }); // 團隊首領每週輪替，三個世界穿插
  const ACH = [
    ['first', tr('第一步'), tr('完成第一組'), s => cnt(s).sets >= 1, 30], ['s1', tr('開張大吉'), tr('完成第一份課表'), s => cnt(s).sess >= 1, 50], ['s10', tr('十次了'), tr('完成 10 份課表'), s => cnt(s).sess >= 10, 150], ['s30', tr('老朋友'), tr('完成 30 份課表'), s => cnt(s).sess >= 30, 400],
    ['set100', tr('百組俱樂部'), tr('累積 100 組'), s => cnt(s).sets >= 100, 120], ['set500', tr('五百組傳說'), tr('累積 500 組'), s => cnt(s).sets >= 500, 500], ['c300', tr('心肺引擎'), tr('有氧累積 300 分鐘'), s => cnt(s).cardio >= 300, 150], ['c1000', tr('長路行者'), tr('有氧累積 1000 分鐘'), s => cnt(s).cardio >= 1000, 400],
    ['r10', tr('會休息的人'), tr('恢復打卡 10 次'), s => cnt(s).rest >= 10, 150], ['w4', tr('一個月不間斷'), tr('連續達標 4 週'), s => s.game.best >= 4, 300], ['w8', tr('完成一輪'), tr('連續達標 8 週'), s => s.game.best >= 8, 600], ['mini', tr('總比沒練好'), tr('完成 1 次迷你訓練'), s => s.sessions.some(x => x.done && x.mini), 60],
    ['book', tr('圖鑑學者'), tr('練過 12 種動作'), s => cnt(s).kinds >= 12, 200], ['b1', tr('走出竹林'), tr('擊敗鎌鼬'), s => stageTotal(s) > 3, 100], ['b3', tr('百鬼夜行'), tr('擊敗輪入道'), s => stageTotal(s) > 11, 300], ['b5', tr('古寺鎮魂'), tr('擊敗餓者髑髏'), s => stageTotal(s) > 19, 800],
    ['b7', tr('深海歸來'), tr('擊敗海坊主'), s => stageTotal(s) > 27, 900], ['b9', tr('斬蛇英雄'), tr('擊敗八岐大蛇'), s => stageTotal(s) > 35, 1500], ['raid1', tr('並肩作戰'), tr('完成 1 次連線共鬥'), s => s.game.raids >= 1, 150], ['raid10', tr('最佳隊友'), tr('完成 10 次連線共鬥'), s => s.game.raids >= 10, 600],
    ['w1', tr('屠龍勇者'), tr('擊敗遠古紅龍'), s => s.game.clear[1] > 0, 2000], ['w2', tr('重新開機'), tr('擊敗零號核心'), s => s.game.clear[2] > 0, 2000], ['w3', tr('穿越三界'), tr('打完三個世界'), s => s.game.clear.every(n => n > 0), 3000]];
  const stageTotal = s => WORLDS.reduce((a, w, i) => a + s.game.clear[i] * w.len + s.game.at[i], 0); // 總共打倒幾隻，決定血量
  const canWarp = s => s.game.clear.some(n => n > 0), seen = (s, i) => { const w = worldOf(i), k = i - WORLDS[w].from; return s.game.clear[w] > 0 || ((w === 0 || canWarp(s)) && k <= s.game.at[w]); };
  function warp(s, w) { const g = s.game; if (!WORLDS[w] || !canWarp(s) || w === g.world) return false; g.world = w; g.hp = null; ensure(s); return true; }

  function cnt(s) {
    let sets = 0, sess = 0; const kinds = new Set();
    s.sessions.forEach(x => { sets += x.sets.length; if (x.done) sess++; x.sets.forEach(y => kinds.add(y.x)); });
    return { sets, sess, kinds: kinds.size, cardio: s.cardio.reduce((a, c) => a + c.min, 0), rest: s.rests.length };
  }
  const pad = n => String(n).padStart(2, '0');
  const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const addD = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return dkey(d); };
  const wkey = k => addD(k, -((parse(k).getDay() + 6) % 7)); // 該週週一
  const diff = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);

  const freshGame = () => ({ lv: 1, xp: 0, gold: 60, stone: 3, essence: 0, energy: 3, snack: 0, tp: 0, world: 0, at: [0, 0, 0], clear: [0, 0, 0], hp: null, shield: null,
    gear: Object.fromEntries(Object.keys(GEAR).map(k => [k, { lv: 0, rar: 0, gem: null }])), gems: { push: [0, 0, 0, 0, 0], pull: [0, 0, 0, 0, 0], leg: [0, 0, 0, 0, 0], core: [0, 0, 0, 0, 0] },
    tal: Object.fromEntries(Object.keys(TAL).map(k => [k, 0])), pets: {}, pet: null, ach: {}, streak: 0, best: 0, guard: 1, wk: null, wkDone: false, wkChest: false, daily: null, kills: 0, raids: 0, raidDay: null });

  const xpNeed = lv => 60 + lv * 25;
  function stats(s) {
    const g = s.game, o = { atk: 0, crit: 0, gold: 0, skill: 0, weak: 0, xp: 0, chest: 0, rest: 0, zone: 0, bond: 0 };
    for (const k in GEAR) { const e = g.gear[k]; o[GEAR[k].stat] += GEAR[k].per * e.lv * (1 + e.rar * .25); if (e.gem) o[GEMS[e.gem.t].stat] += GEMS[e.gem.t].per * e.gem.l; }
    for (const k in TAL) o[TAL[k].stat] += TAL[k].per * g.tal[k];
    if (g.pet && g.pets[g.pet]) { const p = PETS[g.pet]; o[p.stat] += p.per * g.pets[g.pet].lv * (1 + o.bond); }
    const min = Math.min(...Object.values(g.gear).map(e => e.lv)); // 全套共鳴
    o.set = min >= 15 ? 3 : min >= 10 ? 2 : min >= 5 ? 1 : 0; o.atk += o.set * .1;
    o.base = 20 + g.lv * 3; o.power = Math.round(o.base * (1 + o.atk) * (1 + (o.crit + o.skill + o.weak) / 4) * 10);
    return o;
  }
  function gain(s, r) { // 統一入帳，回傳實得與升級數
    const g = s.game, st = stats(s), got = {};
    if (r.xp) got.xp = Math.round(r.xp * (1 + st.xp)); if (r.gold) got.gold = Math.round(r.gold * (1 + st.gold));
    ['stone', 'essence', 'energy', 'snack'].forEach(k => { if (r[k]) got[k] = Math.round(r[k]); });
    g.xp += got.xp || 0; ['gold', 'stone', 'essence', 'energy', 'snack'].forEach(k => g[k] += got[k] || 0);
    if (r.gem) { g.gems[r.gem][0] += r.gemN || 1; got.gem = r.gem; got.gemN = r.gemN || 1; }
    got.up = 0; while (g.xp >= xpNeed(g.lv)) { g.xp -= xpNeed(g.lv); g.lv++; g.stone += 3; g.tp++; got.up++; }
    return got;
  }
  // ---- 訓練獎勵 ----
  const rewardedSets = (s, day) => s.sessions.filter(x => x.date === day).reduce((a, x) => a + x.sets.filter(y => y.rw).length, 0);
  function onSet(s, sess, set) {
    const first = s.sessions.find(x => x.date === sess.date && x.sets.length) || sess;
    if (first.id !== sess.id || rewardedSets(s, sess.date) >= CAP.sets) { set.rw = 0; return null; }
    set.rw = 1; return gain(s, { xp: 10, gold: 5, energy: 1 });
  }
  function onSession(s, sess) {
    const prior = s.sessions.some(x => x.date === sess.date && x.done && x.id !== sess.id);
    if (prior) return null;
    const by = {}; sess.sets.forEach(y => { const g = EX[y.x] && EX[y.x].g; if (g) by[g] = (by[g] || 0) + 1; });
    const out = [gain(s, sess.mini ? { xp: 25, gold: 15, stone: 1, energy: 2 } : { xp: 60, gold: 35, stone: 3, energy: 3 })];
    Object.keys(by).forEach(g => out.push(gain(s, { gem: g }))); // 練到哪裡就拿哪種晶石
    return out;
  }
  function onCardio(s, c) {
    const before = s.cardio.filter(x => x.date === c.date && x !== c).reduce((a, x) => a + x.min, 0);
    const m = Math.max(0, Math.min(CAP.cardio - before, c.min)); if (!m) return null;
    return gain(s, { xp: m * 1.5, gold: m * .8, energy: Math.floor(m / 5), snack: Math.max(1, Math.floor(m / 10)) });
  }
  function onRest(s) { const t = Math.floor(stats(s).rest + 1e-6); return gain(s, { xp: 20, gold: 15, energy: 2 + t, snack: 2 }); }

  // ---- 週目標與連續 ----
  const weekInfo = (s, wk) => {
    const inW = k => wkey(k) === wk, ss = s.sessions.filter(x => x.done && inW(x.date)), gs = new Set();
    s.sessions.filter(x => inW(x.date)).forEach(x => x.sets.forEach(y => EX[y.x] && gs.add(EX[y.x].g)));
    const dd = new Set(ss.map(x => x.date));
    if (s.gated) s.cardio.filter(x => inW(x.date) && x.min >= 10).forEach(x => dd.add(x.date)); // 還沒問過醫師時，輕鬆走路也算達標
    return { days: dd.size, cardio: s.cardio.filter(x => inW(x.date)).reduce((a, x) => a + x.min, 0), groups: ['push', 'pull', 'leg'].filter(g => gs.has(g)).length, rest: s.rests.filter(inW).length };
  };
  const weekGoal = s => Math.max(2, Math.min(5, +s.profile.days || 3));
  function tick(s, today) { // 跨週結算
    const g = s.game, wk = wkey(today), msg = [];
    if (!g.wk) { g.wk = wk; return msg; }
    if (wk < g.wk) return msg;
    let guard = 0;
    while (g.wk < wk && guard++ < 520) {
      if (!g.wkDone) {
        if (g.streak > 0 && g.guard > 0) { g.guard--; msg.push('guard'); }
        else if (g.streak > 0) { g.streak = Math.floor(g.streak / 2); msg.push('half'); }
      }
      g.wk = addD(g.wk, 7); g.wkDone = false; g.wkChest = false;
    }
    return msg;
  }
  function checkWeek(s) {
    const g = s.game; if (g.wkDone || weekInfo(s, g.wk).days < weekGoal(s)) return false;
    g.wkDone = true; g.streak++; g.best = Math.max(g.best, g.streak); if (g.streak % 4 === 0) g.guard = Math.min(2, g.guard + 1);
    return true;
  }
  function chestContent(s) { const k = (1 + stats(s).chest) * (1 + Math.min(8, s.game.streak) * .08); return { gold: Math.round(80 * k), stone: Math.round(5 * k), essence: 1, snack: Math.round(3 * k) }; }
  function openChest(s) { const g = s.game; if (!g.wkDone || g.wkChest) return null; const c = chestContent(s); g.wkChest = true; g.gold += c.gold; g.stone += c.stone; g.essence += c.essence; g.snack += c.snack; return c; }

  // ---- 每日任務 ----
  function daily(s, today) {
    const g = s.game; if (!g.daily || g.daily.d !== today) g.daily = { d: today, hit: 0, up: 0, read: 0, got: {} };
    const x = g.daily, moved = s.sessions.some(a => a.date === today && a.sets.length) || s.cardio.filter(c => c.date === today).reduce((a, c) => a + c.min, 0) >= 10 || s.rests.includes(today);
    const alt = [['up', tr('強化一件裝備或餵夥伴'), x.up > 0], ['read', tr('看一個動作圖解'), x.read > 0]][parse(today).getDate() % 2];
    return [['move', tr('動一動，或完成恢復打卡'), moved], ['hit', tr('用鬥氣攻擊 1 次'), x.hit > 0], alt].map(q => ({ id: q[0], n: q[1], ok: q[2], got: !!x.got[q[0]] }));
  }
  function claimDaily(s, today, id) { const q = daily(s, today).find(q => q.id === id); if (!q || !q.ok || q.got) return null; s.game.daily.got[id] = 1; return gain(s, { gold: 15, stone: 1, xp: 5 }); }

  // ---- 戰鬥 ----
  function monster(s) {
    const g = s.game, i = WORLDS[g.world].from + g.at[g.world], T = stageTotal(s), boss = i % 4 === 3, [n, weak, lore, color] = MON[i];
    const hp = Math.round((boss ? 1.6 : 1) * (190 + 150 * T + 24 * T * T));
    return { i, n, weak, lore, color, boss, hp, shield: boss ? Math.round(hp * .25) : 0, region: REG[Math.floor(i / 4)] };
  }
  function ensure(s) { const g = s.game; if (g.hp === null) { const m = monster(s); g.hp = m.hp; g.shield = m.shield; } }
  function element(s, today) { // 最近兩天練到的部位可打弱點
    const set = new Set(); s.sessions.filter(x => { const d = diff(x.date, today); return d >= 0 && d <= 2; }).forEach(x => x.sets.forEach(y => EX[y.x] && set.add(EX[y.x].g))); return set;
  }
  function attack(s, id, timing, today) { // timing 0..1，1 = 正中
    const g = s.game, k = SKILLS[id]; if (!k || g.lv < k.lv || g.energy < k.c) return null;
    ensure(s); const st = stats(s), m = monster(s), weak = element(s, today).has(m.weak), crit = timing >= 1;
    g.energy -= k.c; daily(s, today); g.daily.hit++;
    let dmg = st.base * k.m * (1 + st.atk) * (k.skill ? 1 + st.skill : 1) * (weak ? 1.3 * (1 + st.weak) : 1) * (crit ? 1.35 * (1 + st.crit) : 1);
    let broke = false;
    if (g.shield > 0) { if (k.brk) { g.shield = 0; broke = true; } else { const ab = Math.min(g.shield, dmg * .5); g.shield -= ab; dmg -= ab; if (g.shield < 1) { g.shield = 0; broke = true; } } }
    dmg = Math.round(dmg); g.hp = Math.max(0, g.hp - dmg);
    const res = { dmg, weak, crit, broke, dead: false };
    if (g.hp <= 0) {
      res.dead = true; res.mon = m; g.kills++;
      res.loot = gain(s, { gold: m.boss ? 90 : 35, stone: m.boss ? 5 : 2, essence: m.boss ? 3 : 0, snack: 1, xp: m.boss ? 40 : 15, gem: m.weak, gemN: m.boss ? 2 : 1 });
      const w = g.world; if (++g.at[w] >= WORLDS[w].len) { g.at[w] = 0; g.clear[w]++; res.clear = g.clear[w]; } g.hp = null; ensure(s);
    }
    return res;
  }
  // ---- 連線共鬥：獎勵每天一次，避免為了刷獎勵久坐 ----
  const raidPower = s => { const st = stats(s); return Math.round(st.base * (1 + st.atk) * 1.15); };
  function raidHit(s, id, crit) { const k = SKILLS[id], st = stats(s); return Math.round(st.base * k.m * (1 + st.atk) * (k.skill ? 1 + st.skill : 1) * (crit ? 1.35 * (1 + st.crit) : 1)); }
  function raidReward(s, today) { const g = s.game, first = g.raidDay !== today; g.raids++; g.raidDay = today; return Object.assign(gain(s, first ? { gold: 120, stone: 6, essence: 2, snack: 3, xp: 40 } : { gold: 10 }), { first }); }
  // ---- 強化 ----
  const MAXLV = 20, gearCap = e => 4 + e.rar * 4;           // 普通 +4 … 傳說 +20
  const upCost = e => ({ gold: 15 + e.lv * 24, stone: 1 + Math.floor(e.lv * .7) });
  const rarCost = e => ({ essence: [1, 3, 6, 10][e.rar], gold: [100, 400, 1000, 2200][e.rar] });
  function upgrade(s, k) { const g = s.game, e = g.gear[k], c = upCost(e); if (e.lv >= gearCap(e) || g.gold < c.gold || g.stone < c.stone) return false; g.gold -= c.gold; g.stone -= c.stone; e.lv++; mark(s); return true; }
  function promote(s, k) { const g = s.game, e = g.gear[k]; if (e.rar >= 4 || e.lv < gearCap(e)) return false; const c = rarCost(e); if (g.essence < c.essence || g.gold < c.gold) return false; g.essence -= c.essence; g.gold -= c.gold; e.rar++; mark(s); return true; }
  const FORGE = { gold: 500, stone: 20 };                 // 多餘材料換精華
  function forge(s) { const g = s.game; if (g.gold < FORGE.gold || g.stone < FORGE.stone) return false; g.gold -= FORGE.gold; g.stone -= FORGE.stone; g.essence++; mark(s); return true; }
  function socket(s, k, t, l) { const g = s.game, e = g.gear[k]; if (e.rar < 1 || !g.gems[t] || g.gems[t][l - 1] < 1) return false; if (e.gem) g.gems[e.gem.t][e.gem.l - 1]++; g.gems[t][l - 1]--; e.gem = { t, l }; mark(s); return true; }
  function unsocket(s, k) { const g = s.game, e = g.gear[k]; if (!e.gem) return false; g.gems[e.gem.t][e.gem.l - 1]++; e.gem = null; return true; }
  function merge(s, t, l) { const a = s.game.gems[t]; if (l >= 5 || a[l - 1] < 3) return false; a[l - 1] -= 3; a[l]++; mark(s); return true; }
  function talent(s, k) { const g = s.game; if (!TAL[k] || g.tp < 1 || g.tal[k] >= 5) return false; g.tp--; g.tal[k]++; mark(s); return true; }
  function resetTal(s) { const g = s.game; for (const k in g.tal) { g.tp += g.tal[k]; g.tal[k] = 0; } }
  const petCost = lv => 2 + lv;
  function feed(s, k) { const g = s.game, p = g.pets[k]; if (!p || p.lv >= 10 || g.snack < petCost(p.lv)) return false; g.snack -= petCost(p.lv); p.lv++; mark(s); return true; }
  function mark(s) { if (s.game.daily) s.game.daily.up++; }
  function unlocks(s) { const g = s.game, out = []; for (const k in PETS) if (!g.pets[k] && PETS[k].ok(s)) { g.pets[k] = { lv: 1 }; if (!g.pet) g.pet = k; out.push(PETS[k].n); } return out; }
  const achState = s => ACH.map(([id, n, d, ok, gold]) => ({ id, n, d, gold, ok: !!ok(s), got: !!s.game.ach[id] }));
  function claimAch(s, id) { const a = achState(s).find(a => a.id === id); if (!a || !a.ok || a.got) return null; s.game.ach[id] = 1; return gain(s, { gold: a.gold, stone: 2 }); }

  window.Game = { STG, WORLDS, BOSS, worldOf, canWarp, seen, warp, raidPower, raidHit, raidReward, CAP, RAR, GEAR, GEMS, TAL, PETS, SKILLS, REG, MON, MAXLV, cnt, dkey, parse, addD, wkey, diff, freshGame, xpNeed, stats, gain, onSet, onSession, onCardio, onRest, weekInfo, weekGoal, tick, checkWeek, chestContent, openChest, daily, claimDaily, monster, ensure, element, attack, gearCap, upCost, rarCost, upgrade, promote, FORGE, forge, socket, unsocket, merge, talent, resetTal, petCost, feed, unlocks, achState, claimAch, stageTotal };
})();
