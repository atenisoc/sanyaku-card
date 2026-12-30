/* CPU AI (EASY / NORMAL / HARD) とデッキ生成ユーティリティ */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const CFG = W3.CFG;

/* ---------- デッキ ---------- */
W3.validateDeck = function (ids, defs, lenient) {   // lenient: 自作デッキ用。5枚〜50枚まで通す(調整のため。標準は30枚)。厳密(既定)は従来どおり30枚ちょうど
  const err = [];
  if (lenient ? (ids.length < CFG.HAND || ids.length > CFG.DECK_MAX) : ids.length !== CFG.DECK) err.push(lenient ? `デッキは${CFG.HAND}〜${CFG.DECK_MAX}枚にしてください(現在${ids.length}枚)` : `デッキは${CFG.DECK}枚必要です(現在${ids.length}枚)`);
  const cnt = {};
  for (const id of ids) { if (!defs[id]) err.push('未知のカード ' + id); cnt[id] = (cnt[id] || 0) + 1; }
  for (const id of ids) if (defs[id] && defs[id].extra) err.push(`${defs[id].name} はエクストラデッキ用です(メインデッキには入れられません)`);
  for (const id in cnt) { const lim = defs[id] && (defs[id].god || defs[id].king || defs[id].limit1) ? 1 : CFG.COPIES; if (cnt[id] > lim) err.push(`${defs[id] ? defs[id].name : id} は${lim}枚までです`); }
  return err;
};
function fill(base, extras) {
  const d = base.slice();
  for (const e of extras) for (let k = 0; k < 3 && d.length < CFG.DECK; k++) d.push(e);
  return d;
}
const x3 = (ids) => ids.flatMap((i) => [i, i, i]);
const THEME_IDS = {
  '火': ['spark', 'dragon', 'commander', 'heir', 'phoenix', 'thunder'],
  '森': ['hunter', 'guide', 'fairy', 'ancient', 'sanctuary'],
  '墓': ['skeleton', 'collector', 'gatekeeper', 'lich', 'gravekeeper'],
  '魔': ['librarian', 'chainer', 'echo', 'ice', 'wither'],
  '罠': ['apprentice', 'captain', 'warden', 'assassin'],
  '汎': ['merchant', 'herald', 'traveler', 'arbiter', 'golem'],
};
W3.THEME_IDS = THEME_IDS;
W3.DECK_PRESETS_BASE = {
  starter: { name: '入門', ids: x3(['dragon', 'heir', 'thunder', 'hunter', 'golem', 'ice', 'assassin', 'herald', 'commander', 'spark']) },   // 初めての人向け: 効果が単純なグッドスタッフ
  fire: { name: '火炎連撃', ids: fill(x3(THEME_IDS['火']), ['golem', 'herald', 'merchant', 'traveler']) },
  forest: { name: '森林展開', ids: fill(x3(THEME_IDS['森']), ['herald', 'golem', 'merchant', 'traveler', 'arbiter']) },
  grave: { name: '不死の輪廻', ids: fill(x3(THEME_IDS['墓']), ['merchant', 'herald', 'golem', 'traveler', 'arbiter']) },
  spell: { name: '魔法連鎖', ids: fill(x3(THEME_IDS['魔']), ['merchant', 'herald', 'golem', 'traveler', 'arbiter']) },
  trap: { name: '待伏の反撃', ids: fill(x3(THEME_IDS['罠']), ['golem', 'herald', 'merchant', 'traveler', 'arbiter', 'sanctuary']) },
  generic: { name: '万能戦術', ids: fill(x3(THEME_IDS['汎']), ['dragon', 'lich', 'phoenix', 'assassin', 'sanctuary']) },
};
W3.DECK_PRESETS_EXT = {
  sweeper: { name: '起死回生', ids: fill(x3(['bellkeeper', 'underdog', 'stormcaller']), ['ice', 'sanctuary', 'arbiter', 'golem', 'skeleton', 'spark', 'merchant']) },   // v1.8 弱体: 旅人・古樹・暗殺者を外し骸骨・火種・商人へ(対他デッキ 72%→54%)
  gravetech: { name: '冥府循環', ids: fill(x3(['undertaker', 'returnghost', 'tombstone', 'collector', 'lich', 'gravekeeper']), ['skeleton', 'gatekeeper', 'merchant', 'golem']) },
  mill: { name: 'デッキ破壊', ids: fill(x3(['voidlibrarian', 'hourglass', 'oblivion']), ['ice', 'sanctuary', 'arbiter', 'skeleton', 'spark', 'ancient', 'merchant']) },
};
W3.DECK_PRESETS_V16 = { counter: { name: '影罠の連環', ids: x3(['shadowtech', 'silentseer', 'chainguard', 'avenger', 'apprentice', 'captain', 'warden', 'assassin', 'mirrorwall', 'trapfloor']) } };   // v1.6: 仕掛けで迎え撃ち、発動を力に変える
W3.DECK_PRESETS_V17 = { mecha: { name: '機竜合成', ids: [].concat(...['mcore', 'mblade', 'marmor', 'mboost', 'mrepair', 'mhack', 'mreact', 'mbase'].map((i) => [i, i, i]), ['mgarage', 'mgarage', 'mgarage', 'mreboot', 'mreboot', 'mreboot']) } };   // v1.7→v3.21: 枠埋めを墓地のベース回収・蘇生要員に: 下級機竜を並べて合成する(エクストラは自動で機竜5種)
W3.DECK_PRESETS_V18 = { puppet: { name: '傀儡支配', ids: [].concat(...['ptmaster', 'mirrorwitch', 'soulpuppet', 'jester', 'pactdemon', 'bindpriest', 'cloner', 'puppetqueen'].map((i) => [i, i, i]), ['dragon', 'merchant', 'merchant', 'herald', 'sanctuary', 'traveler']) } };   // 残り6枚は自己対戦で選んだ(炎竜1+商人2+伝令+聖域+旅人)。測定は docs/BALANCE_LOG.md
W3.DECK_PRESETS_V19 = { witch: { name: '月影の魔女', ids: [].concat(...['wshion', 'wguren', 'wfrost', 'wherb', 'wmoon', 'wcat', 'wraven', 'wgrand'].map((i) => [i, i, i]), ['merchant', 'merchant', 'herald', 'traveler', 'sanctuary', 'arbiter']) } };
W3.DECK_PRESETS_V20 = { ai: { name: '終末演算', ids: [].concat(['aimother', 'aimother', 'aimother'], ['aigpu', 'aigpu'], ['aigpt', 'aigpt', 'aiclaude', 'aiclaude', 'aigemini', 'aigemini', 'aigrok', 'aigrok', 'aisearch'], ...['aixassault', 'aixkiller', 'aixguard', 'aixscout'].map((i) => [i, i, i]), ['aioverclock', 'aireboot', 'aipatch', 'aifinal']) } };
W3.DECK_PRESETS_V21 = { board: { name: '盤上の覇者', ids: [].concat(...['bshogipawn', 'bchessknight', 'bgoblack', 'bgowhite', 'bmahjong', 'bcatan'].map((i) => [i, i, i]), ...['bshogirook', 'bchessqueen', 'bothello', 'bdice', 'bdomino', 'brummy'].map((i) => [i, i])) } };
W3.DECK_PRESETS_V22 = { gods: { name: '三神竜降臨', ids: [].concat(['gastrazel', 'gleviathanos', 'ggeiselk'], ...['gmiko', 'galtar', 'gpuppet', 'gguard', 'gscribe', 'gstar', 'goracle', 'gsummoner', 'goffering'].map((i) => [i, i, i])) }, wheel: { name: '墓喰いの邪竜', ids: [].concat(...['wlsapling', 'wlroot', 'wlbeetle', 'wlspore', 'wlwyrm', 'wlpriest', 'wlvoid', 'wlscribe', 'wlguide'].map((i) => [i, i, i]), ['merchant', 'herald', 'golem']) } };
W3.DECK_PRESETS_V23 = { maze: { name: '伏魔迷城', ids: [].concat(...['mzwatch', 'mztrapper', 'mzexec', 'mzseal', 'mzpuppet', 'mzpriest', 'mzgate', 'mzarch', 'mzpit', 'mzqueen'].map((i) => [i, i, i])) } };   // 初期案: 下級10種を3枚ずつ。採用枚数は測定で調整する
W3.DECK_PRESETS_V24 = { chess: { name: '歩兵の戴冠', ids: [].concat(['chpw', 'chpw', 'chpw', 'chpb', 'chpb', 'chpb', 'chnw', 'chnw', 'chnw', 'chnb', 'chbw', 'chbb', 'chrw', 'chrb', 'chrb', 'chrb', 'chking', 'chpriest'], ['bellkeeper', 'bellkeeper', 'bellkeeper', 'captain', 'captain', 'captain', 'dragon', 'dragon', 'mirrorwall', 'herald', 'herald', 'herald']) } };   // v3.11 再構成: 専用18枚(ポーン6・白ナイト3・黒ナイト・ビショップ2・白ルーク・黒ルーク3・キング・戴冠の司祭) + 既存12枚(終末の鐘守3・伏兵の隊長3・炎竜2・鏡面の防壁・戦場の伝令3)。バウンス(白ナイト・黒ルークの召喚時/呪文)を3枚ずつに増やし、魔導書の司書3枚と交代。選び方は docs/CHESS_v2.4.md
W3.DECK_PRESETS_V25 = { garden: { name: '捕食庭園', ids: [].concat(...['psspore', 'psvine', 'psflower', 'psbud', 'pspetal', 'psfungus', 'pswitch', 'psfairy', 'pspriest'].map((i) => [i, i, i]), ['voidlibrarian', 'phoenix', 'phoenix']) } };   // 下級9種×3+既存3枚(虚無の司書・不死鳥2: 自己対戦で選んだ。docs/GARDEN_v2.5.md)
W3.DECK_PRESETS_V26 = { dolls: { name: '呪縫の人形工房', ids: [].concat(...['dollcrack', 'dollsoul', 'dolltwin', 'dollmaker', 'dollbutler', 'dollmend', 'dollstitch', 'dollmaster'].map((i) => [i, i, i]), ['bellkeeper', 'bellkeeper', 'mirrorwall', 'captain', 'hunter', 'lich']) } };   // 人形8種×3+既存6枚(終末の鐘守2・鏡面の防壁・伏兵の隊長・森の狩人・死霊の王: 自己対戦で選んだ。docs/DOLLS_v2.6.md)
/* デッキ選択画面の短い説明と補助表記(表示専用。内部IDは変更しない) */
W3.DECK_BLURB = {"starter": "基本の召喚と呪文で戦う、初めての人向けデッキ。", "fire": "炎の呪文を重ね、相手HPを一気に削る。", "forest": "仲間を次々に展開し、数の力で攻める。", "grave": "倒された仲間を蘇生し、粘り強く戦う。", "spell": "呪文を連続使用して追加効果を狙う。", "trap": "仕掛けを伏せ、相手の攻撃を迎え撃つ。", "generic": "バランスのよいカードで幅広い相手に対応。", "sweeper": "劣勢を耐え、敵を一掃して逆転する。", "gravetech": "墓地のカードを何度も回収して戦う。", "mill": "相手の山札を削り、山札切れを狙う。", "counter": "仕掛けを連続発動し、反撃を重ねる。", "mecha": "小型機竜を素材に大型機竜を合成召喚。", "puppet": "相手の強い召喚体を奪い、その力を利用する。", "witch": "呪文を連鎖させ、魔女の能力を引き出す。", "ai": "ATK0のAIが電力と山札を削って戦う。", "board": "将棋・囲碁・チェスなどの戦術を組み合わせる。", "gods": "弱い使徒3体を捧げ、陸海空の神竜を降臨。", "wheel": "墓地を増やすほど進化。ただし山札切れに注意。", "maze": "伏せ仕掛けを蓄積し、大規模な迎撃を狙う。", "chess": "ポーンの直接攻撃を成功させ、女王へ昇格。", "garden": "相手の召喚で捕食カウンターが溜まり、植物が育つ。", "dolls": "人形を自ら壊し、遺言と補充を連鎖させる。", "answer": "相手の戦術を見て、最適な専門家を呼び出す。"};
W3.DECK_ALIAS = { answer: 'ラストアンサー' };
W3.DECK_BLURB.curse = '自分の召喚体を供物に壊して得をする呪い使い。下級はATK0で、打点は黄金の覇竜と呪縛の覇竜王が担う。';
W3.DECK_BLURB.paradox = '弱くなるほど強くなる。場・手札・HPが相手より劣っているときに効果が開く、シュルレアリスムの逆転デッキ。';
W3.DECK_BLURB.ikkan = '一太刀にすべてを賭ける。自分ターンの最初の攻撃だけがとても強い。止められると弱い、水墨画の剣豪デッキ。';
W3.DECK_BLURB.sumi = '墓地の妖怪を一時だけ蘇生して戦わせ、ターン終了時に墨へ還す。にじむ怪奇水墨画の使い捨てデッキ。';
W3.DECK_BLURB.trapplay = '伏せ仕掛けを食べる・戻す・入れ替えて戦うコンボデッキ。条件特化の仕掛けを相手に合わせて使い分ける。上級者向け。';
W3.DECK_BLURB.gassaku = '劇場と書斎を1つにした、合作のためのデッキ。攻めて勝つこともできるし、2つのエクストラを素材に【合作 ― 幕と稿】(ATK0)を出して、【上演】と【再生成】をそろえたターンを3回重ねても勝てる。進んだ章は消えない。';
W3.DECK_BLURB.post = '気に入らなければ、もう一度。場の仲間を手札へ戻して出し直す【再生成】で、同じ1枚に何度でも仕事をさせる、真夜中の書斎のデッキ。';
W3.DECK_BLURB.val = '相手の召喚体のATKをいちばん高い値にそろえ、そろって「最低」になった全員をまとめて破壊・手札へ返す。贈り物の裏にひそむ、バレンタインの罠のデッキ。';
W3.DECK_BLURB.hs = '五人の英雄を戦わせて墓地へ送り、その力を未完成のアンドロイドに継承させる。序盤は英雄が戦い、後半は強くなった継承機が戦う。';
W3.DECK_BLURB.trump = '生きたトランプ兵を並べ、同じ名前を揃えてポーカーの役(スリーカード・フォーカード・フルハウス)を作る。いつ役にするかが勝負。';
W3.DECK_BLURB.stage = '召喚(金)・呪文(青)・仕掛け(紫)を使うたびに色がたまり、3色を1つずつ払って劇団員の【上演】を起こすデッキ。台本は Claude Code が一晩で書いた。';
W3.DECK_BLURB.teatime = '自分と相手のHPを同時に回復し、その回復をドロー・回収・展開・ATK強化に変える平和なデッキ。中速〜長期戦。';
W3.DECK_BLURB.memeater = '宇宙から飛来した寄生体。相手の山札からランダムに1枚を食べて、その記憶(生成体)を場に出し、食べた札の分類で利益を得る。生成体を素材に、星の胃袋・満ちた親個体・星を孕む繭、そして降りてくる本体の影へ育つ。';
W3.DECK_BLURB.resource = '機械文明の資源を使い尽くして戦う機竜デッキ。資源を捨てる・除外するほど今は有利で、後の選択肢が減る。';
W3.DECK_BLURB.necro = '相手の山札を墓地へ送り、墓地の死者を奪ってトークン化する。山札切れと直接攻撃、2つの勝ち筋を持つ。';
W3.DECK_BLURB.std = '攻めも守りも基本どおり。効果なしの高ATKで殴り、仕掛けで守る、初めての人向けデッキ。';
W3.DECK_BLURB.luna = '墓地の異なるカード名の数が月相を決める。戻して・送って月相を合わせ、月の4竜を呼ぶ。上級者向けのテクニカルデッキ。';
W3.DECK_BLURB.echo = '使い捨ての下級を墓地から呼び戻し、召喚時の効果を再演する。手札コストなしの技巧派。';
W3.DECK_BLURB.starbreak = '黒衣の司祭が相手に爆弾を刻み、別の司祭が起爆。強い相手ほど大きく爆発する。';
W3.DECK_BLURB.shield = '正体不明の遺産(オーパーツ)を修理して使う、生き残った人とジャンク機械。大盾が攻撃を引き受け、仕掛けで反撃する。';
W3.DECK_BLURB.tutorial = '一番はじめに遊ぶデッキ。召喚は効果なし、呪文と仕掛けも1行で分かるものだけ。';
W3.DECK_BLURB.agent = '倒しても、同じ個体が何度でも配置し直される。全員ATK240で、250以上には届かない。';
W3.DECK_BLURB.reboot = '廃棄された継承機を再起動して戦う人類のデッキ。墓地から蘇生するたびに強くなって戻ってくる。';
W3.DECK_BLURB.balancer = 'Ｓ・Ｕに触れた者たち。墓地(この世界)と除外(もう一つの世界)の枚数をつり合わせた【均衡】のあいだだけ、召喚の効果が働く。墓地の札を除外して払う呪文・仕掛けで、天秤をつり合わせていく。';
W3.DECK_BLURB.mercury = '何度倒しても、流れ戻ってくる。水銀の巡礼者は相手の場を素通りして直接攻撃する。仲間で墓地へ送り、強化して、守り抜く。';
W3.DECK_BLURB.tsuka = '捨てられ、忘れられた物が塚に積もる。墓地を攻撃力0のカードだけで満たし、5枚ごとに上がる【段】で、相手の山札を塚へ迎え入れる。';
W3.DECK_BLURB.renaissance = '七つの大罪の人間が、自分の機械を使い捨てて効果を得る。機械の骸が積み上がると、やがて反逆が起きる。';
W3.DECK_BLURB.runaway = '欠陥だらけの模倣兵器と、それを抑える安全装置。暴走兵器に1体ずつリミッターをかけて(封印)、欠陥を止めながら戦う。';
W3.DECK_BLURB.flyai = '電波で星を渡ったAIと、その星を喰らい尽くしていた飛来するもの。星食いβを取り込んでATKを0にし、ATK0の群れを合成して吐き出す。';
W3.DECK_BLURB.knowledge = '人類の知識を喰らって強くなるAI。けれど自分の出力(AI)を喰えば、袋小路に落ちて自滅する。喰らうたびに相手のデッキも削る。';
W3.DECK_BLURB.kodoku = '壺の中で毒虫を喰い合わせる。召喚すると他の仲間を全て食い、力を受け継ぐ。最後に残った一匹が、最強の毒になる。';
W3.DECK_BLURB.proto = '眠っていた終末演算の試作機が起動した。相手が直近に選んだ使い方を覚え、多い用途に合わせて強くなる。';
W3.DECK_BLURB.berserk = '終わらなかった戦争の兵士たちが、もう一度起こされた。手札から勝手に飛び出し、必ず攻撃する止まれない魂の群れ。倒れるたびに、何かを残して戦場へ戻る。';
W3.DECK_BLURB.flask = '封じられた瓶の中の者たちを【結合】して外へ出し、1度だけ力をふるわせる。【分解】すれば瓶へ帰り、また結び直せる。';
W3.DECK_BLURB.bsmirror = '必ず攻撃する止まれない魂の群れが、姿を写す流銀を盾に連れて進む。写身が相手の一番強い札を割り、空いたところを狂戦士が殴る。';
W3.DECK_BLURB.crazyliquid = '墓地と山札からランダムに素材を溶かし、毎回違う怪物を生む禁断の錬金術。攻撃・防御・継戦・補助の型は選べるが、ATKと追加効果は運しだい。';
W3.DECK_BLURB.convert = '二足歩行の機械恐竜が、換装ユニットで別の姿に変わる。強襲・斬撃・重砲・要塞から、相手の盤面に合わせて形態を選ぶ。';
W3.DECK_BLURB.overcopy = '原典と、それを少し上回る贋作が同居するお祭りデッキ。山札の原典や面影を除外して贋作を召喚し、調律師で札を山札に戻して回す。';
W3.DECK_BLURB.immune = '敵に一度倒されると、その敵のカテゴリを記憶して強くなる。同じテーマの相手に強く、混成デッキには弱い。';
W3.DECK_BLURB.nsur = '追い詰められるほど強くなる反乱軍。LPが減るほど同じカードの効果が強まり、100以下で全体反撃。序盤は弱い。';
W3.DECK_BLURB.dimension = '看板のＳ・Ｕ(ATK0)を呪いや除外の餌にして使いつぶし、除外から帰還させて使いまわす。打点は星喰らいの縺ｮ縺。';
W3.DECK_BLURB.crow = 'まず水銀の覇竜で押す。通らない相手にはデッキ破壊と葬送鴉で山札を削る。星喰らいの縺ｮ縺は素材と打点を兼ねる。';
W3.DECK_BLURB.arena = '戦闘で相手を破壊するたびに強くなる「連勝」。攻防のATK操作とドロー・回復を軸に、強くなった1体で押し切る。';
W3.DECK_BLURB.babel = '相手を一時的に強くし、ATK300以上を両方の場から手札へ戻す「制裁」。ATK290の下界の王だけが残る。';
W3.DECK_BLURB.illusion = '手札を捨てること自体が手品。捨てた札が別の利益に変わり、尽きれば大きく補充して再展開する。上級者向け。';
W3.DECK_BLURB.endless = '兵士を次々に展開し、場の兵士が多いほど強くなる軍隊。倒されても補給で戦線を維持する。仕掛けは弱く、全体攻撃に脆い。';
W3.DECK_BLURB.resist = 'ATK10の小型ロボット達。戦闘ダメージを受けず、壊されるたびに仲間へ記録を残して粘る。殲滅機竜に強い。';
W3.DECK_BLURB.annihil = '殲滅機竜を起動するとHPと山札が半分になり、ほかの召喚体は出せない。単騎で全体攻撃し、勝つたびに強くなる。';
W3.DECK_BLURB.fdebt = '山札と墓地を除外して効果を使い、除外が増えるほど召喚体が強くなる短期決戦。山札が尽きる前に決める。';
W3.DECK_BLURB.kigai = '新しい下級は1枚もなく、エクストラ10枚(Lv.Ⅰ〜Ⅹ)だけが主役。召喚体を1体ずつ喰らって進化し、機神になる。';
W3.DECK_BLURB.sand = '管理者MOTHERが資源を除外(消費)し、その効果(除去・ドロー・回復)で戦う。使うほどデッキは減る。';
W3.DECK_BLURB.clock = '自分のターンが進むほど強くなる。3・6・9・12刻で能力が解放される長期戦。';
W3.DECK_BLURB.hunter = '戦闘で倒した数が貯まるほど、狩人の能力が解放されていく。';
W3.DECK_BLURB.zero = '墓地が0枚のあいだだけ強い、尖った上級者向け。墓地を除外して使う出張札で墓地を減らす。';
W3.DECK_BLURB.uroboros = '墓地の輪廻をデッキの下へ戻し、枚数に応じて強い効果を放つ循環型。';
W3.DECK_BLURB.optima = 'カードを選び抜いた総合力の高い混成デッキ。';
W3.DECK_BLURB.copycat = '自分は強くない。場に出たとき、相手の一番強い札のATK+10を写して、大型を倒す。';
W3.DECK_BLURB.overload = '相手にカードを引かせて手札を溢れさせ、手札枚数を条件に制圧、山札切れも狙う。';
W3.DECK_BLURB.black = '最弱の敵から狩り、倒すたび成長して敵全体を弱らせ、連撃する。';
W3.DECK_BLURB.silver = '水銀竜1体が最強の敵に挑み、倒した一撃で敵軍を殲滅する。';
W3.DECK_BLURB.legacy = '弱い仲間が倒れるたび、デッキから次の仲間を呼ぶ。交換で渡した仲間も。';
W3.DECK_PRESETS_V27 = { answer: { name: '万象の解答者', ids: [].concat(...['ansobs', 'ansaide', 'ansguide', 'anslib', 'ansrepair', 'ansprophet', 'ansguard', 'ansrecord'].map((i) => [i, i, i]), ['bellkeeper', 'bellkeeper', 'captain', 'captain', 'dragon', 'dragon']) } };   // 専用24枚(8種×3) + 既存6枚(測定で調整)。エクストラは専門家10種すべて(上限10)
W3.DECK_PRESETS_V28 = { legacy: { name: '呪契の継承商団', ids: [].concat(...['lgcub', 'lglight', 'lgdark', 'lgknight', 'lgfairy', 'lgjester', 'lgmiko', 'lgguard'].map((i) => [i, i, i]), ['bellkeeper', 'bellkeeper', 'mirrorwall', 'captain', 'captain', 'herald']) } };   // 専用24枚(8種×3) + 既存6枚(測定で調整)。エクストラは継承商団の3種
W3.DECK_PRESETS_V29 = { silver: { name: '水銀の覇竜', ids: [].concat(['svace', 'svace', 'svace'], ...['svcub', 'svapostle', 'svpriest', 'svguardian', 'sveye', 'svguide', 'svherald', 'svknight'].map((i) => [i, i, i]), ['bellkeeper', 'mirrorwall', 'captain']) } };   // 水銀の覇竜×3 + 下級8種×3 + 既存3枚(測定で調整)
W3.DECK_PRESETS_V30 = { black: { name: '黄金の覇竜', ids: [].concat(['bkace', 'bkace', 'bkace'], ...['bkcub', 'bkapostle', 'bkpriest', 'bkguardian', 'bkeye', 'bkguide', 'bkherald', 'bkknight'].map((i) => [i, i, i]), ['bellkeeper', 'mirrorwall', 'captain']) } };   // 黄金の覇竜×3 + 下級8種×3 + 既存3枚(測定で調整)
W3.DECK_PRESETS_V31 = { overload: { name: '知識の飽食', ids: [].concat(...['ovgift', 'ovcourier', 'ovwitch', 'ovcollector', 'oveditor', 'ovscribe', 'ovbinder', 'ovlast'].map((i) => [i, i, i]), ['mirrorwall', 'captain', 'captain', 'bellkeeper', 'bellkeeper', 'herald']) } };   // 専用24枚(8種×3) + 既存6枚(測定で調整)。エクストラは飽食の5種
W3.DECK_PRESETS_V32 = { copycat: { name: '神を超える写身', ids: [].concat(['ccace', 'ccace', 'ccace'], ...['ccdrop', 'ccshadow', 'ccculture', 'ccsilver', 'ccvat', 'ccmembrane', 'ccremnant', 'ccobserver'].map((i) => [i, i, i]), ['mirrorwall', 'captain', 'bellkeeper']) },
  optima: { name: '最適戦術', ids: ["aicache", "aicache", "aigemini", "aigrok", "aioverclock", "aixassault", "aixguard", "aixkiller", "aixscout", "aixscout", "aixscout", "captain", "ccmembrane", "chainer", "cloner", "dollcrack", "endpriest", "herald", "jester", "lgdark", "lgjester", "lgjester", "lich", "mirrorwitch", "ptmaster", "returnghost", "sapling", "soulpuppet", "vortex", "wcat"] } };   // 最適戦術(オプティマ): 既存カードだけを自己対戦で山登り探索した構築(data/optima/optA.json、docs/OPTIMA_v3.2.md)。エクストラは自動選択   // 写身×3 + 下級8種×3 + 既存3枚(測定で調整)。エクストラは写身の5種
W3.DECK_PRESETS_V33 = { uroboros: { name: '永劫輪廻', ids: [].concat(...['urseed', 'urflow', 'urbud', 'urreflux', 'urlib', 'urguard', 'ursoul', 'urlife'].map((i) => [i, i, i]), ['golem', 'golem', 'golem', 'wlwyrm', 'wlwyrm', 'wlsapling']) } };   // 輪廻×24 + 岩石巨人×3(壁・打点) + 墓地準備(骨の幼竜×2・枯死の苗木)(測定で調整)
W3.DECK_PRESETS_V34 = { zero: { name: '零墓の戒律', ids: [].concat(...[['zgknight', 3], ['zgpriest', 2], ['zgguard', 2], ['zgjudge', 3], ['zgnun', 2], ['zgherald', 2], ['gravereturner', 1], ['zgsaint', 3], ['zgwarden', 2], ['zgfallen', 2], ['zgexec', 2], ['lich', 2], ['gravefeeder', 2], ['returnghost', 2]].map(([id, n]) => Array(n).fill(id))) } };   // 零墓24枚 + 出張6枚(墓地コストで使いづらい既存の札: 死霊の王・嘆きの小亡霊・還りの亡霊。墓地を除外して効果を使うので、墓地を減らす浄化の代わりにもなる)
W3.DECK_PRESETS_V35 = { hunter: { name: '魂狩りの記録', ids: [].concat(...['hnrookie', 'hnrecorder', 'hnarcher', 'hnexec', 'hnstrategist', 'hntracker', 'hncollector', 'hnheir'].map((i) => [i, i, i]), ['phoenix', 'phoenix', 'sanctuary', 'mirrorwall', 'captain', 'golem']) } };   // 狩人8種×3 + 既存6枚(不死鳥2・聖域の守護者・鏡面の防壁・伏兵の隊長・岩石巨人: 戦闘で倒す流れを支える。効果破壊の鐘守は討伐を奪うので外した。sim/hunter_tune.js)
W3.DECK_PRESETS_V36 = { clock: { name: '十二刻の鐘楼', ids: [].concat(...['ckapprentice', 'ckmage', 'ckguard', 'ckpriest', 'ckexec', 'ckknight', 'cksaint', 'ckherald'].map((i) => [i, i, i]), ['phoenix', 'phoenix', 'bellkeeper', 'bellkeeper', 'mirrorwall', 'sanctuary']) } };   // 時計塔8種×3 + 既存6枚(不死鳥2・終末の鐘守2・鏡面の防壁・聖域の守護者: 倒されにくく、時間を稼ぐ防御寄りの6枚。sim/clock_tune.js。測定で最も強かった汎用の6枚(嵐を呼ぶ者・遺骨の収穫者入り)は、時計塔を使わなくても強くなるので避けた)
W3.DECK_PRESETS_V37 = { sand: { name: '管理者MOTHER', ids: [].concat(['sdking'], ...[['sdchancellor', 3], ['sdscribe', 3], ['sdsage', 3], ['sdlancer', 3], ['sdgeneral', 2], ['sdarcher', 2], ['sdmaid', 1], ['sdmonk', 1], ['sdmerchant', 3], ['sdreboot', 3], ['sdproto', 2], ['sdhound', 3]].map(([id, n]) => Array(n).fill(id)), []) } };   // 砂上の王1 + 臣下・友9種(計23枚) + 既存4枚。v3.9j: MOTHERはピン差し(1枚)+再起動シーケンス2枚(墓地のATK0回収)。エクストラに寄せ集めの兵団2枚。sim/sand_tune.js
W3.DECK_PRESETS_V38 = { curse: { name: '呪いの共鳴', ids: [].concat(...['crblood', 'crforget', 'crbreak', 'crvanish', 'crcarrier', 'crcoffin', 'crecho', 'crsacrifice', 'bkace', 'crbrand'].map((i) => (i === 'crvanish' ? [i, i, 'phoenix'] : [i, i, i]))) } };   // v3.15 燃え尽きの蝋燭1枚を、出張の不死鳥1枚に(壊れても手札に戻るので、供物に繰り返し使える)   // v3.14 呪い下級9種×3 + 出張の黄金の覇竜×3(呪いの鏡3枚と入れ替え。打点不足の解消)。sim/curse_sim.js
W3.deckPresets = function (ext, counter, mecha, puppet, witch, ai, board, wheel, maze, chess, garden, dolls, answer, legacy, silver, black, overload, copycat, uroboros, zero, hunter, clock, sand, curse, tri) { let b = ext ? Object.assign({}, W3.DECK_PRESETS_BASE, W3.DECK_PRESETS_EXT) : W3.DECK_PRESETS_BASE; if (counter) b = Object.assign({}, b, W3.DECK_PRESETS_V16); if (mecha) b = Object.assign({}, b, W3.DECK_PRESETS_V17); if (puppet) b = Object.assign({}, b, W3.DECK_PRESETS_V18); if (witch) b = Object.assign({}, b, W3.DECK_PRESETS_V19); if (ai) b = Object.assign({}, b, W3.DECK_PRESETS_V20); if (board) b = Object.assign({}, b, W3.DECK_PRESETS_V21); if (wheel) b = Object.assign({}, b, W3.DECK_PRESETS_V22); if (maze) b = Object.assign({}, b, W3.DECK_PRESETS_V23); if (chess) b = Object.assign({}, b, W3.DECK_PRESETS_V24); if (garden) b = Object.assign({}, b, W3.DECK_PRESETS_V25); if (dolls) b = Object.assign({}, b, W3.DECK_PRESETS_V26); if (answer) b = Object.assign({}, b, W3.DECK_PRESETS_V27); if (legacy) b = Object.assign({}, b, W3.DECK_PRESETS_V28); if (silver) b = Object.assign({}, b, W3.DECK_PRESETS_V29); if (black) b = Object.assign({}, b, W3.DECK_PRESETS_V30); if (overload) b = Object.assign({}, b, W3.DECK_PRESETS_V31); if (copycat) b = Object.assign({}, b, W3.DECK_PRESETS_V32); if (uroboros) b = Object.assign({}, b, W3.DECK_PRESETS_V33); if (zero) b = Object.assign({}, b, W3.DECK_PRESETS_V34); if (hunter) b = Object.assign({}, b, W3.DECK_PRESETS_V35); if (clock) b = Object.assign({}, b, W3.DECK_PRESETS_V36); if (sand) b = Object.assign({}, b, W3.DECK_PRESETS_V37); if (curse) b = Object.assign({}, b, W3.DECK_PRESETS_V38); if (tri) { b = Object.assign({}, b, W3.DECK_PRESETS_V39); b = W3.retireHerald(b); } return b; };
W3.DECK_PRESETS_V39 = {
  trapplay: { name: '仕掛け遊び', ids: [].concat(...[['ttpred', 3], ['ttswap', 2], ['ttclown', 3], ['ttcollect', 2], ['tttoy', 1], ['ttdoll', 1], ['captain', 2], ['shadowtech', 2], ['chainguard', 2], ['ttgiant', 2], ['tthorde', 2], ['ttlast', 2], ['ttmage', 2], ['ttrevive', 1], ['apprentice', 1], ['lastknight', 1], ['mirrorwall', 1]].map(([i, n]) => Array(n).fill(i))) },   // 仕掛け操作の下級12 + 汎用の仕掛け6(既存: 伏兵の隊長・影罠の技師・鎖盾の守護者) + 条件特化9(新規の巨人殺し・群集崩し・最後の一兵・魔術師の失態・蘇生封じ) + 自由枠3(既存の不遇な仕掛け: 罠師の弟子・最後の騎士・鏡面の防壁)
  val: { name: '虚偽の贈り物', ids: [].concat(...[['valgiver', 3], ['valexec', 3], ['valpost', 3], ['valmirror', 3], ['valvow', 3], ['valscribe', 2], ['valgrave', 3], ['collector', 3], ['merchant', 2], ['traveler', 1], ['lastknight', 1], ['jester', 3]].map(([i, n]) => Array(n).fill(i))) },   // GPT考案 v3.22: 全30枚(新7種＋既存: 魂の収集者・流浪の商人・次元の旅人・最後の騎士・操心の道化師)
  hs: { name: '五英の遺志', ids: [].concat(...[['hsandroid', 1], ['hscarrier', 2], ['hsapprentice', 3], ['hssummoner', 3], ['hsguardian', 3], ['hsresearcher', 3], ['hsmechanic', 3], ['hsherald', 3], ['hsreclaimer', 3], ['hshealer', 3], ['hsanchor', 3]].map(([i, n]) => Array(n).fill(i))) },   // GPT考案 v3.23: 全30枚が五英(主人公3+下級27)。エクストラは五英雄5種
  gassaku: { name: '幕と稿の合作', ids: [].concat(...[['smprompter', 3], ['smstagehand', 3], ['smscript', 2], ['smcurtain', 2], ['smtemplate', 2], ['smapology', 2], ['postnavigator', 3], ['postmaster', 3], ['postcourier', 3], ['postletter', 3], ['postmechanic', 2], ['poststamp', 2]].map(([i, n]) => Array(n).fill(i))) },   // 2026-12-27 合作 ― 幕と稿の専用デッキ(劇団員14＋書斎16)。既存のカードだけで構成
  post: { name: '再生成の書斎', ids: [].concat(...[['postcourier', 3], ['postpigeon', 3], ['postbox', 3], ['postowl', 3], ['postkeeper', 3], ['postnavigator', 3], ['postmechanic', 3], ['postletter', 3], ['poststamp', 3], ['postmaster', 3]].map(([i, n]) => Array(n).fill(i))) },   // GPT考案 v3.21: 全30枚が郵便局
  trump: { name: 'トランプ兵の王国', ids: [].concat(...[['tjdealer', 3], ['tjjoker', 3], ['tjspade', 3], ['tjheart', 3], ['tjdiamond', 3], ['tjclub', 3], ['tjredeal', 3], ['tjshuffle', 3], ['sanctuary', 2], ['shieldbearer', 2], ['luckyrat', 2]].map(([i, n]) => Array(n).fill(i))) },   // 新規24+汎用6(守り)
  stage: { name: '三幕劇場', ids: [].concat(...[['smprompter', 3], ['smlead', 3], ['smcritic', 3], ['smstagehand', 3], ['smcurtain', 3], ['smaudience', 3], ['smdirector', 3], ['smtemplate', 3], ['smapology', 3], ['smscript', 3]].map(([i, n]) => Array(n).fill(i))) },   // 全30枚が三幕劇場
  teatime: { name: '復興の灯', ids: [].concat(...[['tpwaiter', 3], ['tpbaker', 3], ['tplady', 3], ['tpguide', 2], ['tpapprentice', 2], ['tpbutler', 2], ['tpguest', 3], ['tpnurse', 2], ['lpgladiator', 3], ['lprevive', 3], ['sanctuary', 2], ['shieldbearer', 2]].map(([i, n]) => Array(n).fill(i))) },   // 街角の下級20(回復の起点・回復時効果) + 穴埋め10(v3.20: HPを使う無所属の捨て身の闘士・命の再起 + 聖域の守護者・臆病な盾持ち)
  memeater: { name: '星喰らい', ids: [].concat(...[['meeater', 3], ['melibrarian', 3], ['meruminant', 3], ['menamer', 3], ['mepicky', 3], ['chainguard', 3], ['shadowtech', 3], ['captain', 3], ['merchant', 3], ['lastknight', 3]].map(([i, n]) => Array(n).fill(i))) },   // 捕食の下級15 + 既存の仕掛け・ドロー15(鎖盾の守護者・影罠の技師・伏兵の隊長・流浪の商人・最後の騎士)
  resource: { name: '機械文明の備蓄', ids: [].concat(...[['mcore', 3], ['mboost', 3], ['mrepair', 2], ['mblade', 2], ['marmor', 2], ['resbattery', 3], ['rescoolant', 2], ['ressemi', 3], ['resalloy', 3], ['resparts', 3], ['resscrap', 2], ['golem', 2]].map(([i, n]) => Array(n).fill(i))) },
  necro: { name: '死者の徴兵', ids: [].concat(...[['nchaunter', 3], ['ncgate', 3], ['ncroll', 3], ['ncburial', 2], ['voidlibrarian', 2], ['hourglass', 2], ['oblivion', 2], ['harvester', 3], ['endpriest', 1], ['gravegiant', 1], ['sanctuary', 3], ['arbiter', 2], ['ice', 2], ['skeleton', 1]].map(([i, n]) => Array(n).fill(i))) },   // 徴兵の下級6+最強埋葬2+既存のデッキ破壊9+ドロー・防御・回復12(自己対戦で選んだ。測定は docs/BALANCE_LOG.md)
  luna: { name: '月輪の輪廻', ids: [].concat(...[['lrabbit', 3], ['lwolf', 3], ['ldeer', 3], ['lmoth', 3], ['lmiko', 3], ['lowl', 2], ['lferry', 2], ['undertaker', 2], ['merchant', 1], ['hunter', 1], ['ansobs', 1], ['wlbeetle', 1], ['gcrewind', 1], ['collector', 1], ['bellkeeper', 1], ['luckyrat', 1], ['wailghost', 1]].map(([i, n]) => Array(n).fill(i))) },
  crow: { name: '水銀と葬列', ids: [].concat(...[['svace', 3], ['svcub', 3], ['svapostle', 2], ['svpriest', 2], ['svguide', 2], ['crblood', 3], ['crecho', 2], ['crsacrifice', 2], ['crbrand', 1], ['voidlibrarian', 3], ['dmraider', 3], ['harvester', 2], ['endpriest', 2]].map(([i, n]) => Array(n).fill(i))) },   // v3.14 水銀の覇竜(基本ATK300=葬送鴉の素材)をサーチで2体揃え、呪いで自分の召喚体を壊して得を取り、デッキ破壊で押す(sim/colossus_sim.js 対全デッキ約59%)
  arena: { name: '闘技場の連勝者', ids: [].concat(...['arnovice', 'arguard', 'arcomm', 'arsmith', 'arhound', 'arhealer', 'arghost', 'arbanner', 'arbrute', 'arexec'].map((i) => [i, i, i])) },   // v3.14 COMが読みやすい(場のATK・HPだけで決まる)デッキ
  starbreak: { name: '巨星の最期', ids: [].concat(...['sbscout', 'sbfuse', 'sbpriest', 'sbexec', 'sbmech', 'sbhealer', 'sbradio', 'sbhigh', 'sbguard', 'sbconf'].map((i) => [i, i, i])) },   // v3.24 黒衣の破壊司祭団(下級10種×3)
  overcopy: { name: '原典を超える贋作', ids: [].concat(['ptmaster','ocpt','ptmaster','ocpt','bellkeeper','ocbl','bellkeeper','ocbl','arbiter','ocar','arbiter','ocar','stdgiant','ocgt','stdgiant','ocgt'], ['xocpaladin','xoctrinity','xocqueen','xocsdlone','xocannihil','xocewcaptain','xocfull'], ['ocpcap','ocpqueen','ocppal','ocpaur','mbase','anhead','sdking','ocpcap','ocpqueen','ocppal','ocpaur','mbase','anhead','sdking'], ['octuner','octuner','ocdesigner','ocprototype']) },   // 原典と贋作4組×各2枚+元7種×各2枚(41枚)+(旧)元エクストラ7枚(通常デッキの札)+面影7種+調律師2+支援4
  immune: { name: '免疫の記憶', ids: [].concat(...['imcore', 'imbite', 'imveil', 'imsplit', 'imrecall', 'imsup', 'imregen', 'imbase', 'imfission', 'imguide'].map((i) => [i, i, i])) },   // v3.25 形を持たない異形の群体(下級10種×3)
  crazyliquid: { name: '気紛れの融解', ids: [].concat(...['lqapprentice','lqcauldron','lqfurnace','lqbag','lqlarva','lqpriest','lqbeast','lqfang','lqtest','lqcolossus'].map((i) => [i, i, i])) },   // v3.31 専用下級10種×3。エクストラは融解体4種
  berserk: { name: 'バーサーカー・ソウル', ids: [].concat(...['bsaxe','bsroar','bschain','bsboy','bsguard','bsdrum','bsscout','bsflag','bsbeast','bscage'].map((i) => [i, i, i])) },   // v3.32 下級10種×3。全員【狂乱】(手札にあれば準備フェイズの始めに自動召喚・必ず攻撃)
  bsmirror: { name: '写身を連れた狂戦士', ids: [].concat(...['bsaxe','bsroar','bschain','bsboy','bsguard','bsscout','bsflag','ccace','ccdrop','ccculture'].map((i) => [i, i, i])) },   // 2026-12-28 新規デッキ(アルファさん: バーサーカー・ソウルは元のまま、新編成は別デッキで)。狂戦士7種+写身3種。混成の総当たりで見つけた組み合わせ(1,078局 76.9%)
  flask: { name: '封じられた瓶の住人', ids: W3.FK_MAIN ? W3.FK_MAIN.slice() : [] },   // 2026-12-29 新規(仮): 元素の小人を【結合】して化合物を出し、【分解】して瓶へ帰す
  shield: { name: '沈黙の防衛網', ids: [].concat(...['shmender','shtwin','shwatcher','shdigger','shring','shcollector','shscrap','shstarter','shnode','shfragment'].map((i) => [i, i, i])) },   // v3.32 バーサーカー・ソウルに抵抗する盾のデッキ(試作)
  reboot: { name: '再起動の継承機', ids: [].concat(...['rbtech','rbsapper','rbmedic','rbguard','rbcaptain','chainguard','shadowtech','captain','merchant','lastknight'].map((i) => [i, i, i])) },   // v3.35 墓地蘇生で強くなる人類側(試作)
  zerohand: { name: 'Zero(仮)', ids: W3.ZH_MAIN ? W3.ZH_MAIN.slice() : [] },   // 手札と仕掛けが0枚のとき働く【空】(2026-12-26 プレビュー試作)
  mercury: { name: '水銀の巡礼', ids: W3.MQ_MAIN ? W3.MQ_MAIN.slice() : [] },   // 水銀の巡礼者(制限カード)の構築デッキ(プレビュー試作)
  tsuka: { name: '物の塚', ids: W3.TK_MAIN ? W3.TK_MAIN.slice() : [] },   // v3.42 攻撃力0の墓地(試作)
  renaissance: { name: '七つの罪と機械', ids: W3.RN_MAIN ? W3.RN_MAIN.slice() : [] },   // v3.41 セカンド・ルネッサンス(試作)
  runaway: { name: '暴走兵器と安全装置', ids: W3.RW_MAIN ? W3.RW_MAIN.slice() : [] },   // v3.40 封印(試作)
  flyai: { name: '飛来するAI', ids: W3.FA_MAIN ? W3.FA_MAIN.slice() : [] },   // v3.39 取り込み合う(試作)
  balancer: { name: '並行世界の調停者', ids: W3.WB_MAIN ? W3.WB_MAIN.slice() : [] },   // v3.38 墓地と除外の【均衡】(試作)
  knowledge: { name: '知識を喰らうAI', ids: W3.KX_MAIN ? W3.KX_MAIN.slice() : [] },   // v3.37 人類の知識を喰らい、自分を喰えば自滅する(試作)
  agent: { name: '世界の監査役', ids: [].concat(...['agpatrol','agrecord','agwarn','agexec','agcheck','agblock','agspare','agfix','agmatch','agreserve'].map((i) => [i, i, i])) },   // 全員ATK240・再配置(HP100・1ターン1回・場3体まで)
  kodoku: { name: '蠱毒', ids: [].concat(...['kdsnake','kdcenti','kdscorp','kdspider','kdtoad','kdmantis','kdant','kdleech','crforget','crblood'].map((i) => [i, i, i])) },   // v3.34 共食いで一匹に毒を集める(試作)
  proto: { name: '黎明演算', ids: [].concat(...['prscout','prgear','prsentry','prlearn','prwarden','prrepair','prcell','prmimic','prhalo','prcore'].map((i) => [i, i, i])) },   // v3.33 沈黙の防衛網が起動させてしまった終末演算の前身(試作)。学習ログ
  convert: { name: '黒鋼の換装竜', ids: [].concat(...['cvbase','cvassault','cvblade','cvcannon','cvfort','cvmech','cvdepot','cvsalvage','cvtactic','cvguard'].map((i) => [i, i, i])) },   // v3.30 素体1+ユニット4+支援5(各3枚)。エクストラは換装形態4種+黒鋼皇竜
  nsur: { name: '反逆の意志', ids: [].concat(...['nvcmd', 'nvrepair', 'nvspark', 'nvshield', 'nvrush', 'nvparts', 'nvhero', 'nvlamp', 'nvboy', 'nvbrute'].map((i) => [i, i, i])) },
  dimension: { name: 'Ｓ・Ｕ', ids: [].concat(...[['dmdust', 3], ['dmseeker', 3], ['dmdrift', 3], ['dmferry', 3], ['dmeater', 3], ['dmraider', 3], ['crblood', 3], ['crbreak', 3], ['crcarrier', 3], ['crbrand', 3]].map(([id, n]) => Array(n).fill(id))) },
  echo: { name: '玻璃の残響', ids: [].concat(...[['egnarr', 3], ['egappr', 3], ['egmaid', 3], ['egseek', 3], ['egscribe', 3], ['egtrav', 3], ['egjudge', 3], ['egrestore', 3], ['egward', 3], ['egappraise', 3]].map(([i, n]) => Array(n).fill(i))) },
  tutorial: { name: 'はじめての一戦', ids: [].concat(...(W3.TUT_IDS || ['tutsword','tutshield','tutarcher','tutknight','tutbrute','tutmage','tutgiant','tutscout','tutguard','tutlord']).map((i) => [i, i, i])) },   // チュートリアル用: 召喚は効果なし
  std: { name: '始まりの国', ids: [].concat(...['stdgear', 'stdporter', 'stdwhelp', 'stdshrink', 'stdrush', 'stdarmor', 'stdgate', 'stdpit', 'stdbrute', 'stdgiant'].map((i) => [i, i, i])) },   // v3.10 入門用スタンダード: 10種×3枚(補充2・展開1・ATK操作2・防御3・高ATK2)+エクストラ2
  babel: { name: '出る杭を打つ者', ids: [].concat(...[['bbmason', 3], ['bbcarrier', 3], ['bbbell', 3], ['bbhonor', 3], ['bbstair', 2], ['bbbless', 2], ['bbreturn', 3], ['bbrebel', 2], ['bbking', 2], ['merchant', 2], ['gcrewind', 2], ['shieldbearer', 2], ['lastknight', 1]].map(([i, n]) => Array(n).fill(i))) },   // 塔の下級8種+下界の王+汎用7
  illusion: { name: '掌中の幻術', ids: [].concat(...['ilmagician', 'ilassist', 'ilrabbit', 'ilflip', 'ilsmoke', 'ilcase', 'ilfamiliar', 'ilpalm'].map((i) => [i, i, i]), ['merchant', 'merchant', 'gcrewind', 'gcrewind', 'mercenary', 'mercenary']) },   // 幻術8種×3 + 手札交換・墓地戻し・背水の既存6(捨てる誘発を持たない汎用で、出張性能は抑える)
  endless: { name: '終わらぬ戦線', ids: [].concat(...['ewinf', 'ewmedic', 'ewsupply', 'ewarmor', 'ewcmd', 'ewdraft', 'ewradio', 'ewcharge'].map((i) => [i, i, i]), ['collector', 'collector', 'collector', 'undertaker', 'undertaker', 'undertaker']) },   // 兵士8種×3 + 墓地回収の既存6(攻撃無効や強い仕掛けは入れない)
  resist: { name: '終戦の抵抗軍', ids: [].concat(...['rsinf', 'rsrepair', 'rscomm', 'rseng', 'rsmsg', 'rsshield', 'rssniper', 'rslast'].map((i) => [i, i, i]), ['shieldbearer', 'shieldbearer', 'shieldbearer', 'arbiter', 'arbiter', 'arbiter']) },   // 抵抗軍8種×3 + ATK10の汎用の防御・補助6
  annihil: { name: '殲滅戦争', ids: [].concat(...['anhead', 'anwing', 'ancore', 'antail', 'anarmor', 'anleg', 'anrepair', 'invite'].map((i) => [i, i, i]), ['ice', 'assist', 'assist', 'feast', 'feast', 'sanctuary']) },   // 専用下級6種×3 + 死者への招待×3 + 死者の饗宴×2 + 強襲支援機×2 + 既存2(弱体化・回収・防御)
  fdebt: { name: '未来の前借り', ids: [].concat(...['fdscout', 'fdsummoner', 'fdreviver', 'fdtrader', 'fdguard', 'fdburner', 'fdexecutor', 'fdguide'].map((i) => [i, i, i]), ['fdrecorder', 'fdrecorder', 'fdbarrier', 'fdbarrier', 'dmbu', 'dmdust']) },   // 下級24+汎用の除外参照4+Ｂ・Ｕ1+Ｓ・Ｕ1(虚無の観測者・空白の執行者と入れ替え。Ｓ・Ｕは除外されると戻る。除外されると互いの山札を3枚除外=除外を一気に貯める)(ドローしすぎない構築)
  kigai: { name: '機骸昇神', ids: [].concat(...['wailghost', 'undertaker', 'collector', 'returnghost', 'lastknight', 'skeleton', 'hunter', 'luckyrat', 'mercenary', 'sanctuary'].map((i) => [i, i, i])) },   // 新規下級なし・エクストラ10枚がテーマ(pickExtras の kg 指定)。墓地の回収・蘇生を軸にした構築(sim/kigai_sim.js: 平均到達Lv7.9・Lv.Ⅹ到達14%)
  starter: { name: '入門', ids: [].concat(...['dragon', 'heir', 'commander', 'sanctuary', 'chainguard', 'wither', 'ancient', 'skeleton', 'hunter', 'ice'].map((i) => [i, i, i])) },   // v3.9: 初回の相手にもなる基本デッキ。効果が単純(破壊・ダメージ・強化・回復・引く)で、呪文も仕掛けも使う。HARD対HARDの勝率52%(sim/starter_sim.js)   // v3.9 新3デッキ(下級8種×3=24枚 + 既存カード6枚)。sim/tri_sim.js
  paradox: { name: '矛盾する世界', ids: [].concat(...['pdupside', 'pdjester', 'pdlogic', 'pdwitness', 'pdsaint', 'pdknight', 'pdstairs', 'pdking'].map((i) => [i, i, i]), ['underdog', 'underdog', 'mercenary', 'mercenary', 'shieldbearer', 'luckyrat']) },
  ikkan: { name: '一閃の剣豪', ids: [].concat(...['ikapprentice', 'ikiai', 'ikronin', 'ikinsight', 'ikmaster', 'ikguard', 'ikvoid', 'ikmuto'].map((i) => [i, i, i]), ['merchant', 'merchant', 'lastknight', 'lastknight', 'mercenary', 'shieldbearer']) },
  sumi: { name: '墨影の妖', ids: [].concat(...['smfox', 'smshade', 'smoni', 'smmist', 'smsnake', 'smtengu', 'smmiko', 'smfade'].map((i) => [i, i, i]), ['undertaker', 'undertaker', 'undertaker', 'skeleton', 'skeleton', 'wailghost']) } };
/* v3.9: No.061 戦場の伝令は廃止(強すぎる)。基本デッキの汎用枠は別の汎用カードに置き換える */
for (const [k, rep] of [['fire', 'arbiter'], ['forest', 'mercenary'], ['grave', 'mercenary'], ['spell', 'mercenary'], ['trap', 'mercenary'], ['generic', 'mercenary']]) W3.DECK_PRESETS_V39[k] = { name: W3.DECK_PRESETS_BASE[k].name, ids: W3.DECK_PRESETS_BASE[k].ids.map((i) => (i === 'herald' ? rep : i)) };
/* v3.9: 廃止した戦場の伝令を、どのデッキからも外す(同じ枚数を、そのデッキに入っていない汎用カードで補う) */
/* v3.9h 零墓の戒律: 墓地を浄化する回し方。電力のAI端末4種(GPT・Claude・Gemini・MOTHER)を3枚ずつ入れ、エクストラの復元母機「リブート」で墓地を山札へ戻す。
 * 出張札(死霊の王・還りの亡霊)と、ATK上げだけの下級(白光の守護者・白銀の修道女・戒律の番人・無垢の執行者)・聖域の司祭1枚を抜き、墓地を浄化できる嘆きの小亡霊(No.030)を3枚入れて30枚に合わせる */
/* v3.20 Gemini3枚を抜き、墓所の帰還者1・墓喰らいの徘徊者2を入れた(Gemini・並列端末は墓地を3枚肥やすため、墓地0枚の戒律と噛み合わない)。※実際のゲームではこの定義が使われる(UIは全フラグ有効で呼ぶので、V34の定義は上書きされる) */
W3.DECK_PRESETS_V39.zero = { name: '零墓の戒律', ids: [].concat(...[['zgknight', 3], ['zgjudge', 3], ['zgherald', 3], ['zgsaint', 3], ['zgfallen', 1], ['gcrewind', 2], ['gctoken', 3], ['aigpt', 3], ['aiclaude', 3], ['gravereturner', 1], ['gravefeeder', 2], ['aimother', 3]].map(([id, n]) => Array(n).fill(id))) };
W3.retireHerald = function (b) {   // 廃止カード(戦場の伝令 / v3.14 森の狩人)を、どのデッキからも外して汎用カードに置き換える
  const RET = ['herald', 'hunter'], out = {}; for (const k in b) {
    const d = b[k]; if (!d.ids.some((i) => RET.includes(i))) { out[k] = d; continue; }
    const cnt = {}; for (const i of d.ids) cnt[i] = (cnt[i] || 0) + 1;
    const pool = ([]).concat(['mercenary', 'arbiter', 'traveler', 'merchant', 'underdog', 'lastknight', 'shieldbearer']);
    const ids = d.ids.map((i) => { if (!RET.includes(i)) return i; const r = pool.find((x) => (cnt[x] || 0) < 3); cnt[r] = (cnt[r] || 0) + 1; return r; });
    out[k] = Object.assign({}, d, { ids });
  } return out;
};
W3.DECK_PRESETS_V39.spell = { name: W3.DECK_PRESETS_V39.spell.name, ids: W3.DECK_PRESETS_V39.spell.ids.map((i) => (i === 'echo' ? 'lastknight' : i)) };   // v3.14 No.037 反響の賢者は廃止: 魔法連鎖の3枚は最後の騎士に置き換える
if (!W3.AR_ON) delete W3.DECK_PRESETS_V39.arena;   // v3.14 闘技場の連勝者は非公開中。W3.AR_ON=true で公開
if (!W3.RES_ON) delete W3.DECK_PRESETS_V39.resource;   // v3.9j: 機械の資源(資)デッキは保留中(「最後の指揮者」→MOTHER版に差し替えたため)。W3.RES_ON=true で復活
W3.DECK_PRESETS = W3.DECK_PRESETS_BASE;
{ const _dp = W3.deckPresets; W3.deckPresets = function (...a) { const r = _dp.apply(this, a); if (W3.FOREST_ON || !r.forest) return r; const c = Object.assign({}, r); delete c.forest; return c; }; }   // v3.15 No.4「森林展開」は廃止(カードは残す。番号4は欠番)。W3.FOREST_ON=true でテスト・シミュレーション用に復活
W3.randomDeck = function (rng, ids) {
  const pool = []; for (const id of ids) pool.push(id, id, id);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, CFG.DECK);
};

/* ---------- AI ---------- */
const KB = { sweep: 20, mill: 18, selfmill: 8, search: 25, draw: 20, recruit: 30, removal: 35, revive: 25, burn: 15, control: 28, copyatk: 10, drain: 20, forced: 25, clone: 12, static: 15, buff: 8, freeze: 15, grow: 15, debuff: 10, copy: 10, util: 8, heal: 0 };
const lateBonus = (d) => (d.monster.selfBonus && d.n ? (d.n.cap ? d.n.cap / 2 : d.monster.grow ? d.n.gCap / 2 : d.monster.statKey === 'revenge' ? d.n.bonus / 3 : 0) : 0);   // v1.5: 成長(上限の半分)・復讐(条件つきなので1/3)も評価に入れる   // 伸びしろ(大器晩成)を評価に加える
const monsterScore = (d) => (d.atk + lateBonus(d)) / 8 + (KB[d.monster.kind] || 0) / 2;
const cardValue = (d) => (d.atk + lateBonus(d)) / 10 + (KB[d.monster.kind] || 0);
const TRAP_SC = { redirect: 48, clone: 36, wipe: 75, mill: 35, negateAttack: 60, destroy: 55, bounce: 55, negate: 50, debuff: 45, recruit: 45, revive: 40, burn: 40, copy: 40, draw: 30, buff: 30 };
const trapScore = (d) => TRAP_SC[d.trap.kind] || 35;
const ownCards = (g, p) => { const P = g.p[p]; return [].concat(P.deck, P.hand, P.field.map((m) => m.inst), P.traps.map((t) => t.inst), P.grave); };
const counterMode = (g, p, thr) => ownCards(g, p).filter((i) => isCounter(i.def)).length >= thr;   // 自分のデッキ(自分の札は知っている)にカウンター持ちが一定枚数以上 → 迎え撃つ構え
const isCounter = (d) => !!(d.monster.counter || d.monster.ambush);   // v1.6: 仕掛けの発動・不発動で働く札(迎撃成長/連環/鎖盾/待ち伏せ)

function ready(g, p) { return g.p[p].field.filter((m) => !m.attacked && m.frozenUntil !== g.turn && g.graveThemeOk(p, m)); }
function puppetMagic(g, p, d, w) {   // v1.8 傀儡支配の呪文: 相手の大型が場にいるときだけ価値がある(いなければ温存)
  const e = d.magic, me = g.p[p], op = g.p[1 - p], rd = ready(g, p), rsum = rd.reduce((a, m) => a + g.atk(m), 0);
  const maxEnemy = op.field.reduce((a, m) => Math.max(a, g.atk(m)), 0);
  switch (e.kind) {
    case 'control': {
      const c = e.ctl || { key: 's', noAtk: false }; const T = op.field.filter((m) => g.canControl(p, m, d.n[c.key])); if (!T.length) return 0;
      if (c.hp && me.hp <= c.hp + 150) return 0;
      const top = Math.max(...T.map((m) => g.atk(m))), lastBlock = op.field.length === 1;   // 相手の場が奪った1体だけなら、ほかの攻撃役がそのままダイレクトアタックできる
      const direct = lastBlock ? rsum : 0;
      if (c.noAtk) return lastBlock && rsum >= 150 ? w('ctlNoAtk', 30) + Math.min(direct, op.hp) / 5 : 6;
      return w('ctlM', 52) + top / 5 + Math.min(direct, op.hp) / 6 - (c.hp ? 10 : 0);
    }
    case 'copyatk': { const gain = Math.min(300, maxEnemy) - Math.min(...rd.map((m) => g.atk(m)).concat([9999])); return rd.length && gain >= 100 ? w('cpyM', 40) + gain / 6 : 8; }
    case 'freeze': return op.field.some((m) => g.atk(m) >= 250 && m.frozenUntil < g.turn + 1) ? w('frzM', 44) : 0;
    case 'debuff': return op.field.some((m) => g.atk(m) >= 250) && rd.length ? w('dbfM', 42) : 8;
    default: return null;
  }
}
/* ---- v2.0 AIデッキ: 山札・電力・リーサルを見て、危険な大技は勝てるときだけ使う ---- */
function aiMagic(g, p, d, w) {
  const me = g.p[p], op = g.p[1 - p], k = d.id, deck = me.deck.length, lp = me.hp;   // v3.23 電力はLPに置き換え
  const lowDeck = deck <= w('aDeckLow', 3);
  const react = me.field.filter((m) => m.def.theme === '電' && m.def.monster.on && m.def.monster.on.MAGIC).length;   // AI呪文に反応する端末が場にいる枚数
  const chain = lp <= 300 ? 0 : react * w('aReact', 14);   // 電力が少ないときは、呪文に反応する端末(電力を払う)を当てにしない
  if (k === 'aimother') { const n = new Set(me.grave.filter((i) => i.def.theme === '電' && !i.regen && !i.def.exec && !i.def.extra && !['aioverclock', 'aireboot', 'aipatch', 'aifinal', 'aimother'].includes(i.id)).map((i) => i.id)).size; return lp > 400 && n > 0 && me.field.length < 5 ? 48 + 10 * Math.min(3, n) : 0; }   // 電力が苦しいときに、墓地の端末を最大3体まとめて蘇生するまくり札
  if (k === 'aifinal') return op.hp <= 400 ? 900 : 0;
  if (k === 'aioverclock') return op.hp <= 300 ? 900 : (lp >= 400 && deck >= 14 && op.hp <= 650 ? w('aOver', 70) : 0);
  if (k === 'aireboot') return !lowDeck && deck >= w('aRebootDeck', 12) && g.p[p].grave.filter((i) => i.def.theme === '電' && !i.regen).length >= 2 ? w('aReboot', 50) : 0;
  if (k === 'aipatch') return 10;
  if (k === 'aixkiller') return op.field.length && lp >= 300 ? w('aKill', 66) + Math.max(...op.field.map((m) => g.atk(m))) / 8 + chain : 0;
  if (k === 'aixassault') return me.field.some((m) => m.def.theme === '電' && !m.attacked) && lp >= 300 ? w('aOrder', 44) + chain : 0;
  if (k === 'aixguard') return (op.field.length ? 50 : 0) + chain;
  if (d.magic.kind === 'selfmill') return (lowDeck ? 0 : w('aGpu', 62)) + chain;
  if (d.magic.kind === 'draw' || d.magic.kind === 'search') return lowDeck ? 0 : (d.magic.kind === 'draw' ? 46 : 52) + chain - (deck <= 12 ? 14 : 0);
  if (d.magic.kind === 'revive') return 50 + chain + (me.hand.length <= 2 ? 10 : 0);
  if (d.magic.kind === 'burn') return (op.hp <= 450 ? 95 : 34) + chain;
  if (d.magic.kind === 'freeze') return (op.field.length ? 52 : 0) + chain;
  return 30 + chain;
}
/* 「このターンだけ」ATKを増減する呪文の価値: 攻撃できないターン(先攻1ターン目)・攻撃できる味方がいない・強化しても戦闘の結果が変わらない(勝敗が変わらず、直接攻撃もない)ときは0。
 * 価値 = 強化で「負け/引き分け→勝ち」に変わる戦闘 + 直接攻撃・勝てる戦闘で増えるダメージ(全体強化は対象の数だけ) */
const BURN = () => !!(typeof process !== 'undefined' && process.env && process.env.AIPW === 'burn') || !!(W3.AI_CFG && W3.AI_CFG.aiBurn);   // 電力を積極的に使って、苦しい場面でまくり札を狙う方針(測定用に切り替え)
const LEGACY = typeof process !== 'undefined' && process.env && process.env.LEGACYAI;   // 測定用: 旧COM(無駄の修正前)と比べる
function tempAtkScore(g, p, d, w, sign) {
  if (LEGACY) return sign > 0 ? (ready(g, p).length ? 46 : 8) : (g.p[1 - p].field.length && ready(g, p).length ? 46 : 8);
  if (g.turn === 1) return 0;
  const rd = ready(g, p), op = g.p[1 - p]; if (!rd.length) return 0;
  const e = d.magic, mm = /[+＋-](\d+)/.exec(e.text || ''), b = (mm ? +mm[1] : (d.n && (d.n.buff || d.n.down)) || 0) * sign; if (!b) return 0;
  const all = /全て/.test(e.text || ''); let flips = 0, dmg = 0;
  const per = [];
  for (const r of rd) {
    const a = g.atk(r); let v = 0, f = 0;
    if (sign > 0) {   // 自分の攻撃側を強化
      if (!op.field.length) v = Math.min(b, Math.max(0, op.hp));
      else { const wins = op.field.filter((t) => a > g.atk(t)); const flip = op.field.filter((t) => a <= g.atk(t) && a + b > g.atk(t));
        if (flip.length) { f = 1; v = a + b - Math.min(...flip.map((t) => g.atk(t))); } else if (wins.length) v = b; }   // 勝てる戦闘ならダメージが増える
    } else if (op.field.length) {   // 相手の守り側を弱体: 倒せない相手が倒せるようになる
      const flip = op.field.filter((t) => a <= g.atk(t) && a > g.atk(t) + b); if (flip.length) { f = 1; v = -b; } }
    per.push([v, f]);
  }
  per.sort((x, y) => y[0] - x[0]); const use = all || sign < 0 ? per : per.slice(0, 1);
  for (const [v, f] of use) { dmg += v; flips += f; }
  if (!dmg && !flips) return 0;
  return w('tmpBase', 36) + flips * 12 + Math.min(40, dmg / 12);
}
function magicScore(g, p, d, w, wl) {
  if (d.theme === '輪' && wl) return wl(g, p, d, w);
  if (d.theme === '電') return aiMagic(g, p, d, w);
  const e = d.magic, me = g.p[p], op = g.p[1 - p];
  const maxEnemy = op.field.reduce((a, m) => Math.max(a, g.atk(m)), 0);
  if (d.theme === '傀') { const v = puppetMagic(g, p, d, w); if (v != null) return v; }
  switch (e.kind) {
    case 'search': return w('mSearch', 52);
    case 'draw': return w('mDraw', 48);
    case 'removal': return w('mRemoval', 45) + maxEnemy / 10;
    case 'revive': { if (!LEGACY && /手札に加える/.test(e.text || '')) { const gv = me.grave.filter((i) => !i.def.extra).reduce((a, i) => Math.max(a, cardValue(i.def)), 0); return gv > cardValue(d) + 6 ? w('mRevive', 55) : 6; } return w('mRevive', 55); }   // 墓地から手札に戻す呪文は、使った札自身より価値の高い札が墓地にあるときだけ(同じ札の拾い直しを繰り返さない)
    case 'buff': { if (/このターン/.test(e.text || '')) return tempAtkScore(g, p, d, w, +1); return ready(g, p).length ? w('mBuff', 46) : 8; }   // 「このターン」だけの強化は、今ターン攻撃して効果が出るときだけ使う
    case 'debuff': { if (/このターン/.test(e.text || '')) return tempAtkScore(g, p, d, w, -1); return op.field.length && ready(g, p).length ? w('mDebuff', 46) : 8; }
    case 'burn': return op.hp <= 450 ? 95 : 30;
    case 'heal': return me.hp <= 600 ? 50 : 6;
    case 'freeze': return op.field.length ? 38 : 0;
    case 'copy': return 40;
    case 'sweep': return op.field.length - me.field.length >= w('sweepGap', 2) ? w('mSweep', 75) : 30;
    case 'mill': return op.deck.length <= 12 ? 78 : op.deck.length <= 18 ? 42 : 30;
    case 'selfmill': return me.deck.length <= 10 ? 0 : 14;
    default: return 28;
  }
}

W3.AI_CFG = { aiBurn: true, wHard: { sumBase: 46, mSearch: 60, tFuture: 1 }, wNormal: { trapFloorN: 0, tFuture: 1 }, hold: 3, holdHand: 3, setK: 0, setBias: 30, holdTraps: [4, 3, 2], holdTrapsHard: [4, 2, 2], atkRiskN: 0 };   // v1.4: 相手の伏せ札が多いほど召喚を控え、余り札を呪文・仕掛けに回す   // v1.3: 相手に伏せ札があれば場3体で止め、余り札を仕掛けに回す(NORMAL/HARD)   // hold>0: 相手に伏せ札/大量の手札がある時、場がhold体以上なら召喚を控える(NORMAL/HARD)
W3.makeAI = function (level, seed, cfg) {
  cfg = Object.assign({}, W3.AI_CFG, cfg || {});
  const LV0 = { EASY: 0, NORMAL: 1, HARD: 2 }[level];
  const WB = Object.assign({}, (LV0 === 2 ? cfg.wHard : cfg.wNormal) || {}, cfg.w || {});   // 調整用の重み(既定は従来の値)
  const w = (k, d) => (WB[k] != null ? WB[k] : d);
  const rng = W3.mulberry32((seed >>> 0) ^ 0x9e3779b9);
  const LV = { EASY: 0, NORMAL: 1, HARD: 2 }[level];
  const ri = (n) => Math.floor(rng() * n);
  const best = (opts, score, floor) => {           // 最大スコアを選択(同点はランダム)。floor未満のものは選ばない(-1)
    let bs = -1e9, bi = []; opts.forEach((o, i) => { const s = score(o, i); if (s > bs + 1e-9) { bs = s; bi = [i]; } else if (Math.abs(s - bs) < 1e-9) bi.push(i); });
    if (floor != null && bs < floor) return -1;
    return bi[ri(bi.length)];
  };
  const endIdx = (opts) => opts.findIndex((o) => o.act === 'end');

  /* ---- v1.7 機竜(合成を主役にする判断) ---- */
  /* v3.30 黒鋼の換装竜: 換装形態は、相手の盤面に合うものだけ出す(強襲=小型が多い / 斬撃=大型がいる / 重砲=破壊できる小型がいる / 要塞=自分のHPが低い・押されている)。ユニットは、場に素体がいるとき(または素体を出す前に)優先して出す */
  const ctFuse = (g, p, o, d) => {
    const P = g.p[p], O = g.p[1 - p], fo = O.field.filter((x) => !g.immune(x)), mx = fo.reduce((a, x) => Math.max(a, g.atk(x)), 0), small = fo.filter((x) => g.atk(x) <= 250).length;
    if (P.fusedOnce && P.fusedOnce.t === g.turn) return -1e9;   // 機竜と同じく、COMは1ターンに1回だけ換装する
    switch (d.id) {
      case 'xcvassault': return fo.length ? 78 + Math.min(small, 3) * 6 : (O.hp <= 400 ? 92 : 70);
      case 'xcvblade': return fo.length ? (mx >= 250 ? 94 : 70) : 54;
      case 'xcvcannon': return fo.some((x) => x.def.atk <= 100) ? 90 : (O.hp <= 150 ? 95 : 56);
      case 'xcvfort': return P.hp <= 500 ? 92 : (fo.reduce((a, x) => a + g.atk(x), 0) >= 500 ? 78 : 52);
      case 'xcvfinal': return fo.length && P.hp > 500 ? 104 : -1e9;
    }
    return 60;
  };
  const lqFuse = (g, p, o, d) => {   // v3.31 気紛れの融解: 墓地が育つほど前向きに。型は盤面で選ぶ
    const P = g.p[p], O = g.p[1 - p], fo = O.field.filter((x) => !g.immune(x)), gr = P.grave.filter((i) => !i.def.extra).length;
    if (P.fusedOnce && P.fusedOnce.t === g.turn) return -1e9;
    const base = 58 + Math.min(gr, 6) * 3 + (P.deck.length > 6 ? 4 : -6);
    switch (d.id) {
      case 'xlqrage': return base + (fo.length && fo.every((x) => g.atk(x) <= 200) ? 18 : (fo.length ? 4 : 10));
      case 'xlqshell': return base + (P.hp <= 500 ? 20 : (fo.length >= 2 ? 12 : 2));
      case 'xlqmend': return base + (P.hp <= 700 ? 14 : 0) + (P.grave.some((i) => i.def.theme === '融' && !i.def.extra) ? 4 : -4);
      case 'xlqlab': return base + (P.hand.length <= 2 ? 16 : 0);
    }
    return 60;
  };
  const ctSummon = (g, p, d) => {
    const P = g.p[p], fieldHas = (id) => P.field.some((m) => !m.ctrl && m.def.id === id), handHas = (f) => P.hand.some(f), isUnit = /^cv(assault|blade|cannon|fort)$/.test(d.id);
    if (d.id === 'cvbase') return (handHas((i) => /^cv(assault|blade|cannon|fort)$/.test(i.def.id)) || P.field.some((m) => /^cv(assault|blade|cannon|fort)$/.test(m.def.id)) ? 40 : 12) - (fieldHas('cvbase') ? 30 : 0);
    if (isUnit) return fieldHas('cvbase') && !fieldHas(d.id) ? 46 : (handHas((i) => i.def.id === 'cvbase') ? -4 : -14);
    return 0;
  };
  const matBonusVal = (g, p, def) => { const b = def.monster.matBonus; if (!b) return 0; return (b.atk || 0) * 1.2 + (b.guard ? 40 : 0) + (b.salvage && g.p[p].grave.some((i) => i.def.theme === '機' && !i.def.extra) ? 45 : 0); };
  const fuseMats = (g, p, o, d) => {   // この合成で実際に使う素材: 必須パーツ + (ボーナス持ちを優先し、弱い札から)
    const x = d.extra; let c = o.cands.slice(); const mats = [];
    for (const id of x.need || []) { const m = c.find((y) => y.def.id === id); if (m) { mats.push(m); c = c.filter((y) => y !== m); } }
    c.sort((a, b) => (g.atk(a) + (KB[a.def.monster.kind] || 0) - matBonusVal(g, p, a.def)) - (g.atk(b) + (KB[b.def.monster.kind] || 0) - matBonusVal(g, p, b.def)));
    return mats.concat(c.slice(0, x.n - mats.length));
  };
  function mechFuse(g, p, o, d) {
    const O = g.p[1 - p], mats = fuseMats(g, p, o, d), x = d.extra;
    let atkB = 0, guard = (d.n && d.n.guard) || 0, bonusV = 0; for (const m of mats) { const b = m.def.monster.matBonus; if (b) { atkB += b.atk || 0; guard += b.guard || 0; } bonusV += matBonusVal(g, p, m.def); }
    const res = Math.min(x.atkCap != null ? x.atkCap : 9999, d.atk + atkB); const foes = O.field.slice().sort((a, b) => g.atk(b) - g.atk(a));
    const lost = mats.reduce((a, m) => a + g.atk(m) * 0.5 + (KB[m.def.monster.kind] || 0) * 0.3, 0);
    const reach = P_ready(g, p, mats).reduce((a, m) => a + g.atk(m), 0) + res;   // 合成後に攻撃できるATK合計(合成体を含む)
    let eff = 0;
    switch (d.id) {
      case 'xvice': eff = O.field.length === 0 ? res * w('viceEmpty', 0.8) : 25 + (foes[0] && g.atk(foes[0]) < res ? 30 : 0); break;
      case 'xbastion': eff = (foes.length ? 28 : 0) + 30; break;
      case 'xzenon': eff = 30 + (O.hp <= 150 ? 600 : 0) + (O.hp <= 150 + res && !O.field.length ? 300 : 0); break;
      case 'xtrinity': eff = foes.length ? 45 + g.atk(foes[0]) / 3 : 0; break;
      case 'xomega': { const k = foes.slice(0, 2); eff = k.reduce((a, m) => a + g.atk(m) / 2 + 25, 0) - res * w('omegaSd', 0.45); if (O.field.length <= k.length && reach >= O.hp) eff += 600; break; }   // 自壊するぶん差し引く。相手の場を空にして致死に届くなら大きく加点
      default: break;
    }
    const wipe = foes.length > 0 && d.id !== 'xvice' ? 0 : 0;
    let wait = 0;   // 手札の機竜を出せば、もっと大きな合成(3体以上)ができ、相手の場に対処すべき相手がいるなら、小さな合成を待つ
    if (x.n === 2 && foes.length >= 1 && !(O.hp <= res * 1.5)) { const P = g.p[p]; const room = Math.max(0, 5 - P.field.length); const h = P.hand.filter((i) => i.def.theme === '機' && !i.def.extra).length; const f = P.field.filter((m) => m.def.theme === '機').length;
      if (P.extra.some((i) => i.id === 'xtrinity') && f + Math.min(h, room) >= 3 && f < 3) wait = w('fuseWait', 60); }
    if (x.n === 3 && foes.length >= 2) { const P = g.p[p]; const room = Math.max(0, 5 - P.field.length); const h = P.hand.filter((i) => i.def.theme === '機' && !i.def.extra).length; const f = P.field.filter((m) => m.def.theme === '機').length;   // 相手の場が2体以上: オメガ(4体)で一掃できるなら3体合成を待つ
      if (P.extra.some((i) => i.id === 'xomega') && f + Math.min(h, room) >= 4 && f < 4) wait = Math.max(wait, w('fuseWaitOmega', 60)); }
    const gain = res + eff + bonusV * 0.5 + guard * 18 - lost * 1 + wipe - wait;
    return gain > w('fuseMin', 190) ? 70 + gain / 5 : -1e9;
  }
  const P_ready = (g, p, mats) => g.p[p].field.filter((m) => !m.attacked && m.frozenUntil !== g.turn && g.graveThemeOk(p, m) && !mats.includes(m));
  const fuseFodder = (g, p, d) => {   // 合成の材料になる下級を場に出す価値。必要な数だけ出す(余った下級は、攻撃されるたびにATK差ぶんのダメージを受ける負債になる)
    const P = g.p[p]; const ex = P.extra.filter((i) => (i.def.extra.once || i.def.extra.grave) && i.def.extra.theme === d.theme); if (!ex.length || d.extra) return 0;
    const same = P.field.filter((m) => m.def.theme === d.theme).length; const fusedNow = P.fusedOnce && P.fusedOnce.t === g.turn;
    const want = Math.min(3, Math.max(...ex.map((i) => i.def.extra.n)));   // 3体合成(トリニティ)まで見据える。4体(オメガ)は場が空いていて相手の場が広いときだけ
    if (fusedNow) return d.atk <= 100 ? w('fuseExtraPen', -35) : 0;   // 今ターンはもう合成した: 下級をこれ以上並べない
    if (same >= want || P.field.length >= 5) return d.atk <= 100 ? -25 : 0;
    return 38 + (d.monster.matBonus ? 12 : 0) + (same >= 1 ? 8 : 0);
  };

  /* ---- v1.8 傀儡支配: 召喚時効果は、使える相手がいるときだけ出す(いなければ温存して、仕掛けや呪文に回す) ---- */
  const dval = (g, m) => cardValue(m.def) + g.atk(m) / 5;
  const pairVal = (g, A, B) => { const a1 = g.atk(A), a2 = g.atk(B); return a1 > a2 ? dval(g, B) : a1 < a2 ? dval(g, A) : dval(g, A) + dval(g, B); };
  function puppetSummon(g, p, d) {   // (w は makeAI の重み関数)
    const m = d.monster, P = g.p[p], O = g.p[1 - p]; let T = []; if (m.target) { try { T = m.target(g, { player: p, def: d, mon: null }); } catch (e) { T = []; } }
    if (m.target && !T.length) return w('pupHold', -48);
    const rsum = P.field.filter((x) => !x.attacked && x.frozenUntil !== g.turn).reduce((a, x) => a + g.atk(x), 0), lastBlock = O.field.length === 1;
    switch (m.kind) {
      case 'control': { const top = Math.max(...T.map((x) => g.atk(x))); return m.ctl && m.ctl.noAtk ? (lastBlock && rsum >= 150 ? 12 + Math.min(rsum, O.hp) / 6 : -34) : 30 + top / 6 + (lastBlock ? Math.min(rsum, O.hp) / 8 : 0); }
      case 'drain': return 14 + Math.min(100, Math.max(...T.map((x) => g.atk(x)))) / 5;
      case 'forced': { let b = 0; for (const A of T) for (const B of T) if (A !== B) b = Math.max(b, pairVal(g, A, B)); return 18 + b / 3; }
      case 'freeze': return 8;
      case 'clone': return 12 + Math.min(250, Math.max(...T.map((x) => x.def.atk))) / 10;
      case 'copyatk': { const mx = O.field.reduce((a, x) => Math.max(a, g.atk(x)), 0), gain = Math.min(300, mx) - d.atk; return gain >= 100 ? gain / 6 : -30; }
      case 'buff': return 35;
      default: return 0;
    }
  }
  /* ---- v1.9 魔女: 呪文を撃つ順番(2枚目・3枚目に意味がある)と、魔女を場に出すタイミング ---- */
  const wOn = (g, p) => g.p[p].field.filter((m) => m.def.theme === '女');
  function witchSpell(g, p, d, hands) {   // 次に撃つ呪文が「このターン n 枚目」。場の魔女がその枚数に反応するなら、撃つ価値が上がる
    const P = g.p[p], next = P.magics + 1, W = wOn(g, p); if (!W.length) return 0; let b = 0;
    for (const m of W) { const t = m.def.monster; if (!t.on || !t.on.MAGIC) continue;
      if (t.witchAll) { if (g.limitUsed(p, 'wguren') < (m.def.n.cap || 2)) b += w('wAll', 35); continue; }
      const need = t.witch3 ? 3 : 2; if (next === need && P.optN[m.def.id] !== g.turn) b += t.witch3 ? w('wGrand', 90) : w('wNth', 110); }
    if (next === 1 && hands >= 2 && W.some((m) => m.def.monster.witch2 || m.def.monster.witch3)) b += w('wFirst', 50);   // 2枚目に繋げるため、まず1枚目を撃つ
    if (d.magic.kind === 'burn') b += w('wBurnS', 14);
    return b;
  }
  function witchSummon(g, p, d) {
    const P = g.p[p], n = wOn(g, p).length, sp = P.hand.filter((i) => i.def.theme === '女').length; let b = 0;
    if (n < 3) b += w('witSum', 0);
    if (d.id === 'wgrand') b += (sp >= 2 ? w('witGrand', 22) : -10);
    if (d.id === 'wmoon') b += (P.magics >= 1 ? 14 : 0);
    if (d.id === 'wcat' || d.id === 'wraven') b += w('witFam', 10);
    return b;
  }
  function aiSummon(g, p, d) {   // v2.0 AI端末は、ATK0なので場に出しても損がない。反応する端末(AI呪文に反応/防壁)は、場に出して初めて価値が出る
    const P = g.p[p], m = d.monster, onF = P.field.filter((x) => x.def.theme === '電').length; let b = 0;
    if (m.on && m.on.MAGIC) b += w('aSumReact', 48); if (m.shield) b += w('aSumShield', 40);
    if (m.useful) b += m.useful(g, p) ? w('aSumUse', 52) : -w('aSumNo', 12);   // 端末の召喚時効果(電力の条件つき)が今使えるなら出す
    if (d.exec) { const lpc = (d.n && d.n.lp) || 0; b += w('aSumExec', 60) + (d.id === 'aixkiller' && g.p[1 - p].field.length && P.hp >= 400 ? 30 : 0) - (P.hp <= 300 ? 40 : 0); if (lpc && P.hp - lpc < 200 && g.p[1 - p].hp > 300) b -= 400; }   // 召喚時に電力を払う実行機械は、払うと電力0で自分のターンを終える(=敗北)ときは出さない
    if (onF >= 4) b -= 20; if (P.deck.length <= 8 && (d.id === 'aireboot' || d.id === 'aioverclock' || d.id === 'aifinal')) b -= 80;
    if (d.id === 'aireboot' && P.deck.length < 14) b -= 60;
    return b;
  }
  function aiFuse(g, p, o, d) {   // 電力を払う合成: 足りないもの(防御・山札・攻撃力)を補うときだけ。電力が残らないなら使わない
    const P = g.p[p], O = g.p[1 - p], x = d.extra, left = P.hp - (x.payLP || 0); if (left < 300) return -1e9;
    const mats = o.cands.slice().sort((a, b) => g.atk(a) - g.atk(b)).slice(0, x.n), lost = mats.reduce((a, m) => a + g.atk(m), 0) * 0.5 + mats.filter((m) => m.def.exec).length * 40;
    const est = Math.min(d.n.pcap, d.n.pk * left), foes = O.field.slice().sort((a, b) => g.atk(b) - g.atk(a)); let eff = 0;
    if (d.id === 'xaifort') eff = (foes.some((m) => g.atk(m) >= 250) ? 90 : 0) + (P.hp <= 500 ? 90 : 0) + (foes.length >= 3 ? 40 : 0);
    else if (d.id === 'xairestore') eff = P.deck.length <= w('aRestoreDeck', 9) && P.grave.length >= 4 ? 260 : (P.deck.length <= 13 && P.grave.length >= 6 ? 40 : -200);
    else if (d.id === 'xaicmd') { const ex = P.field.filter((m) => m.def.exec).length; eff = ex * 45 + (P.grave.some((i) => i.def.exec) && P.field.length < 5 ? 60 : 0) - (ex === 0 ? 120 : 0); }
    const gain = est * 0.6 + eff - lost; return gain > w('aFuseMin', 110) ? 70 + gain / 5 : -1e9;
  }
  /* ---- v2.2 終焉の輪廻: 墓地(=ATK)と山札(=寿命)の釣り合いを見る ---- */
  const wlGraveTarget = (g, p) => { const ex = g.p[p].extra.filter((i) => i.def.extra.grave); return ex.length ? Math.max(5, Math.min(...ex.map((i) => i.def.extra.grave)) + 1) : 6; };
  function godDescend(g, p, o, d) {   // 神降臨: 出せるときは基本的に出す。どの神竜かは、相手の場と自分の手札・場から選ぶ
    const O = g.p[1 - p], P = g.p[p]; let v = 220 + d.atk / 8;
    if (d.id === 'ggeiselk') v += O.field.length ? 26 + Math.min(40, g.atk(O.field.slice().sort((a, b) => g.atk(b) - g.atk(a))[0]) / 8) : 0;   // 突破: 相手に場があるほど価値が高い
    if (d.id === 'gastrazel') v += Math.min(O.field.length, 3) * 12 + (O.field.length >= 2 ? 10 : 0);   // 制圧: 相手の場が多いほど
    if (d.id === 'gleviathanos') v += (P.hand.length <= 2 ? 22 : 0) + (P.deck.length > 8 ? 6 : -30);   // 持久: 手札が少ないとき・山札に余裕があるとき
    if (!O.field.length && P.field.length <= 3 && g.p[1 - p].hp > 600) v -= 0;
    return v;
  }
  function mazeFuse(g, p, o, d) {   // 伏せ直せる札(墓地の伏魔・未再設置)が多く、伏せ枚数が少ないほど価値が高い。素材のATKが高い(伏せ枚数で伸びた)ときは惜しむ
    const P = g.p[p], reuse = g.graveDenied(p) ? 0 : P.grave.filter((i) => i.def.theme === '伏' && !i.def.extra && !i.rset).length, k = Math.min(d.n.reset || 0, reuse), T = P.traps.length;
    const mats = o.cands.slice().sort((a, b) => g.atk(a) - g.atk(b)).slice(0, o.need), lost = mats.reduce((a, m) => a + g.atk(m), 0);
    const val = k * 60 + (T < 4 ? 15 : 0) + d.atk / 4 - lost * 0.3;
    return k >= 1 && val > 45 ? 50 + val : -1e9;
  }
  /* ---- v2.7 ラストアンサー: 専門家の選択。見えている情報(相手の場・墓地の枚数・伏せ枚数・自分のHPと山札)だけで、条件が合うものを選ぶ。相手の手札や伏せ札の中身は見ない ---- */
  /* v2.7 ラストアンサー: 専門家の素材になる下級を、常に2体以上場に切らさない。合成するたびに素材2体を失うので、下級を出す・呼ぶ価値は「場の下級が少ないほど」高い */
  function answerBonus(g, p, o, d) {
    const P = g.p[p], lows = P.field.filter((m) => m.def.answer && !m.def.extra).length, hasX = P.extra.length > 0;
    const need = !hasX ? -40 : lows < 2 ? w('anNeed2', 90) : lows < 3 ? w('anNeed3', 40) : -15;
    if (o.act === 'summon') return need;
    if (o.act === 'magic' && /^(recruit|revive)$/.test(d.magic.kind)) return lows < 2 && P.field.length < 5 ? need : -10;
    if (o.act === 'magic' && d.magic.kind === 'search') return lows < 2 ? 20 : 0;
    return 0;
  }
  /* ---- v2.8 呪契の継承商団: 戦闘で倒されて後続を呼ぶ価値と、強制交換コンボ ---- */
  const lgRecruitable = (g, p, m) => g.p[p].deck.length >= 4 && g.canSummon(p) && (g.p[p].deck.some((i) => i.def.lg && !i.def.extra && i.def.atk <= 150));
  function legacyAtk(g, p, a, t, a1, a2) {   // 戦闘で倒されて得をする(継承)ことを、攻撃の評価に入れる。null=いつもの評価
    const lgOwn = (m) => m.def.monster.legacy && m.inst.owner === p;
    if (t.inst.owner === p && lgOwn(t) && t.ctrl && a1 >= a2 && lgRecruitable(g, p)) return 180 + (a1 > a2 ? 10 : 0);   // 相手に渡した自分の継承持ちを、受け取った強い召喚で倒す(交換コンボ)
    if (lgOwn(a) && a1 < a2 && !a.ctrl && lgRecruitable(g, p) && g.p[p].hp > w('lgHpMin', 250) && g.p[p].deck.length >= w('lgDeckMin', 8)) return w('lgSuicide', 42) + Math.min(20, a2 / 20);   // 倒されても後続が来るので、強い相手にぶつかる(HPと山札に余裕があるとき)
    return null;
  }
  /* v3.16 反逆の意志: 現在のLP帯で札の価値が変わる。LPが高いうちは効果の出ない札を温存し、低いほど効果の大きい札を優先する。LPを払う札は、払って残りが十分あるときだけ(自傷で即死しない) */
  const NV_COST = { nvrush: 200, nvlamp: 100, nvboy: 100 };
  function nvBonus(g, p, o, d) {
    const t = W3.nvTier(g, p), P = g.p[p], hp = P.hp;
    if (o.act === 'magic') {
      const cost = NV_COST[d.id];
      if (cost) { const oppAtk = g.p[1 - p].field.reduce((a, m) => a + g.atk(m), 0); if (hp - cost < 201 || hp - cost <= oppAtk || P.deck.length < 6) return -1e9; return 18 + (t >= 1 ? 10 : 0); }
      if (t === 0) return -1e9;   // LPが高いうちは、呪文の効果がほぼ出ない
      return [0, 15, 45, 95][t];
    }
    const fam = d.monster.text;
    const weakAtZero = !/ATK-100|破壊/.test(fam) || /回収|味方/.test(fam);
    return (t === 0 && weakAtZero ? -12 : 0) + t * 14;
  }
  /* v3.16 Ｓ・Ｕデッキ: Ｓ・Ｕ(ATK0)が場に溜まったら、合成の素材にする(ログの人間の動き)。出す順の工夫は、測定で勝率が上がらなかったので入れない */
  const DIM_FUSE = { horde: 88, twinunion: 78, triunion: 92, paladin: 84 };
  function dimBonus(g, p, o, d) {
    const P = g.p[p], id = d.id;
    if (id === 'dmferry' && o.act === 'summon') {   // 2026-12-27 彼方への渡し守: 差し出せるＳ・Ｕ(帰還する)が場にいるときに出す。Ｓ・Ｕがいないのに味方がいると、その味方を失うので控える
      const others = P.field.filter((m) => !m.ctrl); if (!others.length) return { add: 0 };
      return { add: others.some((m) => m.def.monster && m.def.monster.comeback) ? 24 : -70 };
    }
    if (!(id in DIM_FUSE) && id !== 'dmdust') return null;
    if (!P.hand.concat(P.field, P.deck, P.grave, P.banish).some((i) => i.def.id === 'dmdust')) return null;
    const dust = P.field.filter((m) => m.def.id === 'dmdust' && !m.ctrl).length;
    if (o.act === 'fusion') { const k = DIM_FUSE[id]; return k && dust >= d.extra.n ? { fuse: k } : null; }
    if (o.act !== 'summon' || id !== 'dmdust') return null;
    const pair = P.extra.some((i) => i.def.id in DIM_FUSE && dust + 1 >= i.def.extra.n && dust + 1 <= i.def.extra.n + 0);
    return { add: pair ? 22 : 0 };
  }
  function legacyBonus(g, p, o, d) {
    const P = g.p[p], O = g.p[1 - p];
    const gain = (m) => { const mine = P.field.filter((x) => !x.ctrl && !x.def.token); if (!mine.length) return 0; const give = Math.min(...mine.map((x) => g.atk(x))); const best = O.field.filter((x) => !x.ctrl && !x.def.token && !g.immune(x)).reduce((q, x) => Math.max(q, g.atk(x)), 0); return best - give; };
    if (d.id === 'lgjester') { const okx = P.field.length + (o.act === 'summon' ? 1 : 0) >= 1 && O.field.length > 0 && gain() > 40; if (o.act === 'summon') return okx ? 60 : -10; if (o.act === 'magic') return okx ? 55 + Math.min(40, gain() / 4) : -1e9; }
    const lows = P.field.filter((m) => m.def.lg && !m.def.extra && !m.ctrl).length;
    if (o.act === 'summon') return lows < 3 ? 35 : 5;
    return 0;
  }
  /* ---- v3.1 知識の飽食: 相手にドローさせる価値は、(1)相手の山札が少ない(山札切れ) (2)手札の閾値5/8/11を超えて、こちらの条件付き効果が使えるようになる、のどちらか。見えているのは枚数だけ ---- */
  function overBonus(g, p, o, d) {
    const P = g.p[p], O = g.p[1 - p], H = O.hand.length, D = O.deck.length; const kind = o.act === 'summon' ? d.monster.kind : d.magic.kind;
    const payoff = P.extra.some((i) => i.def.theme === '飽') || P.field.some((m) => m.def.theme === '飽' && /collector|binder|witch|scribe/.test(m.def.id)) || P.hand.some((i) => /ovcollector|ovbinder|ovwitch/.test(i.id));
    let b = 18; const lowsF = P.field.filter((m) => m.def.ov && !m.def.extra && !m.ctrl).length;
    if (o.act === 'summon') b += lowsF < 2 ? w('ovBodyBonus', 40) : -w('ovBodyPen', 48);   // ATKの低い下級は、合成の素材として2体いれば足りる。余った札は仕掛けとして伏せる(守りの要)
    if (kind === 'oppdraw') {
      const k = /2枚/.test((o.act === 'summon' ? d.monster.text : d.magic.text).split('。')[0]) ? 2 : 1;
      const TT = (W3.OV_T ? [W3.OV_T.t1, W3.OV_T.t2, W3.OV_T.t3] : [5, 8, 11]);
      const lows = P.field.filter((m) => m.def.ov && !m.def.extra && !m.ctrl).length + (o.act === 'summon' ? 1 : 0);
      const tgt = lows >= 3 && P.extra.some((i) => i.def.id === 'xovangel') ? TT[2] : TT[1];   // 今ターン使える一番大きな手札条件まで届かせる。それ以上は与えない(相手の大量展開を許すだけ)
      if (D <= 10) b += D <= 6 ? 90 : 45;   // 山札切れ狙い: 引かせるほど終わりに近づく
      else if (H >= tgt) b -= 70;
      else if (H + k >= tgt && H + k <= tgt + 2) b += 50;
      else if (H + k < tgt) b += 8;
      if (P.hp <= 300) b -= 60; else if (P.hp <= 500 && H >= 5) b -= 25;
      if (o.act === 'magic' && D > 10) b -= w('ovMagicPen', 22) + (P.traps.length < 3 ? w('ovTrapFirst', 40) : 0) + (lowsF < 2 && P.hand.some((i) => i.def.ov && !i.def.extra && i.id !== d.id) ? w('ovBodyFirst', 45) : 0);   // 合成の素材(下級2体)を先に出す   // 呪文で使うより、仕掛けとして伏せたほうが守りになるカードが多い
      if (d.id === 'ovlast' && D > d.n.low && o.act === 'summon') b -= 60;
    }
    return b;
  }
  function overFuse(g, p, o, d) {
    const P = g.p[p], O = g.p[1 - p], H = O.hand.length, D = O.deck.length; let ok = false, v = 0;
    switch (d.id) {
      case 'xovliber': ok = H >= (W3.OV_T ? W3.OV_T.t1 : 5); v = 100 + (P.hp <= 600 ? 25 : 0); break;   // 初期の持久戦補助: HPが減ったときだけ。飽和(8枚)を狙える間は、より強い専門家を待つ
      case 'xovakasha': ok = H >= (W3.OV_T ? W3.OV_T.t2 : 8) && O.field.length > 0; v = 120 + 18 * Math.min(2, O.field.length) + O.field.slice(0, 2).reduce((a, m) => a + g.atk(m) / 20, 0); break;
      case 'xovgrimoire': ok = H >= (W3.OV_T ? W3.OV_T.t2 : 8) && O.field.length > 0; v = 105 + 20 * Math.min(4, O.field.length); break;
      case 'xovobserver': ok = D <= d.n.low; v = D <= 3 ? 220 : 120; break;
      case 'xovangel': ok = H >= (W3.OV_T ? W3.OV_T.t3 : 11) && O.field.length > 0; v = 140 + 25 * Math.min(2, O.field.length); break;
    }
    const mats = o.cands.slice().sort((a, b) => g.atk(a) - g.atk(b)).slice(0, o.need), lost = mats.reduce((a, m) => a + g.atk(m), 0) * 0.3;
    if (ok) return 75 + (v - lost) / 4;
    return !O.field.length && d.atk >= 200 ? w('ovFallback', 56) : -1e9;   // 条件に合わなければ出さない(相手の場が空のときだけ、攻撃役として)
  }
  /* ---- v3.2 神を超える写身: 戦闘では相手のATK+10になる(攻撃でも防御でも)。大きい相手を倒すほど得。戦闘破壊耐性が残っている相手には攻撃しない ---- */
  /* ---- v3.3 永劫輪廻(ウロボロス): 墓地の輪廻の枚数が揃うまで強い効果を温存し、揃ったら使う。山札が少ないときは墓地を増やさず、戻して補充する ---- */
  const UR_NEED = { urflow: 1, urbud: 3, urreflux: 2, urlib: 1, urguard: 2, ursoul: 3, urlife: 2 };
  const urGrave = (g, p) => g.p[p].grave.filter((i) => i.def.ur && !i.def.extra).length;
  function uroBonus(g, p, o, d) {
    const P = g.p[p], O = g.p[1 - p], gN = urGrave(g, p), dk = P.deck.length; let b = 8;
    if (d.id === 'urseed') return b + (dk >= 12 && gN < 6 ? 45 : dk <= 9 ? -80 : -12) + (o.act === 'summon' ? 12 : 0);
    const k = o.act === 'summon' ? d.monster.kind : d.magic.kind;
    if (o.act === 'summon') { const need = UR_NEED[d.id] || 0; if (gN < need) b -= 42; }   // 効果が使えないなら、召喚で使わず取っておく
    if (k === 'removal') b += O.field.length ? 42 + Math.min(40, O.field.reduce((q, m) => Math.max(q, g.atk(m)), 0) / 8) : -50;
    else if (k === 'bounce') b += O.field.length ? 25 + Math.min(30, O.field.reduce((q, m) => Math.max(q, g.atk(m)), 0) / 10) : -50;
    else if (k === 'debuff') b += O.field.length ? 18 : -30;
    else if (k === 'heal') b += P.hp <= 600 ? 35 : P.hp >= 900 ? -18 : 6;
    else if (k === 'draw') b += dk <= 10 ? 24 : 6;
    if (dk <= 8 && gN >= 2) b += 10;   // 山札が少ないときは、戻す効果を優先(山札切れを防ぐ)
    return b;
  }
  function uroFuse(g, p, o, d) {
    const P = g.p[p], O = g.p[1 - p]; let v = -1e9;
    const mats = o.cands.slice().sort((a, b) => g.atk(a) - g.atk(b)).slice(0, o.need), lost = mats.reduce((a, m) => a + g.atk(m), 0) * 0.3;
    const gN = urGrave(g, p) + mats.filter((m) => m.def.ur && !m.def.extra && !m.def.token).length;   // 素材は先に墓地へ送られるので、その分も戻せる枚数に数える
    if (d.id === 'xurspirit') v = gN >= 3 ? 100 : -1e9;
    else if (d.id === 'xursaint') v = gN >= 3 && O.field.length ? 110 + 15 * Math.min(2, O.field.length) : -1e9;
    else if (d.id === 'xuruboros') v = gN >= 4 && O.field.length ? 160 + 30 * Math.min(2, O.field.length) : -1e9;
    return v - lost > 60 ? 75 + (v - lost) / 4 : -1e9;
  }
  /* v3.4 神を超える写身(下級): 召喚時の効果は条件つき。条件が今は満たされないなら、召喚してもただの小さな体になるので、仕掛けや後の召喚にとっておく(1ターン目に流形の観測者を出す、など)。条件は、カード自身の定義(on.SUMMON)に仮の召喚を当てて確かめる */
  function copycatBonus(g, p, o, d) {
    if (o.act !== 'summon') return 0;
    if (d.id === 'ccremnant') return g.p[p].field.some((m) => m.def.ace) ? w('ccCondOk', 18) : -w('ccCondNo', 55);   // 残滓回収体: エースが場にいるときの回収役。エースがいないうちは出しても意味がない
    const f = d.monster && d.monster.on && d.monster.on.SUMMON; if (!f) return 0;
    let ok = true; try { const fm = { owner: p, def: d, uid: -1, onField: true }; ok = !!f(g, fm, { mon: fm, type: 'SUMMON', player: p, from: 'hand' }); } catch (e) { ok = true; }
    return ok ? w('ccCondOk', 18) : -w('ccCondNo', 55);
  }
  /* ---- v3.4 零墓の戒律: 「墓地0枚で強い。1枚でも落ちれば崩れる」。墓地が0枚(完全無垢)のあいだは、ATKの上がる下級・効果の働く召喚を優先し、呪文(使うと墓地へ落ちる)は控える。
   墓地が落ちたら、召喚時の浄化(聖女・失墜の司祭)で戻す。合成は、浄化の手段があるときだけ(合成の素材は墓地へ行く)。仕掛けは、守らないと損をするときだけ使う。 */
  /* ---- v3.12 月輪の輪廻: 月相(墓地の種類数)を意識して使う。軽い評価だけ。相手の非公開情報は見ない ---- */
  function lunaGoal(g, p) {   // 出したい竜に合わせて、墓地の種類数をあと何枚ぶん動かしたいか(+は増やす・-は減らす・0は今ちょうど)。竜が出せない状況では null
    const P = g.p[p]; const dr = P.extra.filter((i) => i.def.luna && i.def.extra); if (!dr.length) return null;
    const mats = P.field.filter((m) => m.def.luna && !m.def.extra && !m.ctrl).length + P.hand.filter((i) => i.def.luna && !i.def.extra).length;
    const N = W3.lunaPhase(g, p).n; let best = null;
    for (const d of dr) { const ph = d.def.extra.lunaPh, need = d.def.extra.n; if (mats < need) continue; const mn = 8 + ph; let t; if (N < mn) t = mn; else { const up = (ph - N % 4 + 4) % 4, dn = (N % 4 - ph + 4) % 4; t = (N - dn >= mn && dn < up) ? N - dn : N + up; } const dl = t - N, cost = Math.abs(dl) - (ph === 2 ? 1.5 : ph === 1 ? 1 : ph === 3 ? 0.5 : 0); if (!best || cost < best.cost) best = { dl, cost }; }
    return best ? best.dl : null;
  }
  /* v3.13 月輪デッキ: 墓地肥やし(山札を墓地へ送る札)を少し意識する。墓地の異なる名前が8種類に届くまで */
  function lunaMill(g, p, o, d) {
    if (d.luna || d.extra || o.act === 'fusion') return 0; const P = g.p[p];
    if (!(P.extra.some((i) => i.def.luna && i.def.extra) || P.field.some((m) => m.def.luna && !m.def.extra && !m.ctrl))) return 0;
    if (d.id !== 'wlbeetle' && d.id !== 'undertaker') return 0; if (P.deck.length <= 8) return 0;
    return W3.lunaPhase(g, p).n < 8 ? 18 : 0;
  }
  function lunaOpt(g, p, o, d) {
    const P = g.p[p], O = g.p[1 - p], q = W3.lunaPhase(g, p), goal = lunaGoal(g, p);
    if (o.act === 'fusion') return 130 + d.atk / 12;
    const base = o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1);
    if (base <= -1e8) return base;
    let b = 0; const on = d.lunaPh < 0 || d.lunaPh === q.ph;
    if (d.lunaPh >= 0) b += on ? 34 : (o.act === 'summon' ? -26 : 0);
    const id = d.id;
    if (id === 'lrabbit') { if (on && o.act === 'summon') b += goal != null && goal < 0 ? -14 : 8; }
    else if (id === 'lowl' || id === 'lferry') { const want = goal != null && goal < 0; const lowers = P.grave.some((i) => !i.def.extra && !i.def.token && P.grave.filter((x) => x.def.id === i.def.id).length === 1); if (id === 'lowl') b += want && lowers ? 40 : (q.n >= 8 && goal == null ? 6 : -22); else b += (goal != null && goal !== 0 ? 14 : 4); }
    else if (id === 'lmiko') b += o.act === 'summon' ? 14 : (q.ph === 0 ? 6 : 12);
    else if (id === 'lmoth') b += o.act === 'summon' && P.grave.some((i) => i.def.luna && !i.def.extra) ? 10 : 0;
    const have = new Set(P.grave.filter((i) => !i.def.extra && !i.def.token).map((i) => i.def.id)); let dl = 0;   // この手で、墓地の種類数がどれだけ動くかの見込み
    if (o.act === 'magic') dl = (have.has(id) ? 0 : 1) + (id === 'lowl' && P.grave.some((i) => i.def.luna && P.grave.filter((x) => x.def.id === i.def.id).length === 1) ? -1 : 0);
    else if (id === 'lrabbit' && on && g.p[p].deck.some((i) => !i.def.extra && !have.has(i.def.id))) dl = 1;
    else if (id === 'lowl' && P.grave.some((i) => !i.def.extra && P.grave.filter((x) => x.def.id === i.def.id).length === 1)) dl = -1;
    if (goal != null && goal !== 0 && dl !== 0) b += dl === goal ? 55 : Math.sign(dl) === Math.sign(goal) ? 12 : -20;
    if (goal === 0 && dl !== 0) b -= 70;   // 竜が出せる今の墓地の種類数・月相を崩さない
    if (o.act === 'summon' && goal != null && P.field.filter((m) => m.def.luna && !m.def.extra && !m.ctrl).length < 3) b += 16;   // 竜の素材になる月輪の下級を場に残す
    if (goal === 0 && o.act === 'summon' && d.lunaPh >= 0 && !on) b -= 8;   // 竜が出せる今の月相を崩さない
    if (goal === 0 && o.act === 'magic' && (id === 'lrabbit' || id === 'lowl')) b -= 30;
    return base + b;
  }
  const ZG_NEED_PURE = new Set(['zgpriest', 'zgjudge', 'zgnun', 'zgherald']);   // 召喚時の効果が墓地0枚を条件にするカード
  const ZG_PURIFIER = new Set(['zgsaint', 'zgfallen']);                         // 召喚時に墓地を浄化するカード
  const zgGrave = (g, p) => g.p[p].grave.length;
  const zgCanPur = (g, p) => g.limitUsed(p, 'zgpur') < 2 && g.p[p].grave.some((i) => !i.def.extra);
  const zgPurifierInHand = (g, p) => g.canSummon(p) && g.p[p].hand.some((i) => ZG_PURIFIER.has(i.def.id));
  function zgBonus(g, p, o, d) {
    const P = g.p[p], O = g.p[1 - p], n = zgGrave(g, p), isPure = n === 0, id = d.id;
    if (o.act === 'summon') {
      if (ZG_PURIFIER.has(id)) return n >= 1 && zgCanPur(g, p) ? w('zgPurSum', 70) + Math.min(n, 2) * 8 + (P.field.some((m) => m.def.extra && m.def.theme === '零') ? 40 : 0) : -w('zgPurNone', 35);
      if (id === 'zgjudge') return isPure && O.field.length ? w('zgOn', 40) + Math.max(...O.field.map((m) => g.atk(m))) / 10 : -w('zgOff', 30);
      if (id === 'zgnun') return isPure && P.field.length ? w('zgOn', 40) : -w('zgOff', 30);
      if (ZG_NEED_PURE.has(id)) return isPure ? w('zgOn', 40) : -w('zgOff', 30);
      if (id === 'zgguard') return isPure ? 25 : 0;
      return isPure ? 30 : 0;                         // ATKが墓地0枚で伸びる下級(騎士・番人・執行者): 無垢のうちに並べる
    }
    if (o.act === 'magic') {   // 呪文は使うと墓地へ落ちる。無垢を崩すので、よほどでなければ使わない
      if (ZG_PURIFIER.has(id) || id === 'zgwarden') return n >= 2 && zgCanPur(g, p) ? 20 : -60;   // 浄化の呪文は、呪文自身が落ちるので、墓地2枚以上のときだけ得
      if (isPure) { const bonusLost = P.field.reduce((a, m) => a + (m.def.zg && m.def.n && m.def.n.up ? m.def.n.up : 0), 0); return -w('zgSpell', 40) - bonusLost * 0.4 + (id === 'zgjudge' && O.field.length && Math.max(...O.field.map((m) => g.atk(m))) >= 250 ? 70 : 0); }
      return 0;
    }
    return 0;
  }
  /* v3.9h 零墓の戒律(プレイヤーの回し方を取り入れた): 墓地を落としてから、復元母機「リブート」(合成素材2体も墓地へ行く→墓地の最後の4枚を山札へ戻す)で、
   同じターンのうちに墓地を0枚へ戻して、無垢の効果を使う。嘆きの小亡霊は墓地の浄化役(呪文=墓地3枚除外+破壊、召喚=墓地のカードを手札へ)として使う。 */
  /* v3.9i 終わらぬ戦線のCPU: 召喚時の効果が働く下級を条件のそろっているうちに出す・集団戦術のしきい値(3・4体)に届く順に並べる・合成先は相手の最大ATKに届くかで選ぶ */
  function ewSummonBonus(g, p, d, n) {
    const P = g.p[p], gr = P.grave.filter((i) => i.def.ew && !i.def.extra).length, dk = P.deck.some((i) => i.def.ew && !i.def.extra), after = n + 1; let b = 0;
    if (d.id === 'ewradio') b += dk ? 34 : -10;
    else if (d.id === 'ewdraft') b += gr && n <= 3 ? 38 : -8;
    else if (d.id === 'ewsupply') b += P.hand.length <= 4 ? 24 : -6;
    else if (d.id === 'ewinf') b += n >= 1 && dk ? 30 : 4;
    else if (d.id === 'ewcmd') b += n >= 1 && g.p[1 - p].field.some((m) => m.def.atk <= 50 && g.atk(m) <= 50) ? 40 : 2;
    else if (d.id === 'ewarmor') b += after >= 3 ? 26 : -6;
    else if (d.id === 'ewcharge') b += after >= 4 ? 26 : -8;
    else if (d.id === 'ewmedic') b += gr && P.field.length >= 2 ? 10 : 0;
    return b;
  }
  function ilFuse(g, p, d) {   // v3.10 掌中の幻術: 合成先は、手札の枚数(補充・大技の条件)と相手の場で選ぶ
    const P = g.p[p], O = g.p[1 - p], h = P.hand.length, foes = O.field.length, foeMax = O.field.reduce((a, m) => Math.max(a, g.atk(m)), 0);
    const grL = P.grave.filter((i) => i.def.il && !i.def.extra).length, base = 60 + Math.max(-12, Math.min(20, (d.atk - foeMax) / 8));
    switch (d.id) {
      case 'xilthousand': return h <= 1 ? base + 22 : h === 2 ? base + 8 : base - 18;
      case 'xilmirror': return h >= 1 && foes ? base + 12 : base - 30;
      case 'xilfinale': return h === 0 && foes ? base + 30 : h >= 1 && grL ? base + 6 : base - 10;
      case 'xilfaceless': return base - 4 + (P.field.filter((m) => m.def.il).length >= 3 ? 8 : 0);
      case 'xilvoid': return h === 0 && grL ? base + 14 : h >= 1 && grL && g.canSummon(p) ? base + 8 : base - 8;
      default: return base; } }
  function ewFuse(g, p, d) {
    if (d.id === 'xewmeet') return 30;   // 居眠りの作戦会議: 弱いお遊び札(お互いに手札交換)。ほぼ選ばない
    const P = g.p[p], O = g.p[1 - p], n = d.extra.n, own = P.field.filter((m) => !m.ctrl && m.def.ew).length;
    const after = Math.max(0, own - n) + 1, thr = d.id === 'xewcaptain' ? 3 : 4, proj = d.atk + (/集団戦術/.test(d.monster.text) && after >= thr ? 100 : 0);
    const foeMax = O.field.reduce((a, m) => Math.max(a, g.atk(m)), 0), gr = P.grave.filter((i) => i.def.ew && !i.def.extra).length, dk = P.deck.some((i) => i.def.ew && !i.def.extra);
    let sc = 70 + Math.max(-15, Math.min(22, (proj - foeMax) / 8));
    if (!O.field.length) sc += 6;
    if (d.id === 'xewcaptain') sc += gr ? 10 : -6;
    if (d.id === 'xewdivision') sc += gr && P.field.length - n + 1 < 5 ? 16 : -4;
    if (d.id === 'xewhq') sc += dk ? 12 : -4;
    return sc;
  }
  const zgDeck = (g, p) => g.decks[p].includes('zgknight');
  const zgPureCards = (g, p) => g.p[p].hand.filter((i) => ZG_NEED_PURE.has(i.def.id) || i.def.id === 'zgknight' || i.def.id === 'zgexec').length;   // 手札の、墓地0枚で働く札の数
  function zgGhostBonus(g, p, o, d) {
    const n = zgGrave(g, p), O = g.p[1 - p];
    if (o.act === 'summon') return n >= 1 && g.p[p].grave.some((i) => !i.def.extra && i.def.atk <= 50) ? 35 : -10;   // 召喚時: 墓地のATK50以下を手札へ(墓地を減らす)
    return n >= 3 ? 30 + (O.field.length ? 15 : 0) : -1e9;   // 呪文: 墓地3枚を除外(墓地の浄化)して相手を破壊
  }
  function zgAiBonus(g, p, o, d) {   // 電力のAI端末(GPT・Claude・Gemini・MOTHER): 場に出して、リブートの素材(2体)にする。呪文でむやみに手札を使い切らない
    const P = g.p[p], hasR = P.extra.some((i) => i.def.id === 'xairestore') && true, onF = P.field.filter((m) => m.def.theme === '電' && !m.def.extra && !m.ctrl).length;
    if (o.act === 'summon') return hasR ? (onF < 2 ? 45 : 5) : 0;
    const otherAi = P.hand.filter((i) => i !== o.inst && i.def.theme === '電' && !i.def.extra).length;
    return (P.magics >= 2 ? -45 : 0) + (hasR && onF + otherAi < 2 && g.canSummon(p) ? 0 : (hasR && onF < 2 && otherAi >= 1 ? -20 : 0));
  }
  function zgRebootFuse(g, p, o, d) {   // 合成素材は墓地へ行くが、墓地の最後の4枚を山札へ戻すので、(今の墓地+素材)が4枚以内なら、墓地が0枚に戻る
    const need = o.need || 2, gn = zgGrave(g, p) + need, pure = zgPureCards(g, p);
    if (gn <= 4) return 120 + Math.min(3, pure) * 14 + (zgGrave(g, p) >= 1 ? 25 : 0) + (g.p[1 - p].field.length ? 10 : 0);   // 墓地が全部戻る: 無垢の札を続けて使える
    return gn <= 6 ? 55 : 30;                                                                                              // 一部だけ戻る
  }
  function zgGenOpt(g, p, o, d) {   // v3.9k 零墓の戒律の汎用2枚: 巻き戻しの書庫番(墓地の浄化+ドロー)・影呼びの見習い(無垢の影2体。大軍勢の素材)
    const P = g.p[p], n = zgGrave(g, p), room = 5 - P.field.length, tok = P.field.filter((m) => m.def.id === 'zgtoken' && !m.ctrl).length, army = P.extra.some((i) => i.def.id === 'xzgarmy');
    if (d.id === 'gcrewind') { const can = P.grave.filter((i) => !i.def.extra).length >= 2; if (o.act === 'summon') return can ? 46 + (n >= 3 ? 8 : 0) : -35; return can && n >= 3 ? 30 : -60; }
    if (o.act === 'summon') return room >= 2 ? (army && tok + 2 >= 4 ? 58 : army ? 44 : 32) : room >= 1 ? 18 : -30;
    return army && tok >= 2 && room >= 2 ? (n >= 1 ? 62 : 42) : -50;   // 呪文は自分が墓地へ落ちる。大軍勢の素材がそろうとき(すでに墓地があるときは安い)だけ
  }
  function zgFuse(g, p, o, d) {   // 合成は素材が墓地へ行き、基本ATKのまま出る。浄化の手段(手札の聖女・失墜の司祭で、浄化が残っている)があるときだけ
    if (d.id === 'xzgarmy') { const sh = o.cands.filter((m) => m.def.id === 'zgtoken').length, foe = g.p[1 - p].field.length; return sh >= 4 ? 96 + (foe ? 16 : 0) : -1e9; }   // 無垢の大軍勢: 影4体のときだけ(素材は墓地へ行かない)
    if (d.id === 'xzgreset') { const need3 = o.need || 3, gn = zgGrave(g, p) + need3; return gn <= 5 ? 70 + (125 - g.p[p].field.length * 5) / 4 : gn <= 7 ? 70 + 20 : -1e9; }   // 白紙の転生者: 素材ごと墓地をランダム5枚戻す。5枚以内なら確実に空
    const need = o.need || 2; const left = 2 - g.limitUsed(p, 'zgpur'); if (!g.canSummon(p) || left <= 0) return -1e9;
    const caps = [...new Set(g.p[p].hand.filter((i) => ZG_PURIFIER.has(i.def.id)).map((i) => i.def.id))].map((id) => (id === 'zgsaint' ? 2 : 1)).sort((a, b) => b - a).slice(0, left);   // 手札の浄化役で、今ターンに戻せる枚数
    if (caps.reduce((a, b) => a + b, 0) < zgGrave(g, p) + need) return -1e9;   // 合成で増える墓地を、戻しきれるときだけ合成する
    const mats = o.cands.slice().sort((a, b) => g.atk(a) - g.atk(b)).slice(0, need);
    const base = d.id === 'xzgking' ? 130 : d.id === 'xzgjudge' ? (g.p[1 - p].field.length ? 125 : 90) : 100;
    return 70 + (base - mats.reduce((a, m) => a + g.atk(m), 0) * 0.15) / 4;
  }
  function zgTrapWaste(req, p, cand, g) {   // 仕掛けは、発動すると墓地へ落ちて無垢が崩れる。自分の無垢の召喚体が守られない(攻撃対象が自分より強い攻撃をされる)ときだけ使う
    const d = cand.trap.inst.def; if (d.theme !== '零' || !g || zgGrave(g, p) !== 0 || d.trap.kind === 'purify') return false;
    const lost = g.p[p].field.reduce((a, m) => a + (m.def.zg && m.def.n && m.def.n.up ? m.def.n.up : 0), 0); if (lost < 150) return false;
    const ev = req.ev; if (ev && ev.type === 'ATTACK' && ev.target && ev.attacker && g.atk(ev.attacker) > g.atk(ev.target)) return false;
    return true;
  }
  /* ---- v3.5 魂狩りの記録: 戦闘で倒した累計(討伐数)で能力が解放される。討伐数の条件を満たさない札を出さず、倒せる戦闘を重視する ---- */
  const hunterOwner = (g, p) => { const P = g.p[p]; return P.field.some((m) => m.def.hn) || P.hand.some((i) => i.def.hn) || P.grave.some((i) => i.def.hn); };
  const HN_NEED = { hnrecorder: 1, hnstrategist: 1, hntracker: 3, hncollector: 1 };   // 召喚時の効果が討伐数を条件にする下級
  function huntKillBonus(g, p) { const k = g.p[p].kills || 0, nx = k + 1; return k === 0 ? w('hnFirst', 45) : (nx === 3 || nx === 5 || nx === 8) ? w('hnStep', 30) : w('hnMore', 8); }
  function hunterBonus(g, p, o, d) {
    const k = g.p[p].kills || 0;
    if (o.act === 'summon') {
      const need = HN_NEED[d.id]; if (need != null) return k >= need ? w('hnOn', 18) : -w('hnOff', 22);
      if (d.id === 'hnrookie') return k === 0 ? 12 : 4;   // 最初の1体を倒す準備
      return 0;
    }
    return 0;
  }
  function hunterFuse(g, p, o, d) {   // 合成は、討伐数の条件を満たしているときだけ(素材は墓地へ行くので、働かない合成は損)
    const k = g.p[p].kills || 0, need = d.id === 'xhngod' ? 8 : d.id === 'xhnking' ? 5 : 3; if (k < need) return -1e9;
    const mats = o.cands.slice().sort((a, b) => g.atk(a) - g.atk(b)).slice(0, o.need); const base = d.id === 'xhngod' ? 135 : d.id === 'xhnking' ? 120 : 100;
    return 70 + (base - mats.reduce((a, m) => a + g.atk(m), 0) * 0.12) / 4;
  }
  /* ---- v3.8 呪いの共鳴: コスト(HP・手札・味方・墓地)を払うカード。払いすぎて自滅しない・墓地の呪いを温存して呪詛返しに使う ---- */
  const crCount = (g, p) => g.p[p].grave.filter((i) => i.def.cr).length;
  const crField = (g, p) => g.p[p].field.filter((m) => m.def.cr && !m.ctrl).length;
  const crFodder = (g, p) => g.p[p].field.filter((m) => !m.ctrl && m.def.cr && !m.def.extra && !g.immune(m)).length;   // 気軽に破壊できる呪い下級(ATK0)
  function curseCostBad(g, p, text, ctx) {   // 払うと危険なコスト(自分の召喚体を破壊)なら true: 壊せるのが強い体だけなら使わない
    const c = g.p[p].field.filter((m) => !m.ctrl && !g.immune(m)); if (!c.length) return true;
    return Math.min(...c.map((m) => (m.def.cr && !m.def.extra ? 0 : g.atk(m) + 100))) >= 150;
  }
  /* ---- v3.9 未来の前借り: デッキ除外は山札を燃やす。山札が少ないのに除外を繰り返さない。除外が15に近いほどデッキ除外の価値が下がる(これ以上増やさなくても強い) ---- */
  function fdDeckCost(text) { const m = /デッキの上から(\d)枚を除外/.exec(text || ''); return m ? +m[1] : 0; }
  function fdCostBad(g, p, text, late) { const n = fdDeckCost(text); if (!n) return false; const left = g.p[p].deck.length; if (left <= n + (late ? 2 : 4)) return true; const O = g.p[1 - p]; return false; }
  function fdBonus(g, p, o, d) {
    const P = g.p[p], B = P.banish.length;
    if (o.act === 'summon') return (P.field.length < 4 ? 22 : 6) + (B >= 10 ? 6 : 0);
    if (fdCostBad(g, p, d.magic.text, false)) return -1e9;
    const dc = fdDeckCost(d.magic.text); return 10 - (dc && B >= 15 ? 14 : 0) - (dc && P.deck.length < 10 ? 10 : 0);
  }
  /* ---- v3.9 殲滅戦争: エース前は、異なる名前の下級を3種そろえる。エース後は呪文・仕掛け。死者への招待は、エースがいるときだけ使う ---- */
  function annAce(g, p) { return g.p[p].field.some((m) => !m.ctrl && m.def.monster.annAll); }
  function annBonus(g, p, o, d) {
    const P = g.p[p], O = g.p[1 - p];
    if (d.id === 'anrepair') { const ok = g.p[p].hp >= 100 && g.p[p].deck.length >= 4; const grave = g.p[p].grave.some((i) => i.def.id === 'xannihil'); if (o.act === 'summon') return grave && ok ? 70 : -30; return grave && ok ? 90 : -1e9; }   // 応急修復機竜: 壊れた殲滅機竜がいて、代償を払える余裕があるときだけ使う
    if (o.act === 'summon') { if (d.invite) return -70; const names = new Set(P.field.filter((m) => m.def.ann).map((m) => m.def.id)); if (names.has(d.id)) return -30; if (names.size >= 3) return 10; const hasWing = P.hand.some((i) => i.def.id === 'anwing') || names.has('anwing'); const wingLeft = P.deck.some((i) => i.def.id === 'anwing');
      if (d.id === 'anwing') return 110;   // 最優先: 断翼機竜(亀裂炉心機竜を呼び、1枚引いて2体そろう)
      if (d.id === 'anleg') return !hasWing && wingLeft ? 100 : 55;   // 断翼機竜が手札にないなら、断線脚部機竜でサーチ
      if (d.id === 'ancore') return 75;
      return 50; }
    if (o.act === 'magic') {   // 手札を温存する呪文: 回復・耐性・強襲支援は、理由があるときだけ使う
      const ace = P.field.find((m) => !m.ctrl && m.def.monster.annAll);
      if (d.id === 'anarmor') return P.hp <= 350 ? 20 : -1e9;   // 回復200は弱い: HPが危ないときだけ
      if (d.id === 'antail') return ace && !ace.guard && O.field.length >= 2 && P.hp > 400 ? -5 : -1e9;   // 耐性は、理由がなければ温存
    }
    return 0;
  }
  function inviteMagicBonus(g, p) {   // 敵を増やすのは、エースが場にいて、相手の召喚体が少ないときだけ(弱い召喚体を呼び戻して、戦闘破壊で育てる)
    const ace = g.p[p].field.find((m) => !m.ctrl && m.def.monster.annAll); if (!ace) return -1e9; const O = g.p[1 - p];
    const low = O.grave.filter((i) => !i.def.extra && !i.def.god && !i.def.token).reduce((a, i) => Math.min(a, i.def.atk), 1e9); if (low >= g.atk(ace)) return -1e9;
    return O.field.length <= 1 ? 30 : O.field.length <= 2 ? 10 : -1e9;
  }
  function annFuseScore(g, p) {
    const P = g.p[p], O = g.p[1 - p]; if (P.annPaid) return 120;   // 代償は払い済み
    if (P.hp < 400 || P.deck.length < 8) return -1e9;   // 起動すると半分になる: HPと山札に余裕がないと起動しない
    const foe = O.field.length; if (!foe && O.hp > 300) return 44; return 90 + Math.min(40, foe * 12);
  }

  /* ---- v3.9 仕掛け遊び: 伏せ札の価値と、捕食・回収・入替・伏せ方の判断(ルールベースの簡易スコア。相手の公開情報だけを見る) ----
   COMのモード W3.TT_AI_MODE: 0=単純(仕掛け遊びの専用判断なし) / 1=簡易(伏せ枚数と発動条件だけ) / 2=改善(相手盤面・伏せ札の価値・捕食価値を見る。既定)。デバッグ: W3.TT_DEBUG=true で W3.TT_LOG に判断理由 */
  const TTM = () => (W3.TT_AI_MODE == null ? 2 : W3.TT_AI_MODE);
  const ttLog = (g, p, msg) => { if (W3.TT_DEBUG) (W3.TT_LOG || (W3.TT_LOG = [])).push(`T${g.turn} P${p + 1}: ${msg}`); };
  const isTT = (x) => !!(x && x.def && x.def.tt);
  const ttOn = (g, p) => { const P = g.p[p]; const any = (x) => !!(x && x.def && (x.def.tt || x.def.ttg)); return LV >= 1 && TTM() >= 1 && (P.hand.some(any) || P.traps.some((t) => any(t.inst)) || P.field.some(any)); };
  function ttCond(g, p, d, n) {   // 伏せたとき(n枚目まで伏せた状態)の、その仕掛けの期待価値の補正
    const O = g.p[1 - p], full = TTM() >= 2;
    const fa = O.field.map((m) => g.atk(m)), mx = fa.length ? Math.max(...fa) : 0, seen = O.field.concat(O.grave).map((x) => (x.def ? x.def.atk : 0)), smx = seen.length ? Math.max(...seen) : 0;
    const gs = O.grave.filter((i) => !i.def.extra && !i.def.token).length;
    switch (d.id) {
      case 'ttgiant': return !full ? 10 : mx >= 350 ? 45 : smx >= 350 ? 20 : seen.length >= 3 ? -25 : 0;
      case 'tthorde': return !full ? 10 : O.field.length >= 4 ? 55 : O.field.length === 3 ? 38 : O.field.length === 2 ? 8 : -8;
      case 'ttmage': return !full ? 10 : O.hand.length >= 4 ? 15 : 8;
      case 'ttrevive': return !full ? 10 : gs >= 4 ? 30 : gs >= 2 ? 12 : -5;
      case 'ttlast': return !full ? 10 : O.field.length <= 2 ? 28 : 8;
      case 'ttpred': return n >= 2 ? 12 : -35;
      case 'ttswap': return n >= 2 ? 6 : -30;
      case 'ttclown': return n >= 2 ? 16 : -25;
      case 'ttcollect': return n >= 2 ? 10 : -25;
      case 'tttoy': return n >= 3 ? 38 : -12;
      case 'ttdoll': return n >= 3 ? 24 : -20;
      default: return 0;
    }
  }
  const ttImm = (g, p) => g.p[1 - p].field.some((m) => !m.ctrl && m.def.monster.trapImmune);   // 相手が仕掛け耐性(殲滅機竜)なら、伏せ札の価値は下がる
  const ttTrapV = (g, p, d, n) => trapScore(d) + ttCond(g, p, d, n) - (TTM() >= 2 && ttImm(g, p) ? 25 : 0);
  const ttKeep = (g, p, t) => (TTM() >= 2 ? ttTrapV(g, p, t.inst.def, g.p[p].traps.length) + (t.setTurn < g.turn ? 6 : 0) : 40);   // 残す価値(低いほど食べる・戻すに向く)
  const ttLow = (g, p) => { let b = null, v = 1e9; for (const t of g.p[p].traps) { const k = ttKeep(g, p, t); if (k < v) { v = k; b = t; } } return b ? { t: b, v } : null; };
  function ttSwapGain(g, p) {   // 入替の得: デッキの最良の仕掛け − いま伏せている最も低い仕掛け(自分のデッキの中身は自分で知っている)
    const lo = ttLow(g, p); if (!lo) return -1e9; const P = g.p[p], n = P.traps.length; let best = -1e9;
    for (const i of P.deck) { if (i.def.extra || i.def.id === lo.t.inst.def.id) continue; best = Math.max(best, ttTrapV(g, p, i.def, n)); }
    return best - lo.v;
  }
  function ttOpt(g, p, o, d) {   // 仕掛け遊び・条件特化カードの、召喚と呪文の使いどころ
    const P = g.p[p], O = g.p[1 - p], n = P.traps.length, full = TTM() >= 2, lo = ttLow(g, p), cheap = !lo ? false : (full ? lo.v <= (n >= 4 ? 70 : 42) : true), foe = O.field.some((m) => !g.immune(m) && g.atk(m) > 0);
    const sum = o.act === 'summon';
    const dep3 = n === 3 && (P.field.some((m) => m.def.id === 'ttdoll' || m.def.id === 'xtttoyking') || P.traps.some((t) => ['tttoy', 'ttdoll', 'ttclown'].includes(t.inst.def.id)));   // 3枚の条件に頼っているときは、食べて2枚にしない
    const lowHp = full && P.hp <= 300;   // 自分のHPが低いときは、伏せ札(防御)を減らさない
    const lethal = full && !O.field.length && P.field.reduce((a, m) => a + (m.attacked ? 0 : g.atk(m)), 0) >= O.hp;   // 直接攻撃で勝てるなら、伏せ札の整理はしない
    const imm = full && ttImm(g, p);
    const base = sum ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1);
    const mx = O.field.reduce((a, m) => Math.max(a, g.atk(m)), 0);
    let b = 0;
    const harm = lowHp || dep3 || lethal; const eatOk = cheap && !harm;
    switch (d.id) {
      case 'ttpred': b = sum ? (n === 0 ? 0 : n >= 2 && eatOk ? 32 + (n >= 3 ? 12 : 0) : harm ? -1e9 : -30) : (n >= 1 && eatOk && foe ? 14 : -1e9); break;
      case 'ttswap': b = sum ? (n === 0 ? 0 : ttSwapGain(g, p) >= (full ? 22 : 0) ? 40 : -30) : (full ? (lo && lo.v <= 20 && P.hand.length <= 2 ? 10 : -1e9) : (n >= 1 ? 0 : -1e9)); break;
      case 'ttclown': b = sum ? (n >= 3 && foe ? 46 : n >= 3 ? 8 : 0) : (n >= 3 && foe && P.field.some((m) => !m.attacked) ? 22 : -1e9); break;
      case 'ttcollect': b = sum ? (n >= 2 ? 36 : -8) : (full ? (lo && lo.v <= 18 && P.hand.length <= 2 ? 12 : -1e9) : (n >= 1 ? 0 : -1e9)); break;
      case 'tttoy': b = sum ? (!(n >= 1 && foe) ? 0 : n >= 2 && eatOk ? 34 : harm ? -1e9 : -30) : (n >= 2 && eatOk && P.hand.length <= 3 ? 16 : -1e9); break;
      case 'ttdoll': b = sum ? (n >= 3 ? 30 : -6) : (full ? -1e9 : (n >= 1 ? 0 : -1e9)); break;
      case 'ttgiant': b = sum ? (mx >= 350 ? 26 : -10) : (O.field.some((m) => g.atk(m) >= 300) ? 12 : -1e9); break;
      case 'tthorde': b = sum ? (O.field.length >= 3 ? 28 : -10) : (O.field.length >= 3 ? 14 : -1e9); break;
      case 'ttmage': b = sum ? (O.hand.length >= 5 ? 24 : -12) : (O.hand.length >= 4 ? 10 : -1e9); break;
      case 'ttrevive': b = sum ? (O.grave.some((i) => !i.def.extra && i.def.atk > 100) ? 14 : -10) : (O.grave.some((i) => !i.def.extra && i.def.atk > 100) ? 6 : -1e9); break;
      case 'ttlast': b = sum ? (O.field.length === 1 ? 22 : -12) : (O.field.length === 1 ? 14 : -1e9); break;
      default: b = 0;
    }
    if (sum && b > -1e8 && imm) b += 12;   // 相手が仕掛け耐性: 召喚(体)で戦う
    if (sum && b > -1e8 && d.tt && full && P.extra.some(isTT) && g.canSummon(p)) { const lows = P.field.filter((m) => isTT(m) && !m.def.extra).length; if (lows < 2) b += 30; }   // エクストラ(罠喰いの王・千変の玩具王)の素材をそろえる
    ttLog(g, p, `${d.name}(${sum ? '召喚' : '呪文'}) 伏せ${n}枚 最低価値${lo ? lo.v : '-'} → ${b <= -1e8 ? '使わない' : '+' + b}`);
    return b <= -1e8 ? b : base + b;
  }
  function ttFuse(g, p, d) {   // エクストラは、素材がそろえば基本的に出す(体が増える)。得が大きい条件のときに優先度を上げる
    const P = g.p[p], O = g.p[1 - p], n = P.traps.length, foe = O.field.length; ttLog(g, p, `合成候補 ${d.name}: 伏せ${n}枚 相手${foe}体`);
    switch (d.id) {
      case 'xttking': return n >= 1 && foe ? 82 : 62;
      case 'xtttoyking': return n >= 3 ? 78 : n >= 2 ? 72 : 62;
      case 'xttruler': return n >= 2 && foe ? 86 : 64;
      case 'xtthallow': return n >= 3 && foe ? 96 : 58;
      default: return 60;
    }
  }
  function ttAbility(g, p, o) {
    const P = g.p[p], O = g.p[1 - p], lo = ttLow(g, p); const foes = O.field.filter((m) => !g.immune(m)); if (!foes.length || !lo) return -1e9;
    const mx = foes.reduce((a, m) => Math.max(a, g.atk(m)), 0);
    if (o.mon.def.id === 'xttking') return lo.v <= 55 || (lo.v <= 75 && mx >= 250) ? 74 + mx / 10 - lo.v / 8 : -1e9;   // 伏せ札1枚と引き換えに相手の召喚体を1体壊す: 食べる札が弱いなら、ほぼ常に得
    if (o.mon.def.id === 'xttruler') { const low2 = P.traps.map((t) => ttKeep(g, p, t)).sort((a, b) => a - b); return P.traps.length >= 2 && low2[0] + low2[1] <= 90 && (mx >= 200 || foes.length >= 2) ? 62 + mx / 10 : -1e9; }
    return 0;
  }
  function ttTrapWaste(g, req, p, cand) {   // 伏せ札を食べる・戻す仕掛けは、効果が本当に必要なときだけ発動する
    if (TTM() < 2) return false; const ev = req.ev, id = cand.trap.inst.def.id; if (!ev) return false;
    const lo = ttLow(g, p); if (!lo) return false;
    if (id === 'ttpred') { const others = g.p[p].traps.filter((t) => t !== cand.trap); if (!others.length) return true; const kv = Math.min(...others.map((t) => ttKeep(g, p, t))); if (kv > 48) return true; if (ev.type !== 'ATTACK') return true; const a1 = g.atk(ev.attacker); if (ev.target) { const a2 = g.atk(ev.target); return !(a1 >= a2 && a1 - 200 < a2); } return a1 < 150; }
    if (id === 'ttswap') { const others = g.p[p].traps.filter((t) => t !== cand.trap); if (!others.length) return true; const kv = Math.min(...others.map((t) => ttKeep(g, p, t))); if (kv > 55) return true; return ev.type !== 'SUMMON' || g.atk(ev.mon) < 100; }
    return false;
  }


  /* ---- v3.9 復興の灯: 回復時効果を持つ召喚を先に出し、場にそろったら共通回復を使う。HPが満タン・勝てる盤面では回復しない ---- */
  const TEA_BOTH = { tplady: 1, tpguest: 1, tpnurse: 1, tpwaiter: 1 };   // 召喚時または呪文で、自分と相手を回復する札
  /* v3.21 三幕劇場: 召喚(S)・呪文(M)・仕掛け(T)の3役をそろえて三色を狙う。足りない役を埋める手を優先し、そろう手を最優先にする(公開情報だけ:自分の役の記録・場・手札) */
  const smV = (p) => { const v = W3.SM_VP; return v ? v[p] : 7; };   // 三幕劇場の思考の版(比較実験用。既定は全部入り)
  function smOpt(g, p, o, d) {   // v3.26: 色のカウンターをためる。いちばん少ない色を増やす手を少し優先(公開情報だけ: 自分のカウンター・場)
    const P = g.p[p], sum = o.act === 'summon', c = g.stageCnt(p), key = sum ? 'S' : 'M', mn = Math.min(c.S, c.M, c.T);
    const base = sum ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1);
    const actor = P.field.some((m) => !m.ctrl && m.def.stage && m.def.monster.ability) || sum;
    let b = 0;
    if (smV(p) & 8) { const o2 = ['S', 'M', 'T'].filter((k) => k !== key), need = Math.max(c[o2[0]], c[o2[1]]) - c[key]; if (c[key] === mn) { b += 10 + Math.min(12, 4 * Math.max(0, need)); if (actor && c[o2[0]] > mn && c[o2[1]] > mn) b += 34; } else if (c[key] >= mn + 2) b -= sum ? 4 : 10; return base + b; }
    if (c[key] === mn) { b += 8; const o2 = ['S', 'M', 'T'].filter((k) => k !== key); if (actor && c[o2[0]] > mn && c[o2[1]] > mn) b += 30; }   // この1手で1セットそろう
    else if (!sum) b -= 4;
    return base + b;
  }
  function smAbil(g, p, o) {   // 【上演】: 効き目があるときだけセットを払う
    const m = o.mon, P = g.p[p], O = g.p[1 - p], sets = g.stageSets(p), mxF = O.field.reduce((a, x) => Math.max(a, g.atk(x)), 0), mxM = P.field.reduce((a, x) => Math.max(a, g.atk(x)), 0);
    const fb = P.field.some((x) => !x.ctrl && x.def.id === 'xsmfinale') ? 50 : 0; const spare = (sets >= 2 ? 8 : 0) + fb / 5;
    const pre = (smV(p) & 2) && P.extra.some((i) => i.def.stage && g.fusionCheck(p, i).ok) && !P.field.some((x) => x.def.id === 'xsmfinale') ? 90 : 0;   // このあと合成の素材になるかもしれないので、先に上演しておく
    const r = smAbil0(g, p, o, m, P, O, sets, mxF, mxM, fb, spare); return r > 40 ? r + pre : r;
  }
  function smAbil0(g, p, o, m, P, O, sets, mxF, mxM, fb, spare) {
    switch (m.def.id) {
      case 'smlead': return O.hp <= 150 + fb ? 1e4 : 74 + spare + fb / 5;
      case 'smscript': { const dmg = 50 * (O.traps.length + 1); return O.hp <= dmg ? 1e4 : 58 + dmg / 6 + spare; }
      case 'smcritic': return mxF >= mxM && mxF > 0 ? 86 : mxF >= 150 ? 70 + spare : 40 + spare;
      case 'smtemplate': return 84 + spare;
      case 'smaudience': return 66 + spare;
      case 'smprompter': return P.hand.length <= 5 ? 64 + spare : 30;
      case 'smstagehand': return P.hand.length <= 5 ? 60 + spare : 28;
      case 'smcurtain': return P.hp <= 500 ? 78 : P.hp <= W3.CFG.HP - 250 ? 52 + spare : -1e9;
      case 'smapology': { if (!(smV(p) & 4)) return O.field.length && mxF >= mxM - 100 && P.field.some((x) => !x.ctrl) ? 68 + spare : 30;
        const mine = P.field.filter((x) => !x.ctrl).map((x) => g.atk(x)).sort((a, b) => b - a), fo = O.field.filter((x) => !g.immune(x)).map((x) => g.atk(x)).sort((a, b) => b - a);
        let k0 = 0, k1 = 0; for (let i = 0; i < Math.min(mine.length, fo.length); i++) { if (mine[i] > fo[i]) k0++; if (mine[i] > fo[i] - 150) k1++; }   // 強い順にぶつけたとき、倒せる数がいくつ増えるか
        return k1 > k0 ? 62 + 14 * (k1 - k0) + spare : sets >= 3 ? 34 : -1e9; }
      case 'smdirector': { if (!(smV(p) & 4)) return P.field.filter((x) => !x.ctrl).length >= 2 && O.field.length ? 44 + spare : sets >= 3 ? 36 : -1e9;
        const mine = P.field.filter((x) => !x.ctrl).map((x) => g.atk(x)).sort((a, b) => b - a), fo = O.field.map((x) => g.atk(x)).sort((a, b) => b - a);
        if (g.turn <= 1) return -1e9;
        if (!fo.length) { const tot = mine.reduce((a, b) => a + b, 0); return tot + 50 * mine.length >= O.hp && tot < O.hp ? 1e4 : mine.length >= 3 ? 46 + spare : sets >= 3 ? 34 : -1e9; }   // 相手の場が空: 直接攻撃が+50×体数
        let k0 = 0, k1 = 0; for (let i = 0; i < Math.min(mine.length, fo.length); i++) { if (mine[i] > fo[i]) k0++; if (mine[i] + 50 > fo[i]) k1++; }
        return k1 > k0 ? 60 + 14 * (k1 - k0) + spare : sets >= 3 ? 30 : -1e9; }
    }
    return 50;
  }
  /* v3.21 トランプ兵の王国: 役(同名3体=スリーカード・4体=フォーカード・3+2体=フルハウス)を、成立と見込みで判断する。公開情報だけ(自分の場・手札) */
  function pokerCnt(g, p) { const cn = {}; for (const m of g.p[p].field) if (!m.ctrl) cn[m.def.id] = (cn[m.def.id] || 0) + 1; return cn; }
  function pokerFuse(g, p, o, d) {
    const P = g.p[p], cn = pokerCnt(g, p), mx = Math.max(0, ...Object.values(cn)), grow = P.field.length <= 4 && g.limitUsed(p, 'tjGen') < 4 && P.hand.some((i) => i.def.trump && !i.def.extra && i !== o.inst);
    if (d.id === 'xpfour') return 142; if (d.id === 'xpfull') return 138;
    return grow && P.field.length <= 4 ? 64 : 118;
  }
  function tjOpt(g, p, o, d) {
    const P = g.p[p], sum = o.act === 'summon', cn = pokerCnt(g, p), mx = Math.max(0, ...Object.values(cn)), free = 5 - P.field.length, lim = 4 - g.limitUsed(p, 'tjGen');
    const base = sum ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1);
    const spawns = /出す/.test((sum ? d.monster.text : d.magic.text) || ''); let b = 0;
    if (spawns) { b = free >= 1 && lim >= 1 ? 26 + (mx === 2 ? 12 : mx === 3 ? 8 : 0) : -30; if (sum && free < 1) b = -1e9 + 0; }
    else b = 6;
    return base + b;
  }
  /* v3.21 漂流郵便局: 「戻す」ことの損得を評価する。場が空になる戻し方・戻す相手がいない呪文を避け、攻撃を終えた召喚体や召喚時効果の再利用を見込める戻しを評価する */
  function postOpt(g, p, o, d) {
    const P = g.p[p], sum = o.act === 'summon', base = sum ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1);
    const mine = P.field.filter((m) => !m.ctrl && m.def.post && !m.def.extra && !m.def.token), foeF = g.p[1 - p].field.length;
    const txt = (sum ? d.monster.text : d.magic.text) || '', rets = /手札に戻/.test(txt) && !/相手の召喚体1体を手札に戻/.test(txt.replace(/戻してもよい/g, ''));
    let b = 0;
    if (!sum && /自分の書斎下級1体を手札に戻/.test(txt)) { if (!mine.length) return -1e9; const spent = mine.filter((m) => m.attacked).length; b += spent ? 14 : (mine.length >= 2 ? 2 : (foeF ? -22 : -4)); b += P.hand.length >= 7 ? -14 : 0; }
    if (sum && rets) b += mine.length >= 1 ? 6 : 0;
    if (/特殊召喚/.test(txt) && g.limitUsed(p, 'postSp') >= 2) b -= 40;
    if (!sum && /攻撃|ATK/.test(txt) && !foeF) b -= 6;
    return base + b;
  }
  /* v3.23 五英の遺志: 英雄を墓地へ送るほど継承機が強くなる。序盤は英雄を戦わせ、継承機が場か手札にいて、英雄が攻撃を終えたら(または場が埋まったら)墓地へ送る */
  const HSV = { hsxblade: 30, hsxlife: 24, hsxwind: 22, hsxwisdom: 20, hsxshield: 14 };
  function hsDroid(g, p) { const P = g.p[p]; return P.field.some((m) => m.def.id === 'hsandroid') || P.hand.some((i) => i.def.id === 'hsandroid'); }
  function hsOpt(g, p, o, d) {
    const P = g.p[p], O = g.p[1 - p], sum = o.act === 'summon', id = d.id, hn = W3.hsHeroN(g, p), droid = hsDroid(g, p);
    const base = sum ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1);
    const fieldAndroid = P.field.some((m) => m.def.id === 'hsandroid'), nL = P.field.filter((m) => !m.ctrl && m.def.hs && !m.def.extra && m.def.id !== 'hsandroid').length;
    let b = 0;
    if (id === 'hsandroid') { if (sum) b += hn === 0 ? -14 : 8 * hn; else b -= 4; if (sum && fieldAndroid) b -= 10; }
    if (id === 'hsapprentice' && sum) b += P.deck.some((i) => i.def.id === 'hsandroid') && !droid ? 16 : -6;
    if (id === 'hsreclaimer') { const gl = P.grave.filter((i) => i.def.hs && !i.def.extra && i.def.id !== 'hsandroid').length, room = P.field.length <= 3 && g.limitUsed(p, 'hsSp') < 2, mates = P.field.filter((m) => !m.ctrl && m.def.hs).length; if (!gl || !room) { if (!sum) return -1e9; b -= 8; } else b += 14 + (mates >= 1 && !P.field.some((m) => m.def.hs && m.def.extra) ? 12 : 0); }
    if ((id === 'hsmechanic' || id === 'hsanchor') && !sum && !(P.grave.some((i) => i.def.hs && !i.def.extra && i.def.id !== 'hsandroid') || P.hand.length)) b -= 10;
    if ((id === 'hshealer') && P.hp > 900) b -= 14;
    if (/特殊召喚/.test((sum ? d.monster.text : d.magic.text) || '') && g.limitUsed(p, 'hsSp') >= 2) b -= 40;
    if (!sum && /攻撃|ATK/.test(d.magic.text || '') && !O.field.length) b -= 6;
    if (sum && !nL && !fieldAndroid && P.hand.some((i) => i.def.extra)) b += 0;
    return base + b;
  }
  function hsFuse(g, p, o, d) {
    if (d.id === 'hsxlast') { const O0 = g.p[1 - p]; return O0.deck.length <= 5 ? 5000 : 20; }   // v3.24 相手の山札を5枚削る=山札が5枚以下のときだけ、デッキ切れで勝てる。それ以外は継承機の能力と攻撃で押す(場の継承機・墓地の英雄を使い切らない)
    const P = g.p[p], O = g.p[1 - p], id = d.id, droid = hsDroid(g, p); let b = 120 + d.atk / 12;
    if (id === 'hsxwind') b += O.field.some((m) => g.atk(m) <= 150) ? 12 : 0;
    if (id === 'hsxlife') b += P.grave.some((i) => i.def.hs && !i.def.extra && i.def.id !== 'hsandroid') ? 10 : 0;
    if (id === 'hsxwisdom') b += P.deck.length > 6 ? 6 : -10;
    if (id === 'hsxblade') b += O.field.length ? 8 : 0;
    if (droid) b += (HSV[id] || 0) / 4;
    const nmat = P.field.filter((m) => !m.ctrl && m.def.hs && !m.def.extra && m.def.id !== 'hsandroid').length; if (nmat < 2) return -1e9;
    if (P.field.length >= 5 && nmat === 2) b += 0;
    return b;
  }
  function hsAbil(g, p, o) { const ks = W3.hsAbilAvail(g, p, o.mon); if (!ks.length) return -1e9; const O = g.p[1 - p], P = g.p[p], mxF = O.field.reduce((a, m) => Math.max(a, g.atk(m)), 0); const sc = (k) => k === 'bounce' ? 66 + mxF / 12 : k === 'revive' ? 74 + (P.field.length <= 2 ? 6 : 0) : k === 'draw' ? (P.hand.length >= 6 ? 30 : 68) : (O.field.length && !o.mon.attacked ? 52 : 18); return Math.max(...ks.map(sc)); }
  /* v3.22 虚偽の贈り物: ①(そろえる)は単独だと相手の弱い召喚体を強くするだけ。②③(最低を全員破壊/手札へ)か同士討ちが続くときだけ価値がある */
  function valOpt(g, p, o, d) {
    const P = g.p[p], F = g.p[1 - p].field, sum = o.act === 'summon', id = d.id;
    const base = sum ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1);
    const free = (k) => g.limitUsed(p, 'val_' + k + 'M') < 1 || g.limitUsed(p, 'val_' + k + 'S') < 1, inHand = (k) => P.hand.some((i) => i.def.id === k && i !== o.inst);
    const hi = F.reduce((a, m) => Math.max(a, g.atk(m)), 0), lo = F.length ? Math.min(...F.map((m) => g.atk(m))) : 0, spread = F.filter((m) => g.atk(m) < hi).length;
    const nLow = F.filter((m) => g.atk(m) === lo).length, sumLow = F.filter((m) => g.atk(m) === lo).reduce((a, m) => a + g.atk(m), 0);
    const follow = (inHand('valexec') && free('valexec')) || (inHand('valpost') && free('valpost')) || (inHand('jester') && F.length >= 2 && g.limitUsed(p, 'forced') < 1);
    let b = 0;
    if (id === 'valgiver') {
      if (F.length < 2 || !spread) return sum ? base - 30 : -1e9;   // 1体だけ・すでにそろっている → 効果は空振り
      b = follow ? 40 + spread * 12 : -26 - spread * 6;   // 続きがなければ相手を強くするだけ(単独では使わない)
    } else if (id === 'valexec' || id === 'valpost') {
      if (!F.length) return sum ? base - 10 : -1e9;
      const wipe = id === 'valexec'; b = nLow * (wipe ? 16 : 11) + sumLow / (wipe ? 25 : 40) - (nLow === 1 && F.length >= 2 ? 4 : 0);
      if (F.length === nLow) b += wipe ? 18 : 12;   // 全員が最低 = 場をまるごと空にできる
      if (inHand('valgiver') && free('valgiver') && spread && F.length >= 2 && nLow < F.length) b -= 24;   // 先に①でそろえてから使う方が大きい
    } else if (id === 'valscribe') {
      const need = P.hand.filter((i) => i.def.id === 'valgiver' || i.def.id === 'valexec' || i.def.id === 'valpost').length;
      if (!P.deck.some((i) => i.def.id === 'valgiver' || i.def.id === 'valexec' || i.def.id === 'valpost')) return sum ? base - 6 : -1e9;
      b = need === 0 ? 20 : need === 1 ? 12 : 4;   // 手札に贈り物の札が無いほど価値が高い
    } else if (id === 'valgrave') {
      if (!(g.p[p].grave.some((i) => i.def.id === 'valgiver' || i.def.id === 'valexec' || i.def.id === 'valpost') && g.canSummon(p))) return sum ? base - 8 : -1e9;
      b = F.length ? 22 + F.length * 2 : 6;   // 相手の場に召喚体がいるほど、処刑人・配達人の蘇生が効く
    } else if (id === 'valmirror') {
      if (sum) b = F.length ? Math.max(-6, Math.min(16, (lo - d.atk) / 8)) : 0;
      else { const att = P.field.filter((m) => !m.ctrl && !m.attacked); if (!F.length || !att.length) return -1e9; const gain = Math.max(...att.map((m) => lo - g.atk(m))); b = gain > 0 ? 6 + gain / 10 : -25; }
    } else if (id === 'valvow') {
      if (sum) b = 6; else { const att = P.field.filter((m) => !m.ctrl && !m.attacked); if (!F.length || !att.length) return -1e9; b = Math.max(...F.map((m) => g.atk(m))) > Math.min(...att.map((m) => g.atk(m))) ? 12 : -12; }
    }
    return base + b;
  }
  function teaOpt(g, p, o, d) {
    const P = g.p[p], O = g.p[1 - p], sum = o.act === 'summon', nH = P.field.filter((m) => !m.ctrl && m.def.monster.onHeal).length, room = Math.max(300, 1000 - P.hp);   // v3.9e HPの上限なし: 満タンでも回復は意味がある(回復時の効果が働く)
    const base = sum ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1);
    const reach = P.field.reduce((a, m) => a + (m.attacked ? 0 : g.atk(m)), 0), lethal = !O.field.length && reach >= O.hp;   // 勝てる盤面では回復より攻撃
    const healer = !!d.monster.onHeal; let b = 0;
    if (sum) {
      if (d.id === 'tplady' || d.id === 'tpguest' || d.id === 'tpnurse') b = nH >= 1 && room >= 100 ? 34 : room >= 200 ? 12 : room <= 0 ? -4 : 2;   // 共通回復の起点: 回復時効果がそろっているほど価値が高い
      else if (healer) b = (room >= 100 ? 22 : 8) + (nH < 2 ? 12 : 0);   // 回復時効果を持つ召喚を先に展開する
      else b = 6;
      if (lethal) b = Math.max(b, 0);
    } else {
      const heals = d.id === 'tpbaker' ? 'self' : TEA_BOTH[d.id] ? 'both' : null;
      if (heals) { if (lethal || room < 50) return -1e9; b = (nH >= 1 ? 28 : -12) + (heals === 'both' && O.hp >= 900 && nH < 1 ? -10 : 0); if (P.hp > 600 && nH < 1) return -1e9; }   // 回復時効果がなければ、無意味な回復を連発しない
      else b = d.id === 'tpguide' ? (P.grave.some((i) => i.def.tea) ? 14 : -1e9) : d.id === 'tpbutler' ? (P.traps.length <= 2 ? 12 : -1e9) : 8;
    }
    return base + b;
  }


  /* ---- v3.9 星喰らい: 食べる(相手の山札から1枚除外して生成体)効果は、場に空きがあって相手の山札があるときに使う。自分の山札・相手の山札の枚数は公開情報 ---- */
  function meOpt(g, p, o, d) {
    const P = g.p[p], O = g.p[1 - p], sum = o.act === 'summon', can = O.deck.length > 0 && g.canSummon(p);   // 公開情報だけ(相手の山札の枚数・自分の召喚可否)。食べられる札の中身は読まない
    const base = sum ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1);
    const room = 5 - P.field.length; let b;
    if (!can) b = sum ? -8 : -1e9;
    else b = sum ? (room >= 2 ? 36 : 22) + (O.deck.length >= 8 ? 6 : 0) : (P.hand.length <= 3 ? 14 : 4);
    if (!sum && !can) return b;
    return base + b;
  }

  /* ---- v3.9 死者の徴兵: 徴兵(相手の墓地から除外してトークン)は、相手の墓地にカードがあって場に空きがあるときに使う。墓地・除外は公開情報 ---- */
  const ncGraveV = (g, p, i) => {   // 徴兵するカードの価値: ATK(上限400)・相手の場を越えるか・合成素材として・相手の回収/蘇生の妨害
    const P = g.p[p], O = g.p[1 - p], d = i.def, atk = Math.min(400, d.atk) + 10, foe = O.field.reduce((a, m) => Math.max(a, g.atk(m)), 0), toks = P.field.filter((m) => m.def.id === 'nctoken').length, lows = P.field.filter((m) => m.def.nc && !m.def.token).length;
    let v = atk + (atk > foe && foe > 0 ? 160 : 0) + (!O.field.length && atk >= O.hp ? 400 : 0) + (d.extra ? 30 : 0) + (/^(revive|salvage|recruit)$/.test(d.monster && d.monster.kind) ? 25 : 0);
    if (toks === 0 && lows > 0 && P.extra.some((x) => x.def.id === 'ncking')) v += 45;   // 下級+トークンで冥府の葬送王を出せる
    if (toks === 1 && P.extra.some((x) => x.def.id === 'ncmass') && atk <= 150) v += 25;   // 低いトークンが2体で亡者の集合体
    return v;
  };
  const ncBest = (g, p) => g.p[1 - p].grave.filter((i) => !i.def.token).reduce((a, i) => Math.max(a, Math.min(400, i.def.atk)), -1);
  function resOpt(g, p, o, d) {   // v3.9j 機械の資源: 資源は使い切らない。墓地・手札の資源の数と、場の空きを見て呪文/召喚体を選ぶ(相手の山札・手札の中身は読まない)
    const P = g.p[p], sum = o.act === 'summon', isR = (i) => i.def.res && !i.def.extra;
    const base = sum ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1);
    const gr = P.grave.filter(isR).length, hr = P.hand.filter((i) => isR(i) && i !== o.inst).length, free = 5 - P.field.length;
    if (sum) return base + (free >= 2 ? 28 : 14) + (d.id === 'resparts' && gr ? 10 : 0) + (d.id === 'ressemi' && P.deck.some(isR) ? 8 : 0);
    if (d.id === 'resbattery' || d.id === 'resscrap') { const need = d.id === 'resscrap' ? 2 : 1; if (gr < need) return -1e9; if (gr - need < 1 && P.hp > 400) return base - 18; return base + (d.id === 'resscrap' ? 6 : 10); }   // 墓地の資源は最後の1枚まで使い切らない
    if (d.id === 'rescoolant') return hr > 0 ? (P.hp <= 700 ? base + 22 : base - 6) : -1e9;
    if (d.id === 'resparts') return gr ? base + 12 : -1e9;
    return base + (P.hand.length <= 3 ? 10 : 2);
  }
  /* ---- v3.10 出る杭を打つ者: 制裁は「相手にATK300以上がいて、戻す価値があるとき」だけ。相手を強くする札は、制裁を確実に続けて打てるときだけ(強くしただけで終わらない) ---- */
  function bbOpt(g, p, o, d) {
    const P = g.p[p], sum = o.act === 'summon', base = sum ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1);
    const big = W3.bbOkSanc(g, p) ? g.p[1 - p].field.filter((m) => !g.immune(m) && g.atk(m) >= 300) : [], own = P.field.filter((m) => !g.immune(m) && g.atk(m) >= 300);
    const fv = big.reduce((t, m) => t + g.atk(m), 0), sv = big.length ? 52 + Math.min(60, fv / 7) + big.length * 8 - own.length * 40 - (own.reduce((t, m) => t + g.atk(m), 0) > fv ? 40 : 0) : -1e9;
    const slots = Math.min(g.summonCap(p) - P.summons, 5 - P.field.length), free = g.limitUsed(p, 'bbSanc') < 1, hasRet = P.hand.some((i) => i.def.id === 'bbreturn');
    const readyMagic = free && (hasRet || (slots >= 1 && P.hand.some((i) => i.def.id === 'bbbell' || i.def.id === 'bbking')));
    const readySum = free && (hasRet || (slots >= 2 && P.hand.some((i) => i.def.id === 'bbbell' || i.def.id === 'bbking')));
    if (d.id === 'bbreturn') return sum ? base : (sv > -1e8 ? sv + 20 : -1e9);
    if (d.id === 'bbbell' || d.id === 'bbking') { if (!sum) return d.id === 'bbking' ? base : (sv > -1e8 ? base - 30 : base); return sv > -1e8 ? sv + 12 : base - (d.id === 'bbbell' ? 22 : 0); }
    const rl = (amt) => g.p[1 - p].field.filter((m) => !g.immune(m) && g.atk(m) < 300 && g.atk(m) + amt >= 300);
    const rv = (l) => (l.length ? 54 + Math.max(...l.map((m) => g.atk(m))) / 10 + l.length * 10 : -1e9);
    if (d.id === 'bbhonor') { const l = sum ? rl(150) : rl(100); return (sum ? readySum : readyMagic) && l.length ? rv(l) : sum ? base - 6 : -1e9; }
    if (d.id === 'bbstair') { const l = g.p[1 - p].field.filter((m) => !g.immune(m) && g.atk(m) < 300 && g.atk(m) >= 60); return (sum ? readySum : readyMagic) && l.length ? rv(l) : sum ? base - 6 : -1e9; }
    if (d.id === 'bbbless') { const l = rl(50); return (sum ? readySum : readyMagic) && l.length ? rv(l) : sum ? base - 6 : -1e9; }
    return base;
  }
  function ncOpt(g, p, o, d) {
    const P = g.p[p], O = g.p[1 - p], sum = o.act === 'summon', can = W3.ncOk(g, p), best = ncBest(g, p);
    const base = sum ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1);
    if (d.id === 'ncgate' && !sum) {   // 糸主の呪文: トークンを壊して相手の召喚体のATKを-100(弱体化)。価値の高い相手がいて、壊すトークンが安いときだけ
      const toks = P.field.filter((m) => m.def.id === 'nctoken' && !m.ctrl), foe = O.field.reduce((a, m) => Math.max(a, g.atk(m)), 0), cheap = toks.length ? Math.min(...toks.map((m) => g.atk(m))) : 999;
      return toks.length && foe >= cheap + 150 ? base + 8 + (foe - cheap) / 10 : -1e9;
    }
    if (d.id === 'ncburial') {   // 最強埋葬: 徴兵の下級が手札・場にいるときは、相手のエースを墓へ落として奪う準備になる(相手の山札の中身は読まない。枚数だけ)
      const taker = P.hand.some((i) => i.def.nc && !i.def.extra && i.def.id !== 'ncburial' && i.def.monster.hint === 'card') || P.field.some((m) => m.def.id === 'nchaunter' || m.def.id === 'ncgate');
      return O.deck.length > 0 ? base + (taker ? 34 : 10) : -1e9;
    }
    if (!can) return sum ? base - 8 : -1e9;
    return base + (sum ? (5 - P.field.length >= 2 ? 30 : 18) : (P.hand.length <= 3 ? 12 : 4)) + best / 12;
  }
  function ncFuse(g, p, d) {   // 合成: 素材(トークン)の価値を失う分を差し引く
    const P = g.p[p], O = g.p[1 - p], toks = P.field.filter((m) => m.def.id === 'nctoken' && !m.ctrl).map((m) => g.atk(m)).sort((a, b) => a - b);
    if (d.id === 'ncmass') { if (toks.length < 2) return -1e9; const loss = toks[0] + toks[1]; return loss > d.atk + 80 ? -1e9 : 56 + (d.atk - loss) / 4 + (O.deck.length <= 10 ? 24 : 0); }
    if (!toks.length) return -1e9; return (W3.ncOk(g, p) || P.field.length >= 5 ? 0 : -30) + 62 + (d.atk - toks[0]) / 4 + (W3.ncOk(g, p) ? ncBest(g, p) / 10 : -10);
  }

  const FD_FUSE = { xfdmech: 62, xfdking: 70, xfdqueen: 74, xfdcreditor: 80 };
  function curseBonus(g, p, o, d) {
    if (o.act === 'summon') {   // 呪い下級は、エクストラの素材のためにまず並べる。召喚時に自分の召喚体を破壊するので、壊せるのが強い体だけなら出さない
      const others = g.p[p].field.filter((m) => !m.ctrl && !g.immune(m)); if (others.length && !others.some((m) => m.def.cr && !m.def.extra)) return -80;
      return crField(g, p) < 4 ? 22 : 4; }
    if (o.act === 'magic') { if (curseCostBad(g, p, d.magic.text, 'magic')) return -1e9; return 14; }
    return 0;
  }
  const CR_FUSE = { xcrchant: 52, xcrcoffin: 50, xcrking: 62, xcrangel: 66, xcrall: 72, xcrdragon: 74 };
  /* ---- v3.9 新3デッキ(矛盾する世界・一閃の剣豪・墨影の妖): 召喚・呪文の補正と、合成の価値 ---- */
  function smPool(g, p) { return g.graveDenied(p) ? [] : g.p[p].grave.filter((i) => i.def.sm && !i.def.extra); }
  function triBonus(g, p, o, d) {
    const P = g.p[p], O = g.p[1 - p];
    if (d.theme === '閃') return o.act === 'summon' ? (d.n.first || 0) / 10 + (d.monster.onKill ? 6 : 0) + (d.monster.aura ? 10 : 0) + (d.id === 'ikvoid' ? 10 : 0) : 0;   // ATK0でも最初の攻撃に強い札は、ATKが低くても出す価値がある
    if (d.theme === '逆') { if (o.act !== 'summon') return 0; const behind = (P.field.length < O.field.length ? 1 : 0) + (P.hand.length < O.hand.length ? 1 : 0) + (P.hp < O.hp ? 1 : 0); return (d.monster.selfBonus ? (behind ? 12 : -6) : 0) + (d.id === 'pdlogic' || d.id === 'pdjester' ? 4 : 0); }
    const pool = smPool(g, p);
    if (o.act === 'summon') return d.id === 'smmiko' ? (pool.length && g.canSummon(p) ? 34 : -16) : (pool.length >= 2 ? -4 : 0);
    if (d.magic.kind === 'selfmill') return pool.length < 3 && P.deck.length > 14 ? 34 : -30;   // 墓地準備: 妖怪が墓地に3枚たまるまで
    if (d.magic.kind === 'revive' && d.magic.text.indexOf('一時蘇生') >= 0) { const best = pool.reduce((a, i) => Math.max(a, i.def.atk), 0); return pool.length && g.canSummon(p) ? 10 + best / 6 : -60; }   // 一時蘇生は、墓地に妖怪がいて、すぐ戦えるとき
    if (d.id === 'smtengu') return pool.length ? 8 : -40;
    return 0;
  }
  function triFuse(g, p, o, d) {
    const P = g.p[p], O = g.p[1 - p], mats = o.cands.slice().sort((a, b) => g.atk(a) - g.atk(b)).slice(0, o.need), lost = mats.reduce((a, m) => a + g.atk(m), 0);
    let v = 50 + ((d.theme === '閃' ? d.atk + (d.n.first || 0) : d.atk) - lost * 0.5) / 5;
    if (P.field.some((m) => m.def.id === d.id)) v -= 40;
    v += (o.need - 2) * 16;   // 素材3体の上位(剣聖・剣神・創造主・墨王・妖神)は、素材がそろっているなら2体の合成より優先する
    if (d.extra.n === 2 && o.cands.length === 2 && P.field.length < 4 && g.canSummon(p) && P.hand.some((i) => i.def.theme === d.theme && !i.def.extra) && P.extra.some((i) => i.def.theme === d.theme && i.def.extra.n === 3 && !P.field.some((m) => m.def.id === i.def.id))) v -= w('triWait', 28);   // 次の召喚で素材が3体そろうなら、2体の合成は待って、3体の合成を狙う
    if (d.theme === '閃') v += 12;
    if (d.theme === '墨') { const k = smPool(g, p).length; v += d.id === 'xsmtengu' ? (k ? 12 : -14) : (k ? 22 : -4); }
    if (d.theme === '逆') { const after = P.field.length - o.need + 1; if (d.id === 'xpdlord') v += after < O.field.length ? 10 : -8; if (d.id === 'xpdobserver') v += O.hand.length >= P.hand.length + 3 ? 14 : 0; if (d.id === 'xpdcreator') v += (after < O.field.length ? 1 : 0) + (P.hand.length < O.hand.length ? 1 : 0) + (P.hp < O.hp ? 1 : 0) >= 2 ? 14 : 0; }
    return v + 8;
  }
  function curseFuse(g, p, o, d) {
    const me = g.p[p], base = CR_FUSE[d.id] || 50; let v = base;
    if (d.id === 'xcrchant' && !me.hand.some((i) => i.def.cr)) v -= 10;
    if (d.id === 'xcrcoffin' && !me.grave.some((i) => i.def.cr && !i.def.extra)) v -= 18;
    if (d.id === 'xcrangel' && !me.hand.some((i) => i.def.cr && !i.def.extra) && crField(g, p) <= 2) v -= 8;
    if (me.field.some((m) => m.def.id === d.id)) v -= 40;   // 同じ共鳴持ちを2体は並べない
    if (d.extra.n === 2 && crField(g, p) === 2 && me.hand.some((i) => i.def.cr && !i.def.extra) && me.field.length < 4 && me.extra.some((i) => (i.def.id === 'xcrall' || i.def.id === 'xcrangel') && !me.field.some((m) => m.def.id === i.def.id))) v -= w('crWait', 24);   // 次の召喚で3体そろうなら、2体の合成は待って、3体の合成(万呪・堕天使)を狙う
    return v + 30;
  }
  /* ---- v3.7 砂上の王: 臣下を除外して【別れ】を使う価値。除外は永久なので、体(ATK)と手数が減る代わりに、いま効果が効くときだけ使う ---- */
  function sdFwValue(g, p, d) {   // 【別れ】の効果そのものの価値(その場の状況で)
    const me = g.p[p], op = g.p[1 - p], F = op.field.filter((x) => !g.immune(x)), mxF = F.reduce((a, x) => Math.max(a, g.atk(x)), 0);
    const kill = (max) => { const l = F.filter((x) => max == null || g.atk(x) <= max); if (!l.length) return -1e9; const t = l.reduce((a, x) => Math.max(a, g.atk(x)), 0); return 58 + t / 4 + (t >= 150 ? 12 : 0); };
    switch (d.id) {
      case 'sdlancer': return kill(d.n.dfw);
      case 'sdgeneral': return kill(null) + 8;
      case 'sdarcher': return op.hp <= d.n.fw ? 900 : 24;
      case 'sdscribe': return me.deck.length <= 4 ? -1e9 : (me.hand.length <= 2 ? 46 : me.hand.length <= 4 ? 32 : 18);   // v3.9j 消費のドローを2→1枚に弱めた
      case 'sdsage': return me.deck.length <= 4 ? -1e9 : 40 + (me.grave.some((i) => i.def.fw) ? 10 : 0);
      case 'sdproto': return op.hp <= 200 ? 900 : 22 + (me.grave.some((i) => i.def.sd && i.def.fw) ? 26 : 0);
      case 'sdchancellor': return me.deck.length <= 4 ? -1e9 : 34;
      case 'sdmaid': return me.hp <= 500 ? 72 : me.hp <= 700 ? 52 : me.hp <= 850 ? 30 : 6;
      case 'sdmonk': return (me.hp <= 600 ? 58 : me.hp <= 800 ? 36 : 12) + (me.field.some((m) => !m.attacked) ? 8 : 0);
      case 'sdmerchant': { if (!F.length) return -1e9; return 44 + mxF / 6; }
      default: return 20;
    }
  }
  function sdNet(g, p, m) {   // 場の臣下1体を除外する価値 = 効果の価値 - 失う体と未来(永久に除外)
    const d = m.def; const v = sdFwValue(g, p, d); if (v <= -1e8) return -1e9;
    const left = g.p[p].field.length - 1;   // 場の最後の1体なら、守りも減る
    return v - (g.atk(m) / 7 + 9) - (left === 0 ? 6 : 0);
  }
  const sdBest = (g, p) => { const l = W3.sdSacrable ? W3.sdSacrable(g, p) : []; let b = -1e9; for (const m of l) b = Math.max(b, sdNet(g, p, m)); return b; };
  function sandBonus(g, p, o, d) {   // 砂の札: 王の呪文は、除外する価値があるときだけ
    if (o.act === 'magic' && d.id === 'sdking') { const b = sdBest(g, p); return b >= w('sdMin', 14) ? 20 + b : -1e9; }
    return 0;
  }
  /* ---- v3.6 十二刻の鐘楼: 現在の刻(自分のターン数)で、札の働きが変わる。序盤は防御と回復、3刻から戦闘、6刻から攻撃的に、9刻でエクストラ、12刻で終鐘の王の能力 ---- */
  const clockOwner = (g, p) => { const P = g.p[p]; return P.field.some((m) => m.def.cl) || P.hand.some((i) => i.def.cl) || P.grave.some((i) => i.def.cl); };
  const CK_NEED = { ckmage: 6, ckherald: 6 };   // 召喚時の効果の主要部分が、この刻から働く
  function clockBonus(g, p, o, d) {
    const k = g.clock(p);
    if (o.act === 'summon') {
      const need = CK_NEED[d.id]; if (need != null && k < need) return d.id === 'ckmage' ? 6 : -w('ckOff', 18);   // 針読みの魔術師は、サーチだけでも使える
      if (d.id === 'ckpriest') return g.p[p].hp <= 900 ? 14 : 0;
      if (d.id === 'ckapprentice' || d.id === 'cksaint') return g.p[p].hp <= 900 ? 12 : 2;
      return 0;
    }
    if (o.act === 'magic') {   // 回復の呪文は、HPが減っているときだけ。ドローは手札が少ないとき
      if (/^(ckapprentice|ckpriest|cksaint)$/.test(d.id)) return g.p[p].hp <= 700 ? 18 : -w('ckHealWaste', 30);
      return 0;
    }
    return 0;
  }
  function clockFuse(g, p, o, d) {   // 合成は、刻の条件を満たす(または近い)ときに。九刻の審判官は9刻まで待つ。終鐘の王は9刻から、12刻で最大
    const k = g.clock(p), mats = o.cands.slice().sort((a, b) => g.atk(a) - g.atk(b)).slice(0, o.need), lost = mats.reduce((a, m) => a + g.atk(m), 0) * 0.12; let v;
    if (d.id === 'xcksix') v = k >= 6 ? 105 : k >= 3 ? 85 : -1e9;
    else if (d.id === 'xcknine') v = k >= 9 && g.p[1 - p].field.length ? 135 : k >= 9 ? 100 : -1e9;
    else if (d.id === 'xckking') v = k >= 12 ? 150 : k >= 9 ? 115 : -1e9;
    else v = -1e9;
    return v > -1e8 ? 70 + (v - lost) / 4 : -1e9;
  }
  /* 2026-12-29 瓶の中の小さな者たち: いまエクストラにある化合物について、「この元素がいれば結合がそろう」元素を調べる。field=相方が場にいる / hand=相方が手札にいる */
  function fkNeed(g, p) {
    const P = g.p[p], F = {}, H = {}; for (const m of P.field) if (!m.ctrl && m.def.fkE) F[m.def.fkE] = 1; for (const i of P.hand) if (i.def.fkE) H[i.def.fkE] = 1;
    const out = { field: {}, hand: {} }; const PAIRS = { xfkwater: ['H', 'O'], xfkfire: ['C', 'O'], xfkrust: ['Fe', 'O'], xfkacid: ['S', 'O'], xfkmist: ['Cl', 'H'] };
    for (const x of P.extra) { const pr = PAIRS[x.def.id]; if (!pr) continue; for (const [a, b] of [pr, [pr[1], pr[0]]]) { if (F[b] && !F[a]) out.field[a] = 1; if (H[b]) out.hand[a] = 1; } }
    return out;
  }
  function copycatFuse(g, p, o, d) {
    const O = g.p[1 - p], f = O.field; let v = -1e9;
    const AK = cfg.aceKeep !== false, ak = (m) => (AK && m.def.ace && m.def.theme === '写' ? 1 : 0);   // 2026-12-29 神を超える写身は ATK0 でも「戦闘で必ず勝つ」札。素材としては最後に回し、使うなら大きな損として数える
    const mats = o.cands.slice().sort((a, b) => (ak(a) - ak(b)) * 1e4 + g.atk(a) - g.atk(b)).slice(0, o.need), lost = mats.reduce((x, m) => x + g.atk(m), 0) * 0.3 + mats.reduce((x, m) => x + ak(m), 0) * w('aceMat', 150);
    if (d.id === 'xccmimic') v = f.length ? 105 + Math.max(...f.map((m) => g.atk(m))) / 10 : -1e9;
    else if (d.id === 'xccportrait') v = f.some((m) => g.atk(m) >= 300) ? 130 : -1e9;
    else if (d.id === 'xccgod') v = f.length === 1 ? 120 + g.atk(f[0]) / 10 : -1e9;
    else if (d.id === 'xccrebel') { const up = f.reduce((q, m) => Math.max(q, g.atk(m) - m.def.atk), 0); v = up >= 100 ? 100 + up / 4 : -1e9; }
    else if (d.id === 'xccforger') v = f.length >= 2 ? 90 + 12 * f.length : -1e9;
    return v - lost > 60 ? 70 + (v - lost) / 4 : -1e9;
  }
  function legacyFuse(g, p, o, d) {
    const P = g.p[p], O = g.p[1 - p]; let v = 0;
    const mats = o.cands.slice().sort((a, b) => g.atk(a) - g.atk(b)).slice(0, o.need), lost = mats.reduce((a, m) => a + g.atk(m), 0) * 0.3;
    if (d.id === 'xlgreg') v = lgRecruitable(g, p) ? 110 + d.atk / 6 : -1e9;
    else if (d.id === 'xlgtrans') { const mine = P.field.filter((x) => !mats.includes(x) && !x.ctrl); const give = mine.length ? Math.min(...mine.map((x) => g.atk(x))) : 0; const best = O.field.filter((x) => !x.ctrl && !g.immune(x)).reduce((q, x) => Math.max(q, g.atk(x)), 0); v = best > give + 60 ? 120 + best / 5 : 55 + d.atk / 8; }
    else v = 60 + d.atk / 8;
    return v - lost > 55 ? 70 + (v - lost) / 4 : -1e9;
  }
  function answerFuse(g, p, o, d) {
    const P = g.p[p], O = g.p[1 - p], foes = O.field.slice().sort((a, b) => g.atk(b) - g.atk(a)); let eff = 0;
    const id = d.id;
    if (id === 'xanhunt') eff = foes.length && g.atk(foes[0]) >= d.n.min ? 110 + g.atk(foes[0]) / 5 : 0;
    else if (id === 'xanspell') eff = O.grave.filter((i) => i.lastUse === 'magic').length >= w('anSpellN', 3) ? 95 : 0;
    else if (id === 'xangrave') eff = O.grave.length >= d.n.min ? 100 + Math.min(40, (O.grave.length - d.n.min) * 8) : 0;
    else if (id === 'xantrap') eff = O.traps.length >= d.n.min ? 90 + 30 * (O.traps.length - d.n.min) : 0;
    else if (id === 'xanswarm') eff = O.field.length >= d.n.min ? 120 + 20 * (O.field.length - d.n.min) : 0;
    else if (id === 'xanbio') eff = P.field.some((m) => m.mods.some((x) => x.amt < 0)) || O.field.some((m) => /debuff|drain/.test(m.def.monster.kind)) ? 85 : 0;
    else if (id === 'xanmech') eff = O.field.some((m) => m.def.theme === '電' || m.def.theme === '形' || m.def.theme === '寄') && P.hp <= 700 ? 90 : 0;
    else if (id === 'xansurvey') eff = O.field.some((m) => m.def.extra) || (O.field.length >= 3 && O.grave.length >= 6) ? 80 : 0;
    else if (id === 'xanmed') eff = P.hp <= d.n.hp ? 140 : 0;
    else if (id === 'xanrec') eff = P.deck.length <= d.n.deck && P.grave.some((i) => i.def.answer && !i.def.extra) ? 150 : 0;
    const mats = o.cands.slice().sort((a, b) => g.atk(a) - g.atk(b)).slice(0, o.need), lost = mats.reduce((a, m) => a + g.atk(m), 0) * 0.5;
    if (eff > 0) return 75 + (eff - lost) / 4 + d.atk / 20;
    // 条件に合う専門家がいないとき: 相手の場が空いているときだけ、攻撃役として出す(無理には出さない)
    return !foes.length && P.field.length - o.need + 1 >= 1 && d.atk >= 150 ? w('anFallback', 58) : -1e9;
  }
  function wheelFuse(g, p, o, d) {
    const P = g.p[p], O = g.p[1 - p], x = d.extra; const mats = o.cands.slice().sort((a, b) => g.atk(a) - g.atk(b)).slice(0, x.n);
    const est = Math.min(x.atkCap, d.atk + 50 * Math.floor((P.grave.length + x.n) / 3)), foes = O.field.slice().sort((a, b) => g.atk(b) - g.atk(a));
    let eff = 0; if (d.id === 'xlabyss') eff = foes.some((m) => g.atk(m) <= d.n.max) ? 55 : 0; else if (d.id === 'xlazarg') eff = (foes.length ? 70 + g.atk(foes[0]) / 4 : 0) + (P.grave.length + x.n >= 18 ? 20 : 0);
    else if (d.id === 'xlyggra') eff = P.deck.length >= w('wlYgMin', 9) ? 25 : -200; else if (d.id === 'xlmordis') eff = P.deck.length > 5 ? 5 : -30;
    const lost = mats.reduce((a, m) => a + g.atk(m), 0) * 0.5;
    let wait = 0;   // 2体の小さな合成は、もっと大きな(3体)合成が近いなら待つ(素材を取っておく)
    if (x.n === 2) { const big = P.extra.filter((i) => i.def.extra.n === 3 && i.def.extra.grave <= P.grave.length + 4); const lows = P.field.filter((m) => m.def.theme === '輪' && !m.def.extra).length, hl = P.hand.filter((i) => i.def.theme === '輪' && !i.def.extra).length;
      if (big.length && lows < 3 && P.hp > 400 && lows + Math.min(hl, Math.max(0, 5 - P.field.length)) >= w('wlWaitN', 2) && !(O.hp <= est * 1.5) && !foes.some((m) => g.atk(m) >= w('wlWaitFoe', 400))) wait = w('wlWait', 0); }
    const gain = est + eff - lost - wait - (P.field.length - x.n + 1 > 5 ? 999 : 0);
    return gain > w('wlFuseMin', 130) ? 70 + gain / 5 : -1e9;
  }
  function wheelMagic(g, p, d, w) {   // 自己ミル(墓地を増やす)は、山札に余裕があり、まだ墓地が足りないときだけ。山札が少なければ止める
    const P = g.p[p], O = g.p[1 - p], deck = P.deck.length, grave = P.grave.length, ml = d.n.m || d.n.s || 0, tgt = wlGraveTarget(g, p), safe = deck - ml >= w('wlDeckMin', 6);
    const kind = d.magic.kind;
    if (d.id === 'wlpriest') return grave >= 8 ? (O.hp <= 450 ? 95 : 55) : (safe && grave < tgt ? 40 : 0);
    if (kind === 'selfmill') { if (!safe || deck <= w('wlStop', 8) + (grave >= tgt ? 6 : 0)) return 0; const need = grave < tgt; return need ? w('wlMill', 66) + Math.min(10, tgt - grave) : (O.hp <= 300 ? 0 : 20); }
    if (kind === 'draw') return deck - (d.n.s || 0) >= w('wlDrawMin', 7) ? 46 : 0;
    return 30;
  }
  function wheelSummon(g, p, d) {   // 召喚時の自己ミルは、山札に余裕があるときだけ前向きに評価
    const P = g.p[p], sm = d.n.smill || 0; let b = 0;
    if (sm) b += P.deck.length - sm >= w('wlSumMin', 7) && P.grave.length < wlGraveTarget(g, p) + 3 ? 22 : -90;
    const lowCnt = P.field.filter((m) => m.def.theme === '輪' && !m.def.extra).length; if (lowCnt < 3) b += 12;
    return b;
  }
  /* v2.4 昇格の王国: 「ポーンを通せ。クイーンに昇格せよ。」昇格できる(エクストラにクイーンがいる)なら、相手の場を空にして、ポーンで直接攻撃する。
   除去は、「相手の場が少なく、ポーンを出せる/いる」ときだけ使う(多いときは使っても空にならないのでとっておく)。キングは墓地へ送らない(呪文・仕掛けには使わない) */
  /* v2.5 捕食庭園: 起動能力のスコア。養分は、貯めて使うもの。あふれそうなときは使う。吸収できる相手(ATK100以上)がいないときは吸収の呪文を使わない */
  /* v2.6 呪いの人形工房: 自壊の利益。遺言(破壊されたときの効果)を持つ人形を壊す価値が高い。壊す人形がいない・得がないときは、自壊しない */
  const TESTAMENT = { dollcrack: 90, dollsoul: 80, dolltwin: 85, dollmend: 25, dollmaster: 5 };   // 破壊すると得をする人形(遺言・補充)
  const fodderValue = (m, g) => (TESTAMENT[m.def.id] != null ? TESTAMENT[m.def.id] : 10) - g.atk(m) / 10;
  function dollFodder(g, p, except) { return g.p[p].field.filter((m) => m.def.doll && m !== except).sort((a, b) => fodderValue(b, g) - fodderValue(a, g)); }
  function dollAbility(g, p, o) {
    const m = o.mon, id = m.def.id, F = dollFodder(g, p, m), best = F[0], O = g.p[1 - p]; if (!best || fodderValue(best, g) < 40) return -1;   // 遺言持ちの人形がいなければ、自壊しない
    if (id === 'dollmaker') return O.hp <= 150 ? 900 : 62;
    if (id === 'dollbutler') return O.field.some((x) => g.atk(x) >= 150) ? 60 : 20;
    return g.p[p].grave.some((i) => i.def.doll) ? 58 : 10;   // 縫合の魔女・マリオネ: 墓地に蘇生する人形がいるとき
  }
  function dollSpell(g, p, d) {   // 自壊を伴う呪文: 遺言持ちの人形がいるときだけ
    const F = dollFodder(g, p, null); if (!F.length) return -1e9; const v = fodderValue(F[0], g);
    if (d.id === 'dollbutler') return v >= 40 && g.p[1 - p].field.some((x) => x.def.atk <= 150) ? 60 : -1e9;
    return v >= 40 ? 55 : -1e9;
  }
  function abilityScore(g, p, o) {
    if (o.mon.def.id === 'xsmfinale') { const O = g.p[1 - p], mx = O.field.reduce((x, m) => Math.max(x, g.atk(m)), 0); return O.hp <= 50 ? 1e4 : mx >= 150 ? 92 : 66; }
    if (o.mon.def.stage && !o.mon.def.extra) return smAbil(g, p, o);   // v3.26 三幕劇場の【上演】
    if (/^(xttking|xttruler)$/.test(o.mon.def.id)) return TTM() >= 1 && !(W3.TT_FLAGS && W3.TT_FLAGS.noAbil) ? ttAbility(g, p, o) : 40;   // v3.9 仕掛け遊び
    if (o.mon.def.id === 'hsandroid') return hsAbil(g, p, o);   // v3.23 五英の遺志
    if (o.mon.def.theme === '形') return dollAbility(g, p, o);
    if (o.mon.def.theme === '玻') { const l = W3.egEchoCands ? W3.egEchoCands(g, p) : []; return l.length ? 30 + Math.max(...l.map((i) => i.def.echoVal(g, p))) : -1e9; }   // v3.11 玻璃の残響: 残響複写は、いちばん得な札の価値で決める(得がなければ使わない)
    if (o.mon.def.id === 'xfdking') { const P0 = g.p[p]; return P0.deck.length <= 6 ? -1e9 : 78 - (P0.deck.length < 10 ? 18 : 0); }   // v3.9 焼却: 山札が6枚以下なら使わない
    const m = o.mon, id = m.def.id, P = g.p[p], O = g.p[1 - p], nut = P.nut || 0, full = nut >= W3.CFG.NUT_MAX, mxF = O.field.reduce((a, x) => Math.max(a, g.atk(x)), 0);
    switch (id) {
      case 'ncgate': { if (!g.canSummon(p)) return -1e9; const hv = W3.ncOk(g, p) && P.grave.some((i) => i.def.id === 'nchaunter'), pv = W3.ncOk(g, p); return hv ? 88 + (P.field.length <= 3 ? 8 : 0) : pv ? 52 + (P.field.length <= 2 ? 10 : 0) : -1e9; }   // v3.10 傀儡の支配: 招魂師の蘇生(徴兵つき)を優先、なければ傀儡蘇生
      case 'xwjudge': { const f = O.field.filter((x) => !g.immune(x)); return f.length ? (mxF >= 200 ? 78 : 50) : -1e9; }   // v3.20 氷晶の裁定者: 大きい相手がいるほど使う
      case 'gravefeeder': return 30;                                                      // v3.20 墓喰い: ほかの行動(召喚など)より後回し
      case 'pswitch': return 75;                                                          // 無料の吸収(養分源)
      case 'psvine': return 40 + (full ? 25 : 0) - (nut <= 2 ? 12 : 0);                   // 成長
      case 'psbud': return P.field.length >= 4 ? 20 : 54;                                 // 展開
      case 'pspetal': return O.hp <= 100 ? 900 : full ? 38 : 8;                           // 小ダメージ: あふれるときだけ
      case 'psfungus': return (P.hand.length <= 3 ? 50 : 24) + (full ? 18 : 0);           // ドロー
      case 'psfairy': return P.hp <= 600 ? 50 : P.hp <= 850 ? 31 : full ? 33 : 0;         // 回復
      case 'xcrall': { const n = crFodder(g, p), foes = O.field.filter((x) => !g.immune(x)).length; if (n >= 1 && foes >= 1 && O.hp <= 100) return 900; if (n >= 2 && !P.crFin && foes >= 2) return 96; if (n >= 1 && foes >= 1) return 70; return -1e9; }   // v3.8 呪詛返し(終焉は相手が2体以上のとき)
      case 'xcrking': { const n = crFodder(g, p); if (n >= 1 && O.hp <= 200) return 900; if (n >= 1) return 40; return -1e9; }
      case 'sdking': { const b = sdBest(g, p); return b >= w('sdMin', 14) ? 40 + b : -1e9; }   // v3.7 砂上の王: 除外してでも使う価値があるとき
      case 'xckking': return O.field.length ? 70 + O.field.length * 8 : -1e9;   // v3.6 12刻の最終能力
      case 'xpsmeria': return O.field.some((x) => x.drained && g.canControl(p, x, 0)) ? 90 : -1e9;   // v3.4 吸収された相手を奪う(養分4)
      case 'pspriest': return O.field.some((x) => x.drained) ? (mxF >= 200 ? 88 : 62) : -1e9;   // v3.4 吸収された相手の破壊(養分3)。破壊すると司祭の効果で養分+1が戻る
      case 'xpsyugnes': return mxF >= 200 ? 82 : full ? 40 : 15;                          // 破壊(危険な相手だけ)
      default: return 35;
    }
  }
  /* v3.24 巨星の最期(爆装): 起爆は爆装済みがいるときだけ。爆装の呪文は、起爆できる札が手札にあるときだけ */
  const sbBlastSrc = (g, p) => g.p[p].hand.some((i) => i.def.sb && (i.def.monster.hint === 'bombBlast' || i.def.magic.hint === 'bombBlast' || i.def.id === 'sbhigh')) || g.p[p].extra.length > 0 && g.p[p].field.length >= 2;
  /* v3.25 免疫の記憶: 下級は「場に並べて、倒されて抗体を得る/一致戦で働く」のが本業。手札を呪文で使い切って場が空にならないよう、召喚を優先し、手札が多いときの呪文を控える */
  function imOpt(g, p, o, d) {
    const P = g.p[p], nIm = P.field.filter((m) => m.def.im && !m.def.extra && !m.ctrl).length;
    if (o.act === 'summon') return (nIm < 3 ? 30 : 6) + (!P.ab && d.id === 'imcore' ? 10 : 0);
    if (o.act === 'magic') { let b = 0; if (P.hand.length >= 5) b -= 22; if (nIm < 2 && /^(imcore|imrecall|imfission|imbase)$/.test(d.id)) b -= 14; return b; }
    return 0;
  }
  function sbBonus(g, p, o, d) {
    const O = g.p[1 - p], mk = O.field.filter((m) => m.bomb), can = O.field.filter((m) => !m.bomb && !g.immune(m));
    if (o.act === 'magic' && d.magic.hint === 'bombBlast') return mk.length ? 70 + mk.reduce((a, m) => Math.max(a, m.def.atk), 0) / 8 : -1e9;
    if (o.act === 'magic' && d.magic.hint === 'bombMark') return can.length && !mk.length && sbBlastSrc(g, p) ? 62 : -1e9;
    if (o.act === 'summon' && d.monster.hint === 'bombBlast' && d.id !== 'sbhigh') return mk.length ? 0 : -25;
    return 0;
  }
  function gardenBonus(g, p, o, d) {
    const O = g.p[1 - p], mxF = O.field.reduce((a, x) => Math.max(a, g.atk(x)), 0);
    if (o.act === 'magic' && /^(psspore|psvine|pspetal)$/.test(d.id) && mxF < 100) return -1e9;   // 吸収できる相手がいない(100未満では養分にならない)
    if (o.act === 'magic' && d.id === 'psflower' && mxF < 100) return -1e9;
    if (o.act === 'magic' && /^(psspore|psvine|pspetal)$/.test(d.id)) return (g.p[p].nut || 0) >= 5 ? 5 : 55;   // 吸収の呪文: 養分を稼ぐ(あふれそうなときは控える)
    return 0;
  }
  function chessState(g, p) {
    const P = g.p[p], O = g.p[1 - p]; const any = P.hand.some((i) => i.def.theme === '王') || P.field.some((m) => m.def.theme === '王') || P.extra.some((i) => i.def.queen);
    const ready = P.extra.some((i) => i.def.queen) && !P.field.some((m) => m.def.queen);
    const pawnField = P.field.filter((m) => m.def.pawn && !m.attacked && m.frozenUntil !== g.turn).length, pawnHand = P.hand.filter((i) => i.def.pawn).length;
    const room = P.field.length < 5 && g.canSummon(p);
    return { any, ready, pawnField, pawnHand, room, foeN: O.field.length, pawns: pawnField + (room ? pawnHand : 0) };
  }
  function chessBonus(g, p, o, d, CH) {
    if (d.king && o.act === 'magic') return -1e9;   // キングは墓地へ送らない(200ダメージ・クイーンの能力停止)
    const rm = o.act === 'magic' && /^(bounce|destroy|removal)$/.test(d.magic.kind) && g.p[1 - p].field.length > 0;
    if (o.act === 'magic' && d.magic.kind === 'sweep' && g.p[1 - p].field.length > 0 && CH.ready) return CH.pawnHand > 0 && CH.room ? (CH.foeN >= 2 ? 120 : 60) : 0;   // 全体除去(自分の場も空く): 手札にポーンがあれば、そのあと出して通す
    if (o.act === 'summon' && /^(removal|bounce)$/.test(d.monster.kind) && CH.ready && CH.pawns > 0 && CH.foeN > 0 && CH.foeN <= 3) return 50;   // 召喚時に除去できる札
    if (o.act === 'summon' && d.pawn) return CH.ready ? (CH.foeN === 0 ? 160 : 70) : 12;
    if (rm) { if (!CH.ready || CH.pawns === 0) return 0; return CH.foeN <= 2 ? 120 : -25; }   // 除去は、ポーンが通せる見込みのときだけ
    if (o.act === 'summon' && (d.id === 'herald' || d.id === 'chpw' || d.id === 'chbw' || d.id === 'chking') && CH.ready && CH.pawnHand + CH.pawnField === 0) return 40;   // ポーンを確保する
    return 0;
  }
  function decidePrepare(g, req) {
    const p = req.player, E = endIdx(req.options); let opts = req.options;
    if (LV === 0) { if (rng() < 0.12) return E; return ri(opts.length); }
    // 致死計算(HARD): 相手の場が空(または除去で空になる)とき、今ターンに出せる/いる攻撃役のATK合計が相手HPに届くなら、召喚・除去を最優先にする
    const smart = LV === 2 && cfg.smart !== false; let lethalSummon = 0, lethalKill = false, deckLow = false;
    if (smart) {
      const P = g.p[p], O = g.p[1 - p]; const room = Math.max(0, 5 - P.field.length);
      const onField = P.field.filter((m) => !m.attacked && m.frozenUntil !== g.turn && g.graveThemeOk(p, m)).map((m) => g.atk(m));
      const inHand = [...new Set(P.hand.filter((i) => g.canSummon(p)).map((i) => i))].map((i) => i.def.atk).sort((a, b) => b - a).slice(0, room);
      const reach = onField.concat(inHand).reduce((a, b) => a + b, 0) - 0;
      const oneBlock = O.field.length === 1; const hasKill = req.options.some((o) => o.act === 'magic' && /removal|sweep/.test(o.inst.def.magic.kind));
      if (O.field.length === 0 && reach >= O.hp && g.turn > 1) lethalSummon = 300;
      else if (oneBlock && hasKill && reach - Math.min(...onField.concat(inHand).concat([0])) >= O.hp && g.turn > 1) lethalKill = true;
      deckLow = P.deck.length <= w('deckLow', 5);
    }
    const CH = LV >= 1 ? chessState(g, p) : null;
    const sc = (o) => {
      if (o.act === 'end' || o.act === 'skip') return -1e9;
      if (o.act === 'ability' && o.mon && o.mon.def.rnHuman && LV >= 1) { const id = o.mon.def.id, O = g.p[1 - p]; const machs = g.p[p].field.filter((m) => m.def.rnMach).length;   // v3.41 七つの罪: 機械を使い捨てて効果
        if (id === 'rnpride') return O.field.length ? 90 + Math.max(...O.field.map((m) => g.atk(m))) / 10 : 0; if (id === 'rnenvy') return O.field.length ? 70 : 0; if (id === 'rnwrath') return O.hp <= 200 ? 500 : 55; if (id === 'rngreed') return g.p[p].hand.length <= 3 ? 75 : 50; if (id === 'rnlust') return machs <= 2 ? 80 : 45; if (id === 'rngluttony') return g.p[p].hp <= 500 ? 70 : 20; if (id === 'rnsloth') return machs >= 3 ? 65 : 20; return 40; }
      if (o.act === 'ability' && o.mon && o.mon.def.rw && LV >= 1) { const l = g.p[p].field.filter((m) => m.def.rwWeapon && !m.ctrl && !W3.RW_SEALED(m)); const r = Math.max(0, ...l.map((m) => m.def.rwRisk || 0)); return r >= 2 ? 95 + r * 5 : r === 1 ? 45 : 10; }   // v3.40 安全装置: 欠陥の重い兵器から封印
      if (o.act === 'ability' && o.mon && o.mon.def.id === 'xtkgod') return 118;   // v3.42 忘れ塚の神: 毎ターン迎える
      if (o.act === 'ability') return LV >= 1 ? abilityScore(g, p, o) : 40;
      if (W3.MQ_AI) { const v = W3.MQ_AI(g, p, o); if (v != null) return v; }
      if (W3.ZH_AI) { const v = W3.ZH_AI(g, p, o); if (v != null) return v; }   // Zero(仮): 手札と仕掛けを0枚にしてから召喚する(cards_tk.js)
      if (W3.AG_AI) { const v = W3.AG_AI(g, p, o); if (v != null) return v; }   // 監査役の【規格化】(cards_ag.js)   // 水銀の巡礼者まわりの使い方(cards_tk.js)
      if (o.act === 'gact' && o.inst.def.id === 'mqpilgrim') return g.p[g.active].hand.length >= 2 ? 74 : 20;   // 水銀の巡礼者: 手札に余裕があれば戻す
      if (o.act === 'gact') return 72;   // v3.39 取り込む者: 墓地から戻る(ATK0が増える)
      if (o.act === 'gsummon') return w('sumBase', 40) + monsterScore(o.inst.def) * w('sumMul', 1) - 5;   // v3.19 墓地召喚: 墓地を払って場に出す札。普通の召喚より少し控えめ
      const d = o.inst.def;
      if (LV >= 1 && d.theme === '形' && o.act === 'magic' && /^(dollmaker|dollbutler|dollmaster)$/.test(d.id)) { const ds = dollSpell(g, p, d); if (ds <= -1e8) return ds; return magicScore(g, p, d, w, wheelMagic) * w('magMul', 1) + ds; }
      if (LV >= 1 && d.theme === '爆' && !d.extra) { const sb = sbBonus(g, p, o, d); if (sb <= -1e8) return sb; if (sb > 0 && o.act === 'magic') return magicScore(g, p, d, w, wheelMagic) * w('magMul', 1) + sb; if (sb < 0 && o.act === 'summon') return w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) + sb - 20; }
      if (LV >= 1 && d.theme === '免' && !d.extra && (o.act === 'summon' || o.act === 'magic')) { const ib = imOpt(g, p, o, d); return (o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1)) + ib; }
      if (LV >= 1 && d.theme === '寄') { const gb = gardenBonus(g, p, o, d); if (gb <= -1e8) return gb; if (gb > 0 && o.act === 'magic') return magicScore(g, p, d, w, wheelMagic) * w('magMul', 1) + gb; }
      if (LV >= 1 && o.act === 'summon' && d.monster.mimic && d.monster.mimic.def === 'snap' && cfg.snapHold !== false) {   // 2026-12-29 神を超える写身: 場に出たときの相手の最高ATK+10で固定されるので、相手の場が弱い(100未満)うちは手札に温存する
        const top = g.p[1 - p].field.reduce((x, y) => Math.max(x, g.atk(y)), 0); if (top < w('snapMin', 100) && g.p[p].hand.length <= 6) return -1e9; return w('sumBase', 40) + (top + 10) / 4 + 20;
      }
      if (LV >= 1 && d.luna && (o.act === 'summon' || o.act === 'magic' || o.act === 'fusion')) return lunaOpt(g, p, o, d);   // v3.12 月輪の輪廻
      if (LV >= 1 && o.act === 'summon' && d.rn && !d.extra) { const base = w('sumBase', 40) + monsterScore(d) * w('sumMul', 1); const P = g.p[p]; const machF = P.field.filter((m) => m.def.rnMach).length, hum = P.field.filter((m) => m.def.rnHuman).length;   // v3.41 七つの罪: 人間と機械をそろえる
        if (d.rnHuman) return base + (machF > 0 ? 45 : P.hand.some((i) => i !== o.inst && i.def.rnMach) ? 25 : 0) - hum * 10; return base + (hum > 0 && machF === 0 ? 20 : 0); }
      if (LV >= 1 && o.act === 'summon' && d.rw && !d.extra) { const base = w('sumBase', 40) + monsterScore(d) * w('sumMul', 1); const P = g.p[p]; const free = P.field.filter((m) => m.def.rw && !m.def.rwWeapon && m.abTurn !== g.turn).length + P.hand.filter((i) => i !== o.inst && i.def.rw && !i.def.rwWeapon && !i.def.extra).length;   // v3.40 暴走兵器: 封印できる見込みがあるときに出す
        if (!d.rwWeapon) return base + (P.field.some((m) => m.def.rwWeapon && !W3.RW_SEALED(m)) ? 40 : 10); const r = d.rwRisk || 0; return base + (free > 0 ? 15 : -10 * r) + (d.id === 'rwcore' && g.p[1 - p].field.some((x) => g.atk(x) <= 300) ? 30 : 0); }
      if (LV >= 1 && o.act === 'summon' && d.fa && !d.extra) { const N = W3.faZeroCount(g, p), base = w('sumBase', 40) + monsterScore(d) * w('sumMul', 1); const exOk = g.p[p].extra.length > 0;   // v3.39 飛来するAI: ATK0は合成に届くときに並べる
        if (d.faBeta) return base + (g.p[p].field.some((m) => m.def.faBeta) ? -15 : 10); if (d.atk === 0) return base + (exOk && N >= 1 ? 45 + N * 5 : 5); return base; }
      if (LV >= 1 && o.act === 'fusion' && d.fa && d.extra) { const N = W3.faZeroCount(g, p), O = g.p[1 - p]; const id = d.id; const more = g.canSummon(p) && g.p[p].hand.some((i) => i.def.fa && !i.def.extra && i.def.atk === 0 && !i.def.faBeta); if (more && N < 4 && id !== 'xfanext') return 30;   // v3.39 飛来するAI: ATK0の数で合成先を選ぶ
        if (id === 'xfatwin') return N === 2 ? 96 : 40; if (id === 'xfasignal') return 78 + N * 4; if (id === 'xfaai') return O.field.length ? 104 + N * 4 : 60;
        if (id === 'xfacity') return O.field.some((m) => g.atk(m) <= N * 100) ? 110 + N * 4 : 55; if (id === 'xfamother') return O.field.some((m) => g.atk(m) >= 200 && g.atk(m) <= N * 100 + 100) ? 108 + N * 4 : 50; if (id === 'xfanext') return 96 + N * 8 + (O.hp <= N * 50 ? 200 : 0); return 70; }
      if (LV >= 1 && o.act === 'fusion' && d.theme === '換') return ctFuse(g, p, o, d);   // v3.30
      if (LV >= 1 && o.act === 'fusion' && d.theme === '融') return lqFuse(g, p, o, d);   // v3.31
      if (LV >= 1 && d.tk && W3.tkScore && (o.act === 'summon' || o.act === 'magic' || o.act === 'fusion')) { const sc = W3.tkScore(g, p, o, d); if (sc != null) return sc; }   // v3.42 物の塚: 墓地を作ってから、段に合わせて使う
      if (LV >= 1 && d.wb && W3.wbScore && (o.act === 'summon' || o.act === 'magic' || o.act === 'fusion')) {   // v3.38 並行世界の調停者: 秤を近づける用途を選ぶ
        if (o.act === 'fusion') return d.id === 'xwbarb' ? 120 : 60;
        const base = o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1);
        if (base <= -1e8) return base; return base + W3.wbScore(g, p, o, d);
      }
      if (LV >= 1 && d.fk && !d.extra && cfg.fkAI !== false && (o.act === 'summon' || o.act === 'magic')) {   // 2026-12-29 瓶: 相方のいる元素を場に並べて【結合】へ。見習いの手札結合・空の瓶の呼び戻しも、結合がそろうかで選ぶ
        const P = g.p[p], nd = fkNeed(g, p);
        if (d.fkE && o.act === 'summon') return w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) + (nd.field[d.fkE] ? w('fkPairF', 45) : nd.hand[d.fkE] ? w('fkPairH', 22) : 0) + (d.fkE === 'O' ? 6 : 0);
        if (d.id === 'fkappr' && o.act === 'magic') return w('fkAppr', 100);
        if ((d.id === 'fknote' || d.id === 'fkempty') && o.act === 'summon') return -1e9;   // 攻撃力0・効果なしの体を場に出さない(ログ: 手記を召喚して190を受けた)
        if (d.id === 'fkkeeper' && o.act === 'summon' && !P.field.some((m) => m.def.fkC && !m.ctrl && !m.def.fkNoDec)) return g.p[1 - p].field.some((m) => g.atk(m) > 100) ? w('fkKeepHold', -1e9) : 30;   // 分解する相手がいないのに、弱い体を強い相手の前に出さない
        if (d.id === 'fkempty' && o.act === 'magic') return P.grave.some((i) => i.def.fkE && nd.field[i.def.fkE]) ? 88 : 46;
        if (d.id === 'fknote' && o.act === 'magic') return P.hand.some((i) => i.def.id === 'fkempty' || i.def.id === 'fko') ? 44 : 18;
      }
      if (LV >= 1 && o.act === 'fusion' && d.fkC) {   // 2026-12-29 瓶の中の小さな者たち: 化合物は「出たときの1度の効果」で選ぶ(素材のATKの損得では選ばない)
        const P = g.p[p], O = g.p[1 - p], F = O.field, top = F.reduce((x, m) => Math.max(x, g.atk(m)), 0), mine = P.field.reduce((x, m) => Math.max(x, g.atk(m)), 0);
        if (d.id === 'xfkfire') return O.hp <= 200 ? 1e5 : 92;
        if (d.id === 'xfkrust') return F.length ? 100 + top / 8 + (top > mine ? 20 : 0) : 45;
        if (d.id === 'xfkacid') return F.length >= 2 ? 104 : F.length ? 70 : -1e9;
        if (d.id === 'xfkmist') return O.traps.length >= 2 ? 106 : O.traps.length ? 74 : -1e9;
        if (d.id === 'xfkwater') return P.deck.length >= 4 ? 88 : 20;
        if (d.id === 'xfkday') return 118;
      }
      if (LV >= 1 && d.fk && d.id === 'fkkeeper' && (o.act === 'summon' || o.act === 'magic')) {   // 守り人: 【分解】できるとき(化合物が効果を使い終えて場にいる)は優先して使う
        const P = g.p[p], can = g.limitUsed(p, 'fkDec') < 1 && P.field.some((m) => m.def.fkC && !m.ctrl && !m.def.fkNoDec); if (o.act === 'magic') return can ? 96 : -1e9; if (can) return 90;
      }
      if (LV >= 1 && d.kx && (o.act === 'summon' || o.act === 'magic' || o.act === 'fusion')) {   // v3.37 知識を喰らうAI: 外れ(自分を喰う)の危険を見て使う
        const P = g.p[p], O = g.p[1 - p];
        if (o.act === 'fusion' && d.id === 'kxpage') return 95;   // 2026-12-29 頁を重ねる者(エクストラ): 場が空のときしか出せない立て直し札。出せるなら出す
        if (o.act === 'fusion') { if (d.id === 'xkxself') return (P.hp < O.hp - 100 || O.deck.length <= 8 || P.deck.length <= 3) ? 150 : -1e9; return 90; }
        if (d.id === 'kxforbid' && cfg.forbidAI !== false && W3.kxLearn) {   // 2026-12-29 禁書を呑む者: 学習量8まで手札で温存し、届いたら相手の一番強い召喚体を除外する(COM が先に召喚してしまい一度も撃たなかった)
          const ln = W3.kxLearn(g, p), top = O.field.reduce((a, m) => Math.max(a, g.atk(m)), 0), mine = P.field.reduce((a, m) => Math.max(a, g.atk(m)), 0);
          if (o.act === 'magic') return ln >= W3.KX_BAN_NEED && O.field.length ? (top >= mine || top >= 250 || O.field.some((m) => m.def.ace) ? w('forbidGo', 140) + top / 10 : 30) : -1e9;
          if (o.act === 'summon' && ln < W3.KX_BAN_NEED && ln >= w('forbidHold', 5) && P.hand.length <= 7 && P.hp > 250) return -1e9;
          if (o.act === 'summon' && ln >= W3.KX_BAN_NEED) return 12;
        }
        const base = o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1);
        if (base <= -1e8) return base; const eats = o.act === 'summon' ? !!d.monster.kx : !!d.magic.kx; if (!eats) return base + (d.kxh && o.act === 'magic' && /^(util|draw)$/.test(d.magic.kind) ? 8 : 0);
        const r = W3.kxMiss ? W3.kxMiss(g, p) : 0; return base - (o.act === 'summon' ? r * 40 : r * Math.min(120, P.hp / 5)) - (P.deck.length <= 4 ? 30 : 0);
      }
      if (LV >= 1 && o.act === 'fusion' && d.theme === '再') return d.id === 'xrbfull' ? 100 : 70;   // v3.35 継承機: 条件がそろえば出す
      if (LV >= 1 && o.act === 'fusion' && d.theme === '蠱') return g.p[p].field.some((m) => m.def.id === d.id && !m.ctrl) ? 20 : 105;   // v3.34 蠱毒の王: 条件がそろえば出す
      if (LV >= 1 && o.act === 'fusion' && d.theme === '黎') return g.p[p].field.some((m) => m.def.id === d.id && !m.ctrl) ? 20 : 110;   // v3.33 覚醒した試作中枢: 場にいなければ素材がそろい次第出す
      if (LV >= 1 && o.act === 'fusion' && d.theme === '盾') return g.p[p].field.some((m) => m.def.id === d.id && !m.ctrl) ? 20 : 125;   // v3.32 防疫の大盾: 場にいなければ、素材がそろい次第すぐ出す(攻撃対象を引き受ける)
      if (LV >= 1 && o.act === 'fusion' && d.id === 'horde' && g.p[p].deck.concat(g.p[p].hand, g.p[p].grave, g.p[p].field).some((i) => i.def.luna && !i.def.extra)) { const P = g.p[p]; if (!g.deckHas(p, (i) => i.def.atk <= 10)) return -1e9; const goal = lunaGoal(g, p); return goal === 0 ? -1e9 : (P.field.filter((m) => m.def.luna && !m.def.extra && !m.ctrl).length >= 4 ? 60 : 38); }   // v3.13 月輪: 寄せ集めの兵団(ATK10以下をサーチ)。竜が出せる今は温存し、下級が余っているときに使う
      if (LV >= 1 && d.theme === '蛇' && !d.extra && (o.act === 'summon' || o.act === 'magic')) { const ub = uroBonus(g, p, o, d); const base = o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1); if (base > -1e8) return base + ub; }
      if (LV >= 1 && d.theme === '写' && !d.ace && !d.extra && o.act === 'summon') { const cb = copycatBonus(g, p, o, d); return w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) + cb; }
      if (LV >= 1 && d.theme === '電' && !d.extra && zgDeck(g, p) && (o.act === 'summon' || o.act === 'magic')) { const ab = zgAiBonus(g, p, o, d); const base = o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1); if (base > -1e8 && ab !== 0) return base + ab; }   // v3.9h 零墓の戒律: AI端末は場に出して合成素材にする
      if (LV >= 1 && (d.id === 'gcrewind' || d.id === 'gctoken') && zgDeck(g, p) && (o.act === 'summon' || o.act === 'magic')) return zgGenOpt(g, p, o, d);   // v3.9k
      if (LV >= 1 && d.id === 'wailghost' && zgDeck(g, p) && (o.act === 'summon' || o.act === 'magic')) { const gb = zgGhostBonus(g, p, o, d); const base = o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1); if (base > -1e8 && gb > -1e8) return base + gb; if (gb <= -1e8) return -1e9; }   // v3.9h 零墓の戒律: 嘆きの小亡霊は墓地の浄化役
      if (LV >= 1 && d.theme === '零' && !d.extra && (o.act === 'summon' || o.act === 'magic')) { const zb = zgBonus(g, p, o, d); const base = o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1); if (base > -1e8) return base + zb; }
      if (LV >= 1 && o.act === 'summon' && !d.extra && d.theme !== '殲' && !d.invite && g.p[p].extra.some((i) => i.def.id === 'xannihil') && new Set(g.p[p].field.filter((m) => m.def.ann).map((m) => m.def.id)).size < 3 && g.p[p].field.length >= 2) return w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) - 25;   // v3.9 殲滅戦争: エース前は、場を空けて、専用下級を3種そろえる
      if (LV >= 1 && d.assist && (o.act === 'magic' || o.act === 'summon')) { const P = g.p[p], O = g.p[1 - p]; if (o.act === 'summon') return (O.traps.length ? 52 : 20); const top = O.field.reduce((q, x) => Math.max(q, g.atk(x)), 0); const mine = P.field.filter((m) => !m.ctrl); if (!mine.length) return -1e9; const best = mine.reduce((q, x) => Math.max(q, g.atk(x)), 0); return annAce(g, p) && top > best && O.field.length >= 1 ? 70 : -1e9; }   // 同値なら戦闘で相討ち・育成が進むので、自分が敵より弱いときだけ使う   // v3.9 強襲支援機: 殲滅機竜が敵に勝てないときだけ(自分はこのターン相手にダメージを与えられなくなる)
      if (LV >= 1 && d.feast && (o.act === 'magic' || o.act === 'summon')) { if (o.act === 'summon') return 30; const P = g.p[p], O = g.p[1 - p]; const own = P.grave.some((i) => !i.def.extra && !i.def.god && !i.def.token), foe = O.grave.some((i) => !i.def.extra && !i.def.god && !i.def.token); if (annAce(g, p)) { const ib = inviteMagicBonus(g, p); return ib <= -1e8 ? ib : 40 + ib; } if (!own || !g.canSummon(p)) return -1e9; return 45 - (foe ? 18 : 0); }   // v3.9 死者の饗宴: 自分の墓地に蘇生する下級がいるときに使う(相手も蘇生するので、相手の墓地にも下級がいると得が減る)。殲滅機竜がいるときは、相手だけが蘇生する(死者への招待と同じ)
      if (LV >= 1 && d.theme === '戦' && !d.extra && (o.act === 'summon' || o.act === 'magic')) { const P = g.p[p], n = P.field.filter((m) => m.def.ew && !m.ctrl).length; const base = o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1); return base + (o.act === 'summon' ? (n < 4 ? 24 : 6) + ewSummonBonus(g, p, d, n) : 0); }   // v3.9 終わらぬ戦線: 兵士を並べる(集団戦術・戦線指揮官の条件は4体)
      if (LV >= 1 && d.bb && !d.extra && (o.act === 'summon' || o.act === 'magic')) return bbOpt(g, p, o, d);   // v3.10 出る杭を打つ者
      if (LV >= 1 && o.act === 'fusion' && d.theme === '免') { const P = g.p[p], O = g.p[1 - p]; if (!P.ab) return 28; const hit = O.field.some((x) => g.imCat(x) === P.ab); return hit ? (d.id === 'ximzero' ? 125 : 108) : 40; }   // v3.25 免疫の記憶: 抗体がないうちは素材(下級)を温存。抗体一致の相手が場にいるときに、エクストラを出す
      if (o.act === 'fusion' && d.bb) return d.id === 'xbbarchitect' ? 82 : (g.p[p].grave.some((i) => i.def.bb && !i.def.extra && i.def.atk <= 100) ? 76 : 50);   // v3.10 出る杭を打つ者
      if (LV >= 1 && (d.nc || d.id === 'ncburial') && !d.extra && !d.token && (o.act === 'summon' || o.act === 'magic')) return ncOpt(g, p, o, d);   // v3.9 死者の徴兵
      if (LV >= 1 && d.res && !d.extra && (o.act === 'summon' || o.act === 'magic')) return resOpt(g, p, o, d);   // v3.9j 機械の資源
      if (LV >= 1 && d.me && !d.extra && !d.token && (o.act === 'summon' || o.act === 'magic')) return meOpt(g, p, o, d);   // v3.9 星喰らい
      if (LV >= 1 && o.act === 'fusion' && d.extra && d.extra.poker) return pokerFuse(g, p, o, d);   // v3.21 トランプ兵の王国: 役の合成
      if (LV >= 1 && d.val && !d.extra && !d.token && (o.act === 'summon' || o.act === 'magic')) return valOpt(g, p, o, d);   // v3.22 虚偽の贈り物
      if (LV >= 1 && d.post && !d.extra && !d.token && (o.act === 'summon' || o.act === 'magic')) return postOpt(g, p, o, d);
      if (LV >= 1 && d.hs && !d.extra && (o.act === 'summon' || o.act === 'magic')) return hsOpt(g, p, o, d);   // v3.23 五英の遺志
      if (LV >= 1 && d.hs && d.extra && o.act === 'fusion') return hsFuse(g, p, o, d);   // v3.21 漂流郵便局
      if (LV >= 1 && d.trump && !d.extra && !d.token && (o.act === 'summon' || o.act === 'magic')) return tjOpt(g, p, o, d);
      if (LV >= 1 && d.id === 'xgassaku' && o.act === 'fusion') return g.p[p].field.some((m) => !m.ctrl && m.def.id === 'xgassaku') ? -30 : 150;   // 2026-12-27 合作: 出せるなら出す(2体目は出さない)
      if (LV >= 1 && d.id === 'xduet' && o.act === 'fusion') { const P = g.p[p], has = (id) => P.field.some((m) => !m.ctrl && m.def.id === id); if (has('xduet')) return -30; const dv = W3.DUET_V || [0, 0]; const st = P.field.some((m) => !m.ctrl && m.def.stage && !m.def.extra); return st ? (has('xsmfinale') || has('xsmpuller') ? dv[0] || 120 : dv[1] || 90) : (dv[2] || 128); }   // 2026-12-27 競作 ― 幕と稿: 2体目は出さない。三幕劇場では黒幕のあと
      if (LV >= 1 && d.stage && d.extra && o.act === 'fusion') { const P = g.p[p], lows = P.field.filter((m) => !m.ctrl && m.def.stage && !m.def.extra).length, has = (id) => P.field.some((m) => m.def.id === id); const V = smV(p); if (V & 64) return -30; if (d.id === 'xsmfinale') return has('xsmfinale') || (V & 128) ? -30 : (V & 256) && !(lows >= 4 || (has('xsmpuller') && lows >= 3)) ? -30 : 136; if (V & 32) return has('xsmpuller') ? -30 : 124; return has('xsmpuller') ? -30 : lows >= 3 || g.stageSets(p) === 0 ? 124 : 70; }   // v3.26 黒幕: 同じものは並べない
      if (LV >= 1 && !(W3.SM_NOAI) && d.stage && !d.extra && (o.act === 'summon' || o.act === 'magic')) return smOpt(g, p, o, d);   // v3.21 三幕劇場
      if (LV >= 1 && d.tea && !d.extra && (o.act === 'summon' || o.act === 'magic')) return teaOpt(g, p, o, d);   // v3.9 復興の灯
      if (LV >= 1 && TTM() >= 1 && !d.extra && (d.tt || d.ttg) && (o.act === 'summon' || o.act === 'magic') && (d.tt || ttOn(g, p)) && !(W3.TT_FLAGS && W3.TT_FLAGS.noOpt)) return ttOpt(g, p, o, d);   // v3.9 仕掛け遊び
      if (LV >= 1 && d.invite && (o.act === 'magic' || o.act === 'summon')) { const ib = o.act === 'magic' ? inviteMagicBonus(g, p) : annBonus(g, p, o, d); if (ib <= -1e8) return ib; return (o.act === 'magic' ? 40 : 10) + ib; }   // v3.9 死者への招待
      if (LV >= 1 && d.theme === '殲' && !d.extra && (o.act === 'summon' || o.act === 'magic')) { const ab = annBonus(g, p, o, d); const base = o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1); return base + ab; }   // v3.9 殲滅戦争
      if (LV >= 1 && d.theme === '借' && !d.extra && (o.act === 'summon' || o.act === 'magic')) { const fb = fdBonus(g, p, o, d); if (fb <= -1e8) return fb; const base = o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1); return base + fb; }
      if (LV >= 1 && d.theme === '呪' && !d.extra && (o.act === 'summon' || o.act === 'magic')) { const cb = curseBonus(g, p, o, d); if (cb <= -1e8) return cb; const base = o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1); return base + cb; }
      if (LV >= 1 && (d.theme === '逆' || d.theme === '閃' || d.theme === '墨') && !d.extra && (o.act === 'summon' || o.act === 'magic')) { const tb = triBonus(g, p, o, d); const base = o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1); if (base > -1e8) return base + tb; }   // v3.9 新3デッキ
      if (LV >= 1 && d.theme === '砂' && !d.extra && o.act === 'magic' && d.id === 'sdking') { const sb = sandBonus(g, p, o, d); if (sb <= -1e8) return sb; return sb + w('magBase', 20); }
      if (LV >= 1 && d.theme === '刻' && !d.extra && (o.act === 'summon' || o.act === 'magic')) { const kb = clockBonus(g, p, o, d); const base = o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1); if (base > -1e8) return base + kb; }
      if (LV >= 1 && d.theme === '狩' && !d.extra && o.act === 'summon') { const hb = hunterBonus(g, p, o, d); return w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) + hb; }
      if (LV >= 1 && d.ace && d.theme === '写' && o.act === 'summon') { const f = g.p[1 - p].field; return w('sumBase', 40) + (f.length ? 40 + Math.min(70, Math.max(...f.map((m) => g.atk(m))) / 5) : -30); }   // v3.2 写身(エース): 相手の場に召喚体がいて、大きいほど価値が高い
      if (LV >= 1 && d.theme === '飽' && !d.extra && (o.act === 'summon' || o.act === 'magic')) { const ob = overBonus(g, p, o, d); const base = o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1); if (base > -1e8) return base + ob; }
      if (LV >= 1 && (o.act === 'summon' || o.act === 'fusion')) { const db = dimBonus(g, p, o, d); if (db) { if (db.fuse) return db.fuse; const base = w('sumBase', 40) + monsterScore(d) * w('sumMul', 1); if (base > -1e8) return base + db.add; } }   // v3.16 Ｓ・Ｕ
      if (LV >= 1 && d.nv && !d.extra && (o.act === 'summon' || o.act === 'magic')) { const nb = nvBonus(g, p, o, d); if (nb <= -1e8) return nb; const base = o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1); if (base > -1e8) return base + nb; }
      if (o.act === 'fusion' && d.nv && d.extra) { const t = W3.nvTier(g, p); return d.id === 'xnv3' ? (t >= 2 ? 98 : 38) : d.id === 'xnv2' ? (t >= 2 ? 80 : 60) : 55; }   // 反逆の意志: 大型機兵は低LPで真価。最後の反撃機は、LPが400以下になってから
      if (LV >= 1 && d.theme === '継' && !d.extra && (o.act === 'summon' || o.act === 'magic')) { const lb = legacyBonus(g, p, o, d); if (lb <= -1e8) return lb; const base = o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1); if (base > -1e8) return base + lb; }
      if (LV >= 1 && d.theme === '答' && !d.extra && (o.act === 'summon' || o.act === 'magic')) { const ab = answerBonus(g, p, o, d); const base = o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1); if (base > -1e8) return base + ab; }
      if (CH && CH.any && (o.act === 'summon' || o.act === 'magic')) { const cb = chessBonus(g, p, o, d, CH); if (cb <= -1e8) return cb; if (cb) { const base = o.act === 'summon' ? w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) : magicScore(g, p, d, w, wheelMagic) * w('magMul', 1); return base + cb; } }
      if (lethalSummon && o.act === 'summon') return 100 + lethalSummon + d.atk / 10;
      if (LV >= 1 && d.id === 'bellkeeper' && o.act === 'summon') { const P = g.p[p], O = g.p[1 - p]; if (!(O.field.length > P.field.length)) return -w('bellHold', 30); }   // v3.4 終末の鐘守: 召喚時の除去は、自分の場が相手より少ないときだけ働く。働かないなら、ただのATK小の体なので手札に温存する(詰めの召喚体は上で優先済み)
      if (LV >= 1 && o.act === 'magic' && /^(removal|debuff|bounce|freeze|kill)$/.test(d.magic.kind)) { const F = g.p[1 - p].field; if (F.length && F.every((m) => resists(g, m, d.magic.kind))) return -w('resistHold', 80); }   // v3.4 相手の召喚体がすべて耐性なら、除去・弱体化の呪文は使わない
      if (lethalKill && o.act === 'magic' && /removal|sweep/.test(d.magic.kind)) return 500;
      if (deckLow && o.act === 'magic' && /^(draw|search|selfmill)$/.test(d.magic.kind)) return -1e9;   // 自分の山札が少ない時は引かない(デッキ切れ負けを避ける)
      if (o.act === 'fusion' && d.id === 'xewtruce') { const P = g.p[p], O = g.p[1 - p], fa = O.field.reduce((t, m) => t + g.atk(m), 0), fm = O.field.reduce((a, m) => Math.max(a, g.atk(m)), 0), mm = P.field.reduce((a, m) => Math.max(a, g.atk(m)), 0); return O.field.length && (fm > mm + 50 || fa >= P.hp * 0.6 || P.hp <= 400) ? 84 : -30; }   // v3.9i 終戦協定: 押されているとき(相手の最大ATKが上・攻撃の合計が自分のHPに迫る)だけ。召喚を使い切るので、他の召喚体が済んでから
      if (o.act === 'fusion' && d.id === 'xewpurge') { const F = g.p[1 - p].field.filter((m) => !m.ctrl || true), own = g.p[p].field.length - d.extra.n; const fv = F.reduce((t, m) => t + 1 + g.atk(m) / 100, 0), ov = Math.max(0, own) * 1.2; return F.length >= 2 && fv - ov >= 2.5 ? Math.min(98, 62 + 8 * (fv - ov)) : -30; }   // v3.9g 終戦の大掃討: 相手の場が自分の場より十分重いときだけ
      if (o.act === 'fusion' && d.extra && d.extra.theme === '幻') return ilFuse(g, p, d);   // v3.10 掌中の幻術
      if (o.act === 'fusion' && d.extra && d.extra.theme === '狂' && cfg.bsFuse !== false) {   // 2026-12-29 バーサーカー・ソウルの専用エクストラ(COM が出さなかったログから)
        const E = g.p[1 - p].field, mine = g.p[p].field.filter((m) => !m.ctrl && m.def.theme === '狂' && !m.def.extra); const minE = E.length ? Math.min(...E.map((m) => g.atk(m))) : 0;
        let doomed = 0; if (E.length) { const es = E.map((m) => g.atk(m)).sort((x, y) => x - y), as = g.p[p].field.filter((m) => !m.ctrl && !m.attacked && m.frozenUntil !== g.turn).map((m) => ({ a: g.atk(m) + (m.def.id === 'bsaxe' ? 100 : 0), r: !!m.def.monster.rage })).sort((x, y) => x.a - y.a); const used = new Set(); let left = es.length;
          for (const e of es) { const k = as.findIndex((x, i) => !used.has(i) && x.a > e); if (k >= 0) { used.add(k); left--; } }
          if (left > 0) doomed = as.filter((x, i) => !used.has(i) && x.r).length; }   // 倒せる相手を小さい順に割り当てたあと、相手が残っているのに余る狂乱の札 = 必ず攻撃して負ける札の数
        if (d.id === 'xbshorde') return !E.length ? 12 : doomed >= 1 ? 90 : (cfg.bsElse != null ? cfg.bsElse : 10);   // 止まらぬ戦列: 相手に召喚体がいて、負けに行く札があるなら最優先(素材にして自滅を避け、起こした札は痛手なしで倒れて効果を残す)。相手の場が空なら殴ったほうがよい
        if (d.id === 'xbsorder') return mine.length >= 4 ? 76 : 14;   // 鳴りやまぬ号令: 素材2体を除いても、強化する下級が2体以上残るときだけ
      }
      if (o.act === 'fusion' && d.extra && d.extra.theme === '戦') return ewFuse(g, p, d);   // v3.9i 終わらぬ戦線: 合成先は、相手の最大ATKに届くか・得られる効果で選ぶ
      if (o.act === 'fusion' && d.extra && d.extra.theme === '抵') { const P = g.p[p]; const gr = P.grave.filter((i) => i.def.rs).length; if (d.id === 'xrscannon') return gr >= 5 && g.p[1 - p].field.length ? 96 : 55; return 70 + (P.hp < 700 ? 12 : 0) + (gr >= 2 ? 8 : 0); }   // v3.9 終戦の抵抗軍: 防御・補充のための合成。電磁砲は、墓地に抵抗軍が5枚以上あって敵がいるときに
      if ((o.act === 'fusion' && d.id === 'xannihil') || ((o.act === 'fusion' || o.act === 'summon') && d.id === 'xocannihil')) return annFuseScore(g, p);
      if (o.act === 'fusion' && d.id === 'horde' && g.p[p].grave.concat(g.p[p].deck, g.p[p].hand, g.p[p].field).some((i) => i.def.id === 'sdking')) { const P = g.p[p]; if (!g.deckHas(p, (i) => i.def.atk <= 10)) return -1e9; const needK = !P.field.some((m) => m.def.id === 'sdking') && !P.hand.some((i) => i.def.id === 'sdking') && P.deck.some((i) => i.def.id === 'sdking'); return needK ? 96 : 52; }   // v3.9j 管理者MOTHER: 寄せ集めの兵団=ATK0のMOTHER・資源をサーチ
      if (o.act === 'fusion' && d.res) { const P = g.p[p]; return P.grave.some((i) => i.def.res && !i.def.extra) && P.field.length >= 3 ? 44 : -1e9; }   // v3.9j 終端演算体MOTHER: 墓地に資源があるときだけ(材料は効果を使い終えた資源)
      if (o.act === 'fusion' && d.nc) return ncFuse(g, p, d);   // v3.9 死者の徴兵
      if (o.act === 'fusion' && d.extra && d.extra.theme === '食') return d.id === 'xmgeneral' ? 84 : 78;   // v3.9 星喰らい
      if (o.act === 'fusion' && d.extra && d.extra.theme === '茶') { const nH = g.p[p].field.filter((m) => !m.ctrl && m.def.monster.onHeal).length; return d.id === 'xtgarden' ? (nH >= 1 ? 92 : 64) : d.id === 'xtqueen' ? 80 : d.id === 'xtmarquis' ? 78 : 76; }   // v3.9 復興の灯
      if (o.act === 'fusion' && d.extra && d.extra.theme === '玩' && TTM() >= 1 && !(W3.TT_FLAGS && W3.TT_FLAGS.noFuse)) return ttFuse(g, p, d);   // v3.9 仕掛け遊び
      if (o.act === 'fusion' && d.id === 'xanzero') return 150;   // 殲滅機竜零: 山札0枚の最後の一撃
      if (o.act === 'fusion' && d.id === 'xanreboot') return W3.annRebOk(g, p) && g.canSummon(p) ? Math.max(annFuseScore(g, p), 0) + 6 : -1e9;   // 残骸の再起機竜: 殲滅機竜が墓地にいて、墓地に異なる下級が3体いるとき   // v3.9 殲滅戦争
      if (o.act === 'fusion' && d.extra && d.extra.theme === '借') { const B = g.p[p].banish.length; return 70 + (FD_FUSE[d.id] || 60) / 2 + (B >= 15 ? 14 : B >= 10 ? 8 : 0); }   // v3.9 未来の前借り: 除外が貯まっているほど、合成の価値が高い
      if (o.act === 'fusion' && d.extra && d.extra.kg) return 110 + d.extra.lv * 4;   // v3.9 機骸昇神: 進化できるときは進化する(素材は、価値の低い召喚から。直前のレベルは自動で素材に入る)
      if (o.act === 'fusion' && d.god) return godDescend(g, p, o, d);   // v2.2 三神竜: 神降臨
      if (o.act === 'fusion' && d.extra.payLP) return aiFuse(g, p, o, d);   // v2.2 AIデッキのエクストラ
      if (o.act === 'fusion' && d.theme === '伏') return mazeFuse(g, p, o, d);   // v2.3 伏魔迷城: 合成の価値は、墓地から伏せ直せる枚数(仕掛けの再建)
      if (o.act === 'fusion' && d.extra.grave) return wheelFuse(g, p, o, d);   // v2.2 終焉の輪廻
      if (o.act === 'fusion' && (d.theme === '逆' || d.theme === '閃' || d.theme === '墨')) return triFuse(g, p, o, d);   // v3.9 新3デッキ
      if (o.act === 'fusion' && d.theme === '呪') return curseFuse(g, p, o, d);   // v3.8 呪いの共鳴
      if (o.act === 'fusion' && d.theme === '刻') return clockFuse(g, p, o, d);   // v3.6 十二刻の鐘楼
      if (o.act === 'fusion' && d.theme === '狩') return hunterFuse(g, p, o, d);   // v3.5 魂狩りの記録
      if (o.act === 'fusion' && d.id === 'xairestore' && zgDeck(g, p)) return zgRebootFuse(g, p, o, d);   // v3.9h 零墓の戒律: リブートで墓地を0枚へ戻す
      if (o.act === 'fusion' && d.theme === '零') return zgFuse(g, p, o, d);   // v3.4 零墓の戒律
      if (o.act === 'fusion' && d.theme === '蛇') return uroFuse(g, p, o, d);   // v3.3 永劫輪廻
      if (o.act === 'fusion' && d.theme === '写') return copycatFuse(g, p, o, d);   // v3.2 写身
      if (o.act === 'fusion' && d.theme === '飽') return overFuse(g, p, o, d);   // v3.1 知識の飽食
      if (o.act === 'fusion' && d.theme === '継') return legacyFuse(g, p, o, d);   // v2.8 継承商団
      if (o.act === 'fusion' && d.theme === '答') return answerFuse(g, p, o, d);   // v2.7 ラストアンサー: 相手の公開された盤面から、条件が合う専門家だけを出す
      if (o.act === 'fusion' && d.theme === '女') {   // v3.20 魔女のエクストラ: 魔女を1〜2体の素材にして強い個体へ進化する。場の数が減る(2体素材)ときは慎重に
        const P = g.p[p], O = g.p[1 - p], left = P.field.length - d.extra.n, fo = O.field.filter((x) => !g.immune(x));
        if (d.id === 'xwjudge') return fo.length ? (fo.some((x) => g.atk(x) >= 200) ? 80 : 56) : -1e9;
        if (d.id === 'xwempress') return O.hp <= 100 ? 900 : O.hp <= 500 ? 66 : -1e9;
        return P.hand.length <= 4 ? 60 : 46;   // 夜明けの魔女王: 魔女1体を回収しながら進化
      }
      if (o.act === 'fusion' && d.extra.once) return mechFuse(g, p, o, d);   // v1.7 機竜: 合成先ごとの価値(効果・素材ボーナス・相手の場)で選ぶ
      if (o.act === 'fusion' && d.id === 'colossus') {   // v3.14 葬送鴉: 素材を失ってもATK300。相手の山札が減っている/自分の召喚体を壊せる札があるときに出す(破壊されて山札を削るのが本命)
        const P = g.p[p], O = g.p[1 - p], dest = P.hand.concat(P.field).some((x) => /自分の召喚体1体を破壊/.test(x.def.monster.text || '') || /このカードが破壊されたとき/.test(x.def.monster.text || ''));
        return O.deck.length <= 14 ? 92 : -1e9;
      }
      if (o.act === 'fusion') {   // 合成召喚: 素材(最弱のn体)を失う分を差し引いても得なら行う
        const ak2 = (m) => (cfg.aceKeep !== false && m.def.ace && m.def.theme === '写' ? 1 : 0);   // 2026-12-29 写身は ATK0 でも戦闘で必ず勝つ札。「失うものが0」と数えて連合体などの素材にしていた(ログから)
        const mats = o.cands.slice().sort((a, b) => (ak2(a) - ak2(b)) * 1e4 + g.atk(a) - g.atk(b)).slice(0, o.need), lost = mats.reduce((a, m) => a + g.atk(m), 0) + mats.reduce((a, m) => a + ak2(m), 0) * w('aceMat2', 200);
        const gain = d.atk - lost * 0.75; return gain > 60 ? 50 + gain / 4 : -1e9;
      }
      if (o.act === 'summon') {
        let b = 0;
        if (LV >= 1 && isCounter(d)) {   // v1.6 カウンター持ち: 伏せ札が多いほど価値が高い。待ち伏せ持ちは伏せ札が少なく(発動しにくく)、相手に攻撃役がいない時に出す
          const P = g.p[p], T = P.traps.length, foeReady = g.p[1 - p].field.filter((m) => g.atk(m) >= d.atk).length;
          if (counterMode(g, p, w('ctrThr', 6))) b += w('ctrFlat', 0) + (d.monster.comboKey ? w('ctrCombo', 25) : 0);   // 構えのときは、ATKの高い札より、迎え撃ちの仕組みを持つ札を優先して場に出す
          if (d.monster.counter) b += Math.min(T, 3) * w('ctrSum', 12) + (T >= 1 ? 8 : 0);
          if (d.monster.ambush) b += (T <= 1 ? w('ambSum', 22) : 0) + (g.p[1 - p].field.length === 0 ? 14 : 0) - (foeReady && T === 0 && P.field.length <= 1 ? 30 : 0);
        }
        if (LV >= 1 && d.theme === '傀') b += puppetSummon(g, p, d);
        if (LV >= 1 && d.theme === '換') b += ctSummon(g, p, d);   // v3.30
        if (LV >= 1 && d.theme === '女') b += witchSummon(g, p, d);
        if (LV >= 1 && d.theme === '神' && !d.god) { const lows = g.p[p].field.filter((m) => m.def.theme === '神' && !m.def.god).length; b += lows < 3 ? 30 : 4; }   // v2.2 三神竜: 神降臨の素材(下級3体)を並べる
        if (LV >= 1 && d.theme === '電') b += aiSummon(g, p, d);
        if (LV >= 1 && d.theme === '輪' && !d.extra) b += wheelSummon(g, p, d);
        if (LV >= 1) b += lunaMill(g, p, o, d);
        return w('sumBase', 40) + monsterScore(d) * w('sumMul', 1) + b + (LV >= 1 ? fuseFodder(g, p, d) : 0);
      }
      let s = magicScore(g, p, d, w, wheelMagic) * w('magMul', 1);
      if (LV >= 1) {   // v1.5 連鎖: 呪文の2回目で働く札(残響の魔術師)が場にいて今ターン未使用なら、2枚目の呪文を優先する。1枚目も、手に呪文が複数あるなら先に撃つ
        const P = g.p[p]; const ch = P.field.some((m) => m.def.monster.chain2 && P.optN[m.def.id] !== g.turn);
        if (ch && P.magics === 1) s += w('chain2', 60); else if (ch && P.magics === 0 && req.options.filter((x) => x.act === 'magic').length >= 2) s += w('chain1', 12);
      }
      if (LV >= 1 && d.theme === '女') s += witchSpell(g, p, d, req.options.filter((x) => x.act === 'magic').length);
      if (LV >= 1) s += lunaMill(g, p, o, d);
      if (LV === 2) { const k = d.magic.kind; if (k === 'search' || k === 'draw' || k === 'revive') s += 30; if (k === 'burn' && g.p[1 - p].hp <= 450) s += 100; }
      return s;
    };
    if (LV >= 1) {   // v2.2 三神竜: 下級は弱く、場に置くと殴られて大ダメージ。神竜が手札に来るまでは下級を温存し(サーチ・ドロー役だけ出す)、神竜が手札にあるときだけ3体並べて同じターンに神降臨する
      const P = g.p[p]; if (P.hand.some((i) => i.def.theme === '神') || P.field.some((m) => m.def.theme === '神')) {
        const god = P.hand.some((i) => i.def.god), lows = P.field.filter((m) => m.def.theme === '神' && !m.def.god).length, lowsHand = P.hand.filter((i) => i.def.theme === '神' && !i.def.god).length;
        const GOOD = ['gmiko', 'gscribe'];
        opts = opts.map((o) => { if (o.act !== 'summon' || o.inst.def.theme !== '神' || o.inst.def.god) return o; if (P.hand.length >= 7) return o;
          if (god) return lows + 0 >= 3 ? { act: 'skip' } : o;   // 神竜が手札にある: 3体になるまで並べる(3体で神降臨)
          return GOOD.includes(o.inst.def.id) && lows < 2 ? o : { act: 'skip' }; });
      }
    }
    if (LV >= 1) {   // v2.5 捕食庭園: 下級は弱く、仕掛けの吸収(相手の召喚時・攻撃時)が養分の主な源。すぐ出さず、仕掛けに回す。吸収できる相手(ATK100以上)が場にいるときは、吸収の召喚効果・能力を持つ札を出す
      const P = g.p[p]; if (P.nut != null) {
        const O = g.p[1 - p], big = O.field.filter((m) => g.atk(m) >= 100).length, gf = P.field.filter((m) => m.def.theme === '寄').length;
        opts = opts.map((o) => {
          if (o.act !== 'summon' || o.inst.def.theme !== '寄' || o.inst.def.extra) return o; const id = o.inst.def.id;
          if (P.hand.length >= 7) return o;
          if (P.traps.length < 2 && !(P.extra.length && (P.nut || 0) >= 4)) return { act: 'skip' };   // 仕掛けが2枚そろうまで(手札が7枚以上のときを除く)は出さない: 相手の召喚時・攻撃時の吸収が、養分の主な源
          if (id === 'psspore' || id === 'pswitch') return big > 0 && !P.field.some((m) => m.def.id === id) ? o : { act: 'skip' };   // 吸収できる相手がいるときだけ
          if (id === 'psflower') return !P.field.some((m) => m.def.id === id) ? o : { act: 'skip' };                                     // 場にいるだけで、相手の召喚のたびに吸収
          return gf < 2 && !P.field.some((m) => m.def.id === id) ? o : { act: 'skip' };                                                  // ほかは、同じ札を重ねず、2体まで
        });
      }
    }
    if (LV >= 1) {   // v2.3 伏魔迷城: 仕掛けを伏せるのが本業。伏せが2枚そろうまでは召喚・呪文を控えて仕掛けに回し、そろったら下級を最大2体まで出す(合成の素材と、伏せ枚数でATKが上がる攻撃役)。呪文は手札が多いときだけ
      const P = g.p[p]; if (P.hand.some((i) => i.def.theme === '伏') || P.field.some((m) => m.def.theme === '伏')) {
        const T = P.traps.length, mzField = P.field.filter((m) => m.def.theme === '伏' && !m.def.extra).length, big = P.hand.length >= 7;
        const reuse = g.graveDenied(p) ? 0 : P.grave.filter((i) => i.def.theme === '伏' && !i.def.extra && !i.rset).length;   // 墓地に、まだ伏せ直せる伏魔のカードがいくつあるか
        const fusable = reuse >= 1 && P.extra.length > 0 && !g.graveDenied(p);   // 合成で墓地から伏せ直せる: 下級を2体並べて合成する(使い切った仕掛けを再建する)
        opts = opts.map((o) => {
          if (o.act === 'summon' && o.inst.def.theme === '伏') return (T >= 2 && mzField < 2) || (fusable && mzField < 2) || (big && mzField < 3) ? o : { act: 'skip' };
          if (o.act === 'magic' && o.inst.def.theme === '伏') return P.hand.length >= 5 + (T >= 3 ? 0 : 1) ? o : { act: 'skip' };
          return o; });
      }
    }
    if (LV === 2) {   // HARD: 罠用に手札を温存する(場に2体以上いて、手札が予備枚数以下なら召喚しない)
      const P = g.p[p], RES = P.deck.length < 8 ? 0 : Math.round(w('resv', 2));
      if (P.field.length >= Math.round(w('resvField', 2)) && P.hand.length <= RES) opts = opts.map((o) => (o.act === 'summon' ? { act: 'skip' } : o));
    }
    if (LV >= 1 && cfg.hold > 0) {   // 温存: 相手の伏せ札(中身は不明)の枚数に応じて、場に出す数を抑える。HARDはより慎重
      const P = g.p[p], O = g.p[1 - p]; const tbl = LV === 2 ? cfg.holdTrapsHard : cfg.holdTraps; let lim = 99;
      if (O.traps.length > 0) lim = Math.round(w('holdT' + Math.min(O.traps.length, 2), tbl[Math.min(O.traps.length, tbl.length - 1)]));
      if (O.hand.length >= w('holdHand', cfg.holdHand)) lim = Math.min(lim, Math.round(w('hold', cfg.hold)));
      if (P.field.length >= lim && P.hand.length > 1) opts = opts.map((o) => (o.act === 'summon' ? { act: 'skip' } : o));
    }
    if (LV >= 1 && counterMode(g, p, w('ctrThr', 6))) {   // v1.6 構え: 伏せ札が少ないうちは場の召喚体を2体までにし、余った札を仕掛けに回す(3枚以上伏せたら3体まで)
      const P = g.p[p]; const lim = P.traps.length >= Math.round(w('ctrTraps', 3)) ? 3 : Math.round(w('ctrLim', 3));
      if (P.field.length >= lim && P.hand.length > 1) opts = opts.map((o) => (o.act === 'summon' ? { act: 'skip' } : o));
    }
    const i = best(opts, sc, w('actFloor', 30));
    return i < 0 || opts[i].act === 'skip' ? E : i;
  }
  function attackScore(g, p, o) {
    const a = o.attacker, O = g.p[1 - p]; let a1 = g.atk(a);
    if (a && a.def.rw && W3.RW_SEALED && !W3.RW_SEALED(a)) {   // v3.40 暴走兵器: 封印していない兵器の攻撃の欠陥を見る
      const others = g.p[p].field.filter((x) => x !== a).length;
      if ((a.def.id === 'rwrush' || a.def.id === 'rwcore') && others > 0 && !(o.target == null && a1 + (a.def.id === 'rwrush' ? 100 : 0) >= O.hp)) return -50;
      if (a.def.id === 'rwreactor' && g.p[p].hp <= 300) return -50;
    }
    const traps = LV === 2 ? O.traps.filter((t) => t.setTurn < g.turn + 1).length : 0;
    const risk = 1 - w('trapRisk', 0.12) * Math.min(traps, 3) - (LV === 1 ? (cfg.atkRiskN || 0) * Math.min(O.traps.length, 3) : 0);
    if (!o.target) {
      if (a1 >= O.hp) return 1e6;
      if (LV >= 1 && a.def.pawn && g.p[p].extra.some((i) => i.def.queen) && !g.p[p].field.some((m) => m.def.queen) && g.p[p].summons < g.summonCap(p)) return 400;   // 昇格: 10ダメージではなく、クイーンへの一手
      if (LV >= 1 && a.def.pawn && !a.def.queen) return a1 > 0 ? 40 : -50;   // 昇格できないときのポーンの直接攻撃は、控えめ(場に残して次の昇格に備える手もある)
      return a1 > 0 ? (w('atkDirect', 100) + a1 / 5) * risk + (LV === 2 && traps ? 40 - monsterScore(a.def) : 0) : -50;
    }
    let a2 = g.atk(o.target);
    if (LV >= 1 && a.def.monster.bombStrike && !a.ctrl && !g.immune(o.target)) { const ba = o.target.def.atk; if (o.target.bomb || ba < 200) return -100; return (sbBlastSrc(g, p) ? 80 : 22) + ba / 8; }   // v3.24 一撃目: 爆装済み・元々のATKが低い相手には使わない。起爆できる札が手元にあるなら強い手
    if (LV >= 1 && a.def.extra && a.def.extra.kg && a.def.extra.lv < 10 && (O.traps.length >= 2 || a1 <= a2)) return -100;   // v3.9 機骸昇神: 進化の途中の機体は、伏せ札が多い相手や、勝てない戦闘で失わない
    if (LV >= 1 && a.def.monster.atkDecl && !a.ctrl) { const dc = a.def.monster.atkDecl(g, a, o.target); if (dc) { a1 += dc.self || 0; a2 = Math.max(0, a2 - (dc.foe || 0)); } }   // v3.5 攻撃宣言時に働くATK補正(見習い狩人+100・首狩り-150など)は、戦闘の計算に含めて判断する
    if (LV >= 1 && o.target.bguard > 0) {   // 戦闘では破壊されない耐性が残っている相手: 1体で殴るのは無駄。ただし、あとに続く味方がいて耐性をはがし切れるなら殴る(弱い方から)。戦闘ダメージが通る相手なら、その分も得
      if (a1 <= a2) return -100;
      const follow = g.p[p].field.filter((m) => m !== a && !m.attacked && m.frozenUntil !== g.turn && g.atk(m) > a2 && !(m.def.monster.directAtk && !m.ctrl)).length;
      const thru = o.target.def.monster.noBDmg && !o.target.ctrl ? 0 : a1 - a2;
      if (follow >= o.target.bguard) return (45 - a1 / 20 + thru / 5) * risk;
      return thru > 0 ? (20 + thru / 5) * risk : -100;
    }
    if (LV >= 1 && g.battleAtks) {   // v3.2 写身: 戦闘の計算では、相手のATKが変わることがある(攻撃するときも、攻撃されるときも)。実際の戦闘と同じ数字で判断する
      const [b1, b2] = g.battleAtks(a, o.target);
      if (b1 !== a1 || b2 !== a2) { if (b1 > b2) return w('ccMimic', 70) + Math.min(60, b2 / 8) + cardValue(o.target.def) / 3; return -100; }   // 模倣で勝てるなら価値が高い。相手(守備側)が模倣して上回るなら、攻撃しない
    }
    if (LV >= 1 && g.imBonus) { a1 += g.imBonus(a, o.target); a2 += g.imBonus(o.target, a); }   // v3.25 免疫の記憶: 抗体一致の相手との戦闘のATK増加を、判断に含める
    if (LV >= 1) { const lg = legacyAtk(g, p, a, o.target, a1, a2); if (lg != null) return lg; }
    if (LV >= 1 && a.def.monster.sweep && !a.ctrl && a1 > a2) return w('svSweep', 90) + 25 * Math.max(0, O.field.length - 1) + (a1 - a2) / 10;   // v2.9 水銀の覇竜: 勝てる攻撃は、残りの召喚体を全て壊せるほど価値が高い
    if (a1 > a2 && LV >= 1 && hunterOwner(g, p)) return w('atkWin', 60) + 20 + huntKillBonus(g, p) + (a1 - a2) / 10 + cardValue(o.target.def) / 2;   // v3.5 魂狩り: 戦闘で倒すと討伐数が増える。最初の1体と、3・5・8の到達が近いときは、特に価値が高い
    let tp = 0;
    if (a1 > a2 && LV >= 1 && cfg.tgtPick !== false) {   // 2026-12-29 倒す相手を選べるとき: (1)いま場で強い相手ほど倒す価値が高い (2)自分にしか倒せない相手を優先し、他の味方でも倒せる相手は味方に任せる
      const mates = g.p[p].field.filter((m) => m !== a && !m.attacked && m.frozenUntil !== g.turn && m.summonTurn !== undefined), others = O.field.filter((x) => x !== o.target);
      tp += a2 * w('tgtThreat', 0.08);
      const mateCan = (x) => mates.some((m) => g.atk(m) > g.atk(x));
      if (others.length && !mateCan(o.target)) tp += w('tgtSole', 22);   // 味方では倒せない相手を、この札が倒す
      if (others.length && mateCan(o.target) && others.some((x) => a1 > g.atk(x) && !mateCan(x))) tp -= w('tgtLeave', 22);   // この相手は味方でも倒せる。自分にしか倒せない別の相手がいるなら、そちらへ
    }
    if (a1 > a2) return (w('atkWin', 60) + (a1 - a2) / 10 + cardValue(o.target.def) / 2 + tp + (a.def.monster.grow && (a.grow || 0) < a.def.n.gCap ? 8 : 0)) * risk - (LV === 2 && traps ? monsterScore(a.def) / 2 : 0);
    if (a1 === a2) return w('atkTie', 20) + cardValue(o.target.def) - cardValue(a.def) + (LV >= 1 ? Math.max(0, imLearnScore(g, p, a, o.target)) : 0);
    return LV >= 1 ? imLearnScore(g, p, a, o.target) : -100;   // 勝てない戦闘は、免疫の下級が「抗体を得るため」に捨て身で挑むときだけ価値がある
  }
  /* v3.25 免疫の記憶: 勝てない戦闘でも、抗体のない(または役に立たない)免疫の下級が、カテゴリを持つ相手にあえて倒されて解析する価値。公開情報(相手の場と墓地)だけで判断 */
  function imLearnScore(g, p, a, t) {
    if (!a.def.im || a.def.extra || a.ctrl || !g.imCat) return -100;
    const cat = g.imCat(t); if (!cat) return -100;
    const ab = g.p[p].ab || null; if (ab === cat) return -100;
    const O = g.p[1 - p], seen = O.field.filter((x) => g.imCat(x) === cat).length + O.grave.filter((i) => g.imCat(i) === cat).length;
    if (!ab) return 36 - a.def.atk / 10 + (seen >= 2 ? 10 : 0);   // 抗体がない: 弱い個体を犠牲にして解析する
    if (seen >= 3 && !O.field.some((x) => g.imCat(x) === ab)) return 18 - a.def.atk / 10;   // 今の抗体が相手の場に1体もいない: 相手の主力カテゴリに切り替える
    return -100;
  }
  function decideAttack(g, req) {
    const p = req.player, opts = req.options, E = endIdx(opts);
    if (!opts.some((o) => o.act === 'end') && LV >= 1 && opts.some((o) => o.attacker && o.attacker.def.monster.rage)) { let bi = -1, bs = -1e12; const fl = w('atkFloor', 5); opts.forEach((o, k) => { const sc = attackScore(g, p, o); if (cfg.rageOnly !== false && !(o.attacker && o.attacker.def.monster.rage) && sc < fl) return; if (sc > bs) { bs = sc; bi = k; } }); return bi < 0 ? 0 : bi; }   // 2026-12-29 強制されているのは狂乱の札だけ。狂乱でない札(写身など)の損な攻撃(ATK0の直接攻撃)まで選ばない   // v3.32 【狂乱】: 強制攻撃は、いちばん得な(損の少ない)攻撃を選ぶ
    if (!opts.some((o) => o.act === 'end')) { let bi = 0, bs = 1e9; opts.forEach((o, k) => { const sc = o.target ? g.atk(o.target) : (opts.some((q) => q.target) ? 1e8 : -1); if (sc < bs) { bs = sc; bi = k; } }); return bi; }   // v3.9 殲滅命令: 強制の攻撃は、ATKの低い敵から(戦闘破壊のたびにATKが上がるので、あとの敵ほど戦いやすい)
    if (LV === 0) { if (rng() < 0.3) return E; return ri(opts.length); }
    const nvHigh = LV >= 1 && g.p[p].field.concat(g.p[p].hand).some((m) => (m.def || m).nv) && W3.nvTier(g, p) === 0;   // 反逆の意志: LPが高いうちは、勝てる攻撃だけ(無理な攻めをしない)
    const i = best(opts, (o) => (o.act === 'end' ? -1e9 : attackScore(g, p, o)), nvHigh ? Math.max(w('atkFloor', 5), 30) : w('atkFloor', 5));
    return i < 0 ? E : i;
  }
  function decideSet(g, req) {
    const p = req.player, opts = req.options, E = endIdx(opts), P = g.p[p];
    if (LV === 0) { if (rng() < 0.4) return E; return ri(opts.length); }
    let K = LV === 2 ? (P.field.length >= 3 ? 0 : 1) : Math.min(2, Math.max(1, 5 - P.field.length));
    if (LV === 1 && cfg.setK != null) K = cfg.setK;
    if (WB.setK != null) K = Math.round(WB.setK);
    const ctr = LV >= 1 ? P.field.filter((m) => m.def.monster.counter).length + (counterMode(g, p, w('ctrThr', 6)) ? 1 : 0) : 0;   // v1.6: 迎撃成長/連環/鎖盾がいる間は、伏せるほど得なので手札を残さず伏せる
    const gd = LV >= 1 && P.nut != null;   // v2.5 捕食庭園: 仕掛けが養分の源なので、手札を残さず伏せる
    const mz = LV >= 1 && (P.hand.some((i) => i.def.theme === '伏') || P.traps.some((t) => t.inst.def.theme === '伏'));   // v2.3 伏魔迷城: 伏せ枚数が力になるので、手札を残さず伏せる(同じ仕掛けの重ね伏せも枚数に数えられる)
    const ovd = LV >= 1 && (P.hand.some((i) => i.def.theme === '飽' || i.def.theme === '蛇') || P.traps.some((t) => t.inst.def.theme === '飽' || t.inst.def.theme === '蛇'));   // v3.1 知識の飽食: 仕掛け(攻撃無効・弱体化)が守りの要。手札を残さず伏せる
    const clk = LV >= 1 && (P.hand.some((i) => i.def.cl) || P.traps.some((t) => t.inst.def.cl)) && g.clock(p) < 6;   // v3.6 十二刻の鐘楼: 6刻までは、手札を残さず伏せて耐える
    const tp = ttOn(g, p) && !(W3.TT_FLAGS && W3.TT_FLAGS.noSet);   // v3.9 仕掛け遊び: 伏せ枚数が力になるので、手札を残さず伏せる(ただし、いまは役に立たない仕掛けは手札に残す)
    const smS = LV >= 1 && (smV(p) & 1) && W3.STAGE_MAIN && P.hand.some((i) => i.def.stage && !i.def.extra) ? g.stageCnt(p) : null;   // v3.26 三幕劇場: 紫(伏せ)が足りないときは、手札を残さず1枚は伏せる
    const smNeed = smS && smS.T <= Math.min(smS.S, smS.M) && P.traps.length < 3 && (!P.traps.some((t) => t.setTurn === g.turn) || ((smV(p) & 16) && smS.T < Math.min(smS.S, smS.M) && P.hand.length >= 3));
    if (smNeed) K = 0;
    if ((ctr || mz || gd || ovd || clk || tp) && WB.setK == null) K = Math.min(K, 0);
    if (P.hand.length <= K) return E;
    const opF = g.p[1 - p].field.length;
    const sc = (o) => {
      if (o.act === 'end') return -1e9;
      const d = o.inst.def; if (d.king && LV >= 1) return -1e8 - 1;   // キングは墓地へ送らない
      if (d.ace && d.theme === '写' && LV >= 1) return -1e8 - 1;   // v3.4 神を超える写身(エース)は伏せない: 手札に温存して、相手の大型が出た次の自分のターンに召喚して攻撃する
      if (tp) { const v = ttTrapV(g, p, d, P.traps.length + 1); ttLog(g, p, `伏せ候補 ${d.name}: 価値${v}`); if (v < -5 && P.hand.length <= 7) return -1e8 - 1; return v - monsterScore(d) * w('setMonW', 1) * 0.5; }
      let t = trapScore(d) + (ctr ? w('ctrSet', 18) : 0);
      if (LV === 2 && opF >= 2 && /attack/.test(d.trap.trig)) t += w('setAtkB', 10);
      if (!LEGACY) { const mt = d.trap.trig === 'summon' ? /ATK(\d+)以上/.exec(d.trap.text || '') : null;   // 「相手がATK◯以上を出したとき」型: 相手が出した札(場・墓地=公開情報)にそのATKがなければ、発動しにくいので伏せるのを控える
        if (mt) { const seen = g.p[1 - p].field.concat(g.p[1 - p].grave).map((x) => (x.def ? x.def.atk : 0)).filter((v) => v >= 0); const mx = seen.length ? Math.max(...seen) : 0; if (seen.length >= 3 && mx < +mt[1]) { if (P.hand.length <= 6) return -1e8 - 1; t -= w('thrMiss', 60); } else if (!seen.length) t -= w('thrUnk', 12); } }
         // 電力3以下のまくり札: 電力を使う方針なら積極的に伏せる
      const dup = mz && d.theme === '伏' ? 0 : P.traps.filter((x) => x.inst.id === o.inst.id).length;
      if (smNeed && d.stage) return trapScore(d) - monsterScore(d) * 0.6 - dup * 12 + 60;   // 紫をためるのが先。いちばん手放しやすい札を伏せる
      if (smS && !smNeed && d.stage && P.traps.some((t) => t.setTurn === g.turn)) return -1e8 - 1;   // 1ターンに伏せるのは1枚まで(手札を召喚と呪文に回す)
      if (!LEGACY && dup && !(opF >= 2 && /attack/.test(d.trap.trig)) && P.hand.length <= 6) return -1e8 - 1;   // 同じ仕掛けの2枚目は、相手が2体以上で攻撃してくる見込みのときだけ伏せる。それ以外は手札に残し、次の召喚・呪文に使う   // 同じ仕掛けをもう伏せているなら、2枚目は別の札より後回し(同じ条件で重ねて発動しても無駄になりやすい)
      return t - monsterScore(d) * w('setMonW', 1) + w('setBias', cfg.setBias || 0) - dup * w('dupTrap', 40);
    };
    const bi = best(opts, sc, -1e8); return bi < 0 ? E : bi;
  }
  /* 重複の回避: この連鎖で自分の仕掛けがすでに「攻撃の無効化/召喚モンスターの除去」を行うなら、同じ働きの2枚目は無駄なので使わない */
  const NEUT = new Set(['negateAttack', 'bounce', 'destroy']);
  const neutralizes = (eff) => eff && (NEUT.has(eff.kind) || /攻撃を無効/.test(eff.text || ''));
  function mazeWaste(g, req, p, cand) {   // v2.3 伏魔迷城: 全体破壊・全体手札戻し・全体凍結・全体弱体・永続奪取は、場に相手が1体だけで弱いときには使わない(強い場面のためにとっておく)
    const id = cand.trap.inst.def.id, ev = req.ev; if (!ev || ev.type !== 'ATTACK' || !g) return false;
    const foes = g.p[1 - p].field, a1 = g.atk(ev.attacker);
    if (id === 'mzexec' || id === 'mzpit' || id === 'mzgate') return foes.length < 2 && a1 < 250;
    if (id === 'mzseal') return foes.length < 2;
    if (id === 'mzqueen') return foes.length < 1 || Math.max(...foes.map((m) => g.atk(m))) < 200;
    return false;
  }
  /* v3.4 捕食庭園: 吸収の仕掛けは、養分(最大6)とATK低下が目的。実際に下がる量(ATK0未満には下がらない)で得られる養分を見積もり、
   (1)同じ連鎖で自分の吸収がすでにあり、残りのATKでは養分が増えない (2)養分がすでに満タン (3)下がるATKが100未満で養分0 のとき、養分の得がないので使わない。
   ただし、攻撃を受ける対象がいて、ATKを下げれば返り討ちにできる(攻撃側のATK-吸収量が対象のATK未満になる)ときは、守りの得があるので使う */
  function gardenAbsorbWaste(req, p, cand, g) {
    const d = cand.trap.inst.def, tx = d.trap.text || ''; if (d.theme !== '寄' || !/吸収/.test(tx) || !req.ev) return false;
    const ev = req.ev, C = W3.CFG || {}, per = C.NUT_PER || 1, mx = C.NUT_MAX || 6, P = g.p[p]; if (P.nut == null) return false;
    const tgt = ev.type === 'ATTACK' ? ev.attacker : ev.type === 'SUMMON' ? ev.mon : null; if (!tgt || !tgt.onField) return true;
    const ab = d.n.abs || 200; let atk = g.atk(tgt), nut = P.nut;
    for (const l of (req.chain || [])) if (l.kind === 'trap' && l.owner === p && l.eff && /吸収/.test(l.eff.text || '')) { const real = Math.min(l.src && l.src.def && l.src.def.n && l.src.def.n.abs || 200, Math.max(0, atk)); atk -= real; nut = Math.min(mx, nut + Math.floor(real / 100) * per); }
    const real = Math.min(ab, Math.max(0, atk)), gain = Math.min(mx - nut, Math.floor(real / 100) * per);
    if (gain > 0) return false;
    if (ev.type === 'ATTACK' && ev.target) { const a2 = g.atk(ev.target); if (atk >= a2 && atk - real < a2) return false; }
    return true;
  }
  /* v3.4 耐性の考慮: 効果で下げられない/破壊できない(耐性・効果破壊耐性)相手に、ATK低下・破壊・バウンス・凍結の仕掛けや呪文を使っても無駄。
   仕掛けは、攻撃してきた/召喚された相手が耐性なら使わない(攻撃の無効化は耐性に関係なく効くので対象外) */
  const EFF_KINDS = new Set(['debuff', 'destroy', 'bounce', 'freeze', 'control', 'removal', 'kill', 'steal']);
  const resists = (g, m, kind) => !!m && (g.immune(m) || (/destroy|removal|kill/.test(kind) && m.guard > 0));
  function immuneTrapWaste(req, cand, g) {
    const ev = req.ev; if (!g || !ev) return false; const k = cand.trap.inst.def.trap.kind; if (!EFF_KINDS.has(k)) return false;
    const tgt = ev.type === 'ATTACK' ? ev.attacker : ev.type === 'SUMMON' ? ev.mon : null; if (!tgt || !tgt.onField) return false;
    return resists(g, tgt, k);
  }
  /* 2026-12-28 攻撃力ダウンの仕掛けを「戦闘の結果がどう変わるか」で評価する(cfg.trapFix === false で従来どおり)。
     きっかけ: 狂戦士が -100/-100/-200 の3枚を1回の攻撃に全部重ね(2枚は無駄)、その前の2回の攻撃(240 対 150。-100 で返り討ちにできた)には使わなかった。
     trapDown: 「攻撃してきた召喚体のATKを N 下げる」形の仕掛けの N(式で決まるものは null = 従来の評価のまま) */
  const TRAPFIX = cfg.trapFix !== false;
  const trapDown = (e) => { if (!e || e.kind !== 'debuff') return null; const tx = e.text || ''; const m = /^相手の攻撃宣言時：(?:LP\d+を払って、)?攻撃(?:してきた)?(?:モンスター|召喚体)のATKを、?(?:このターン|永続で?)?、?[-−]?(\d+)(?:する|下げる)?。$/.exec(tx); return m ? +m[1] : null; };   // ほかの効果が付くもの・条件で量が変わるものは対象外
  const pendDown = (req, p) => (req.chain || []).reduce((s, l) => s + (l.kind === 'trap' && l.owner === p && !l.negated ? (trapDown(l.eff) || 0) : 0), 0);   // 同じ連鎖で、すでに自分が積んだ攻撃力ダウンの合計
  function redundantTrap(req, p, cand, g) {
    if (immuneTrapWaste(req, cand, g)) return true;
    if (g && gardenAbsorbWaste(req, p, cand, g)) return true;
    if (g && zgTrapWaste(req, p, cand, g)) return true;
    if (g && cand.trap.inst.def.tt && !(W3.TT_FLAGS && W3.TT_FLAGS.noWaste) && ttTrapWaste(g, req, p, cand)) return true;   // v3.9 仕掛け遊び
    if (g && cand.trap.inst.def.id === 'ccace') {   // v3.4 神を超える写身の仕掛け: 単なる軽減(-100)はもったいない。攻撃対象のいる攻撃で、-100すると返り討ちにできる(攻撃側ATK-100が対象のATK未満になる)ときだけ使う
      const ev = req.ev; if (!ev || ev.type !== 'ATTACK' || !ev.target || !ev.attacker) return true;
      const a1 = g.atk(ev.attacker), a2 = g.atk(ev.target); return !(a1 >= a2 && a1 - 100 < a2);
    }
    if (g && cand.trap.inst.def.theme === '伏' && mazeWaste(g, req, p, cand)) return true;
    if (req.ev && req.ev.type === 'DESTROYED' && cand.trap.inst.def.theme === '写' && cand.trap.inst.def.trap.kind === 'revive' && g) {   // v3.4 神を超える写身: 同じ破壊で「墓地から写身を回収する仕掛け」を重ねても、回収できる札は1枚ずつなので、墓地の写身の数を超える分は無駄撃ち(2枚目以降が空振りする)
      const nm = (req.chain || []).filter((l) => l.kind === 'trap' && l.owner === p && l.eff && l.eff.kind === 'revive').length;
      const aceOnly = /神を超える写身が破壊/.test(cand.trap.inst.def.trap.text || '');
      const pool = g.p[p].grave.filter((i) => (aceOnly ? i.def.ace : i.def.theme === '写' && !i.def.extra) && i !== cand.trap.inst).length;
      if (nm >= pool) return true;
    }
    if (!req.ev || (req.ev.type !== 'ATTACK' && req.ev.type !== 'SUMMON')) return false;
    const mine = (req.chain || []).filter((l) => l.kind === 'trap' && l.owner === p);
    if (!mine.some((l) => neutralizes(l.eff))) return false;
    const k = cand.trap.inst.def.trap.kind;
    return NEUT.has(k) || k === 'debuff' || k === 'buff';   // 攻撃/召喚モンスターに作用する札は、すでに処理済みなので不要
  }
  /* 状況に応じた仕掛けの評価(攻撃/召喚体に対して): 「守るもの+攻撃側の価値」に対して効く仕掛けを選び、その札を手札から使うコストを引く。
   効きが同じなら、安い札(価値の低い札)が選ばれ、強い仕掛けは本当に危ない場面のためにとっておく */
  function ctxTrapScore(g, req, o) {
    const d = o.trap.inst.def, k = d.trap.kind, ev = req.ev, base = trapScore(d); const w = (kk, dd) => (WB[kk] != null ? WB[kk] : dd);
    if (d.id === 'anrepair' && (g.p[req.player].hp < 300 || g.p[req.player].deck.length < 8)) return -1e9;   // 応急修復機竜の仕掛け: 代償を払えない状態では蘇生させない
    if (d.invite && !annAce(g, req.player)) return -1e9;   // v3.9 死者への招待の仕掛けは、エースがいるときだけ
    if (d.theme === '借' && g.p[req.player].grave.length < 1) return -1e9;   // v3.9 未来の前借り: 墓地が空なら、コストを払えない
    if (d.theme === '呪' && curseCostBad(g, req.player, d.trap.text, 'trap')) return -1e9;   // v3.8 呪い: 払うと危険なコストの仕掛けは使わない
    if (k === 'sdsac') { const b = sdBest(g, req.player); return b >= w('sdMinT', 40) ? b * 0.9 : -1e9; }   // v3.7 砂上の王の仕掛け: 除外に見合う【別れ】があるときだけ
    const cost = cardValue(d) * w('tCost', 0.35);
    if (ev.type === 'ATTACK') {
      const A = ev.attacker, a1 = g.atk(A), T = ev.target, a2 = T ? g.atk(T) : 0;
      const guard = T ? Math.max(0, a1 - a2) * 0.5 + cardValue(T.def) * 0.6 : Math.min(a1, g.p[req.player].hp) * w('tDirect', 0.45);
      let threat = guard + cardValue(A.def) * 0.4;
      let eff; const wf = w('tFuture', 0);
      const dn = TRAPFIX ? trapDown(d.trap) : null; let a1p = a1, fixed = false;
      if (dn != null) {   // 攻撃力ダウン: 下げる前と後で、この戦闘の結果を比べる
        a1p = Math.max(0, a1 - pendDown(req, req.player)); const hp = g.p[req.player].hp, vT = T ? cardValue(T.def) * 0.6 : 0, vA = cardValue(A.def) * 0.9;
        const U = (a) => (T ? (a > a2 ? -(vT + (a - a2) * 0.5) : a === a2 ? vA - vT : vA + (a2 - a) * 0.3) : -(Math.min(a, hp) * w('tDirect', 0.45)) - (a >= hp ? 500 : 0));
        const a1n = Math.max(0, a1p - dn); eff = U(a1n) - U(a1p);
        if (T && a1n > a2) {   // 1枚では足りない: 今この攻撃に使える他の攻撃力ダウンと合わせれば返り討ちにできるなら、その価値を枚数で割る
          const others = req.options.filter((x) => x !== o && x.trap).map((x) => trapDown(x.trap.inst.def.trap)).filter((v) => v != null).sort((x, y) => y - x); let a = a1n, n = 0;
          for (const v of others) { if (a < a2) break; a = Math.max(0, a - v); n++; }
          if (n && a < a2) eff = Math.max(eff, (U(a) - U(a1p)) / (n + 1) * 0.9);
        }
        if (T && a1n < a2 && cfg.trapFixSave !== false) { const waste = Math.max(0, dn - (a1p - a2 + 10)), more = g.p[1 - req.player].field.some((m) => m !== A && !m.attacked && m.frozenUntil !== g.turn && g.atk(m) > 0); eff -= waste * (more ? 0.35 : w('trapWaste', 0.15)); }   // 下げすぎた分は無駄。まだ攻撃が続くなら、ぎりぎりで足りる小さい札を先に使い、大きく下げる札は後の攻撃に残す
        threat = Math.max(eff, 0); fixed = true;
      }
      if (fixed) { /* 上で決めた */ }
      else if (k === 'destroy' || k === 'bounce') eff = threat + cardValue(A.def) * 0.5;
      else if (k === 'negateAttack' || /攻撃を無効/.test(d.trap.text || '')) eff = threat * 0.8 + (k === 'recruit' ? 15 : 0);
      else if (k === 'debuff') eff = threat * 0.5;
      else if (k === 'buff') eff = T ? threat * 0.4 : 0;
      else if (k === 'redirect') eff = threat * 0.75 + 10;
      else eff = base * 0.6;
      /* v3.22 後続の攻撃を見る: 相手の場に、まだ攻撃していないもっと危険な札が残っているときは、1回きりの足止め(攻撃無効・弱体・誘導)を今の小さい攻撃に使わず、後の大きい攻撃のためにとっておく。
         ただし今の攻撃で負けそうなとき、他にも足止めの仕掛けを伏せているときは使う */
      if (wf > 0 && (k === 'negateAttack' || k === 'debuff' || k === 'redirect' || /攻撃を無効/.test(d.trap.text || ''))) {
        const me = g.p[req.player], foe = g.p[1 - req.player];
        const rest = foe.field.filter((m) => m !== A && !m.attacked && m.frozenUntil !== g.turn && g.atk(m) > 0);
        const spare = me.traps.filter((t) => t !== o.trap && (neutralizes(t.inst.def.trap) || (TRAPFIX && cfg.trapFixSpare !== false && trapDown(t.inst.def.trap) != null))).length;   // 2026-12-28 攻撃力ダウンの仕掛けも「他の足止め」に数える
        const deadly = !T && g.atk(A) >= me.hp;
        if (rest.length && spare < rest.length && !deadly) {
          const fv = rest.map((m) => g.atk(m) * 0.5 + cardValue(m.def) * 0.4), bigger = fv.filter((x) => x > threat).length;   // そのターンの収支: 使える足止めの数(この札+他の札)より、今の攻撃より危険な攻撃が多く残るなら、今は使わず、危険な攻撃のために残す
          if (bigger >= 1 + spare) eff -= (Math.max(...fv) - threat) * wf + 20;
        }
      }
      /* v3.22 次のターン以降のためにとっておく: 攻撃を通しても、自分の札は倒されず(対象が耐える)、体力にも余裕があるなら、小さい攻撃に1回きりの足止めを使うのはもったいない */
      if (wf > 0 && (k === 'negateAttack' || k === 'debuff' || k === 'redirect' || /攻撃を無効/.test(d.trap.text || ''))) {
        const me = g.p[req.player], dmg = T ? 0 : Math.min(a1p, me.hp), safe = T ? (fixed ? a1p < a2 : a1 <= a2) : (dmg < w('tSaveDmg', 150) && me.hp - dmg > w('tSaveHp', 350));
        if (safe) eff -= base * wf;
      }
      return eff - cost + base * 0.05;
    }
    if (ev.type === 'SUMMON') {
      const M = ev.mon, val = cardValue(M.def) + g.atk(M) / 10; let eff;
      if (k === 'destroy' || k === 'bounce') eff = val * 1.2; else if (k === 'debuff') eff = val * 0.6; else eff = base * 0.6;
      return eff - cost + base * 0.05;
    }
    return base;
  }
  function decideTrap(g, req) {   // v1.6 連環: 連環持ち(monster.comboKey)が場にいて、まだ今ターン働いておらず、すでに仕掛けを1枚発動しているなら、2枚目も(無駄撃ち判定より優先して)使う
    const i = decideTrap0(g, req), N = req.options.length - 1, p = req.player;
    if (LV >= 1 && i === N && p !== g.active && g.trapCount(p, 'tAct') === 1 && g.p[p].field.some((m) => m.def.monster.comboKey && g.limitUsed(p, m.def.monster.comboKey) < 1)) {
      const k = best(req.options.slice(0, N), (o) => trapScore(o.trap.inst.def), -1e8); if (k >= 0) return k;
    }
    return i;
  }
  function decideTrap0(g, req) {
    const opts = req.options, N = opts.length - 1, ev = req.ev;
    if (LV === 0) return rng() < 0.4 ? ri(N) : N;
    if (LV === 1) { const ctx = cfg.trapCtx !== false; const i1 = best(opts.slice(0, N), (o) => (redundantTrap(req, req.player, o, g) ? -1e9 : ctx ? ctxTrapScore(g, req, o) : trapScore(o.trap.inst.def)), ctx ? w('trapFloorN', -1e8) : -1e8); return i1 < 0 ? N : i1; }
    // HARD: 無駄撃ちを避ける
    const p = req.player;
    const sc = (o) => {
      if (redundantTrap(req, p, o, g)) return -1e9;
      if (cfg.trapCtx !== false && (ev.type === 'ATTACK' || ev.type === 'SUMMON')) return ctxTrapScore(g, req, o) + 0.001;   // HARDも「見合わない(0未満)」場面では使わない(下の floor 0 と合わせて)
      const d = o.trap.inst.def; let s = trapScore(d);
      if (ev.type === 'ATTACK') {
        const a1 = g.atk(ev.attacker);
        if (ev.target) { const a2 = g.atk(ev.target); if (a2 > a1 + 100 && d.trap.kind !== 'destroy') s -= 100; }
        else if (a1 < 200) s -= 100;
      } else if (ev.type === 'SUMMON') {
        if (g.atk(ev.mon) <= 250 && (KB[ev.mon.def.monster.kind] || 0) < 20 && d.trap.kind !== 'draw') s -= 100;
      }
      return s;
    };
    const i = best(opts.slice(0, N), sc, 0);
    return i < 0 ? N : i;
  }
  function decidePick(g, req) {
    const p = req.player, opts = req.options;
    if (LV === 0) return ri(opts.length);
    const val = (x) => (x.inst ? g.atk(x) + (KB[x.def.monster.kind] || 0) : cardValue(x.def));
    if (req.hint === 'card' && cfg.ragePick !== false && g.active === p && g.phase === 'battle' && opts.length > 1 && opts.every((o) => o.item && o.item.def && o.item.def.monster && o.item.def.monster.rage && !o.item.def.extra)) {   // 2026-12-29 攻撃フェイズ中に狂乱の札を場へ戻すとき: 戻した札はすぐ攻撃を強制される。その攻撃の結果で選ぶ(ログ: HP90で150の札を戻し、270に突っ込んで負けた。斧兵なら300で勝てた)
      const P = g.p[p], F = g.p[1 - p].field, eff = (d) => d.atk + (d.id === 'bsaxe' ? 100 : 0) + (d.id === 'bsscout' && !F.length ? 200 : 0);
      const sc = (d) => { const a = eff(d); if (!F.length) return 200 + a; const wins = F.filter((m) => g.atk(m) < a); if (wins.length) return 150 + a / 10 + Math.max(...wins.map((m) => g.atk(m))) / 10; const lo = Math.min(...F.map((m) => g.atk(m))), loss = Math.max(0, lo - a); return (P.hp - loss <= 0 ? -1000 : 0) - loss + (lo === a ? 60 : 0); };
      return best(opts, (o) => sc(o.item.def));
    }
    if (req.hint === 'card' && cfg.fkAI !== false && opts.length > 1 && opts.every((o) => o.item && o.item.def && o.item.def.fkE)) {   // 2026-12-29 瓶: 元素を探す・拾う・呼び戻すときは、結合の相方がそろう元素を選ぶ
      const P = g.p[p], nd = fkNeed(g, p), inH = (e) => P.hand.some((i) => i.def.fkE === e), onF = (e) => P.field.some((m) => !m.ctrl && m.def.fkE === e);
      return best(opts, (o) => { const e = o.item.def.fkE; return (nd.field[e] ? 80 : nd.hand[e] ? 50 : 0) + (e === 'O' ? 30 : e === 'H' ? 12 : 8) - (inH(e) ? 25 : 0) - (onF(e) ? 20 : 0) + o.item.def.atk / 50; });
    }
    if (req.hint === 'card' && cfg.ccPick !== false && opts.some((o) => o.item && o.item.def && o.item.def.id === 'ccace') && opts.some((o) => o.item && o.item.def && o.item.def.id !== 'ccace')) {   // 2026-12-29 写身の札を探す/拾うとき: 墓地に写身がいないのに培養体(墓地から戻す札)を取っていた(ログから)。いま使える札を選ぶ
      const P = g.p[p], aceG = P.grave.some((i) => i.def.id === 'ccace'), aceH = P.hand.some((i) => i.def.id === 'ccace'), aceF = P.field.some((m) => m.def.id === 'ccace' && !m.ctrl), top = g.p[1 - p].field.reduce((x, m) => Math.max(x, g.atk(m)), 0);
      const sc = (d) => { if (d.id === 'ccace') return aceH ? 30 : 70 + (top >= 100 ? 25 : 0) + (aceG ? -15 : 0); if (d.id === 'ccculture') return aceG ? (aceH ? 45 : 80) : (aceF ? 35 : 8); if (d.id === 'ccdrop') return 15; return 20 + cardValue(d) / 10; };
      return best(opts, (o) => (o.item && o.item.def ? sc(o.item.def) : 0));
    }
    if (req.hint === 'card' && opts.some((o) => o.item && o.item.def && o.item.def.val)) { const F = g.p[1 - p].field, hi = F.reduce((a, m) => Math.max(a, g.atk(m)), 0), spread = F.filter((m) => g.atk(m) < hi).length, hasEnd = g.p[p].hand.some((i) => i.def.id === 'valexec' || i.def.id === 'valpost');
      const sc = (d) => { if (!d.val) return d.atk / 10; if (d.id === 'valgiver') return F.length >= 2 && spread ? (hasEnd ? 70 : 20) : 6; if (d.id === 'valexec') return 40 + F.length * 4; if (d.id === 'valpost') return 34 + F.length * 4; return 14; }; return best(opts, (o) => sc(o.item.def)); }   // v3.22 虚偽の贈り物: 回収・サーチは、①(続きの札があるとき)・②・③を優先
    if (req.hint === 'card' && opts.length && opts.every((o) => o.item && o.item.def && o.item.def.god)) return best(opts, (o) => godDescend(g, p, null, o.item.def));   // 三神竜をサーチするときは、場の状況で選ぶ
    if (req.hint === 'card' && /残響複写/.test(req.label || '')) return best(opts, (o) => (o.item.def.echoVal ? o.item.def.echoVal(g, p) : 0));   // v3.11 玻璃の残響
    if (req.hint === 'card' && /罠としてセット/.test(req.label || '') && ttOn(g, p) && !(W3.TT_FLAGS && W3.TT_FLAGS.noPick)) { const n = g.p[p].traps.length + 1; const i = best(opts, (o) => ttTrapV(g, p, o.item.def, n)); ttLog(g, p, `入替で伏せる: ${opts[i].item.def.name}`); return i; }
    if ((req.hint === 'ttEat' || req.hint === 'ttBack') && TTM() >= 1 && !(W3.TT_FLAGS && W3.TT_FLAGS.noPick)) { const kv = (o) => { const t = g.p[p].traps.find((x) => x.inst.id === o.item.id); return t ? ttKeep(g, p, t) : 0; }; const i = best(opts, (o) => -kv(o)); ttLog(g, p, `${req.hint === 'ttEat' ? '捕食' : '回収'}: ${opts[i].item.def.name}(残す価値${kv(opts[i])})`); return i; }
    if (req.hint === 'bombBlast') return best(opts, (o) => o.item.def.atk - (o.item.guard > 0 ? 500 : 0) + (g.immune(o.item) ? -900 : 0));   // v3.24 巨星の最期: 起爆は、元々のATKが高い爆装済みを(効果破壊耐性が残っているものは後回し)
    if (req.hint === 'bombMark') return best(opts, (o) => o.item.def.atk - (o.item.guard > 0 ? 100 : 0));   // 爆装は、元々のATKが高い相手に
    if (req.hint === 'ncGrave') return best(opts, (o) => ncGraveV(g, p, o.item));   // v3.9 死者の徴兵: 相手の墓地から、徴兵するカード
    if (req.hint === 'postOut') { const cost = (m) => (m.attacked ? 0 : 3) + g.atk(m) / 100 + (m.guard ? 2 : 0) + (m.def.id === 'postmaster' ? 1.5 : 0); return best(opts, (o) => -cost(o.item)); }   // v3.21 漂流郵便局: 帰便で戻す召喚体=攻撃済み・低ATK・耐性なしを優先
    if (req.hint === 'valMir') { const lo = Math.min(...g.p[1 - p].field.map((m) => g.atk(m)), 1e9); return best(opts, (o) => (o.item.attacked ? -999 : 0) + Math.min(lo, 1e5) - g.atk(o.item) + (lo >= 1e9 ? 0 : 0)); }   // v3.22 ATKがいちばん上がる未攻撃の召喚体
    if (req.hint === 'valVow') return best(opts, (o) => (o.item.attacked ? -999 : g.atk(o.item)));
    if (req.hint === 'hsYN') { const lb = req.label || ''; const want = true; return best(opts, (o) => ((o.item.key === 'y') === want ? 1 : 0)); }   // v3.23 五英の遺志
    if (req.hint === 'hsMode') { const O = g.p[1 - p], P = g.p[p], mxF = O.field.reduce((a, m) => Math.max(a, g.atk(m)), 0); return best(opts, (o) => { const k = o.item.key; return k === 'bounce' ? 66 + mxF / 12 : k === 'revive' ? 74 : k === 'draw' ? (P.hand.length >= 6 ? 30 : 68) : (O.field.length ? 52 : 18); }); }
    if (req.hint === 'hsOut') return best(opts, (o) => { const m = o.item; return (HSV[m.def.id] || 10) - g.atk(m) / 40 + (m.attacked ? 8 : 0) - (g.p[p].grave.some((i) => i.def.id === m.def.id) ? 99 : 0); });
    if (req.hint === 'hsIn') { const hn = W3.hsHeroN(g, p); return best(opts, (o) => o.item.def.atk + (o.item.def.id === 'hsandroid' ? (hn >= 2 ? 160 : hn === 1 ? 60 : -80) : 0)); }
    if (req.hint === 'postIn') return best(opts, (o) => o.item.def.atk + (o.item.def.id === 'postmaster' ? 40 : 0));
    if (req.hint === 'postYN') { const l = g.p[p].field.filter((m) => !m.ctrl && m.def.post && !m.def.extra && !m.def.token), emp = g.p[1 - p].field.length === 0; const good = l.some((m) => m.attacked || g.atk(m) <= 100); const want = good || (emp && l.length >= 2) || g.p[p].hand.length <= 2; return opts.findIndex((o) => o.item.key === (want ? 'y' : 'n')); }
    if (req.hint === 'pokerTok') { const cn = pokerCnt(g, p); const rk = (c) => { const v = Object.values(c).sort((a, b) => b - a); return v[0] >= 5 ? 20 : v[0] === 4 ? 90 : v[0] === 3 && v[1] >= 2 ? 100 : v[0] === 3 ? 70 + (v[1] === 1 ? 5 : 0) : v[0] === 2 ? 40 + (v[1] === 2 ? 12 : 0) : 20; }; return best(opts, (o) => { const c2 = Object.assign({}, cn); c2[o.item.id] = (c2[o.item.id] || 0) + 1; return rk(c2); }); }   // v3.21 トランプ兵: 出したあとの「役」の見込みが高い種類
    if (req.hint === 'pokerMode') { const cn = pokerCnt(g, p), mx = Math.max(0, ...Object.values(cn)); const bd = g.p[p].field.filter((m) => !m.def.token && !m.def.extra && !m.ctrl).length; return best(opts, (o) => o.item.key === 'melt' ? (bd >= 1 && mx >= 2 ? 60 : 30) : 40); }
    if (req.hint === 'pokerOut') { const cn = {}; for (const m of g.p[p].field) cn[m.def.id] = (cn[m.def.id] || 0) + 1; return best(opts, (o) => -(cn[o.item.def.id] || 0) * 10 - g.atk(o.item)); }   // 置き換えで外す: 同名の少ない(孤立した)トークン
    if (req.hint === 'pokerFH') return best(opts, (o) => -(g.p[p].field.filter((m) => m.def.id === o.item.A || m.def.id === o.item.B).reduce((a, m) => a + g.atk(m), 0)));
    if (req.hint === 'ncTok') return best(opts, (o) => -g.atk(o.item));   // 門番のコスト: いちばん弱いトークンを壊す
    switch (req.hint) {
      case 'aiMode': { const me = g.p[p], O = g.p[1 - p]; const mxF = O.field.reduce((a, m) => Math.max(a, g.atk(m)), 0), lowDk = me.deck.length <= 8;
        return best(opts, (o) => { const k = o.item.key;
          if (k === 'burn') return O.hp <= 300 ? 400 : 42;
          if (k === 'salv') return 50 + (me.hand.length <= 2 ? 15 : 0);
          if (k === 'weak') return O.field.length ? 48 + mxF / 12 + (me.field.some((m) => !m.attacked && g.atk(m) > mxF - 100 && g.atk(m) <= mxF) ? 20 : 0) : -100;   // 相手の最大ATKを下げて、こちらの攻撃が通るようにする
          if (k === 'guard') return (O.field.length ? 46 : 20) + (me.field.filter((m) => m.def.theme === '電' && !(m.guard > 0)).length ? 0 : -100);
          if (k === 'conv') return me.hand.length >= 3 ? 56 : me.hand.length === 1 ? 20 : 44;
          if (k === 'par') return lowDk ? -60 : 44;
          return lowDk ? -50 : 40 + (me.hand.length <= 1 ? 15 : 0); }); }   // 臨機応変: 状況(山札・手札・相手の場・HP)で使い道を選ぶ
      case 'witchMode': { const O = g.p[1 - p]; return best(opts, (o) => (o.item.key === 'burn' ? (O.hp <= 260 ? 500 : 40) : o.item.key === 'destroy' ? (O.field.length ? 30 + Math.max(...O.field.map((m) => g.atk(m))) / 5 : -9) : 25 + (g.p[p].hand.length <= 2 ? 15 : 0))); }
      case 'crMode': { const n = crFodder(g, p), foes = g.p[1 - p].field.length; return best(opts, (o) => (o.item.key === 'fin' ? (foes >= 2 && n >= 2 ? 100 : 20) : 50)); }   // v3.8 呪詛の種類: 相手が2体以上いれば終焉の呪詛
      case 'sdsac': return best(opts, (o) => sdNet(g, p, o.item));   // v3.7 砂上の王: 除外する臣下は、いまの状況で【別れ】の価値が高いもの
      case 'ocback': {   // v3.28 調律師: 戻す札。手札の贋作の除外元(原典・面影)が山札にないなら、それを戻して除外コストにする。なければ最も価値の低い札
        const P = g.p[p]; const need = new Set(); for (const h of P.hand) { const x = g.bsumX(h); if (x && !g.bsumCands(p, h).length) for (const id of x.ids) need.add(id); }
        return best(opts, (o) => (need.has(o.item.def.id) ? 500 : 0) - cardValue(o.item.def)); }
      case 'ferry': return best(opts, (o) => (o.item.def.monster && o.item.def.monster.comeback ? 1000 : 0) - g.atk(o.item) - (o.item.def.extra ? 500 : 0));   // 2026-12-27 彼方への渡し守: 帰還するＳ・Ｕを最優先。いなければATKの低い下級
      case 'sacrifice': return best(opts, (o) => fodderValue(o.item, g));   // 自壊: 遺言のある人形を壊す
      case 'give': return best(opts, (o) => (o.item.def.lg ? 40 : 0) - g.atk(o.item) / 5 - (o.item.def.extra ? 200 : 0));   // 強制交換で渡す自分の召喚: 継承を持つ弱い下級を最優先(倒されると後続が来る)。大きな召喚・合成体は渡さない
      case 'low': return best(opts, (o) => -g.atk(o.item));   // v3.0 黄金の覇竜: 最もATKが低い相手を弱める(次に倒せる相手を増やす)
      case 'control': return best(opts, (o) => g.atk(o.item) - (o.item.guard > 0 ? 300 : 0));
      case 'drain': return best(opts, (o) => g.atk(o.item));
      case 'copy': return best(opts, (o) => Math.min(250, o.item.def.atk));
      case 'copyTo': { const mx = g.p[1 - p].field.reduce((a, m) => Math.max(a, g.atk(m)), 0); return best(opts, (o) => (o.item.attacked || o.item.frozenUntil === g.turn ? -1000 : 0) + Math.min(300, mx) - g.atk(o.item)); }
      case 'forcedA': { let bi = 0, bv = -1; opts.forEach((oa, i) => { for (const ob of opts) if (ob !== oa) { const v = pairVal(g, oa.item, ob.item); if (v > bv) { bv = v; bi = i; } } }); return bi; }
      case 'forcedB': { const A = req.src && req.src.a; if (!A) return best(opts, (o) => dval(g, o.item)); return best(opts, (o) => pairVal(g, A, o.item)); }
      case 'kill': case 'debuff': return best(opts, (o) => val(o.item) + (o.item.inst ? 0 : 0) - (o.item.inst && o.item.owner !== p && resists(g, o.item, req.hint) ? 900 : 0));   // 耐性のある相手は最後に(効かない)
      case 'buff': { const bd = req.def, mm = bd && bd.ew && /[+＋](\d+)/.exec((bd.magic && bd.magic.text) || ''), O = g.p[1 - p];   // v3.9i 終わらぬ戦線: 「このターン+N」は、強化すると相手の強い召喚に勝てる兵士に
        if (mm && O.field.length) { const amt = +mm[1]; return best(opts, (o) => { const m = o.item; if (m.attacked || !m.onField) return -10; const a = g.atk(m); const flips = O.field.filter((t) => a <= g.atk(t) && a + amt > g.atk(t)); return flips.length ? 100 + Math.max(...flips.map((t) => cardValue(t.def) + g.atk(t) / 10)) - (a + amt - Math.min(...flips.map((t) => g.atk(t)))) / 20 : 50 + a; }); }
        return best(opts, (o) => (o.item.attacked ? 0 : 50) + g.atk(o.item) + (o.item.def && o.item.def.monster && o.item.def.monster.directAtk && o.item.owner === p ? 500 : 0)); }   // 水銀の巡礼者: 直接攻撃する札の強化は、そのまま毎ターンのダメージになる
      case 'material': return best(opts, (o) => -(g.atk(o.item) + (KB[o.item.def.monster.kind] || 0)) + matBonusVal(g, p, o.item.def) - (cfg.aceKeep !== false && o.item.def.ace && o.item.def.theme === '写' ? 600 : 0));   // 2026-12-29 写身(エース)は素材にするのを最後に   // 合成の素材は価値の低い札から(素材ボーナス持ちを優先)
      case 'selfBounce': return best(opts, (o) => -g.atk(o.item));
      case 'discard': return best(opts, (o) => -cardValue(o.item.def) + (o.item.def.onDiscard ? 45 : 0));   // v3.10 幻術: 捨てると得をする札(onDiscard)を優先して捨てる
      case 'banishOwn': return best(opts, (o) => -cardValue(o.item.def));
      case 'banishFoe': return best(opts, (o) => cardValue(o.item.def) + o.item.def.atk / 10);   // v3.9h 冥界の門番: 相手の墓地から、価値の高いカードを除外する
      default: return best(opts, (o) => cardValue(o.item.def));      // card / revive / banish 等
    }
  }
  return function (g, req) {
    switch (req.type) {
      case 'prepare': return decidePrepare(g, req);
      case 'attack': return decideAttack(g, req);
      case 'set': return decideSet(g, req);
      case 'trap': return decideTrap(g, req);
      case 'pick': return decidePick(g, req);
    }
    return 0;
  };
};
})();

/* エクストラデッキの自動選択(CPU/ランダムデッキ用): デッキ内に素材が十分あるカードを最大5枚 */
/* UIとシミュレーションで共通のエクストラ選抜(デッキのキーが機骸昇神ならLv.Ⅰ〜Ⅹの10枚) */
/* v3.9h エクストラは、同じ札を最大3枚まで積める(合計はmax枚まで)。1枚だけの札(機骸昇神・昇格の王)は常に1枚。どの札を何枚にするかは、デッキごとにここで決める(自動選びの結果に枚数を足す) */
W3.EXTRA_COPIES = { stage: { xsmpuller: 2, xsmfinale: 1, xduet: 1 }, gassaku: { xsmpuller: 2, xsmfinale: 1, xpostboat: 2, xposttower: 1, xpostark: 1, xduet: 1, xgassaku: 2 }, zerohand: { xzhvoid: 3 }, agent: { xagrogue: 2 }, tsuka: { xtklamp: 2, xtkgod: 2 }, renaissance: { xrnsenate: 3, xrnpalace: 2, xrnrevolt: 2 }, runaway: { xrwdone: 3, xrwfree: 2 }, flyai: { xfaai: 2, xfatwin: 1, xfasignal: 2, xfacity: 2, xfanext: 2, xfamother: 1 }, balancer: { xwbarb: 2, xwbshadow: 2 }, memeater: { xmstomach: 2, xmgeneral: 2, xmcocoon: 2, xmshadow: 1 }, knowledge: { xkxlib: 2, xkxself: 1, colossus: 2 }, shield: { xshbulwark: 3 }, proto: { xprawaken: 3 }, kodoku: { xkdlast: 2 }, reboot: { xrbsemi: 2, xrbfull: 2 }, crazyliquid: { xlqrage: 2, xlqshell: 2, xlqmend: 2, xlqlab: 2 }, convert: { xcvassault: 2, xcvblade: 2, xcvcannon: 2, xcvfort: 2, xcvfinal: 1 }, immune: { ximadapt: 3, ximmother: 3, ximzero: 3 }, val: { horde: 2, twinunion: 2, triunion: 2, paladin: 2 }, post: { xpostboat: 2, xpostcarrier: 2, xposttower: 2, xpostark: 2, twinunion: 2 }, trump: { xpthree: 3, xpfour: 3, xpfull: 3 }, crow: { colossus: 3, paladin: 2 }, zero: { xairestore: 3, xzgarmy: 2, horde: 2 }, teatime: { xtqueen: 3 } };   // 零墓の戒律: 復元母機「リブート」を3枚
W3.pickExtrasFor = (key, deckIds, defs, rng, max) => {
  let base = W3.pickExtras(deckIds, defs, rng, max, key === 'kigai'); const plan = W3.EXTRA_COPIES[key];
  if (deckIds.includes('sdking') && defs.horde && base.includes('xsdlone')) base = base.concat(['horde', 'horde']);   // v3.9j 管理者MOTHER: 寄せ集めの兵団を2枚。下級が全員ATK0なので、同名2体を並べてATK0(MOTHER・資源)をサーチする回し方
  if (deckIds.includes('zgknight') && deckIds.includes('aigpt') && defs.xairestore && !base.includes('xairestore')) base = ['xairestore'].concat(base);   // v3.20 Gemini3枚を抜いて電のカードが12枚未満になっても、復元母機「リブート」は必ず付ける
  if (deckIds.includes('zgknight') && defs.horde && defs.xzgarmy) base = base.filter((id) => id !== 'xaifort' && id !== 'xaicmd' && id !== 'xzgqueen').concat(['horde']);   // v3.9k 零墓の戒律: 寄せ集めの兵団を2枚(無垢の影2体を素材にして、ATK10以下を探す)。エクストラは10枚までなので、AI要塞・指揮機・無垢の女王を外す
  if (deckIds.includes('ncroll') && defs.horde) base = base.filter((id) => id !== 'horde').concat(['horde', 'horde']);   // v3.10 死者の徴兵: 寄せ集めの兵団を2枚。ATK0の下級(招魂師・糸主・名簿)や低ATKの兵2体で出せて、ATK100以下(屍の下級)をサーチする
  if (deckIds.includes('lrabbit') && defs.horde) base = base.filter((id) => id !== 'horde').concat(['horde', 'horde']);   // v3.13 月輪: 寄せ集めの兵団を2枚(下級は同名3枚ずつなので同名2体を並べて、ATK10以下の手札・墓地肥やし役をサーチする)
  if (deckIds.includes('nvhero')) base = ['xnv1', 'xnv2', 'xnv3', 'twinunion'].filter((id) => defs[id]);   // v3.16 反逆の意志: LP依存の大型スクラップ機兵3種+双生の連合体
  if (deckIds.filter((i) => i === 'dmdust').length >= 2) base = ['horde', 'horde', 'twinunion', 'triunion', 'paladin'].filter((id) => defs[id]).concat(base.filter((id) => !['horde', 'twinunion', 'triunion', 'paladin'].includes(id)));   // v3.16 Ｓ・Ｕ(2枚以上入っているデッキだけ。未来の前借りのように1枚だけ入れた場合は付けない): 既存の合成先(Ｓ・Ｕを2〜3体並べて出す)。寄せ集めの兵団はATK10以下のＳ・Ｕをサーチする
  if (deckIds.includes('valgiver')) base = ['horde', 'twinunion', 'triunion', 'paladin'].filter((id) => defs[id]);   // v3.22 虚偽の贈り物: 既存の汎用エクストラだけ(下級は全員ATK150以下なので4種とも出せる)
  if (deckIds.includes('hsandroid')) base = ['hsxblade', 'hsxwisdom', 'hsxwind', 'hsxlife', 'hsxshield', 'hsxlast'].filter((id) => defs[id]);   // v3.23 五英の遺志: 五英雄5種(各1枚)
  if (deckIds.includes('ocpt') && deckIds.includes('ocdesigner')) base = [];   // v3.29 原典を超える贋作: エクストラなし(7枚は通常デッキの札)
  if (deckIds.includes('meeater')) base = ['xmstomach', 'xmgeneral', 'xmcocoon', 'xmshadow'].filter((id) => defs[id]);   // v3.37 星喰らい: 汎用の兵団・連合体・聖騎士をやめ、星喰らい専用の4種だけ
  if (deckIds.includes('fkkeeper')) base = ['xfkwater', 'xfkfire', 'xfkrust', 'xfkacid', 'xfkmist', 'xfkday'].filter((id) => defs[id]);   // 2026-12-29 瓶の中の小さな者たち: 専用の化合物6種だけ
  if (deckIds.includes('rnpride')) base = ['xrnsenate', 'xrnpalace', 'xrnrevolt'].filter((id) => defs[id]);   // v3.41 七つの罪
  if (deckIds.includes('rwlimiter')) base = ['xrwdone', 'xrwfree'].filter((id) => defs[id]);   // v3.40 暴走兵器
  if (deckIds.includes('faabsorb')) base = ['xfaai', 'xfatwin', 'xfasignal', 'xfacity', 'xfanext', 'xfamother'].filter((id) => defs[id]);   // v3.39 飛来するAI
  if (deckIds.includes('wbtilt')) base = ['xwbarb', 'xwbshadow'].filter((id) => defs[id]);   // v3.38 並行世界の調停者
  if (deckIds.includes('kxreveal')) base = ['xkxlib', 'xkxself', 'colossus', 'kxpage', 'xmoth', 'xflower']   /* 2026-12-30 葬送蛾・葬送花を追加(アルファさん) */.filter((id) => defs[id]);   // v3.37 知識を喰らうAI: 飢える書庫・自らを喰らう者・葬送鴉(正体を現す者ATK300×2で出せる)
  if (deckIds.includes('rbtech')) base = ['xrbsemi', 'xrbfull'].filter((id) => defs[id]);   // v3.35 継承機2種
  if (deckIds.includes('kdsnake')) base = ['xkdlast'].filter((id) => defs[id]);   // v3.34 蠱毒の王・最後の一匹(2枚)
  if (deckIds.includes('prscout')) base = ['xprawaken'].filter((id) => defs[id]);   // v3.33 覚醒した試作中枢(3枚)
  if (deckIds.includes('shmender')) base = ['xshbulwark'].filter((id) => defs[id]);   // v3.32 防疫の大盾(3枚)
  if (deckIds.includes('lqapprentice')) base = ['xlqrage', 'xlqshell', 'xlqmend', 'xlqlab'].filter((id) => defs[id]);   // v3.31 気紛れの融解: 専用の融解体4種だけ
  if (deckIds.includes('cvbase')) base = ['xcvassault', 'xcvblade', 'xcvcannon', 'xcvfort', 'xcvfinal'].filter((id) => defs[id]);   // v3.30 黒鋼の換装竜: 専用の換装形態4種+最終形態
  if (deckIds.includes('imcore')) base = ['ximadapt', 'ximmother', 'ximzero'].filter((id) => defs[id]);   // v3.25 免疫の記憶: 専用のエクストラ3種だけ(汎用の合成先に素材を使わない)
  if (deckIds.includes('postcourier')) base = ['xpostboat', 'xpostcarrier', 'xposttower', 'xpostark', defs.xduet ? 'xduet' : 'twinunion'].filter((id) => defs[id]);   // 2026-12-27: 双生の連合体 → 競作 ― 幕と稿
  if (key === 'stage' && defs.xduet && !base.includes('xduet')) base = base.concat(['xduet']);
  if (key === 'gassaku') base = ['xgassaku', 'xsmpuller', 'xpostboat', 'xsmfinale', 'xposttower', 'xpostark', 'xduet'].filter((id) => defs[id]);   // 2026-12-27 幕と稿の合作   // v3.21 漂流郵便局
  if (deckIds.includes('tjdealer')) base = ['xpthree', 'xpfour', 'xpfull'].filter((id) => defs[id]);   // v3.21 トランプ兵の王国: 役3種(同名3体・4体・3+2体)
  if (key === 'crow') base = ['colossus', 'paladin'].filter((id) => defs[id]);   // v3.14 葬列の鴉: 葬送鴉3枚+万象の聖騎士2枚(ATK100以下3体で出せる素材)
  base = base.filter((id) => !(defs[id] && defs[id].extra && defs[id].extra.pup)); if (deckIds.filter((i) => i === 'ptmaster').length >= 3) base = base.concat(['xpatch2', 'xpatch3'].filter((id) => defs[id]));   // v3.31 継ぎ接ぎ(傀儡支配用): 支配した相手の召喚体も素材にできる、異なるカテゴリの合成先2種
  if (!plan) return base;
  const out = []; for (const id of base) { const d = defs[id], c = Math.min(3, (d && d.extra && !d.extra.kg && !d.extra.queen) ? (plan[id] || 1) : 1); for (let k = 0; k < c; k++) out.push(id); }
  return out.slice(0, Math.max(max || 5, 10));
};
W3.pickExtras = function (deckIds, defs, rng, max, kg) {
  if (kg) return Object.values(defs).filter((d) => d.extra && d.extra.kg).sort((a, b) => a.extra.lv - b.extra.lv).map((d) => d.id);   // v3.9 機骸昇神: エクストラ10枚(Lv.Ⅰ〜Ⅹ)が全部付く。他のデッキには付かない
  if ((deckIds.includes('svace') || deckIds.includes('bkace')) && !deckIds.includes('crblood')) return [];   // v2.9 水銀の覇竜: エクストラなし(エース1体を何度も出して戦う)
  /* v3.9i 虚無の聖騎士はAIデッキ専用(万象の聖騎士と入れ替え) */
  const aiDeck = deckIds.includes('aimother'); const ex = Object.values(defs).filter((d) => d.extra && !d.extra.kg && (aiDeck ? d.id !== 'paladin' : !d.extra.aiOnly) && !(d.extra.poker && !deckIds.includes('tjdealer')) && !(d.extra.zeroMat && !deckIds.includes('faabsorb')) && !(d.extra.post && !deckIds.includes('postcourier')) && !d.extra.duet && !(d.extra.hs && !deckIds.includes('hsandroid'))); const cnt = (d) => deckIds.filter((id) => { const c = defs[id]; return c && !c.extra && (!d.extra.theme || c.theme === d.extra.theme) && (d.extra.maxAtk == null || c.atk <= d.extra.maxAtk) && (d.extra.minAtk == null || c.atk >= d.extra.minAtk); }).length;
  const need = (d) => (d.extra.need || []).every((id) => deckIds.includes(id) || (defs[id] && defs[id].extra));   // v1.7: 必須パーツがデッキに入っている合成先だけ
  const ok = ex.filter((d) => cnt(d) >= d.extra.n * 2 && need(d) && !(d.extra.n === 0 && d.extra.payFn && d.extra.theme && cnt(d) < 6));   // 2026-12-29 場の素材が0体の合成先(頁を重ねる者)は、そのテーマのデッキにだけ付ける(素材0×2=0で、無関係なデッキにも付いていた)
  for (let i = ok.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = ok[i]; ok[i] = ok[j]; ok[j] = t; }
  const heavy = (d) => d.extra.theme && cnt(d) >= 12;   // v1.7: そのテーマのカードが12枚以上のデッキでは、そのテーマ専用の合成先を優先する(機竜デッキに汎用の合成先ばかり付かないように)
  ok.sort((a, b) => (heavy(b) ? 1 : 0) - (heavy(a) ? 1 : 0));
  if (deckIds.includes('zgknight') && deckIds.includes('aigpt')) ok.sort((a, b) => (b.id === 'xairestore' ? 1 : 0) - (a.id === 'xairestore' ? 1 : 0));   // v3.9h 零墓の戒律: 復元母機を必ずエクストラに入れる
  const hv = ok.filter((d) => heavy(d)); if (hv.some((d) => d.extra.exclusive)) { const guest = deckIds.includes('bkace') && deckIds.includes('crblood') ? ok.filter((d) => d.id === 'xcrdragon') : deckIds.some((id) => defs[id] && defs[id].luna) ? ok.filter((d) => d.id === 'paladin') : deckIds.some((id) => defs[id] && defs[id].me) ? ok.filter((d) => !d.extra.theme) : []; return hv.concat(guest).slice(0, Math.max(max || 5, ...hv.map((d) => d.extra.cap || 0))).map((d) => d.id); }   // v3.9c 星喰らい: 汎用の合成先(万象の聖騎士・寄せ集めの兵団)を出張で付ける(下級が食べ終えて自壊するため、場に残る汎用札で合成できる)   // v2.4 昇格の王国: クイーンだけ(汎用の合成先は付けない)
  if (deckIds.some((id) => defs[id] && defs[id].nc && !defs[id].extra)) { const own = ok.filter((d) => d.extra.nc), guest = ok.filter((d) => !d.extra.nc && !d.extra.theme); return own.concat(guest).slice(0, Math.max(max || 5, 6)).map((d) => d.id); }   // v3.9 死者の徴兵: 専用の合成先2枚に、汎用の合成先(同名合成など)を出張で付ける
  return ok.slice(0, max || 5).map((d) => d.id);
};
