/* 一枚三役カードバトル(旧称: 3WAYカードゲーム) ブラウザUI。
 * ゲームエンジンは同期処理。人間の決定が必要になると NeedInput が投げられ、
 * 「決定列を貯めて最初から決定論的に再実行」することで進行する(= そのままリプレイ記録にもなる)。 */
(function () {
'use strict';
const W3 = globalThis.W3;
const $app = document.getElementById('app');
/* 盤上の覇者(卓上ゲーム)は調整中のため非表示。作り直すまでは、URLに ?board=1 を付けたときだけ表示する(テスト・確認用) */
const SHOW_BOARD = typeof location !== 'undefined' && /[?&]board=1/.test(location.search || '');
const CARDS = { 'v1.0': W3.buildCards(null, 'v1.0'), 'v1.1': W3.buildCards(W3.PATCH_V11, 'v1.1'), 'v1.2': W3.buildCards(W3.PATCH_V12, 'v1.2', { ext: true }), 'v1.3': W3.buildCards(W3.PATCH_V13, 'v1.3', { ext: true }), 'v1.4': W3.buildCards(W3.PATCH_V14, 'v1.4', { ext: true, weak: true, late: true, wipe: true, extra: true }), 'v1.5': W3.buildCards(W3.PATCH_V15, 'v1.5', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true }), 'v1.6': W3.buildCards(W3.PATCH_V16, 'v1.6', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true }), 'v1.7': W3.buildCards(W3.PATCH_V17, 'v1.7', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true }), 'v1.8': W3.buildCards(W3.PATCH_V18, 'v1.8', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true }), 'v1.9': W3.buildCards(W3.PATCH_V19, 'v1.9', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true }), 'v2.0': W3.buildCards(W3.PATCH_V20, 'v2.0', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true }), 'v2.1': W3.buildCards(W3.PATCH_V21, 'v2.1', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD }), 'v2.2': W3.buildCards(W3.PATCH_V22, 'v2.2', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD, wheel: true, maze: false }), 'v2.3': W3.buildCards(W3.PATCH_V23, 'v2.3', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD, wheel: true, maze: true, chess: false }), 'v2.4': W3.buildCards(W3.PATCH_V24, 'v2.4', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD, wheel: true, maze: true, chess: true, garden: false }), 'v2.5': W3.buildCards(W3.PATCH_V25, 'v2.5', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD, wheel: true, maze: true, chess: true, garden: true, dolls: false }), 'v2.6': W3.buildCards(W3.PATCH_V26, 'v2.6', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: false }), 'v2.7': W3.buildCards(W3.PATCH_V27, 'v2.7', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: false }), 'v2.8': W3.buildCards(W3.PATCH_V28, 'v2.8', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: false }), 'v2.9': W3.buildCards(W3.PATCH_V29, 'v2.9', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: false }), 'v3.0': W3.buildCards(W3.PATCH_V30, 'v3.0', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: false }), 'v3.1': W3.buildCards(W3.PATCH_V31, 'v3.1', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: false }), 'v3.2': W3.buildCards(W3.PATCH_V32, 'v3.2', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: false }), 'v3.3': W3.buildCards(W3.PATCH_V33, 'v3.3', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: true }), 'v3.4': W3.buildCards(W3.PATCH_V34, 'v3.4', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: true, zerograve: true }), 'v3.5': W3.buildCards(W3.PATCH_V35, 'v3.5', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: true, zerograve: true, hunter: true }), 'v3.6': W3.buildCards(W3.PATCH_V36, 'v3.6', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: true, zerograve: true, hunter: true, clock: true }), 'v3.7': W3.buildCards(W3.PATCH_V37, 'v3.7', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: true, zerograve: true, hunter: true, clock: true, sand: true }), 'v3.8': W3.buildCards(W3.PATCH_V38, 'v3.8', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: true, zerograve: true, hunter: true, clock: true, sand: true, curse: true }), 'v3.9': W3.buildCards(W3.PATCH_V39, 'v3.9', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: SHOW_BOARD, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: true, zerograve: true, hunter: true, clock: true, sand: true, curse: true, tri: true }) };
const hasExt = (v) => v === 'v1.2' || v === 'v1.3' || v === 'v1.4' || v === 'v1.5' || v === 'v1.6' || v === 'v1.7' || v === 'v1.8' || v === 'v1.9' || v === 'v2.0' || v === 'v2.1' || v === 'v2.2' || v === 'v2.3' || v === 'v2.4' || v === 'v2.5' || v === 'v2.6' || v === 'v2.7' || v === 'v2.8' || v === 'v2.9' || v === 'v3.0' || v === 'v3.1' || v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasExtra = (v) => v === 'v1.4' || v === 'v1.5' || v === 'v1.6' || v === 'v1.7' || v === 'v1.8' || v === 'v1.9' || v === 'v2.0' || v === 'v2.1' || v === 'v2.2' || v === 'v2.3' || v === 'v2.4' || v === 'v2.5' || v === 'v2.6' || v === 'v2.7' || v === 'v2.8' || v === 'v2.9' || v === 'v3.0' || v === 'v3.1' || v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasCounter = (v) => v === 'v1.6' || v === 'v1.7' || v === 'v1.8' || v === 'v1.9' || v === 'v2.0' || v === 'v2.1' || v === 'v2.2' || v === 'v2.3' || v === 'v2.4' || v === 'v2.5' || v === 'v2.6' || v === 'v2.7' || v === 'v2.8' || v === 'v2.9' || v === 'v3.0' || v === 'v3.1' || v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasMecha = (v) => v === 'v1.7' || v === 'v1.8' || v === 'v1.9' || v === 'v2.0' || v === 'v2.1' || v === 'v2.2' || v === 'v2.3' || v === 'v2.4' || v === 'v2.5' || v === 'v2.6' || v === 'v2.7' || v === 'v2.8' || v === 'v2.9' || v === 'v3.0' || v === 'v3.1' || v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasPuppet = (v) => v === 'v1.8' || v === 'v1.9' || v === 'v2.0' || v === 'v2.1' || v === 'v2.2' || v === 'v2.3' || v === 'v2.4' || v === 'v2.5' || v === 'v2.6' || v === 'v2.7' || v === 'v2.8' || v === 'v2.9' || v === 'v3.0' || v === 'v3.1' || v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasWheel = (v) => v === 'v2.2' || v === 'v2.3' || v === 'v2.4' || v === 'v2.5' || v === 'v2.6' || v === 'v2.7' || v === 'v2.8' || v === 'v2.9' || v === 'v3.0' || v === 'v3.1' || v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasMaze = (v) => v === 'v2.3' || v === 'v2.4' || v === 'v2.5' || v === 'v2.6' || v === 'v2.7' || v === 'v2.8' || v === 'v2.9' || v === 'v3.0' || v === 'v3.1' || v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasChess = (v) => v === 'v2.4' || v === 'v2.5' || v === 'v2.6' || v === 'v2.7' || v === 'v2.8' || v === 'v2.9' || v === 'v3.0' || v === 'v3.1' || v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasGarden = (v) => v === 'v2.5' || v === 'v2.6' || v === 'v2.7' || v === 'v2.8' || v === 'v2.9' || v === 'v3.0' || v === 'v3.1' || v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasDolls = (v) => v === 'v2.6' || v === 'v2.7' || v === 'v2.8' || v === 'v2.9' || v === 'v3.0' || v === 'v3.1' || v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasAnswer = (v) => v === 'v2.7' || v === 'v2.8' || v === 'v2.9' || v === 'v3.0' || v === 'v3.1' || v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasLegacy = (v) => v === 'v2.8' || v === 'v2.9' || v === 'v3.0' || v === 'v3.1' || v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasSilver = (v) => v === 'v2.9' || v === 'v3.0' || v === 'v3.1' || v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasBlack = (v) => v === 'v3.0' || v === 'v3.1' || v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasOverload = (v) => v === 'v3.1' || v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasCopycat = (v) => v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasUroboros = (v) => v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasZero = (v) => v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasHunter = (v) => v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasClock = (v) => v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasSand = (v) => v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasCurse = (v) => v === 'v3.8' || v === 'v3.9';
const hasTri = (v) => v === 'v3.9';
const EXTRA_CAP = (v) => (v === 'v2.7' || v === 'v2.8' || v === 'v2.9' || v === 'v3.0' || v === 'v3.1' || v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9' ? 10 : 5);   // v2.7: エクストラデッキは10枚まで(それ以前は5枚)
const hasBoard = (v) => SHOW_BOARD && (v === 'v2.1' || v === 'v2.2' || v === 'v2.3');
const hasAI = (v) => v === 'v2.0' || v === 'v2.1' || v === 'v2.2' || v === 'v2.3' || v === 'v2.4' || v === 'v2.5' || v === 'v2.6' || v === 'v2.7' || v === 'v2.8' || v === 'v2.9' || v === 'v3.0' || v === 'v3.1' || v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const hasWitch = (v) => v === 'v1.9' || v === 'v2.0' || v === 'v2.1' || v === 'v2.2' || v === 'v2.3' || v === 'v2.4' || v === 'v2.5' || v === 'v2.6' || v === 'v2.7' || v === 'v2.8' || v === 'v2.9' || v === 'v3.0' || v === 'v3.1' || v === 'v3.2' || v === 'v3.3' || v === 'v3.4' || v === 'v3.5' || v === 'v3.6' || v === 'v3.7' || v === 'v3.8' || v === 'v3.9';
const THEME_CLS = { '火': 'fire', '森': 'forest', '墓': 'grave', '魔': 'spell', '罠': 'trap', '汎': 'gen', '機': 'mech', '傀': 'puppet', '女': 'witch', '電': 'ai', '盤': 'board', '輪': 'wheel', '神': 'god', '伏': 'maze', '王': 'chess', '寄': 'garden', '形': 'dolls', '答': 'answer', '継': 'legacy', '銀': 'silver', '黒': 'black', '飽': 'overload', '写': 'copycat', '蛇': 'uroboros', '零': 'zero', '狩': 'hunter', '刻': 'clock', '砂': 'sand', '呪': 'curse', '逆': 'paradox', '閃': 'ikkan', '墨': 'sumi', '骸': 'kigai', '借': 'fd', '殲': 'ann', '抵': 'rs', '戦': 'ew', '玩': 'tt', '茶': 'tea', '札': 'trump', '劇': 'stage', '郵': 'post', '贈': 'val', '英': 'hs', '爆': 'sb', '免': 'im', '贋': 'oc', '換': 'ct', '融': 'lq', '狂': 'bs', '瓶': 'fk', '盾': 'sh', '黎': 'pt', '蠱': 'kd', '再': 'rb', '監': 'ag', '喰': 'kx', '知': 'kh', '均': 'wb', '渡': 'fa', '暴': 'rw', '欲': 'rn', '塚': 'tk', '食': 'me', '屍': 'nc', '資': 'res', '幻': 'ill', '塔': 'bab', '基': 'std', '玻': 'echo', '月': 'luna', '闘': 'arena', '次': 'dim', '反': 'nv' , '無': 'none' };
const THEME_NAME = { '火': '火', '森': '森', '墓': '墓地', '魔': '魔法連鎖', '罠': '罠', '汎': '共通', '機': '機竜', '傀': '傀儡支配', '女': '魔女', '電': 'AI', '盤': '盤上の覇者', '輪': '終焉の輪廻', '神': '三神竜', '伏': '伏魔迷城', '王': '昇格の王国', '寄': '捕食庭園', '形': '呪いの人形工房', '答': '万象の解答者', '継': '呪契の継承商団', '銀': '水銀の覇竜', '黒': '黄金の覇竜', '飽': '知識の飽食', '写': '神を超える写身', '蛇': '永劫輪廻', '零': '零墓の戒律', '狩': '魂狩りの記録', '刻': '十二刻の鐘楼', '砂': '管理者MOTHER', '呪': '呪いの共鳴', '逆': '矛盾する世界', '閃': '一閃の剣豪', '墨': '墨影の妖', '骸': '機骸昇神', '借': '未来の前借り', '殲': '殲滅戦争', '抵': '終戦の抵抗軍', '戦': '終わらぬ戦線' , '玩': '仕掛け遊び' , '茶': '復興の灯', '札': 'トランプ兵', '劇': '三幕劇場', '郵': '再生成の書斎', '贈': '虚偽の贈り物', '英': '五英の遺志' , '食': '星喰らい', '資': '機械の資源', '屍': '死者の徴兵', '幻': '掌中の幻術', '塔': '出る杭を打つ者', '基': '始まりの国', '玻': '玻璃の残響', '月': '月輪', '闘': '闘技場', '次': 'スモール・ユニバース', '反': '反逆の意志' , '爆': '巨星の最期', '免': '免疫の記憶', '贋': '原典を超える贋作', '換': '換装機竜', '融': '気紛れの融解', '狂': 'バーサーカー・ソウル', '瓶': '封じられた瓶の住人', '盾': '沈黙の防衛網', '黎': '黎明演算', '蠱': '蠱毒', '再': '再起動', '監': '世界の監査役', '喰': '知識を喰らうAI', '知': '人類の知識', '均': '並行世界の調停者', '渡': '飛来するAI', '暴': '暴走兵器と安全装置', '欲': '七つの罪と機械', '塚': '物の塚', '無': '無所属' };
/* 画像差し替え: window.CARD_ART = { spark: 'img/spark.png', ... } を設定すると、そのカードに画像が表示される */
globalThis.CARD_ART = globalThis.CARD_ART || {};

const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 保存不可環境 */ } } };
const UIA = globalThis.UI_ART || {};
{ const R = document.documentElement; let on = false;   // ボタンの外観画像(縁だけの伸縮板)。無ければ従来の色のボタンのまま
  for (const k of ['primary', 'normal', 'danger', 'fusion', 'summon', 'spell', 'trap']) if (UIA['btn_' + k]) { R.style.setProperty('--bi-' + k, `url(${UIA['btn_' + k]})`); on = true; }
  if (on) R.classList.add('btnskin');
  for (const [k, v] of [['p', '--menubg-p'], ['l', '--menubg-l']]) if (UIA['menu_bg_' + k]) { R.style.setProperty(v, `url(${UIA['menu_bg_' + k]})`); R.classList.add('menubg'); } }   // v3.11 メニューの背景(縦・横)
/* メニューの背景は、本番では別ファイル(ui/menu_bg_*.webp?h=…)。CSS(html.menubg.onmenu body)が使うときに、画面の向きに合う1枚だけをブラウザが取りに行く。
 * 取れなくても地の色が出るだけで、操作はできる。対戦が終わったら(次はメニューへ戻ることが多いので)先に取り寄せておく。 */
let menuBgWarmed = false;
function menuBgWarm() { if (menuBgWarmed) return; menuBgWarmed = true; try { const k = globalThis.matchMedia && matchMedia('(min-aspect-ratio:1/1)').matches ? 'l' : 'p'; const s = UIA['menu_bg_' + k]; if (s && !s.startsWith('data:')) { const im = new Image(); im.decoding = 'async'; im.src = s; } } catch (e) {} }
const FIRST_VISIT = !LS.get('w3cfg2', null);   // 初めて開いたとき: 双方「入門」デッキ(効果が分かりやすいグッドスタッフ)で始める
const App = { screen: 'menu', cfg: Object.assign({ level: 'NORMAL', ver: 'v1.3', deck: FIRST_VISIT ? 'std' : 'fire', oppDeck: FIRST_VISIT ? 'std' : 'random', seed: '', first: 'cpu', trapConfirm: 'ask' }, LS.get('w3cfg2', {})),
  custom: LS.get('w3custom', null), game: null, req: null, choices: [], sel: null, modal: null, logOpen: false, spectate: false, replayInfo: null,
  insp: null, fxSeen: 0, hpShown: [1000, 1000], busy: false, customs: LS.get('w3cards', []), ed: null };
const LATEST_VER = Object.keys(CARDS).slice(-1)[0];   // 収録カードは基本、常に最新で始める(開くたびに最新へ。旧版で遊ぶときは設定で選ぶ。保存した設定に verPinned:true があるときだけ、その版を使う)
if (!App.cfg.verPinned || !CARDS[App.cfg.ver]) App.cfg.ver = LATEST_VER;
if (!App.custom) App.custom = {};
App.dkSort = 'theme'; App.dkMin = ''; App.dkMax = '';
App.mydecks = LS.get('w3mydecks', []); if (!Array.isArray(App.mydecks)) App.mydecks = []; App.myName = ''; App.myCur = null;
const LEVEL = () => (App.cfg.lvDev ? App.cfg.level : 'HARD');   // CPUはHARD固定(内部の段階は残してある。開発用: cfg.lvDevで解除)
App.extraSel = LS.get('w3extra', []); App.cface = LS.get('w3cface', null);
/* v3.13 収集モード(ストーリー): 所持・見た・勝利数は端末のブラウザに保存 */
App.col = LS.get('w3col', null);
/* 保存データが壊れていても起動できるよう、型を確かめて、おかしければ初期値に戻す */
{ const isO = (v) => v && typeof v === 'object' && !Array.isArray(v);
  if (!Array.isArray(App.customs)) App.customs = []; App.customs = App.customs.filter(isO);
  App.mydecks = App.mydecks.filter((d) => isO(d) && typeof d.name === 'string' && isO(d.cards));
  if (!Array.isArray(App.extraSel)) App.extraSel = []; App.extraSel = App.extraSel.filter((x) => typeof x === 'string' || typeof x === 'number');
  if (App.col != null) { const c = App.col, ok = isO(c) && (c.mode === 'free' || c.mode === 'story') && (c.s == null || (isO(c.s) && isO(c.s.owned) && isO(c.s.seen) && isO(c.s.wins))); if (!ok) App.col = null; }
  if (App.custom != null && !isO(App.custom)) App.custom = null;
  if (!isO(App.cfg)) App.cfg = { level: 'NORMAL', ver: 'v1.3', deck: 'std', oppDeck: 'std', seed: '', first: 'cpu', trapConfirm: 'ask' }; }
function presetsNow() { return W3.deckPresets(hasExt(App.cfg.ver), hasCounter(App.cfg.ver), hasMecha(App.cfg.ver), hasPuppet(App.cfg.ver), hasWitch(App.cfg.ver), hasAI(App.cfg.ver), hasBoard(App.cfg.ver), hasWheel(App.cfg.ver), hasMaze(App.cfg.ver), hasChess(App.cfg.ver), hasGarden(App.cfg.ver), hasDolls(App.cfg.ver), hasAnswer(App.cfg.ver), hasLegacy(App.cfg.ver), hasSilver(App.cfg.ver), hasBlack(App.cfg.ver), hasOverload(App.cfg.ver), hasCopycat(App.cfg.ver), hasUroboros(App.cfg.ver), hasZero(App.cfg.ver), hasHunter(App.cfg.ver), hasClock(App.cfg.ver), hasSand(App.cfg.ver), hasCurse(App.cfg.ver), hasTri(App.cfg.ver)); }
function COL() { if (!App.col || typeof App.col !== 'object') App.col = { mode: 'free', s: null }; return App.col; }
const storyOn = () => COL().mode === 'story' && !App.replay;
function colS() { const c = COL(); if (!c.s) c.s = W3.Col.fresh([...new Set(presetsNow().std.ids)]); return c.s; }
const colSave = () => LS.set('w3col', App.col);
const colOwn = (id) => !storyOn() || W3.Col.has(colS(), id);
const STORY_MAP_URL = '';
const WORKSHOP_UI = false, BINDER_UI = false;   // BINDER_UI: 2026-12-26 から、ストーリーに切り替えた端末でもバインダーを出さない(完全に非表示)。false の間は小さい絵(CARD_THUMB)も配らない   /* タイトルの「カード工房(自作)」「バインダー(カード一覧)」のボタンを出すか。いったん非表示(ユーザー指示 2026-12-25)。機能は残してあり、true に戻せば出る */
const STORY_UI = false;   /* ストーリーモードの入口(「ストーリー(収集)」の切替と「ストーリーマップ」のボタン)を出すか。いったん非表示(ユーザー指示 2026-12-25)。中身は残してあり、true に戻せば出る */
const LORE_URL = 'lore/index.html';   // 年表(物語とデッキのつながり)。2026-12-27 から本番でも公開(lore/index.html を一緒に配置する)。空ならメニューに出さない   // ストーリーマップ(別ページ)の場所。空ならメニューに出さない(プレビューでは組み立て時に 'story/index.html' を入れる)
/* ストーリー: 使い手に勝った構築済みデッキは、札を持っていなくてもそのまま使える(組み替えは不可) */
const colDeckWon = (k) => { try { const d = colS().decks; return !!(d && d[k] && presetsNow()[k]); } catch (e) { return false; } };
const colDeckUsable = (k) => colDeckWon(k) || W3.Col.deckOk(colS(), colDeckIds(k));
function colDeckIds(k) { const P = presetsNow(); return k === 'custom' ? deckFromCustom() : myD(k) ? myIds(myD(k)) : P[k] ? P[k].ids : []; }
if (App.cfg.ver === 'v1.2') App.cfg.ver = 'v1.3';
if (App.cfg.trapConfirmV !== 2) { App.cfg.trapConfirm = 'ask'; App.cfg.trapConfirmV = 2; }   // 既定を「毎回確認」へ戻す(以前の保存値は上書き)   // 既定を最新版へ移行

function notify(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = tr(msg); document.body.append(t); setTimeout(() => t.remove(), 3500); }
/* 表示用の用語置き換え(遊戯王の語彙から離す): モンスター役=召喚 / 魔法=呪文 / 罠=仕掛け。
 * ゲーム内部のID・データは変えず、画面に出す文字だけを変換する。別の案に変えるときはこの表だけ直す。 */
const TERMS = [['罠としてセットする', '仕掛けとして伏せる'], ['魔テーマ', '呪文テーマ'], ['セットする', '伏せる'], ['罠としてセット', '仕掛けとして伏せる'], ['罠をセット', '仕掛けを伏せる'], ['セットされている', '伏せられている'], ['セットされた', '伏せられた'], ['セットしたばかり', '伏せたばかり'], ['セットした', '伏せた'], ['セットし', '伏せ'], ['セット', '伏せ'],
  ['魔法連鎖', '呪文連鎖'], ['魔法', '呪文'], ['罠', '仕掛け']];
const tr = (s) => { for (const [a, b] of TERMS) if (s.includes(a)) s = s.split(a).join(b); return s; };
const EMB = { '魔': '呪', '罠': '伏' };
const h = (tag, attrs, ...kids) => {
  const e = document.createElement(tag);
  for (const k in attrs || {}) {
    const v = attrs[k];
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(tr(String(c))));
  return e;
};
const K = W3.CUSTOM;
let customCache = { sig: '', map: {} };
function customMap() {
  const sig = JSON.stringify(App.customs.map((s) => [s.name, s.theme, s.atk, s.m, s.s, s.t, !!s.art]));
  if (customCache.sig !== sig) { const map = {}; for (const s of App.customs) { try { const d = K.compile(s); map[d.id] = d; } catch (e) { /* 不正な保存データは無視 */ } } customCache = { sig, map }; }
  return customCache.map;
}
const defs = () => Object.assign({}, CARDS[App.cfg.ver].map, customMap());
/* 画像の先読み: 対戦するデッキの札を最優先で、残りは裏で少しずつ(通信を占有しないよう間隔をあけて) */
const _preloaded = new Set();
function preloadArt(ids) { for (const id of ids) { const u = globalThis.CARD_ART && globalThis.CARD_ART[id]; if (!u || u.startsWith('data:') || _preloaded.has(u)) continue; _preloaded.add(u); const im = new Image(); im.decoding = 'async'; im.src = u; } }
function preloadRest() { /* 製品版: 573枚の一括先読み(約44MB)はやめた。対戦開始時の2デッキ分の先読みと、必要になった時の読み込みだけにする */ }
const artOf = (def) => (def.custom ? def.spec.art : globalThis.CARD_ART[def.artId || def.id]);   // artId: 生成体(メモリーイーター)は、食べた札の絵を使う
const saveCustoms = () => LS.set('w3cards', App.customs);
const seedNum = () => { const s = parseInt(App.cfg.seed, 10); return Number.isFinite(s) ? s >>> 0 : (Math.random() * 4294967295) >>> 0; };

/* ---------------- カード表示 ---------------- */
function cardEl(def, o = {}) {
  let aid = def.artId || def.id; const mim = !!(o.artAs && !def.custom && globalThis.CARD_ART && o.artAs in globalThis.CARD_ART); if (mim) aid = o.artAs;   // 2026-12-29 神を超える写身: 場では、写した相手の絵(鏡写し・銀色がかった色)で表示する
  if (aid === 'hsandroid' && !def.custom && globalThis.CARD_ART) { const hn = o.hsN != null ? o.hsN : (App.game && App.screen === 'game' ? W3.hsHeroN(App.game, 0) : 0); if (hn > 0 && ('hsandroid_' + Math.min(5, hn)) in globalThis.CARD_ART) aid = 'hsandroid_' + Math.min(5, hn); }   // 無垢なる継承機: 墓地の英雄の数(0〜5)で絵が変わる(0=hsandroid, 1〜5=hsandroid_N)
  const art = (def.custom ? artOf(def) : (o.cls === 'bnd' && globalThis.CARD_THUMB && aid in globalThis.CARD_THUMB) ? globalThis.CARD_THUMB[aid] : (globalThis.CARD_MID && aid in globalThis.CARD_MID) ? globalThis.CARD_MID[aid] : globalThis.CARD_ART[aid]); /* 通常ビルドでも、継承機の段階別の絵(aid)を使う */ const FR = globalThis.FRAMES && (def.extra && def.theme === '呪' && globalThis.FRAMES.__crextra ? globalThis.FRAMES.__crextra : def.extra && globalThis.FRAMES.__extra ? globalThis.FRAMES.__extra : (globalThis.FRAMES[def.theme] || globalThis.FRAMES['汎']));   /* 飾り枠の画像がない種類は、共通の銀の枠を当てる(丸い簡易枠と四角い枠が混ざって見えるのを防ぐ) */
  let artStyle = art ? `background-image:url(${art});background-size:cover;background-position:center;` : '';
  if (FR) { const [x0, y0, x1, y1] = FR.win; artStyle += `left:${Math.max(0, x0 - 1.5)}%;top:${Math.max(0, y0 - 1.5)}%;right:${Math.max(0, 100 - x1 - 1.5)}%;bottom:${100 - y1 - 0.5}%;`; }
  const e = h('div', { class: `card t-${THEME_CLS[def.theme] || 'gen'} ${FR ? 'framed' : ''} ${o.cls || ''}`, onclick: o.onclick, 'data-uid': o.uid },
    h('div', { class: 'art' + (def.compl ? ' comp' : '') + (mim && art ? ' mimicart' : ''), style: artStyle, 'data-aid': def.custom ? '' : aid }, art ? '' : (UIA['emb_' + THEME_CLS[def.theme]] ? h('img', { class: 'embimg', src: UIA['emb_' + THEME_CLS[def.theme]], alt: '', draggable: 'false' }) : h('span', { class: 'emb' }, EMB[def.theme] || def.theme))),
    FR && (FR.id === 'extra' || FR.id === 'crx') ? h('div', { class: 'art gem' }) : '',   // エクストラ共通の白金枠: 上辺の台座に、属性色の宝石を入れる
    FR ? h('img', { class: 'fr', src: globalThis.FRAME_IMGS[FR.id], alt: '', draggable: 'false', style: FR.filter ? `filter:${FR.filter}` : '' }) : '',
    h('div', { class: 'nm', style: (FR ? `top:${FR.win[3] + 2.5}%;bottom:5.5%;left:9%;right:9%;height:auto;` : '') + `font-size:calc(var(--cw)*${Math.min(0.17, 0.74 / Math.max(1, [...def.name].length)).toFixed(3)})` }, def.name),
    h('div', { class: 'atk' + (o.atkCls ? ' ' + o.atkCls : ''), style: FR ? `top:${FR.win[3] - 17}%;right:${Math.max(0, 100 - FR.win[2]) + 1}%;left:auto` : '' }, o.atk != null ? o.atk : def.atk),
    ...(o.badges || []).map((b) => h('div', { class: 'badge', 'data-tip': tipFor(b) }, b)));
  return e;
}
/* v3.11 用語の説明(状態バッジ/チップに乗せて、PCはマウスを載せる・スマホはタップで小さく表示。画面は圧迫しない) */
const TIPS = [[/^(効果)?耐性$/, '効果耐性: ほとんどの効果(呪文・仕掛け・召喚時効果など)で、破壊される・ATKを下げられる・手札に戻される・支配される、といったことがありません。戦闘(攻撃)は通常どおり受けます。'],
  [/^(耐×|効果破壊耐性)(\d+)/, '効果破壊耐性: 効果で破壊されそうになったとき、1回だけ破壊を免れます(表示の数が残り回数)。戦闘で倒されるときは使えません。'],
  [/^封印/, '封印: 安全装置にリミッターをかけられた暴走兵器。良い効果もデメリットも働かない。封印をかけた安全装置が場を離れると解ける。'], [/^【段】/, '【段】: 自分の墓地にある攻撃力0のカードの枚数÷5(切り捨て)。5枚で1段、10枚で2段、20枚で4段。'], [/^【狂乱】/, '【狂乱】: 止まれない魂の決まり。①手札にあると、自分の準備フェイズの始めに勝手に場へ出る(1ターンに1体)。②攻撃できるなら必ず攻撃する(相手のほうが強くても止まれない)。'], [/^【塚】/, '【塚】: 物の塚の札の決まり。元の攻撃力は0。自分の墓地が1枚以上で、すべて攻撃力0のときだけ召喚できる。'], [/^【封印】/, '【封印】: 安全装置にリミッターをかけられた暴走兵器。良い効果もデメリットも働かない。封印をかけた安全装置が場を離れると解ける。'], [/^凍結/, '凍結: 持ち主の次のターン、このモンスターは攻撃できません。(召喚や効果の発動はできます。ダメージや破壊ではありません)'], [/^攻撃済/, '攻撃済: このターンの攻撃はもう済んでいます。'],
  [/^支配中/, '支配中: 相手に支配されています。ターン終了時に持ち主へ戻り、そのあいだ固有の効果は働きません。'], [/^ATK上限/, 'ATK上限: どれだけ強化されても、ATKがこの値を超えません。'],
  [/^【喰らう】$/, '【喰らう】: 自分の墓地の【人類の知識】からランダムに1枚を除外してから、効果を出します。墓地に無ければ、自分のデッキからランダムに1枚を除外します。デッキから自分のAI(人類の知識以外)を除外したら「外れ」: 召喚の効果ならこのカードは破壊され、呪文・仕掛けなら自分のHPが半分になります。喰らうたびに、相手のデッキの上から1枚を墓地へ送ります(外れでも)。'],
  [/^【均衡】$/, '【均衡】: 自分の墓地と除外ゾーンの枚数が同じで、どちらも1枚以上あること。(並行世界の調停者)'],
  [/^学習量$/, '学習量: 自分の除外ゾーンにある【人類の知識】の枚数。【喰らう】で人類の知識を除外するたびに増えます。']];
/* v3.14 効果文の中の用語(凍結・効果耐性・効果破壊耐性)に点線を引き、PCはマウスを載せる・スマホはタップで説明を出す(通常のTCGにない言葉なので) */
function markTerms(root) {
  if (!root) return; const re = /(凍結|効果破壊耐性|効果耐性|【喰らう】|学習量|【均衡】|【封印】|【段】|【塚】|【狂乱】)/g; const nodes = [];
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (re.test(n.nodeValue) && !(n.parentElement && n.parentElement.closest('[data-tip]'))) nodes.push(n); re.lastIndex = 0; }
  for (const t of nodes) {
    const parts = t.nodeValue.split(re), frag = document.createDocumentFragment();
    parts.forEach((x, i) => { if (i % 2 === 1) { const tip = x === '効果破壊耐性' ? tipFor('効果破壊耐性1') : tipFor(x); frag.append(tip ? h('span', { class: 'kw', 'data-tip': tip }, x) : x); } else if (x) frag.append(x); });
    t.parentNode.replaceChild(frag, t);
  }
}
const tipFor = (s) => { s = String(s); const t = TIPS.find(([re]) => re.test(s)); return t ? t[1] : null; };
(function tipInit() {
  let box = null, timer = 0;
  const hide = () => { if (box) { box.remove(); box = null; } clearTimeout(timer); };
  const show = (el) => { const t = el.getAttribute('data-tip'); if (!t) return; hide(); box = h('div', { class: 'tipbox' }, t); document.body.append(box);
    const r = el.getBoundingClientRect(), w = box.offsetWidth, hh = box.offsetHeight; let x = Math.min(Math.max(6, r.left + r.width / 2 - w / 2), innerWidth - w - 6), y = r.top - hh - 6; if (y < 6) y = r.bottom + 6; box.style.left = x + 'px'; box.style.top = y + 'px'; timer = setTimeout(hide, 5000); };
  document.addEventListener('mouseover', (e) => { if (e.pointerType === 'touch') return; const el = e.target.closest && e.target.closest('[data-tip]'); if (el) show(el); });
  document.addEventListener('mouseout', (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) hide(); });
  document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) show(el); else hide(); }, true);
})();
// 「攻撃済」は、そのモンスターの持ち主の準備・攻撃フェイズ中だけ意味がある(相手ターンや仕掛け配置フェイズでは表示しない)
const showAtked = (g, m) => !!m.attacked && g.active === m.owner && (g.phase === 'main' || g.phase === 'battle');
function monEl(g, m, o = {}) {
  const a = g.atk(m), base = m.def.atk; const badges = [];
  if (m.bomb) badges.push('爆装'); if (showAtked(g, m)) badges.push('攻撃済'); if (m.frozenUntil && m.frozenUntil >= g.turn) badges.push('凍結'); if (W3.RW_SEALED && W3.RW_SEALED(m)) badges.push('封印'); if (g.immune(m)) badges.push('耐性'); if (m.guard > 0) badges.push('耐×' + m.guard); if (m.def.id === 'xgassaku' && !m.ctrl) badges.push('章' + (g.p[m.owner].gsChap || 0) + '/' + (W3.GASSAKU_GOAL || 3)); if (m.def.monster.mimic && m.def.monster.mimic.def !== 'snap' && !m.ctrl) badges.push(m.def.monster.mimic.solo ? '1体に+10' : m.def.monster.mimic.min != null ? m.def.monster.mimic.min + '↑に+10' : '相手+10'); if (m.mimicOf) badges.push('写し'); if (m.ctrl) badges.push('支配中'); if (m.hsBlank) badges.push('効果無効'); if (m.def.id === 'hsandroid' && !m.hsBlank && g.graveDenied(m.owner)) badges.push('墓地封鎖中');
  return cardEl(m.def, Object.assign({ atk: a, atkCls: a > base ? 'up' : a < base ? 'down' : '', badges, hsN: m.def.id === 'hsandroid' ? W3.hsHeroN(g, m.owner) : null, artAs: m.mimicOf || null }, o));
}
/* 「同名1ターン1度」を、このターンもう使ったか(サーチ候補・カード詳細などの一覧でも、効果欄を灰色+赤い「使用済」で見せる) */
const crsUsed = (g, def, p) => { try { return !!(def.theme === '呪' && !def.extra && def.monster && g.limitUsed(p, 'crs_' + def.id) >= 1); } catch (e) { return false; } };   // 呪いの召喚時は共通の回数制限(crs_)で数える
const limUsed = (g, def, p) => { try { return !!(def.monster && def.monster.limKey && g.limitUsed(p, def.monster.limKey) >= 1); } catch (e) { return false; } };
const optUsedNow = (def, p) => { const g = App.game; return !!(g && (limUsed(g, def, p || 0) || (def.monster && def.monster.opt && g.p[p || 0] && g.p[p || 0].optN && g.p[p || 0].optN[def.id] === g.turn) || crsUsed(g, def, p || 0))); };
const optRed = (t) => { if (typeof t !== 'string') return t; const i = t.indexOf('(同名1ターン1度)'); if (i < 0) { const j = t.indexOf('(1ターンに1回)'); return j < 0 ? t : [t.slice(0, j), h('span', { class: 'optred' }, '(1ターンに1回・使用済)'), t.slice(j + 8)]; } return [t.slice(0, i), h('span', { class: 'optred' }, '(同名1ターン1度・使用済)'), t.slice(i + 10)]; };
/* 呪いの共鳴: 効果の種類を示す小紋章(カードデータの ico から。召喚=[召喚時,破壊時] 呪文=[召喚時と同じ] 仕掛け=[破壊時と同じ]) */
function icoOf(def, c) { const part = c === 'M' ? def.monster : c === 'S' ? def.magic : def.trap; const l = (part && part.ico || []).filter((k) => UIA['cri_' + k]); return l.length ? h('span', { class: 'cri' }, ...l.map((k) => h('img', { src: UIA['cri_' + k], alt: '', draggable: 'false' }))) : ''; }
function effectLines(def) {
  const L = [['魔法', def.magic && def.magic.text, 'S'], ['モンスター', (def.monster && def.monster.text) || '(効果なし)', 'M'], ['罠', def.trap && def.trap.text, 'T']];   // 呪文・仕掛けを持たないエクストラ(トランプ兵の役など)でも落ちないように   // 表示順: 呪文 → 召喚 → 仕掛け(ボタンの並びと同じ)
  return L.filter(([, t, c]) => c === 'M' || (t != null && !(def.extra && /^\(エクストラの札は召喚専用\)$/.test(t || ''))));   // 効果でないこと(エクストラは召喚専用)は書かない
}
function showCard(def) {
  App.modal = { type: 'card', def }; render();
}

/* ---------------- 進行 ---------------- */
/* 演出中(CPUのカード処理など)でも、メニュー・ログは押せる: 残りの演出を打ち切り、出ている効果表示を閉じる */
function abortFx() { if (!App.busy) return; App.fxGen = (App.fxGen || 0) + 1; document.querySelectorAll('.efx').forEach((el) => el.click()); }
function resetFx() { App.fxGen = (App.fxGen || 0) + 1; App.fxRun = (App.fxRun || 0) + 1; if (App.efxCur) App.efxCur.fin(); if (App.replay) { clearTimeout(App.replay.timer); App.replay = null; } App.endPlayed = false; App.fxSeen = 0; App.hpShown = [1000, 1000]; App.insp = null; App.tgt = null; App.busy = false; }
function startGame(spec) {
  clearTimeout(AV.t); AV.pose = 'idle';
  spec = spec === true;   // true: CPU同士の観戦(選んだ2つのデッキをそのまま使う)
  const tutRun = !!App.tutRun && !spec && !App.mapBattle; App.tutRun = false; TUT.fixed = tutRun; if (!tutRun) TUT.on = false;   // 案内戦でない対戦に、案内の状態を持ち越さない
  const cfg = tutRun ? Object.assign({}, App.cfg, { deck: 'tutorial', oppDeck: 'tutorial', first: 'cpu', seed: '20261209' }) : App.viewHold ? Object.assign({}, App.cfg, { first: 'me' }) : App.cfg; if (!tutRun && !App.viewHold) LS.set('w3cfg2', cfg);   // viewHold: マップからバインダー/構築だけを開いたとき(裏の対戦は動かさず、設定も保存しない)
  const seed = tutRun ? 20261209 : seedNum(); App.seed = seed;
  const rng = W3.mulberry32(seed ^ 0x5bd1e995);
  const allDefs = defs(); const ids = Object.keys(allDefs).filter((id) => !allDefs[id].custom && !allDefs[id].extra && !allDefs[id].god && !(allDefs[id].stage && !SHOW_STAGE) && allDefs[id].theme !== '神' && !allDefs[id].tut);
  const PS = W3.deckPresets(hasExt(cfg.ver), hasCounter(cfg.ver), hasMecha(cfg.ver), hasPuppet(cfg.ver), hasWitch(cfg.ver), hasAI(cfg.ver), hasBoard(cfg.ver), hasWheel(cfg.ver), hasMaze(cfg.ver), hasChess(cfg.ver), hasGarden(cfg.ver), hasDolls(cfg.ver), hasAnswer(cfg.ver), hasLegacy(cfg.ver), hasSilver(cfg.ver), hasBlack(cfg.ver), hasOverload(cfg.ver), hasCopycat(cfg.ver), hasUroboros(cfg.ver), hasZero(cfg.ver), hasHunter(cfg.ver), hasClock(cfg.ver), hasSand(cfg.ver), hasCurse(cfg.ver), hasTri(cfg.ver)); const pick = (name) => (name === 'random' ? W3.randomDeck(rng, ids) : name === 'custom' ? deckFromCustom() : myD(name) ? myIds(myD(name)).filter((id) => allDefs[id]) : (PS[name] || PS.fire).ids.slice());
  const mine = pick(cfg.deck); const theirs = pick(cfg.oppDeck === 'custom' ? 'random' : cfg.oppDeck);
  { bgRetry(); for (const dk of [cfg.deck, cfg.oppDeck]) bgLoad('deck_' + dk); }   // 背景(別ファイル版)を先に取り寄せる。前の対戦で取れなかった背景は、ここでもう一度だけ試す
  { const M = globalThis.CARD_MID; if (M) for (const id of new Set([].concat(mine, theirs))) { const a2 = allDefs[id] && (allDefs[id].artId || id); if (a2 && a2 in M) { globalThis.__ARTPRE = 1; try { void M[a2]; } finally { globalThis.__ARTPRE = 0; } } } }   // 使う2つのデッキの札絵(中サイズ)を、対戦の開始前から読み始める
  App.avKey = cfg.oppDeck; AV.turnP = null;   // 相手のドット絵(デッキごと)
  { const ok = cfg.oppDeck; const fid = deckFaceId(ok); App.oppFace = (PS[ok] && fid) ? { fid, name: PS[ok].name } : null; if (fid) { globalThis.__ARTLOW = 1; try { preloadArt([fid]); } finally { globalThis.__ARTLOW = 0; } } }   // 対戦画面の説明欄に、相手デッキの看板モンスターを薄く敷く(ランダム/自作は出さない)
  if (storyOn() && !spec && !tutRun && !colDeckWon(cfg.deck) && !W3.Col.deckOk(colS(), mine)) { notify('ストーリーでは、持っているカードだけのデッキで遊べます'); App.screen = 'menu'; App.modal = null; App.game = null; render(); return; }
  const errs = W3.validateDeck(mine, allDefs, true);   // 自分のデッキは30枚未満でも対戦できる(警告だけ出す)。少ないほど山札が早く尽きる
  if (errs.length) { notify('デッキが不正です: ' + errs.join(' / ')); App.screen = 'menu'; App.modal = null; App.game = null; render(); return; }   // 起動時の自動開始で失敗しても、空白にならず、メニューで直せる
  if (mine.length !== W3.CFG.DECK) setTimeout(() => notify(mine.length < W3.CFG.DECK ? `⚠ デッキが${mine.length}枚です(標準は${W3.CFG.DECK}枚)。山札が早く尽きます` : `⚠ デッキが${mine.length}枚です(標準は${W3.CFG.DECK}枚)。同じカードが引きにくくなります`), 400);
  const exOf = (key, deck) => (key === 'custom' ? extraFromCustom(allDefs) : myD(key) ? (myD(key).extra || []).filter((id) => allDefs[id] && allDefs[id].extra).slice(0, EXTRA_CAP(cfg.ver)) : W3.pickExtrasFor(key, deck, allDefs, rng, EXTRA_CAP(cfg.ver)));
  const extras = tutRun ? [[], []] : hasExtra(cfg.ver) ? [exOf(cfg.deck, mine), exOf(cfg.oppDeck === 'custom' ? 'random' : cfg.oppDeck, theirs)] : [[], []];
  if (storyOn() && !spec && !tutRun) { if (!colDeckWon(cfg.deck)) extras[0] = extras[0].filter((id) => W3.Col.has(colS(), id)); }
  App.gameNo = (App.gameNo || 0) + 1; App.colResult = null;
  if (!globalThis.CARD_MID) preloadArt([...new Set(mine.concat(theirs, extras[0], extras[1]))]);   // このデッキの札を先に読み込む
  App.setup = { seed, cardsMap: allDefs, decks: [mine, theirs], dkeys: [cfg.deck, cfg.oppDeck], extras, first: cfg.first === 'me' ? 0 : cfg.first === 'cpu' ? 1 : undefined, stack: tutRun ? [['tutbrute', 'tutmage', 'tutshield', 'tutarcher', 'tutsword', 'tutknight', 'tutscout', 'tutgiant'], ['tutshield', 'tutlord']] : undefined, hand: tutRun ? [5, 0] : undefined, hp: tutRun ? [400, 400] : undefined, ver: cfg.ver, level: LEVEL(), autoTrap: cfg.trapConfirm === 'auto', spectate: spec };
  App.choices = []; App.sel = null; App.modal = null; App.screen = 'game'; App.spectate = spec; App.replayInfo = null; resetFx();
  run();
}
function startSpectate() { startGame(true); }   // 「あなた」と「CPU(相手)」で選んだデッキを引き継いで、CPU同士で対戦させる
function run() {
  const S = App.setup; const cards = S.cardsMap || CARDS[S.ver].map; let k = 0;
  const human = (g, req) => { if (S.autoTrap && req.type === 'trap' && req.options.length === 2) return 0;   // 発動できる仕掛けが1枚だけなら確認せず自動で発動(テンポ重視)
    if (k < App.choices.length) { App.meta[k] = { t: req.type, info: g.infoN }; return App.choices[k++]; } throw new W3.NeedInput(req); };
  const ctrls = S.spectate ? [W3.makeAI(S.level, S.seed * 2 + 1), W3.makeAI(S.level, S.seed * 2 + 2)] : [human, W3.makeAI(S.level, S.seed * 2 + 2)];
  const g = new W3.Game({ cards, cardsLabel: S.ver, seed: S.seed, first: S.first, decks: S.decks, extras: S.extras, stack: S.stack, hand: S.hand, hp: S.hp || (!S.spectate && App.mapBattle && App.mapBattle.hp) || undefined, ctrls, ctrlNames: [S.spectate ? S.level : 'HUMAN', S.level], confirmEnd: S.spectate ? [false, false] : [true, false], fx: true });
  App.game = g; App.hpShown = [g.p[0].hp0, g.p[1].hp0]; App.req = null; App.meta = [];
  try { g.run(); } catch (e) { if (e instanceof W3.NeedInput) App.req = e.req; else { console.error(e); throw e; } }
  computeUndo(g, App.req);
  if (g.over && storyOn() && !S.spectate && App.colDone !== App.gameNo) colFinish(g);
  if (g.over) App.modal = App.modal && (App.modal.type === 'result' || App.modal.type === 'endfx' || App.modal.type === 'result-hidden') ? App.modal : { type: App.endPlayed ? 'result' : 'endfx' };
  render();
}
const _orph = {};
function colOrphans() {   // どのデッキ(通常札・エクストラ候補)にも入っていない札。デッキ廃止などで報酬に出なくなる札を、報酬の最後の段で出すために使う
  const ver = App.cfg.ver; if (_orph[ver]) return _orph[ver];
  const all = defs(), PS = presetsNow(), cov = new Set();
  for (const k of Object.keys(PS)) { if (['board', 'optima', 'random', 'custom'].includes(k)) continue; PS[k].ids.forEach((i) => cov.add(i)); for (let s = 1; s <= 40; s++) { let a = s * 7919; const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; try { W3.pickExtrasFor(k, PS[k].ids, all, r, EXTRA_CAP(ver)).forEach((i) => cov.add(i)); } catch (e) { /* 候補なし */ } } }
  return (_orph[ver] = Object.values(all).filter((d) => !d.token && !cov.has(d.id) && W3.CARD_NO && W3.CARD_NO[d.id] != null).map((d) => d.id));
}
function colFinish(g) {   // ストーリー: 対戦が終わったとき、1回だけ「見たカード」の記録と報酬の取得を行う
  App.colDone = App.gameNo; const C = W3.Col, s = colS(), key = App.cfg.oppDeck, P = presetsNow()[key];
  const oppIds = App.setup.decks[1] || [], oppEx = (App.setup.extras && App.setup.extras[1]) || [];
  const seen = [...g.seen[0]].filter((id) => oppIds.includes(id) || oppEx.includes(id));
  const newSeen = seen.filter((id) => !s.owned[id] && !s.seen[id]).length;
  const r = C.reward(s, { key: P ? key : null, won: g.winner === 0, normals: P ? P.ids : [], extras: oppEx, orphans: colOrphans(), seen, rng: Math.random, story: true });
  App.colResult = { gained: r.gained, first: r.first, newSeen, won: g.winner === 0, name: P ? P.name : '' }; colSave();
}
/* Undo: 直前の「行動」(準備/攻撃/伏せ)を取り消して、その直前の状態に戻す。新しい情報(ドロー・山札・ランダム・CPUの伏せ札の反応)が見えたあとは不可 */
function computeUndo(g, req) {
  App.undoTo = -1; if (App.spectate || g.over || !req || req.type === 'trap') return;
  let j = -1; for (let i = App.meta.length - 1; i >= 0; i--) if (['prepare', 'attack', 'set'].includes(App.meta[i].t)) { j = i; break; }
  if (j < 0 || g.infoN !== App.meta[j].info) return;
  if (req.type === 'pick' && req.options.some((o) => o.item && o.item.zone === 'deck')) return;   // 山札の中身を見せる選択は取り消し不可
  App.undoTo = j;
}
function undo() { if (App.undoTo == null || App.undoTo < 0) return; App.choices.length = App.undoTo; App.sel = null; App.tgt = null; App.insp = null; App.modal = null; App.skipFx = true; run(); }
function answer(i) { App.choices.push(i); App.sel = null; App.tgt = null; App.insp = null; App.modal = null; run(); }
function closeModal() { App.modal = null; App.ed = null; App.deckScroll = 0; App.deckAnchor = null; App.pickScroll = 0; render(); }

/* ---------------- 描画: メニュー ---------------- */
function deckFromCustom() { const d = [], all = defs(); for (const id in App.custom) if (all[id]) for (let k = 0; k < App.custom[id]; k++) d.push(id); return d; }
const extraFromCustom = (all) => (App.extraSel || []).filter((id) => all[id] && all[id].extra).slice(0, EXTRA_CAP(App.cfg.ver));
const myD = (k) => (typeof k === 'string' && k.startsWith('my:') ? App.mydecks.find((d) => 'my:' + d.id === k) : null);
const myIds = (d) => { const o = []; for (const id in d.cards) for (let i = 0; i < d.cards[id]; i++) o.push(id); return o; };
const myCount = (d) => Object.values(d.cards).reduce((a, b) => a + b, 0);
const saveMyDecks = () => LS.set('w3mydecks', App.mydecks);
const deckGroups = () => (App.mydecks.length ? [['マイデッキ', App.mydecks.map((d) => 'my:' + d.id)]] : []).concat(DECK_GROUPS);
function customCount() { return Object.values(App.custom).reduce((a, b) => a + b, 0); }
/* デッキ選択: 標準の選択リスト(縦に長くなる)の代わりに、グループ分けした2列の一覧を1画面に出す。標準のselectは、非表示のまま残す(値の保持用) */
const SHOW_STAGE = true;   // v3.26: 三幕劇場を作り直したので、一覧に戻した(それまでは ?stage=1 のときだけ)
const SHOW_CONVERT = /[?&]convert=1/.test(location.search);   // v3.37 黒鋼の換装竜は、いったん一覧から隠す(?convert=1 で出る)   // 三幕劇場は、いったん一覧から隠している(?stage=1 を付けると出る)
const DECK_GROUPS = [['基本', ['tutorial', 'starter', 'std', 'fire', 'forest', 'grave', 'spell', 'trap', 'generic', 'sweeper', 'gravetech', 'mill']], ['拡張', ['counter', 'mecha', 'puppet', 'witch', 'ai', 'board', 'gods', 'wheel']], ['新テーマ', ['maze', 'chess', 'garden', 'dolls', 'answer', 'legacy', 'silver', 'black', 'overload', 'copycat', 'uroboros', 'zero', 'hunter', 'clock', 'sand', 'curse', 'paradox', 'ikkan', 'sumi', 'kigai', 'fdebt', 'endless', 'annihil', 'resist', 'teatime', 'trapplay', 'memeater', 'necro', 'resource', 'illusion', 'babel', 'echo', 'luna', 'arena', 'crow', 'dimension', 'nsur', 'trump', ...(SHOW_STAGE ? ['stage'] : []), 'post', 'val', 'hs', 'starbreak', 'immune', 'overcopy', ...(SHOW_CONVERT ? ['convert'] : []), 'crazyliquid', 'berserk', 'shield', 'proto', 'kodoku', 'reboot', 'agent', 'knowledge', 'balancer', 'flyai', 'runaway', 'renaissance', 'tsuka', 'mercury', 'zerohand', 'gassaku', 'bsmirror', 'flask']], ['その他', ['optima', 'random', 'custom']]];
/* デッキ番号: 追加した順に固定(並べ替えても変わらない)。新しいデッキは末尾の次の番号を足す */
const DECK_NO = {tutorial: 0, starter: 1, std: 2, fire: 3, forest: 4, grave: 5, spell: 6, trap: 7, generic: 8, sweeper: 9, gravetech: 10, mill: 11, counter: 12, mecha: 13, puppet: 14, witch: 15, ai: 16, board: 17, gods: 18, wheel: 19, maze: 20, chess: 21, garden: 22, dolls: 23, answer: 24, legacy: 25, silver: 26, black: 27, overload: 28, copycat: 29, uroboros: 30, zero: 31, hunter: 32, clock: 33, sand: 34, curse: 35, paradox: 36, ikkan: 37, sumi: 38, kigai: 39, fdebt: 40, annihil: 42, resist: 43, endless: 41, trapplay: 45, teatime: 44, memeater: 46, necro: 47, resource: 48, illusion: 49, babel: 50, echo: 51, luna: 52, arena: 53, crow: 54, dimension: 55, nsur: 56, trump: 57, stage: 58, post: 59, val: 60, hs: 61, starbreak: 62, immune: 63, overcopy: 64, convert: 65, crazyliquid: 66, berserk: 67, shield: 68, proto: 69, kodoku: 70, reboot: 71, agent: 72, knowledge: 73, balancer: 74, flyai: 75, runaway: 76, renaissance: 77, tsuka: 78, mercury: 79, zerohand: 80, gassaku: 81, bsmirror: 82, flask: 83};
/* 調整済バッジ: デッキ番号で指定する(調整が済んだデッキの番号を足す) */
const TUNED_NO = [2, 11, 13, 14, 15, 16, 18, 20, 21, 22, 26, 34, 35, 41, 42, 44, 47, 52, 40, 55, 60, 61, 62, 72, 58, 73];   // 58=三幕劇場(2026-12-27) 73=知識を喰らうAI(2026-12-30)
const deckTuned = (id) => TUNED_NO.includes(DECK_NO[id]);
const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
const evalLine = (id) => { const e = W3.DECK_EVAL && W3.DECK_EVAL[id]; if (!e) return ''; return h('span', { class: 'dpev' }, h('span', { class: 'tier t' + e.pow }, '強さ ' + e.pow), h('span', { class: 'dpdf' }, '難しさ ', h('span', { class: 'st' }, stars(e.diff))), ...e.tags.map((t) => h('span', { class: 'dptag' }, t))); };   // 一覧の行: 強さ(COM同士の勝率から自動)・難しさ・型
const evalBox = (id) => { const e = W3.DECK_EVAL && W3.DECK_EVAL[id]; if (!e) return ''; const nm = (k) => { const P = presetsNow()[k]; return P ? tr(P.name) : k; };
  return h('div', { class: 'dkeval' }, h('div', { class: 'dkrow' }, h('span', { class: 'tier t' + e.pow }, '強さ ' + e.pow), h('span', { class: 'dkt' }, `COM同士の総当たり勝率 約${e.rate}%`)), h('div', { class: 'dkrow' }, h('span', { class: 'dkl' }, '難しさ'), h('span', { class: 'st' }, stars(e.diff)), ...e.tags.map((t) => h('span', { class: 'dptag' }, t))),
    h('div', { class: 'dkkv' }, h('b', null, '得意'), h('span', null, e.good.map(nm).join('、')), h('b', null, '苦手'), h('span', null, e.bad.map(nm).join('、')), h('b', null, 'こんな人に'), h('span', null, e.who))); };
const tunedEl = (id) => (deckTuned(id) ? h('span', { class: 'dptune' }, '調整済') : '');
const deckNo = (id) => (DECK_NO[id] ? 'No.' + String(DECK_NO[id]).padStart(2, '0') : '');
const rubyOf = (id) => (W3.DECK_RUBY && W3.DECK_RUBY[id]) || '';
const rubyName = (id, n) => (rubyOf(id) ? h('span', { class: 'dkfr' }, h('ruby', { class: 'dkrb' }, n, h('rp', null, '('), h('rt', null, rubyOf(id)), h('rp', null, ')'))) : n);   // 漢字の名前の真上に、カタカナの読みをルビとして重ねる   // 特殊ルビ(デッキ名の上に小さく出す表示専用の読み)
const splitName = (t, id) => [t, (W3.DECK_BLURB && W3.DECK_BLURB[id]) || '', (W3.DECK_ALIAS && W3.DECK_ALIAS[id]) || ''];
function deckPick(key, opts, selEl) {
  const cur = opts.find((o) => o[0] === App.cfg[key]) || opts[0]; const [n, sub, al] = splitName(cur[1], cur[0]);
  selEl.classList.add('selhid');
  return h('div', { class: 'deckpick' }, h('button', { class: 'deckbtn', 'data-key': key, onclick: () => { App.modal = { type: 'deckpick', key, opts }; render(); } }, h('b', null, deckNo(cur[0]) ? h('span', { class: 'dpno' }, deckNo(cur[0])) : '', rubyName(cur[0], n), tunedEl(cur[0])), al ? h('i', { class: 'alias' }, al) : '', sub ? h('small', null, sub) : '', h('span', { class: 'chev' }, '▾')), selEl);
}
const DECK_FACE = { flask: 'fkkeeper', bsmirror: 'ccace', gassaku: 'xgassaku', mercury: 'mqpilgrim', tsuka: 'xtkgod', renaissance: 'rnpride', runaway: 'rwcore', flyai: 'faabsorb', balancer: 'xwbarb', knowledge: 'xkxlib', berserk: 'bsroar', shield: 'xshbulwark', proto: 'xprawaken', kodoku: 'xkdlast', tutorial: 'tutbrute', crazyliquid: 'xlqrage', convert: 'xcvfinal', overcopy: 'xocfull', immune: 'ximzero', starbreak: 'sbhigh', dimension: 'dmdust', nsur: 'nvhero', crow: 'colossus', arena: 'xarlord', luna: 'xlfull', echo: 'xegking', std: 'xstdgeneral', resource: 'xresmother', starter: 'dragon', fire: 'flamelord', forest: 'treelord', grave: 'gravegiant', spell: 'archsage', trap: 'trapmaster', generic: 'paladin', sweeper: 'bellkeeper', gravetech: 'lich', mill: 'voidlibrarian', counter: 'shadowtech', mecha: 'xvice', puppet: 'jester', witch: 'wgrand', ai: 'aimother', board: 'bchessqueen', gods: 'gastrazel', wheel: 'wlwyrm', maze: 'mzqueen', chess: 'chqueen', garden: 'xpsvenora', dolls: 'xdollqueen', answer: 'ansobs', silver: 'svace', copycat: 'ccace', black: 'bkace', overload: 'xovakasha', legacy: 'xlgreg', uroboros: 'xuruboros', zero: 'xzgking', hunter: 'xhngod', clock: 'xckking', sand: 'sdking', curse: 'xcrall', paradox: 'xpdcreator', ikkan: 'xiksei', sumi: 'xsmgod', kigai: 'kg1', fdebt: 'fdsummoner', annihil: 'xannihil', resist: 'xrscannon', endless: 'xewcaptain', trapplay: 'xtthallow', teatime: 'dk_teatime', memeater: 'xmgeneral', reboot: 'xrbfull', agent: 'agpatrol', illusion: 'xilfinale', babel: 'bbking', necro: 'ncgate', trump: 'tjdealer', stage: 'xsmfinale', post: 'xpostark', val: 'valgiver', hs: 'hsandroid' };   // デッキ選択に出す看板モンスター(絵のあるものだけ。無いデッキは文字だけ)
/* 看板(デッキ選択に出す絵): 公式デッキは固定。最適戦術・ランダムは専用の札、編集中のデッキとマイデッキは自分で選べる(選ばなければ、エクストラ→ATKが一番高い札) */
const faceOK = (id, cards, extra) => { const d = defs()[id]; return !!(d && !d.token && globalThis.CARD_ART && (id in globalThis.CARD_ART) && ((cards && cards[id]) || (extra || []).includes(id))); };
const faceDefault = (cards, extra) => { const D = defs(), ok = (id) => D[id] && !D[id].token && globalThis.CARD_ART && (id in globalThis.CARD_ART);   /* 2026-12-26 軽量化: 「絵があるか」を調べるだけで512pxのまとめを取りに行っていたので、in で調べる */ const ex = (extra || []).filter(ok).sort((a, b) => D[b].atk - D[a].atk); if (ex.length) return ex[0]; return Object.keys(cards || {}).filter(ok).sort((a, b) => D[b].atk - D[a].atk || cards[b] - cards[a])[0] || null; };
const deckFaceId = (id) => { if (DECK_FACE[id]) return DECK_FACE[id]; if (id === 'optima') return 'lastknight'; if (id === 'random') return 'luckyrat'; if (id === 'custom') return (App.cface && faceOK(App.cface, App.custom, App.extraSel)) ? App.cface : faceDefault(App.custom, App.extraSel); const d = myD(id); if (d) return (d.face && faceOK(d.face, d.cards, d.extra)) ? d.face : faceDefault(d.cards, d.extra); return null; };
function deckPickModal() {
  const m = App.modal, cfg = App.cfg; const by = Object.fromEntries(m.opts.map((o) => [o[0], o[1]]));
  const body = h('div', { class: 'dpwrap' }, ...deckGroups().flatMap(([gn, ids]) => { const items = ids.filter((id) => by[id] != null); if (!items.length) return []; return [h('div', { class: 'dph' }, gn), h('div', { class: 'dpgrid' }, ...items.map((id) => { const [n, sub, al] = splitName(by[id], id); return h('button', { class: 'dpi' + (cfg[m.key] === id ? ' on' : ''), 'data-deck': id, onclick: () => { cfg[m.key] = id; LS.set('w3cfg2', cfg); App.modal = null; App.pickScroll = 0; render(); } }, (() => { const fid = deckFaceId(id); const MD = globalThis.CARD_MID; const u = fid && globalThis.CARD_ART && (MD && fid in MD ? MD[fid] : globalThis.CARD_ART[fid]); if (u && !u.startsWith('data:') && !MD) preloadArt([fid]);   /* プレビューは320pxの絵を使う(512pxを全デッキ分読まない) */ return fid ? h('span', { class: 'dpface' + (u ? '' : ' wait'), 'data-fid': fid, style: u ? `background-image:url(${u})` : '', onclick: (e) => { e.stopPropagation(); const d = defs()[fid] || (/^dk_/.test(fid) ? { id: fid, name: n, atk: 0, deckArt: 1 } : null); if (d) { App.pickScroll = document.querySelector('.modal .mb') ? document.querySelector('.modal .mb').scrollTop : 0; App.modal = { type: 'bigart', def: d, back: { type: 'deckpick', key: m.key, opts: m.opts } }; render(); } } }) : h('span', { class: 'dpface none' }); })(), h('span', { class: 'dpt' }, h('b', null, deckNo(id) ? h('span', { class: 'dpno' }, deckNo(id)) : '', rubyName(id, n), tunedEl(id), al ? h('i', { class: 'alias' }, al) : ''), sub ? h('small', null, sub) : '', evalLine(id))); }))]; }));
  const shell = modalShell(m.key === 'deck' ? 'あなたのデッキ' : '相手のデッキ', body);   // 絵を拡大して戻ったら、同じ位置のまま
  const mb = shell.querySelector('.mb'); let touched = false; if (mb) ['touchstart', 'wheel', 'mousedown', 'keydown'].forEach((ev) => mb.addEventListener(ev, () => { touched = true; }, { passive: true }));   // 触って動かし始めたら、位置合わせの再スクロールは止める(勝手に戻らない)
  if (mb && App.pickScroll) { const want = App.pickScroll; for (const t of [0, 60, 150, 300, 600]) setTimeout(() => { if (!touched) mb.scrollTop = want; }, t); }
  else if (mb) { for (const t of [0, 60, 150, 300, 600]) setTimeout(() => { if (touched) return; const on = mb.querySelector('.dpi.on'); if (!on) return; mb.scrollTop = Math.max(0, on.getBoundingClientRect().top - mb.getBoundingClientRect().top + mb.scrollTop - (mb.clientHeight - on.offsetHeight) / 2); }, t); }   // 開いたとき、いま選んでいるデッキが真ん中あたりに見える位置から
  return shell;
}
function menuScreen() {
  const cfg = App.cfg;
  const sel = (key, opts) => h('select', { onchange: (e) => { cfg[key] = e.target.value; if (key === 'deck' || key === 'oppDeck') render(); if (key === 'ver') { const ps = W3.deckPresets(hasExt(cfg.ver), hasCounter(cfg.ver), hasMecha(cfg.ver), hasPuppet(cfg.ver), hasWitch(cfg.ver), hasAI(cfg.ver), hasBoard(cfg.ver), hasWheel(cfg.ver), hasMaze(cfg.ver), hasChess(cfg.ver), hasGarden(cfg.ver), hasDolls(cfg.ver), hasAnswer(cfg.ver), hasLegacy(cfg.ver), hasSilver(cfg.ver), hasBlack(cfg.ver), hasOverload(cfg.ver), hasCopycat(cfg.ver), hasUroboros(cfg.ver), hasZero(cfg.ver), hasHunter(cfg.ver), hasClock(cfg.ver), hasSand(cfg.ver), hasCurse(cfg.ver), hasTri(cfg.ver)); if (!ps[cfg.deck] && !['random', 'custom'].includes(cfg.deck) && !myD(cfg.deck)) cfg.deck = 'fire'; if (!ps[cfg.oppDeck] && cfg.oppDeck !== 'random' && !myD(cfg.oppDeck)) cfg.oppDeck = 'random'; render(); } } }, ...opts.map(([v, t]) => h('option', { value: v, selected: cfg[key] === v }, t)));
  const deckOpts = Object.entries(W3.deckPresets(hasExt(cfg.ver), hasCounter(cfg.ver), hasMecha(cfg.ver), hasPuppet(cfg.ver), hasWitch(cfg.ver), hasAI(cfg.ver), hasBoard(cfg.ver), hasWheel(cfg.ver), hasMaze(cfg.ver), hasChess(cfg.ver), hasGarden(cfg.ver), hasDolls(cfg.ver), hasAnswer(cfg.ver), hasLegacy(cfg.ver), hasSilver(cfg.ver), hasBlack(cfg.ver), hasOverload(cfg.ver), hasCopycat(cfg.ver), hasUroboros(cfg.ver), hasZero(cfg.ver), hasHunter(cfg.ver), hasClock(cfg.ver), hasSand(cfg.ver), hasCurse(cfg.ver), hasTri(cfg.ver))).filter(([k]) => SHOW_STAGE || k !== 'stage').filter(([k]) => SHOW_CONVERT || k !== 'convert').map(([k, v]) => [k, v.name]).concat(App.mydecks.map((d) => ['my:' + d.id, d.name]), [['random', 'ランダム'], ['custom', `編集中のデッキ${(App.myName || '').trim() ? '「' + App.myName.trim() + '」' : ''} (${customCount()}枚)`]]);
  const ST = storyOn();
  const myOpts = ST ? deckOpts.filter((d) => d[0] !== 'random' && colDeckUsable(d[0])) : deckOpts;
  const oppOpts = (ST ? deckOpts.filter((d) => d[0] !== 'random' && !String(d[0]).startsWith('my:')) : deckOpts).filter((d) => d[0] !== 'custom');
  if (ST) { if (!myOpts.some((d) => d[0] === cfg.deck)) cfg.deck = 'std'; if (!oppOpts.some((d) => d[0] === cfg.oppDeck)) cfg.oppDeck = oppOpts.some((d) => d[0] === 'fire') ? 'fire' : oppOpts[0][0]; }
  const colInfo = (() => { if (!ST) return null; const S = colS(), all = Object.values(defs()).filter((d) => !d.token && !(d.stage && !SHOW_STAGE)); const own = all.filter((d) => S.owned[d.id]).length, sn = all.filter((d) => !S.owned[d.id] && S.seen[d.id]).length; return `所持 ${own}枚 ／ 見た(未所持) ${sn}枚 ／ 全${all.length}枚`; })();
  if (!SHOW_STAGE) { if (cfg.deck === 'stage') cfg.deck = 'fire'; if (cfg.oppDeck === 'stage') cfg.oppDeck = 'random'; } if (!SHOW_CONVERT) { if (cfg.deck === 'convert') cfg.deck = 'fire'; if (cfg.oppDeck === 'convert') cfg.oppDeck = 'random'; } if (String(cfg.deck).startsWith('my:') && !myD(cfg.deck)) cfg.deck = 'fire'; if (String(cfg.oppDeck).startsWith('my:') && !myD(cfg.oppDeck)) cfg.oppDeck = 'random';
  return h('div', { class: 'menu' },
    h('div', { class: 'gtitle' }, h('h1', null, '一枚三役カードバトル'), h('div', { class: 'gsub' }, '召喚・呪文・仕掛け、どれで使う？'), h('div', { class: 'gver', onclick: showDiag }, 'v3.29 ・ 2026-12-30'), h('button', { class: 'tutlink', onclick: tutReplay }, '❓ 遊び方の案内を見る')),
    h('div', { class: 'modebar' }, (STORY_UI || ST) ? h('button', { class: 'sm' + (!ST ? ' on' : ''), 'data-mode': 'free', onclick: () => { COL().mode = 'free'; colSave(); render(); } }, (ST ? '' : '● ') + '通常') : '', (STORY_UI || ST) ? h('button', { class: 'sm' + (ST ? ' on' : ''), 'data-mode': 'story', onclick: () => { COL().mode = 'story'; colS(); colSave(); render(); } }, (ST ? '● ' : '') + 'ストーリー(収集)') : '',
      ST ? h('span', { class: 'sub colinfo' }, colInfo) : ''),
    h('div', { class: 'form' },
      h('label', { class: 'verrow' }, '収録カード', sel('ver', [['v3.9', 'v3.9 (新3デッキ: 矛盾する世界・一閃の剣豪・墨影の妖。合成召喚のターン1制限を撤廃)'], ['v3.8', 'v3.8 (呪いの共鳴デッキ追加: 全員ATK0。HP・手札・味方・墓地を差し出して戦い、墓地の呪いを相手へ返す)'], ['v3.7', 'v3.7 (砂上の王デッキ追加: 弱い王が臣下を除外して、その【別れ】の効果で戦う。使うほどデッキが減る)'], ['v3.6', 'v3.6 (十二刻の鐘楼デッキ追加: 自分のターンが進むほど強くなる時計塔のデッキ)'], ['v3.5', 'v3.5 (魂狩りの記録デッキ追加: 戦闘で倒した数が貯まり、能力が解放される)'], ['v3.4', 'v3.4 (零墓の戒律デッキ追加: 墓地0枚で強く、1枚で崩れる上級者向け。試作)'], ['v3.3', 'v3.3 (永劫輪廻デッキ追加: 墓地の輪廻をデッキの下へ戻して強い効果。試作)'], ['v3.2', 'v3.2 (神を超える写身デッキ追加: 戦闘で相手のATK+10になって大型を倒す)'], ['v3.1', 'v3.1 (知識の飽食デッキ追加: 相手に引かせて手札を溢れさせ、条件付き効果と山札切れで制圧)'], ['v3.0', 'v3.0 (黄金の覇竜デッキ追加: 最弱の敵を狩って成長・連撃。水銀の覇竜と対)'], ['v2.9', 'v2.9 (水銀の覇竜デッキ追加: 水銀竜1体が最強の敵に挑み、全体破壊)'], ['v2.8', 'v2.8 (呪契の継承商団デッキ追加: 戦闘で倒されるたび後続を呼ぶ。強制交換で相手に渡した仲間も)'], ['v2.7', 'v2.7 (万象の解答者デッキ追加: 相手を見てから、対策の専門家をエクストラから出す。エクストラは10枚まで)'], ['v2.6', 'v2.6 (呪縫の人形工房デッキ追加: 自分の人形を壊して遺言で戦う)'], ['v2.5', 'v2.5 (捕食庭園デッキ追加: 相手のATKを吸収して養分に)'], ['v2.4', 'v2.4 (歩兵の戴冠デッキ追加: ポーンをクイーンに昇格)'], ['v2.3', 'v2.3 (伏魔迷城デッキ追加: 仕掛けを大量に伏せて迎え撃つ)'], ['v2.2', 'v2.2 (墓喰いの邪竜・三神竜降臨デッキ追加)'], ...(SHOW_BOARD ? [['v2.1', 'v2.1 (盤上の覇者デッキ追加: 卓上ゲーム)']] : []), ['v2.0', 'v2.0 (終末演算デッキ追加: 電力システム)'], ['v1.9', 'v1.9 (月影の魔女デッキ追加: 呪文を連続で使う)'], ['v1.8', 'v1.8 (傀儡支配デッキ追加: 相手の召喚体を一時支配)'], ['v1.7', 'v1.7 (機竜合成デッキ・テーマ・合成システム追加)'], ['v1.6', 'v1.6 (カウンターデッキ「影罠の連環」追加)'], ['v1.5', 'v1.5 (新効果6種: 成長・墓地比例・遺言・連鎖・復讐・共鳴)'], ['v1.4', 'v1.4 (エクストラ・新カード・ATK全体調整)'], ['v1.3', 'v1.3 (仕掛け強化・推奨)'], ['v1.2', 'v1.2 (新カード9種追加)'], ['v1.1', 'v1.1 (30種・バランス調整案)'], ['v1.0', 'v1.0 (30種・元の定義)']])),
      h('label', { class: 'me' }, h('span', { class: 'who' }, 'あなた'), deckPick('deck', myOpts, sel('deck', myOpts))), deckInfoBox(cfg.deck, cfg.ver),
      h('label', { class: 'cpu' }, h('span', { class: 'who' }, 'CPU(相手)'), deckPick('oppDeck', oppOpts, sel('oppDeck', oppOpts))), deckInfoBox(cfg.oppDeck, cfg.ver),
      h('label', null, '先攻', sel('first', [['random', 'ランダム'], ['me', 'あなた'], ['cpu', 'CPU']])),
      h('label', null, '背景演出', sel('bgfx', [['on', 'ON(月相・看板モンスターで背景が変わる)'], ['off', 'OFF(軽量)']])),
      h('label', null, '仕掛けの発動確認', sel('trapConfirm', [['ask', '毎回確認する(標準)'], ['auto', '1枚だけなら自動で発動(テンポ重視)']])),
      /* 乱数シードの入力欄は非表示(空欄=ランダムのまま) */ ''),
    h('div', { class: 'row' },
      h('button', { class: 'primary', onclick: startGame }, '対戦開始'),
      h('button', { onclick: () => { App.modal = { type: 'deck' }; render(); } }, 'デッキ構築'),
      ST || !WORKSHOP_UI ? '' : h('button', { onclick: () => { App.modal = { type: 'workshop' }; render(); } }, 'カード工房(自作)'),
      h('button', { onclick: startSpectate, title: '選んだデッキ同士で、CPUの対戦を観戦します' }, 'CPU同士で観戦'),
      BINDER_UI ? h('button', { class: 'bndbtn', onclick: () => { App.bndScroll = 0; App.modal = { type: 'binder' }; render(); } }, '📖 バインダー(カード一覧)') : '',   /* ストーリー(収集)のままの端末には残す(集めた札を見る場所がなくなるため) */
      STORY_MAP_URL && STORY_UI ? h('button', { class: 'bndbtn', onclick: () => { location.href = STORY_MAP_URL; } }, '🗺 ストーリーマップ(街を歩いて対戦)') : '',
      LORE_URL ? h('button', { class: 'bndbtn', onclick: () => { location.href = LORE_URL; } }, '📜 年表(物語とデッキのつながり)') : '',
      /* カード一覧・リプレイ読込は、いったん非表示(機能は残してある) */ ''),
    h('details', { class: 'rules' }, h('summary', null, 'ルール要約'),
      h('ul', null, ...['初期HP1000・デッキ30枚(同名3枚まで。「制限」の札は1枚まで)・初期手札5枚。毎ターン1枚ドロー、引けなければ敗北。', 'ターン: ドロー → 準備(召喚・呪文) → 攻撃 → 仕掛け配置。',
        '1枚のカードは「召喚」「呪文」「仕掛け」のどれにも使える。召喚=場に出す / 呪文=すぐ効果を使い、カードは墓地へ(消耗) / 仕掛け=伏せておき、相手のターンに条件が合えば発動。コストはなし。',
        '場のモンスターは最大5体、召喚回数は無制限。召喚した直後から攻撃できる(先攻の最初のターンのみ攻撃不可)。',
        '相手の場が空なら直接攻撃(ATK全額)。戦闘はATKを比べて低い側が破壊され差分ダメージ、同値は両方破壊。効果での破壊ではプレイヤーダメージなし。',
        '仕掛けは、伏せた次の相手ターン以降に使える。連鎖は後に出た効果から解決。v1.4はエクストラデッキ(素材を墓地へ送る合成召喚)あり。'].map((t) => h('li', null, t)))));
}

/* ---------------- 描画: 対戦 ---------------- */
/* v3.42 状態の札(山・墓・除・伏・拡): 絵記号があれば「絵+数字」、無ければ従来の1文字。大きさは変えない */
function zi(key, ch, n) { const u = UIA['ic_' + key]; return u ? [h('img', { class: 'zic', src: u, alt: ch }), String(n)] : `${ch}${n}`; }
function handIcons(n, p) {   // 手札の枚数を、小さな札の裏の並び+数字で見せる(行の高さは増やさない)。相手(CPU)は目につくように明るく
  const shown = Math.min(n, 10); const box = h('span', { class: 'hcards' + (p === 1 ? ' opp' : '') + (n === 0 ? ' zero' : ''), title: `手札${n}枚`, 'data-hand': p });
  for (let i = 0; i < shown; i++) box.append(h('i', null));
  if (!shown) box.append(h('i', { class: 'empty' }));
  box.append(h('b', null, n)); box.style.minWidth = (20 + Math.max(1, shown) * 3 + (n >= 10 ? 9 : 0)) + 'px';   /* 行が混んだら小さな札は細くなるが、枚数の数字は欠けさせない */ return box;
}
function abChip(g, p) {   // v3.25 免疫の記憶: 今の抗体(解析したカテゴリ)。免疫の札を使っている側だけに出る
  const P = g.p[p]; const vis = (p === 0 || App.spectate || App.replay) ? [P.deck, P.hand, P.field, P.grave, P.extra] : [P.field, P.grave, P.banish];
  if (!P.ab && !vis.some((z) => z.some((x) => (x.def || x).im))) return '';
  return h('span', { class: 'sub abchip' + (P.ab ? ' on' : ''), title: '抗体: 免疫の下級が戦闘で破壊されると、戦闘相手のカテゴリを解析して記憶する。一致する相手にだけ特効' }, P.ab ? `抗体:${THEME_NAME[P.ab] || P.ab}` : '抗体:なし');
}
function tkChip(g, p) {   // v3.42 物の塚: 今の【段】と、墓地の攻撃力0の枚数(墓地から数えるだけ)
  const P = g.p[p]; if (!W3.TK_DAN) return '';
  const vis = (p === 0 || App.spectate || App.replay) ? [P.deck, P.hand, P.field, P.grave, P.extra] : [P.field, P.grave, P.banish];
  if (!vis.some((z) => z.some((x) => (x.def || x).tk))) return '';
  const n = W3.TK_ZC(g, p), d = W3.TK_DAN(g, p), bad = P.grave.filter((i) => i.def.atk !== 0).length;
  const tip = `【段】${d} ／ 墓地の攻撃力0：${n}枚(次の段まで、あと${5 - (n % 5)}枚)` + (P.grave.length === 0 ? '\n墓地が空なので、物の塚の札はまだ召喚できません。先に呪文か仕掛けを1枚使うか、他の札を召喚して墓地を作ります。' : bad ? `\n墓地に攻撃力0でない札が${bad}枚あり、物の塚の札を召喚できません(錆びた裁ち鋏で除外できます)。` : '');
  return h('span', { class: 'sm gvbtn moonchip', 'data-tip': tip, style: bad ? 'border-color:#c66;color:#f99' : '' }, `段${d}`);
}
function lunaChip(g, p) {   // v3.12 月輪の輪廻: 墓地の種類数と月相(墓地から計算するだけ。専用の状態は持たない)
  const P = g.p[p]; if (!W3.lunaPhase) return '';
  const vis = (p === 0 || App.spectate || App.replay) ? [P.deck, P.hand, P.field, P.grave, P.extra] : [P.field, P.grave, P.banish];
  const has = vis.some((z) => z.some((x) => (x.def || x).luna)); if (!has) return '';
  const q = W3.lunaPhase(g, p);
  return h('span', { class: 'sm gvbtn moonchip', 'data-moon': p, 'data-tip': `墓地の種類数：${q.n} ／ ${q.name} ${q.icon}\n(次の月相まで、あと${q.next}種類)` }, `${q.icon}${q.n}`);
}
function ccOn(g, p) {   // v3.21 三幕劇場: 相手(CPU)がこのデッキを使っているか(演出だけ・状態を持たない)
  if (p !== 1 && !(App.spectate || App.replay)) return false; const P = g.p[p];
  return P.deck.concat(P.field.map((m) => m.inst), P.grave, P.hand).some((x) => x.def && x.def.stage && !x.def.extra) || P.field.some((m) => m.def.stage);
}
function ccFx(big) {   // Claude Codeが操っている演出: 背景を、コードが流れ落ちるような光の筋と走査線がしばらく走る(文字なし・軽いCSSだけ)
  const d = h('div', { class: 'ccfx' + (big ? ' big' : '') }, h('i'), h('i'), h('i'), h('i'), h('i'), h('i'), h('i'), h('b')); $app.append(d); setTimeout(() => d.remove(), big ? 2200 : 1500);
}
function stageDeckOn(g, p) { const P = g.p[p]; return P.deck.concat(P.field.map((m) => m.inst), P.grave, P.hand).some((x) => x.def && x.def.stage && !x.def.extra) || P.field.some((m) => m.def.stage); }
function ccChip(g, p) {   // 三幕劇場のカウンター: 召喚=金・呪文=青・仕掛け(伏せ)=紫。使うたびに1つたまる(上限なし)。1つずつそろった組が「セット」で、払うと【上演】(このデッキを使っている側だけに出る)
  if (!stageDeckOn(g, p)) return ''; const c = g.stageCnt(p), n = g.stageSets(p);
  const dot = (k, t, i) => h('i', { class: 'role r' + i + (c[k] > 0 ? ' on' : '') }, h('em', null, t), String(c[k]));
  return h('span', { class: 'sm gvbtn stmeter' + (n >= 1 ? ' two' : ''), 'data-stage': p, 'data-tip': '【三色の照明】\n召喚すると金、呪文を使うと青、仕掛けを伏せると紫のカウンターが1つたまります(上限なし。次のターン以降も残ります)。\n金・青・紫を1つずつ払うと、場の劇団員の【上演】を使えます(劇団員1体につき1ターン1回)。\nいまは 金' + c.S + '・青' + c.M + '・紫' + c.T + ' = ' + n + '回ぶんです。' }, dot('S', '召', 0), dot('M', '呪', 1), dot('T', '仕', 2), n >= 1 ? h('b', { class: 'sets' }, '▶' + n) : '', g.p[p].gsChap ? h('b', { class: 'sets chap' }, '章' + g.p[p].gsChap + '/' + (W3.GASSAKU_GOAL || 3)) : '');   // 2026-12-27 合作の章(合作が場にいなくても見える)
}
/* 対戦相手のドット絵(仮): 1枚の横並び画像(10コマ)を、ポーズごとに2コマずつ切り替える。進行は止めない(演出に合図を足すだけ) */
const AV = { pose: 'idle', t: 0, turnP: null };
/* ポーズ → [コマ1, コマ2, 切り替えの間隔ms]。絵はデッキごと(UI_ART.av_<デッキのキー>)。無いデッキは共通の仮の絵(av_cpu) */
const AV_STD = { idle: [0, 1, 1100], think: [9, 1, 1500], draw: [2, 3, 360], summon: [4, 5, 360], hit: [6, 6, 240], win: [8, 8, 600], lose: [7, 7, 600] };   // GPTで作るシートの標準の並び(10コマ目=考え中)
const AV_SETS = {
  cpu: Object.assign({}, AV_STD, { idle: [0, 0, 1100], think: [9, 0, 1500] }),   // 絵のないデッキ共通: 対戦ロボット。待機の2コマ目は絵そのものの位置が違い、動いて見えるので使わない(代わりに小さく上下させる)
  ai: AV_STD,        // 終末演算: MOTHER
  endless: AV_STD,   // 終わらぬ戦線: 前線の大隊長
  knowledge: AV_STD, // 知識を喰らうAI: 飢える書庫
  traveler: AV_STD,  // 旅の決闘者: 始まりの国・トランプ兵の王国(初回の案内つきの一戦 oppDeck='tutorial' はロボット)
  tsuka: AV_STD,     // 物の塚: 忘れ塚の神
  stage: AV_STD,     // 三幕劇場: 黒幕(終幕の演出者)
  post: AV_STD,      // 再生成の書斎: 書斎の主(再生成の主) 2026-12-27
};
const AV_SMOOTH = { cpu: 1 };
const AV_RIM = { knowledge: 1 };   // 黒っぽい絵。暗い盤面に沈まないよう、淡い光のふちを付ける   // ドット絵でない(なめらかな)絵。拡大時に角ばらせない
const AV_ALIAS = { sand: 'ai', std: 'traveler', trump: 'traveler' };   // 同じ人物が主役のデッキは絵を共有する(管理者MOTHER → MOTHER)
function avKey() { const k = AV_ALIAS[App.avKey] || App.avKey; return k && UIA['av_' + k] && AV_SETS[k] ? k : 'cpu'; }
function avOn() { return !!UIA['av_' + avKey()] && !App.spectate && !App.replay; }
function avNow() { const S = AV_SETS[avKey()]; if (AV.pose !== 'idle') return S[AV.pose] ? AV.pose : 'idle'; const g = App.game; const cpuTurn = App.busy && AV.turnP != null ? AV.turnP === 1 : !!(g && !g.over && g.active === 1); return S.think && cpuTurn ? 'think' : 'idle'; }   // 相手の番の待機は「考え中」
function avApply(el) { const pose = avNow(), f = AV_SETS[avKey()][pose]; el.className = el.className.replace(/ ?avp-\w+/g, '').replace(/ ?av-bob/g, '') + ' avp-' + pose + (pose === 'idle' && f[0] === f[1] ? ' av-bob' : ''); el.style.setProperty('--f0', f[0]); el.style.setProperty('--f1', f[1]); el.style.setProperty('--fd', f[2] + 'ms'); }
function avEl(size) { const el = h('i', { class: 'av av-' + size + (AV_SMOOTH[avKey()] ? ' av-smooth' : '') + (AV_RIM[avKey()] ? ' av-rim' : ''), 'data-av': size, title: 'CPU', style: `background-image:url(${UIA['av_' + avKey()]})` }); avApply(el); return el; }
function avPose(pose, ms) { if (!avOn()) return; clearTimeout(AV.t); AV.pose = pose; document.querySelectorAll('[data-av]').forEach((el) => { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; avApply(el); }); if (ms) AV.t = setTimeout(() => avPose('idle'), ms); }
function hpBar(g, p, label) {
  const P = g.p[p]; const hp = App.hpShown[p];
  return h('div', { class: 'hp', 'data-hpbox': p }, h('div', { class: 'hpl' }, p === 1 && avOn() ? avEl('sm') : h('b', null, label), h('span', { 'data-hp': p }, `HP ${Math.max(0, hp)}`), h('span', { class: 'sub zc', title: '山札の残り枚数' }, zi('deck', '山', P.deck.length)), P.magics > 0 ? h('span', { class: 'sub spn', title: 'このターンに使った呪文の枚数' }, `呪${P.magics}`) : '', handIcons(P.hand.length, p), h('button', { class: 'sm gvbtn', 'data-grave': p, onclick: () => { App.gravePlayer = p; App.zoneKind = 'grave'; App.modal = { type: 'gravelist' }; render(); }, title: '墓地(押すと中身を見られます)' }, zi('grave', '墓', P.grave.length)), lunaChip(g, p), tkChip(g, p), abChip(g, p), ccChip(g, p), (P.banish.length ? h('button', { class: 'sm gvbtn bnbtn', 'data-banish': p, onclick: () => { App.gravePlayer = p; App.zoneKind = 'banish'; App.modal = { type: 'gravelist' }; render(); }, title: '除外されたカード(押すと中身を見られます)' }, zi('banish', '除', P.banish.length)) : ''), h('button', { class: 'sm gvbtn trapchip' + (P.traps.length ? ' has' : '') + (p === 1 ? ' foe' : ''), 'data-trap': p, title: p === 1 ? '相手の伏せ札(何かは分かりません)' : '自分の伏せ札', onclick: () => trapInspect(p) }, zi('set', '伏', P.traps.length)), (P.extra.some((i) => i.def.extra.grave) || P.field.some((m) => m.def.theme === '輪') ? graveChip(g, p) : ''), ([].concat(P.field.map((m) => m.inst), P.hand, P.deck, P.grave, P.extra).some((i) => i.def.cl) ? h('span', { class: 'clk', title: '自分のターンが進んだ回数(最大12)。3・6・9・12刻で能力が解放される' }, `刻${g.clock(p)}`) : ''), (p === 0 && g.extraIds[0].length ? h('button', { class: 'sm xbtn', onclick: () => { App.modal = { type: 'extralist' }; render(); }, title: 'エクストラ(合成召喚で出せるカード)' }, zi('extra', '拡', P.extra.length)) : '' ), h('span', { class: 'sub' }, '')),
    h('div', { class: 'bar' }, h('div', { class: 'fill' + (hp > hpMax(p) ? ' over' : ''), 'data-hpfill': p, style: `width:${Math.max(0, Math.min(100, hp * 100 / hpMax(p)))}%` })),
    P.power != null ? powerGauge(g, p) : '', P.nut != null ? nutGauge(g, p) : '');
}
function graveChip(g, p) {   // 終焉の輪廻: 墓地(=強さ)と山札(=寿命)を目立たせる。次に出せる合成の墓地条件も出す
  const P = g.p[p], gv = P.grave.length, nx = P.extra.filter((i) => i.def.extra.grave && i.def.extra.grave > gv).map((i) => i.def.extra.grave).sort((a, b) => a - b)[0];
  return h('span', { class: 'gvchip' + (P.deck.length <= 6 ? ' danger' : '') }, `⚰墓地${gv}`, nx ? `(次の合成は${nx})` : '', ` / 山${P.deck.length}`);
}
function nutGauge(g, p) {   // 捕食庭園専用の「捕食カウンター」: HPバーの下に25マスのゲージ(8・15・25で区切り)。25を超えても数字は増え続ける(このテーマの札が入っているデッキだけ)
  const v = g.p[p].nut;
  return h('div', { class: 'nutbox' + (v >= 25 ? ' full' : ''), 'data-nut': p, title: '捕食カウンター: 相手の召喚のたびに+1(召喚体のATKは-10。自分の場か墓地に捕食庭園がいるとき)。上限なし・消費しない。8/15/25以上で効果が開く札がある' },
    h('span', { class: 'nutl' }, '🌿捕食C'), h('div', { class: 'nutcells' }, ...Array.from({ length: 25 }, (_, i) => h('i', { class: (i < v ? 'on' : '') + ([8, 15, 25].includes(i + 1) ? ' tk' : '') }))), h('b', { class: 'nutv' }, `${v}`));
}
function powerGauge(g, p) {   // AIデッキ専用の「電力」: HPバーの下に10マスのゲージ。2以下で警告、0で赤点滅
  const v = g.p[p].power, low = v <= 2;
  return h('div', { class: 'powbox' + (low ? ' low' : '') + (v === 0 ? ' zero' : ''), 'data-pow': p, title: '電力: AIデッキ専用の資源。0のまま自分のターンを終えると負け' },
    h('span', { class: 'powl' }, '⚡電力'), h('div', { class: 'powcells' }, ...Array.from({ length: 10 }, (_, i) => h('i', { class: i < v ? 'on' : '' }))), h('b', { class: 'powv' }, `${v}/10`),
    h('span', { class: 'powhint' }, v === 0 ? '0! このターン中に回復しないと敗北' : low ? '残りわずか' : ''));
}
function fieldRow(g, p, mine) {
  const req = App.req, row = h('div', { class: 'field' });
  { const F = g.p[p].field; if (F.length === 1 && F[0].def.sd && g.p[p].banish.some((i) => i.def.sd)) { row.classList.add('sd-lone'); row.style.setProperty('--sx', (F[0].slot * 20 + 10) + '%'); } }   // 最後の指揮者: 団員が尽きて独りになった舞台(強化ではなく静寂)
  for (let i = 0; i < 5; i++) {
    const m = g.p[p].field.find((x) => x.slot === i);
    if (!m) { row.append(h('div', { class: 'slot', style: UIA.slot ? `background:url(${UIA.slot}) center/100% 100% no-repeat;border:none;opacity:.7` : '' })); continue; }
    let cls = '';
    if (App.insp && App.insp.uid === m.uid) cls += ' insp';
    const can = req && req.type === 'attack' && mine && req.options.some((o) => o.attacker === m);
    if (can) cls += ' can';
    if (req && req.type === 'attack' && mine && App.sel === m.uid) cls += ' sel';
    if (req && req.type === 'attack' && !mine && App.sel != null && req.options.some((o) => o.attacker && o.attacker.uid === App.sel && o.target === m)) cls += ' target';
    const onclick = () => {
      App.insp = { def: m.def, mon: m, kind: mine ? 'mine' : 'opp', uid: m.uid };
      if (can) App.sel = App.sel === m.uid ? null : m.uid;
      render();
    };
    row.append(monEl(g, m, { cls, onclick, uid: m.uid }));
  }
  if (mine) return row;
  // ダイレクトアタックのボタンは、相手の場(モンスター枠)の中央に重ねる: 相手を直接攻撃するイメージで、親指でも届く位置。「攻撃を終える」(右下)とは離れる
  let di = -1; if (req && req.type === 'attack' && App.sel != null) di = req.options.findIndex((o) => o.attacker && o.attacker.uid === App.sel && o.target === null);
  // 2026-12-30 相手モンスターへの「攻撃」ボタンも、選んだ相手の札の上に重ねる(ダイレクトアタックと同じ「相手の場」。説明欄の右上までの指の移動をなくす)
  let ti = -1, tm = null; if (req && req.type === 'attack' && App.sel != null && App.insp && App.insp.kind === 'opp' && App.insp.mon) { tm = App.insp.mon; ti = req.options.findIndex((o) => o.attacker && o.attacker.uid === App.sel && o.target === tm); }
  return h('div', { class: 'fieldwrap' }, row, di >= 0 ? h('button', { class: 'danger dabtn', onclick: () => answer(di) }, 'ダイレクトアタック!') : '',
    ti >= 0 && tm.onField ? h('button', { class: 'danger atkbtn tgbtn', style: `left:calc(50% + ${tm.slot - 2} * (var(--cw) + 5px))`, onclick: (e) => { e.stopPropagation(); answer(ti); } }, '⚔ 攻撃') : '');
}
function trapInspect(p) {   // 伏せ札のアイコン: 相手のは「何かは分からない」の説明、自分のは一覧(タップで中央に詳細)
  const g = App.game; const n = g.p[p].traps.length;
  if (p === 1) { App.insp = { kind: 'hidden' }; App.modal = null; render(); return; }
  if (!n) { App.insp = null; notify('伏せている札はありません'); return; }
  App.modal = { type: 'traplist' }; render();
}
function trapListModal() {
  const g = App.game, P = g.p[0];
  const body = h('div', null, h('div', { class: 'sub' }, `自分の伏せ札 ${P.traps.length}枚(タップで中央に詳細)`),
    P.traps.length ? h('div', { class: 'gvlist' }, ...P.traps.map((t) => h('div', { class: 'gvitem', onclick: () => { App.insp = { def: t.inst.def, kind: 'trap', uid: t.inst.uid, fresh: t.setTurn >= g.turn }; App.modal = null; render(); } }, cardEl(t.inst.def, { cls: 'ithumb2' }), h('div', { class: 'gvn' }, t.inst.def.name, h('small', null, t.setTurn >= g.turn ? ' セットしたばかり(次の相手ターンから発動可)' : ' 発動待ち'), h('div', { class: 'sub' }, t.inst.def.trap.text))))) : h('div', { class: 'sub' }, '伏せている札はありません'));
  return modalShell('自分の伏せ札', body);
}
function handRow(g) {
  const req = App.req, row = h('div', { class: 'hand' });
  const P = g.p[0];
  for (const inst of P.hand) {
    let cls = '';
    if (req && (req.type === 'prepare' || req.type === 'set') && req.options.some((o) => o.inst && o.inst.id === inst.id)) cls = 'can';
    if (App.insp && App.insp.kind === 'hand' && App.insp.def.id === inst.id) cls += ' insp';
    row.append(cardEl(inst.def, { cls, uid: inst.uid, hsN: inst.def.id === 'hsandroid' && App.game ? W3.hsHeroN(App.game, inst.owner != null ? inst.owner : 0) : null, onclick: () => { App.insp = { def: inst.def, inst, kind: 'hand', uid: inst.uid }; render(); } }));
  }
  if (!P.hand.length) row.append(h('span', { class: 'none' }, '手札なし'));
  return row;
}
function waitBar(V) {
  const bar = h('div', { class: 'actions' }); bar.append(h('span', { class: 'hint' }, V.active === 0 ? '処理中…' : 'CPUの手番です'), h('button', { class: 'primary waitbtn', disabled: true }, V.active === 0 ? '処理中' : '相手のターン')); return bar;
}
function actionBar(g) {
  const req = App.req; const bar = h('div', { class: 'actions' });
  if (g.over) return bar;
  if (App.busy && !App.replay && !App.spectate) return waitBar(App.viewNow || g);   // 演出中は、その時点の手番で「相手のターン/処理中」を出す(エンジンは先へ進んでいても、操作ボタンは出さない)
  if (!req && !App.replay && !App.spectate) { bar.append(h('span', { class: 'hint' }, g.active === 0 ? '処理中…' : 'CPUの手番です'), h('button', { class: 'primary waitbtn', disabled: true }, g.active === 0 ? '処理中' : '相手のターン')); return bar; }   // 相手ターン・処理中: 押せない暗いボタンを同じ位置に出す(押せる青と区別)
  if (!req) return bar;
  const endIdx = req.options.findIndex((o) => o.act === 'end');
  if (req.type === 'prepare') { const first = g.turn === 1; const fus = req.options.filter((o) => o.act === 'fusion'); req.options.forEach((o, i) => { if (o.act === 'gsummon') bar.append(h('button', { class: 'ability', title: o.label, onclick: () => answer(i) }, `${o.inst.def.name}を墓地から召喚(墓地${o.n}枚除外)`)); if (o.act === 'gact') bar.append(h('button', { class: 'ability', title: o.label, onclick: () => answer(i) }, o.label)); if (o.act === 'ability') bar.append(h('button', { class: 'ability' + (o.mon.def.stage ? ' stg' : ''), title: o.label, onclick: () => answer(i) }, o.mon.def.stage ? `▶上演 ${o.mon.def.name}` : `${o.mon.def.name}の能力${o.cost ? '(養分' + o.cost + ')' : ''}`)); }); if (!App.replay && !App.spectate) for (const m of g.p[g.active].field) { const ab = !m.ctrl && m.def.monster.ability; if (!ab || !ab.why || m.abTurn === g.turn || req.options.some((o) => o.act === 'ability' && o.mon === m)) continue; const why = ab.why(g, m); if (why) bar.append(h('button', { class: 'ability off', disabled: true, title: why }, `${m.def.name}の能力✕ ${why.replace(/\(.*$/, '')}`)); }   // v3.11b 起動できない理由を表示
    if (fus.length) bar.append(h('button', { class: 'fusion', onclick: () => { App.modal = { type: 'fusion' }; render(); } }, `${fus.every((o) => o.inst.def.god) ? '神降臨' : fus.some((o) => o.inst.def.god) ? '合成召喚/神降臨' : '合成召喚'}(${fus.length})`));  bar.append(h('span', { class: 'hint' }, tutHint(first) || (first ? '先攻1ターン目は攻撃できません' : '準備フェイズ: 手札を選んで魔法/召喚')), h('button', { class: 'primary', disabled: !!App.busy, onclick: () => answer(endIdx) }, first ? '仕掛けの配置へ進む' : '攻撃へ進む')); }
  if (req.type === 'attack') {   // 誤タップ防止: ダイレクトアタックは左端、攻撃終了は右端に離して置く(間は説明文)
    bar.classList.add('atkbar');
    let di = -1; if (App.sel != null) di = req.options.findIndex((o) => o.attacker && o.attacker.uid === App.sel && o.target === null);
    bar.append(h('span', { class: 'atkph' }),
      h('span', { class: 'hint' }, tutHint(false) || (di >= 0 ? '相手の場のボタンでダイレクトアタック' : App.sel ? (App.insp && App.insp.kind === 'opp' ? '相手の札の上の「攻撃」を押す' : '攻撃対象を選択(相手モンスター)') : '攻撃するモンスターを選択')),
      h('button', { class: 'primary', disabled: !!App.busy, onclick: () => answer(endIdx) }, '攻撃を終える'));
  }
  if (req.type === 'set') bar.append(h('span', { class: 'hint' }, tutHint(false) || g.p[0].hand.length ? (tutHint(false) || '罠配置フェイズ: 手札を罠としてセット') : 'セットできる手札がありません。ターンを終了します'), h('button', { class: 'primary', disabled: !!App.busy, onclick: () => answer(endIdx) }, 'ターン終了'));
  return bar;
}
// 説明文の文字サイズ: 説明欄に収まる最大サイズ(最大17px)を選ぶ。13pxでも収まらない長い説明だけスクロールする(ボタンは下に固定)
function fitInfo() {
  const box = document.querySelector('.info.hasthumb'); if (!box) return;
  const th = box.querySelector('.ithumb'), thumbOn = th && getComputedStyle(th).display !== 'none';
  const fits = () => box.scrollHeight <= box.clientHeight + 1;
  for (let pct = 48; pct >= (thumbOn ? 34 : 48); pct -= 2) {   // イラストは大きく。入りきらないときは、まず文字を少し小さく、それでも入らなければイラストを小さくする
    if (thumbOn) th.style.setProperty('--cw', Math.floor((box.clientWidth - 20) * pct / 100) + 'px', 'important');
    let size = 17; box.style.setProperty('--efs', size + 'px');
    while (size > 11 && !fits()) { size -= 0.5; box.style.setProperty('--efs', size + 'px'); }
    if (fits()) break;
  }
}
function infoPanel(g) {
  const ins = App.insp, req = App.req, box = h('div', { class: 'info' });
  { const of = App.oppFace, u = of && globalThis.CARD_ART && (() => { globalThis.__ARTLOW = 1; try { const M2 = globalThis.CARD_MID; return M2 && of.fid in M2 ? M2[of.fid] : globalThis.CARD_ART[of.fid]; } finally { globalThis.__ARTLOW = 0; } })();   /* 背景の顔絵は急がない(手札・盤面の絵のあとで読む) */ if (u) { box.classList.add('hasface'); if (ins) box.classList.add('dim'); box.style.setProperty('--oppface', `url("${u}")`); box.setAttribute('data-vs', 'VS ' + of.name); } }
  if (!ins) { box.append(h('div', { class: 'ihint' }, 'カードをタップすると、ここに説明が表示されます')); if (avOn()) box.append(avEl('lg')); return box; }
  if (ins.kind === 'hidden') { box.append(h('div', { class: 'ihint' }, '相手の伏せカード(罠)。何が伏せてあるかは分かりません。')); return box; }
  const def = ins.def, atk = ins.mon ? g.atk(ins.mon) : def.atk;
  const status = [];
  if (ins.mon) { if (ins.mon.bomb) status.push('爆装(起爆で破壊+元々のATK分ダメージ)'); if (showAtked(g, ins.mon)) status.push('攻撃済'); if (ins.mon.frozenUntil >= g.turn && ins.mon.frozenUntil) status.push('凍結'); if (W3.RW_SEALED && W3.RW_SEALED(ins.mon)) status.push('封印(効果が働かない)'); if (g.immune(ins.mon)) status.push('効果耐性'); if (ins.mon.guard > 0) status.push(`効果破壊耐性${ins.mon.guard}回`); if (ins.mon.ctrl) status.push('支配中(ターン終了時に持ち主へ戻る・効果は働かない)'); if (ins.mon.def.extra && ins.mon.def.extra.atkCap != null) status.push(`ATK上限${ins.mon.def.extra.atkCap}`); if (ins.mon.sdTurn) status.push(`${ins.mon.sdTurn - g.turn <= 0 ? '今ターン' : '次の自分のターン'}の終了時に自壊`); }
  if (ins.kind === 'trap') status.push(ins.fresh ? 'セットしたばかり(次の相手ターンから発動可)' : '発動待ち');
  const focus = { mine: 'M', opp: 'M', trap: 'T', hand: null }[ins.kind];
  const head = h('div', { class: 'ihead' }, h('b', null, def.name), h('span', { class: 'chip' }, THEME_NAME[def.theme]), def.custom ? h('span', { class: 'chip st' }, '自作') : '', h('span', { class: 'chip atkc' }, `ATK ${atk}${ins.mon && atk !== def.atk ? `(元${def.atk})` : ''}`), ...status.map((s) => h('span', { class: 'chip st', 'data-tip': tipFor(s) }, s)));
  const main = h('div', { class: 'imain' });
  requestAnimationFrame(fitInfo); box.classList.add('hasthumb'); box.append(main);
  main.append(head, cardEl(def, { cls: 'ithumb', atk, hsN: def.id === 'hsandroid' && App.game ? W3.hsHeroN(App.game, (ins.mon && ins.mon.owner != null) ? ins.mon.owner : (ins.inst && ins.inst.owner != null ? ins.inst.owner : 0)) : null, onclick: () => { App.modal = { type: 'bigart', def, atk, hsN: def.id === 'hsandroid' && App.game ? W3.hsHeroN(App.game, (ins.mon && ins.mon.owner != null) ? ins.mon.owner : (ins.inst && ins.inst.owner != null ? ins.inst.owner : 0)) : null }; render(); } }));   // v3.9 案A: 見出し→イラスト(左に浮かせる)→効果文(イラストの右と下に回り込む)
  const SHORT = { M: '召喚', S: '魔法', T: '罠' };
  // 手札を選んだ準備/配置フェイズは、説明文の左の「呪文/召喚/仕掛け」の文字そのものを押せるボタンにする(使えないものは薄く無効)
  const canAct = ins.kind === 'hand' && req && (req.type === 'prepare' || req.type === 'set');
  const actIdx = (c) => (canAct ? req.options.findIndex((o) => o.inst && o.inst.id === def.id && o.act === { M: 'summon', S: 'magic', T: 'setTrap' }[c]) : -1);
  const lbl = (c) => (c === 'M' && (def.extra || (!canAct && def.monster && def.monster.selfBonus)) ? '効果' : SHORT[c]);   // エクストラ札と、場で働き続けるATK補正の札は、中央の欄を「効果」と表示する(永続の効果だと分かるように。手札から召喚するボタンは「召喚」のまま)
  const tagEl = (c) => (canAct ? h('button', { class: 'tagbtn ' + c, disabled: actIdx(c) < 0, onclick: () => answer(actIdx(c)) }, lbl(c)) : h('span', { class: 'tag' }, lbl(c)));
  const whyOf = (c) => (canAct && actIdx(c) < 0 && ins.inst ? (() => { try { return g.useWhy(0, ins.inst, c); } catch (er) { return ''; } })() : '');
  const ownerP = ins.mon ? ins.mon.owner : (ins.kind === 'opp' ? 1 : 0);   // 「同名1ターン1度」を今ターンもう使った札は、効果欄を灰色にして、但し書きを赤で「使用済」にする
  const usedOpt = (c) => c === 'M' && (limUsed(g, def, ownerP) || (!!(def.monster && def.monster.opt) && !!g.p[ownerP].optN && g.p[ownerP].optN[def.id] === g.turn) || crsUsed(g, def, ownerP));
  const redNote = (t, u) => { if (!u || typeof t !== 'string') return t; const i = t.indexOf('(同名1ターン1度)'); if (i < 0) { const j = t.indexOf('(1ターンに1回)'); return j < 0 ? t : [t.slice(0, j), h('span', { class: 'optred' }, '(1ターンに1回・使用済)'), t.slice(j + 8)]; } return [t.slice(0, i), h('span', { class: 'optred' }, '(同名1ターン1度・使用済)'), t.slice(i + 10)]; };
  main.append(h('div', { class: 'ieff' }, ...effectLines(def).map(([k, t, c]) => h('div', { class: 'eff ' + c + (focus && focus !== c ? ' dim' : '') + (usedOpt(c) ? ' used' : '') }, tagEl(c), h('span', null, icoOf(def, c), whyOf(c) ? (c === 'T' && /仕掛けの配置/.test(whyOf(c)) ? h('div', { class: 'why neutral' }, 'ⓘ 次の「仕掛けの配置」フェイズで伏せられます') : h('div', { class: 'why' }, '× ' + whyOf(c))) : '', c === 'S' ? [h('span', { class: 'spent', onclick: (e) => { e.stopPropagation(); notify('消耗: 呪文として使うと、そのカードは手札から墓地へ行く'); } }, '消耗'), t] : redNote(t, usedOpt(c)))))));
  markTerms(main.querySelector('.ieff'));
  return box;
}
function logBox(g, full) {
  const box = h('div', { class: 'log' + (full ? ' full' : '') });
  const lines = full ? g.log : g.log.slice(-40);
  for (const l of lines) {
    const hdr = l.m.startsWith('──'); const imp = /ダメージ|勝利|チェーン|無効|破壊/.test(l.m); const tm = hdr && l.m.match(/ターン(\d+)/);
    const el = h('div', { class: 'ln' + (hdr ? ' hdr' : '') + (imp ? ' imp' : '') }, l.m); if (tm) el.setAttribute('data-t', tm[1]); box.append(el);
  }
  if (!full) setTimeout(() => { box.scrollTop = box.scrollHeight; }, 0);
  return box;
}
/* ログ全体: 上のボタンで「最新へ」・各ターンへジャンプ・リプレイ。再描画されても、読んでいる位置は動かさない(開いた直後だけ最新へ) */
/* 開発用に渡せるログ(1ボタンでコピー): 版・難易度・シード・デッキ・結果の見出し+全ログ+リプレイJSON(同じシード・決定列で完全再現)。 */
function logExportText(g) {
  const rr = g.exportReplay(); try { attachCustoms(rr); } catch (e) { /* 自作カードなし */ }
  const nm = (id) => (g.defs[id] ? g.defs[id].name : id);
  const cnt = (ids) => { const m = {}; for (const id of ids) m[id] = (m[id] || 0) + 1; return Object.keys(m).map((id) => nm(id) + (m[id] > 1 ? '×' + m[id] : '')).join('、'); };
  const res = g.over ? (g.winner === 0 ? 'P1(あなた)の勝ち' : g.winner === 1 ? 'P2(CPU)の勝ち' : '引き分け') + `(${g.endReason}・T${g.endTurn})` : '対戦中(T' + g.turn + ')';
  const head = [`【一枚三役カードバトル ログ】 版=${rr.version} / 収録=${rr.cards} / 難易度=${(rr.ctrl || []).join('/')} / seed=${rr.seed} / 先攻=P${(rr.first || 0) + 1}`, `結果: ${res}`,
    `P1デッキ: ${cnt(rr.decks[0])}`, `P1エクストラ: ${cnt(rr.extras[0] || [])}`, `P2デッキ: ${cnt(rr.decks[1])}`, `P2エクストラ: ${cnt(rr.extras[1] || [])}`].join('\n');
  /* Claude Code に渡しやすい機械可読の要約(メタ情報+終了時の状態)。人が読む見出しと全ログ・リプレイは従来どおり */
  const names = (a) => a.map((i) => i.def.name + (i.atk != null && i.def.atk != null && i.atk !== i.def.atk ? '(' + i.atk + ')' : ''));
  let snap = {}; try { snap = { turn: g.turn, over: !!g.over, winner: g.winner == null ? null : g.winner, endReason: g.endReason || null, players: g.p.map((q, k) => ({ p: 'P' + (k + 1), hp: q.hp, deck: q.deck.length, hand: q.hand.length, grave: q.grave.length, banish: (q.banish || q.removed || []).length, field: names(q.field), graveTop: names(q.grave.slice(-8)) })) }; } catch (e) { snap = { error: String(e) }; }
  const meta = { game: 'sanyaku-card', version: rr.version, cards: rr.cards, ctrl: rr.ctrl, seed: rr.seed, first: rr.first, decks: rr.decks, extras: rr.extras };
  const cc = '---- Claude Code 向け要約(JSON) ----\n' + JSON.stringify({ meta, final: snap }) + '\n※再現: 下のリプレイJSON(同じseed・決定列)をGame.replay等で流すと同じ展開になる。ログの「【不発】」「〜できない」行が不具合調査の手がかり。\n';
  return head + '\n\n' + cc + '\n---- ログ ----\n' + rr.log.join('\n') + '\n\n---- リプレイJSON(再現用) ----\n' + JSON.stringify(rr);
}
function logFull(g) {
  const box = logBox(g, true); const turns = [...box.querySelectorAll('[data-t]')].map((e) => +e.getAttribute('data-t'));
  const jump = (t) => { const e = box.querySelector(`[data-t="${t}"]`); if (e) { box.scrollTop = e.offsetTop - box.offsetTop - 4; App.logScroll = box.scrollTop; } };
  box.addEventListener('scroll', () => { App.logScroll = box.scrollTop; });
  setTimeout(() => { box.scrollTop = App.logScroll == null ? box.scrollHeight : App.logScroll; }, 0);
  const head = h('div', { class: 'loghead' }, h('b', null, `ログ(全${turns.length}ターン)`), h('span', { class: 'grow' }),
    App.replay ? '' : h('button', { class: 'sm', onclick: () => startReplay(g.exportReplay(), g.defs, true) }, '▶ リプレイ'),
    h('button', { class: 'sm', onclick: () => copyText(logExportText(g), 'ログ(開発用)をコピーしました') }, '📋コピー'),
    h('button', { class: 'sm', onclick: () => { App.logScroll = null; box.scrollTop = box.scrollHeight; } }, '↓最新'),
    h('button', { class: 'sm', onclick: () => { App.logOpen = false; render(); } }, '✕'));
  const chips = h('div', { class: 'logchips' }, ...turns.map((t) => h('button', { class: 'sm chip', onclick: () => jump(t) }, 'T' + t)));
  return h('div', { class: 'logfull' }, head, chips, box);
}
function topBar(g) {   // 上のバー(ターン・誰の番か・フェーズ)。演出中は、その時点の写し(vg)で描く
  const myTurn = g.active === 0 && !App.spectate;
  const phaseJp = { init: '準備', draw: 'ドロー', main: '準備', battle: '攻撃', set: '罠配置', end: '終了' }[g.phase];
  const top = h('div', { class: 'top' },
    h('span', { class: 'tn' }, `T${g.turn}`), h('span', { class: 'who ' + (myTurn ? 'me' : 'cpu') }, g.over ? '終了' : App.spectate ? `P${g.active + 1}の番` : myTurn ? 'あなたの番' : 'CPUの番'),
    h('span', { class: 'ph' }, phaseJp), h('span', { class: 'sub' }, `${App.setup.level} / ${App.setup.ver} / seed ${App.setup.seed}`),
    h('span', { class: 'grow' }),
    App.spectate ? '' : h('button', { class: 'sm undo', disabled: !(App.undoTo >= 0) || App.busy, onclick: undo }, '↩ 戻す'),
    App.spectate ? '' : h('button', { class: 'sm rst', title: 'はじめからやり直す', onclick: () => { abortFx(); App.modal = { type: 'restart' }; render(); } }, '↻'),
    h('button', { class: 'sm', onclick: () => { abortFx(); App.logOpen = !App.logOpen; App.logScroll = null; render(); } }, 'ログ'),
    h('button', { class: 'sm', onclick: () => { abortFx(); if (App.replay) { clearTimeout(App.replay.timer); App.replay = null; } App.screen = 'menu'; App.modal = null; render(); }, title: 'デッキ・設定を変える(メニューへ)', class: 'sm dkbtn' }, 'デッキ'));
  return top;
}
function gameScreen() {
  const g = App.game, req = App.req;
  const top = topBar(g);
  const me = App.spectate ? 'P1' : 'あなた', op = App.spectate ? 'P2' : 'CPU';
  const board = h('div', { class: 'board' },
    hpBar(g, 1, op), fieldRow(g, 1, false),
    h('div', { class: 'mid' }, infoPanel(g)),
    fieldRow(g, 0, true), hpBar(g, 0, me));
  const kids = [top, board, App.replay ? replayBar(g) : actionBar(g)];
  if (!App.spectate) kids.push(handRow(g));
  if (App.logOpen) kids.push(logFull(g));
  return h('div', { class: 'game', style: UIA.board ? `background:url(${UIA.board}) center/cover` : '' }, ...kids);
}

/* ---------------- 描画: モーダル ---------------- */
function modalShell(title, body, onClose) {
  return h('div', { class: 'overlay', onclick: (e) => { if (e.target.classList.contains('overlay') && onClose !== false) closeModal(); } },
    h('div', { class: 'modal' }, h('div', { class: 'mh' }, h('b', null, title), onClose === false ? '' : h('button', { class: 'sm', onclick: closeModal }, '✕')), h('div', { class: 'mb' }, body)));
}
function cardDetail(def, back) { const el = cardDetail0(def, back); markTerms(el); return el; }
function cardDetail0(def, back) {
  return h('div', { class: 'detail' }, h('div', { class: 'dh' }, cardEl(def, { cls: 'big', onclick: () => { App.modal = { type: 'bigart', def, back: back || App.modal }; render(); } }), h('div', null, h('b', null, def.name), h('div', { class: 'sub' }, `テーマ: ${THEME_NAME[def.theme] || def.theme}  ATK ${def.atk}`))),
    ...effectLines(def).map(([k, t, c]) => h('div', { class: 'eff ' + c + (c === 'M' && optUsedNow(def, 0) ? ' used' : '') }, h('span', { class: 'tag' }, k), h('span', null, icoOf(def, c), c === 'S' ? [h('span', { class: 'spent', onclick: (e) => { e.stopPropagation(); notify('消耗: 呪文として使うと、そのカードは手札から墓地へ行く'); } }, '消耗'), t] : (c === 'M' && optUsedNow(def, 0) ? optRed(t) : t)))));
}
function playModal(inst) {
  const g = App.game, req = App.req, def = inst.def;
  const find = (act) => (req ? req.options.findIndex((o) => o.act === act && o.inst && o.inst.id === inst.id) : -1);
  const iM = find('summon'), iS = find('magic'), iT = find('setTrap'); const phase = req && req.type;
  const btn = (label, idx, why, cls) => h('button', { class: 'use ' + cls, disabled: idx < 0, onclick: () => answer(idx) }, h('b', null, label), idx < 0 ? h('small', null, why) : '');
  const whyM = phase === 'prepare' ? (g.p[0].field.length >= 5 ? '場がいっぱい' : '召喚不可') : '準備フェイズでのみ';
  const whyS = phase === 'prepare' ? '発動条件を満たさない(対象なし等)' : '準備フェイズでのみ';
  const whyT = phase === 'set' ? '' : '罠配置フェイズでセット';
  return modalShell(def.name, h('div', null, cardDetail(def),
    req && (phase === 'prepare' || phase === 'set') ? h('div', { class: 'uses' }, btn('モンスターとして召喚', iM, whyM, 'M'), btn('魔法として発動', iS, whyS, 'S'), btn('罠としてセット', iT, whyT, 'T')) : h('div', { class: 'sub' }, '今は使用できません')));
}
function describeEv(g, req) {
  const ev = req.ev; if (!ev) return '';
  const nm = (m) => m.def.name;
  switch (ev.type) {
    case 'SUMMON': return `${g.nm(ev.player)}が ${nm(ev.mon)} を${ev.from === 'grave' ? '墓地から' : ev.from === 'deck' ? 'デッキから' : ev.from === 'extra' ? 'エクストラから' : ''}${ev.how === 'normal' ? '召喚' : ev.from === 'extra' ? '合成召喚' : '特殊召喚'}`;
    case 'ATTACK': return `${nm(ev.attacker)}(ATK${g.atk(ev.attacker)}) が${ev.target ? ' ' + nm(ev.target) + ' を' : ''}${ev.target ? '攻撃' : 'ダイレクトアタック'}`;
    case 'DESTROYED': return `${nm(ev.mon)} が${ev.reason === 'battle' ? '戦闘' : '効果'}で破壊された`;
    case 'ACTIVATE': return `${ev.link.src.def.name} が魔法として発動された`;
    default: return ev.type;
  }
}
function fusionModal() {
  const g = App.game, req = App.req; if (!req || req.type !== 'prepare') return null;
  const opts0 = req.options.map((o, i) => [o, i]).filter(([o]) => o.act === 'fusion');
  const cntBy = {}; opts0.forEach(([o]) => { cntBy[o.inst.def.id] = (cntBy[o.inst.def.id] || 0) + 1; });   // 同名は1行に集約(×N)
  const seen = {}; const opts = opts0.filter(([o]) => (seen[o.inst.def.id] ? false : (seen[o.inst.def.id] = true)));
  const body = h('div', null, h('div', { class: 'sub' }, '素材にしたモンスターは墓地へ送られます(破壊扱いではありません)。素材は次の画面で選びます。素材ボーナスは素材にした札ごとに1回だけ働きます。'),
    ...opts.map(([o, i]) => { const x = o.inst.def.extra || o.inst.def.god; const need = (x.need || []).map((id) => g.defs[id].name);
      return h('div', { class: 'fuse' }, cardEl(o.inst.def, { cls: 'ithumb2', onclick: () => { App.modal = { type: 'bigart', def: o.inst.def, back: App.modal }; render(); } }), h('div', { class: 'fbody' }, h('b', null, o.inst.def.name + (cntBy[o.inst.def.id] > 1 ? ` ×${cntBy[o.inst.def.id]}` : '')), h('div', { class: 'sub' }, `ATK ${o.inst.def.atk} / ${x.costLabel ? '素材: ' + x.costLabel : '素材' + o.need + '体'}${x.pay ? ' / 電力' + x.pay + '消費' : ''}${x.grave ? ' / 墓地' + x.grave + '枚以上' : ''}${need.length ? ' / 必須: ' + need.join('・') : ''}${x.atkCap != null ? ' / ATK上限' + x.atkCap : ''}`), h('div', { class: 'ftx' }, o.inst.def.monster.text),
        x.costLabel ? null : h('div', { class: 'sub' }, '素材にできる場のカード: ' + o.cands.map((m) => m.def.name + (g.matBonusText(m.def) ? `〔${g.matBonusText(m.def)}〕` : '')).join('、')),
        h('button', { class: 'use M fusion', onclick: () => answer(i) }, o.inst.def.god ? '神降臨する' : '合成召喚する'))); }));
  return modalShell(opts.every(([o]) => o.inst.def.god) ? '神降臨' : 'エクストラデッキ', body);
}
function extraListModal() {
  const g = App.game; const P = g.p[0]; const body = h('div', null, h('div', { class: 'sub' }, '合成召喚のできる札(準備フェイズに「合成召喚」から使います)'),
    ...(() => { const grp = []; const idx = {}; P.extra.forEach((i) => { if (idx[i.def.id] == null) { idx[i.def.id] = grp.length; grp.push([i]); } else grp[idx[i.def.id]].push(i); }); return grp; })().map((list) => { const i = list.find((m) => g.fusionCheck(0, m).ok) || list[0]; const x = i.def.extra, k = g.fusionCheck(0, i), need = (x.need || []).map((id) => g.defs[id].name);
      return h('div', { class: 'fuse' }, cardEl(i.def, { cls: 'ithumb2', onclick: () => { App.modal = { type: 'bigart', def: i.def, back: App.modal }; render(); } }), h('div', { class: 'fbody' }, h('b', null, i.def.name + (list.length > 1 ? ` ×${list.length}` : '')), h('div', { class: 'sub' }, `ATK ${i.def.atk} / ${x.costLabel ? '素材: ' + x.costLabel : '素材' + x.n + '体'}${x.pay ? ' / 電力' + x.pay + '消費' : ''}${x.grave ? ' / 墓地' + x.grave + '枚以上(今' + g.p[0].grave.length + '枚)' : ''}${need.length ? ' / 必須: ' + need.join('・') : ''}${x.atkCap != null ? ' / ATK上限' + x.atkCap : ''}`), h('div', { class: 'ftx' }, i.def.monster.text), h('div', { class: 'sub ' + (k.ok ? 'okc' : 'ngc') }, k.ok ? '今、合成できます' : '今は合成できません: ' + k.why))); }), P.extra.length ? '' : h('div', { class: 'sub' }, 'エクストラデッキは空です'));
  return modalShell('エクストラデッキ', body);
}
function graveListModal() {
  const g = App.game, p = App.gravePlayer || 0, P = g.p[p]; const zone = App.zoneKind === 'banish' ? 'banish' : 'grave', zn = zone === 'banish' ? '除外ゾーン' : '墓地';   // 除外ゾーンも同じ一覧で見る(表向き)
  const cards = P[zone].slice().reverse();   // 新しく墓地へ行った順
  const groups = []; { const idx = new Map(); for (const i of cards) { if (idx.has(i.def.id)) groups[idx.get(i.def.id)][1]++; else { idx.set(i.def.id, groups.length); groups.push([i, 1]); } } }   // 同じ札は1つにまとめて ×N で表す(新しい順は、いちばん新しい1枚の位置)
  const body = h('div', null, h('div', { class: 'sub' }, `${p === 0 ? '自分' : '相手'}の${zn} ${cards.length}枚${groups.length < cards.length ? `(${groups.length}種・同じ札は×枚数)` : ''}(新しい順。タップで詳細)`),
    cards.length ? h('div', { class: 'gvlist' }, ...groups.map(([i, n]) => h('div', { class: 'gvitem', onclick: () => { App.modal = { type: 'card', def: i.def, back: 'gravelist' }; render(); } }, cardEl(i.def, { cls: 'ithumb2' }), h('div', { class: 'gvn' }, i.def.name, h('small', null, ` ATK ${i.def.atk}`)), n > 1 ? h('b', { class: 'gvx' }, `×${n}`) : ''))) : h('div', { class: 'sub' }, `${zn}は空です`));
  return modalShell(`${p === 0 ? '自分' : '相手'}の${zn}`, body);
}
function trapModal() {
  const g = App.game, req = App.req; const N = req.options.length - 1; const top = req.chain && req.chain[req.chain.length - 1];
  return modalShell('罠を発動しますか?', h('div', null, peekBtn(), h('div', { class: 'evt' }, describeEv(g, req)), top ? h('div', { class: 'sub' }, `チェーン最上位: ${top.src.def.name} (${top.kind === 'monster' ? 'モンスター' : top.kind === 'magic' ? '魔法' : '罠'}効果)`) : '',
    ...req.options.slice(0, N).map((o, i) => h('button', { class: 'use T', onclick: () => { if (App.cfg.trapConfirm === 'auto') answer(i); else { App.trapPend = { req, i, name: o.trap.inst.def.name, text: o.trap.inst.def.trap.text }; render(); } } }, h('b', null, o.trap.inst.def.name + ' を発動'), h('small', null, o.trap.inst.def.trap.text))),
    h('button', { class: 'use', onclick: () => answer(N) }, '発動しない')), false);
}
function trapPendModal() {   // 仕掛けの発動を決めたあと、効果を処理する前に一度止まる: 盤面・手札を確認してから「処理する」(やめて戻ることもできる)
  const g = App.game, req = App.req, tp = App.trapPend;
  return modalShell('効果を処理します', h('div', null, peekBtn(), h('div', { class: 'evt' }, describeEv(g, req)),
    h('div', { class: 'pksrc' }, h('b', null, tp.name), h('span', { class: 'pktag T' }, '仕掛け'), h('div', null, tr(tp.text || ''))),
    h('button', { class: 'use T', onclick: () => { const i = tp.i; App.trapPend = null; answer(i); } }, h('b', null, '効果を処理する')),
    h('button', { class: 'use', onclick: () => { App.trapPend = null; render(); } }, '戻る(発動をやめる)')), false);
}
const peekBtn = () => h('button', { class: 'use peek', onclick: () => { App.layerHideReq = App.req; render(); } }, '👁 盤面・手札を確認する(あとで選択に戻れます)');   // 選択中でも、盤面・手札・墓地などを見に戻れる
function pickBackBtn() { return h('button', { class: 'pickback', onclick: () => { App.layerHideReq = null; render(); } }, `↩ 選択に戻る`); }
function pickModal() {
  const req = App.req;
  const sd = req.src && req.src.def, sk = req.src && req.src.k; const stx = sd ? ({ M: sd.monster, S: sd.magic, T: sd.trap })[sk] : null;
  const srcBox = stx ? h('div', { class: 'pksrc' }, h('b', null, sd.name), h('span', { class: 'pktag ' + sk }, ({ M: '召喚', S: '呪文', T: '仕掛け' })[sk]), h('div', null, tr(stx.text || ''))) : '';
  return modalShell(req.label || '選択', h('div', null, peekBtn(), srcBox, ...req.options.map((o, i) => { const it = o.item; if (it && it.modeLabel) return h('button', { class: 'use', onclick: () => answer(i) }, it.modeLabel); const def = it.def; const atk = it.mods ? App.game.atk(it) : def.atk;
    const SH = { M: '召喚', S: '呪文', T: '仕掛け' };
    return h('button', { class: 'use pickc', onclick: () => answer(i) }, cardEl(def, { cls: 'pkthumb', atk }),
      h('div', { class: 'pkbody' }, h('b', null, def.name), h('small', { class: 'pkatk' }, `ATK ${atk}`), (() => { const gp = App.game.p.find((P) => P.grave.includes(it)); if (!gp) return ''; const n = gp.grave.filter((x) => x.def.id === def.id).length; return h('span', { class: 'pkgn' }, `墓地に${n}枚`); })(),
        ...effectLines(def).map(([k, t, c]) => { const u = c === 'M' && optUsedNow(def, req.player || 0); return h('div', { class: 'pkeff ' + c + (u ? ' used' : '') }, h('span', { class: 'pktag' }, SH[c]), h('span', null, u ? optRed(t) : t)); }))); }), App.undoTo >= 0 ? h('button', { class: 'use undobtn', onclick: undo }, '↩ やめて戻す(この選択をする前の状態へ)') : ''), false);
}
/* 勝利/敗北/引き分けの演出: 勝利=金色の光とキラキラ / 敗北=暗転して灰が降る。タップか数秒で結果画面へ */
function endFxLayer() {
  const g = App.game; const w = g.winner; const spec = App.spectate; const kind = w < 0 ? 'draw' : spec ? 'win' : w === 0 ? 'win' : 'lose';
  if (avOn() && kind !== 'draw') { clearTimeout(AV.t); AV.pose = kind === 'win' ? 'lose' : 'win'; }   // 相手のドット絵: 決着の姿のまま止める
  const title = kind === 'draw' ? '引き分け' : spec ? `P${w + 1}の勝利` : kind === 'win' ? '勝 利' : '敗 北';
  const sub = ({ hp: kind === 'win' ? '相手のHPを0にした!' : kind === 'lose' ? 'HPが0になった…' : 'HP0', deckout: kind === 'win' ? '相手のデッキが尽きた!' : 'デッキ切れ', selfeat: kind === 'win' ? '自らを喰らう者が倒れた!' : '自らを喰らう者が場を離れた…', power: kind === 'win' ? '相手の電力が尽きた!' : '電力が0のままターンを終えた…', loop: '無限ループ検出', maxturn: 'ターン上限', 'hp-both': '相打ち' })[g.endReason] || '';
  const parts = h('div', { class: 'parts' }); const N = kind === 'lose' ? 22 : 0;
  for (let i = 0; i < N; i++) { const sp = h('span', null); sp.style.cssText = `left:${(Math.random() * 100).toFixed(1)}%;animation-delay:${(Math.random() * 2.2).toFixed(2)}s;animation-duration:${(2.2 + Math.random() * 2).toFixed(2)}s;--sz:${(5 + Math.random() * 9).toFixed(0)}px;--dx:${((Math.random() - 0.5) * 80).toFixed(0)}px`; parts.append(sp); }
  const go = () => { if (App.modal && App.modal.type === 'endfx') { App.endPlayed = true; App.modal = { type: 'result' }; render(); } };
  menuBgWarm();
  const ov = h('div', { class: 'endfx ' + kind, onclick: go }, h('div', { class: 'rays' }), parts, h('div', { class: 'etitle' }, title), sub ? h('div', { class: 'esub' }, sub) : '', h('div', { class: 'etap' }, 'タップして続ける'));
  clearTimeout(App.endTimer); App.endTimer = setTimeout(go, SPEED() < 0.1 ? 30 : 3600);
  return ov;
}
function resultModal() {   // 対戦結果: 画面の中央に、勝敗で色の変わる飾りつきのカードを出す
  const g = App.game; const w = g.winner; const youWin = !App.spectate && w === 0;
  const title = w < 0 ? '引き分け' : App.spectate ? `P${w + 1} の勝利` : youWin ? 'あなたの勝利!' : 'あなたの敗北…';
  const kind = w < 0 ? 'draw' : App.spectate ? 'draw' : youWin ? 'win' : 'lose';
  const mark = { win: '★', lose: '✦', draw: '◆' }[kind], cap = { win: 'VICTORY', lose: 'DEFEAT', draw: 'DRAW' }[kind];
  const rep = g.exportReplay(); attachCustoms(rep);
  const why = ({ hp: 'HP0', gassaku: '合作の完成(章3つ)', deckout: 'デッキ切れ', power: '電力枯渇', loop: '無限ループ検出', maxturn: 'ターン上限', 'hp-both': '相打ち' })[g.endReason] || g.endReason;
  const me = App.spectate ? null : g.p[0], op = App.spectate ? null : g.p[1];
  let face = null, dname = '';   // 勝ったときは、最後に行動したモンスター(なければ、そのデッキの看板モンスター)を中心に出す(「このモンスターで、このデッキで勝った」)
  if (kind === 'win' || kind === 'lose') {
    try {
      const key = App.cfg.deck, ver = App.cfg.ver, P = W3.deckPresets(hasExt(ver), hasCounter(ver), hasMecha(ver), hasPuppet(ver), hasWitch(ver), hasAI(ver), hasBoard(ver), hasWheel(ver), hasMaze(ver), hasChess(ver), hasGarden(ver), hasDolls(ver), hasAnswer(ver), hasLegacy(ver), hasSilver(ver), hasBlack(ver), hasOverload(ver), hasCopycat(ver), hasUroboros(ver), hasZero(ver), hasHunter(ver), hasClock(ver), hasSand(ver), hasCurse(ver), hasTri(ver))[key];
      dname = (P && P.name) || (myD(key) && myD(key).name) || (key === 'custom' ? '自作デッキ' : '');
      const D = defs(); face = deckFaceId(key) && D[deckFaceId(key)];
      if (kind === 'win' && !App.spectate && g.lastAct && g.lastAct[0] && D[g.lastAct[0]] && !D[g.lastAct[0]].token) face = D[g.lastAct[0]];   // 勝ったときは、最後に行動(攻撃・召喚)したモンスターを出す
      if (!face && App.setup) { const ids = (App.setup.decks[0] || []).concat((App.setup.extras && App.setup.extras[0]) || []); face = ids.map((i) => D[i]).filter(Boolean).reduce((a, d) => (!a || d.atk > a.atk ? d : a), null); }
    } catch (e) { face = null; }
  }
  return h('div', { class: 'overlay rescenter', onclick: (e) => { if (e.target.classList.contains('overlay')) closeModal(); } },
    h('div', { class: 'resbox ' + kind },
      h('div', { class: 'resorn' }, h('i', null), h('span', null, mark), h('i', null)),
      h('div', { class: 'rescap' }, cap), h('div', { class: 'restitle' }, title),
      h('div', { class: 'resline' }, `ターン${g.endTurn} ・ 決着: ${why}`),
      (storyOn() && !App.spectate && App.colResult) ? colResultBox(App.colResult) : '',
      face ? h('div', { class: 'reswin ' + kind }, cardEl(face, { cls: 'resface', onclick: () => { App.modal = { type: 'bigart', def: face, back: { type: 'result' } }; render(); } }), h('div', { class: 'reswinname' }, `「${face.name}」`), h('div', { class: 'reswinsub' }, dname ? `${dname} で${kind === 'lose' ? '敗北…' : '勝利!'}` : '')) : (me ? h('div', { class: 'reshp' }, h('div', null, h('small', null, 'あなた'), h('b', null, Math.max(0, me.hp))), h('em', null, 'VS'), h('div', null, h('small', null, 'CPU'), h('b', null, Math.max(0, op.hp)))) : ''),
      (App.mapBattle && (kind === 'win' || kind === 'lose')) ? h('button', { class: 'primary resmain', onclick: () => mapBack(kind) }, kind === 'win' ? '🗺 マップへ戻る(勝利を報告)' : '🗺 マップへ戻る') : '',
      h('button', { class: (App.mapBattle ? '' : 'primary ') + 'resmain', onclick: () => { App.seedKeep = null; App.cfg.seed = ''; startGame(); } }, '▶ もう一度対戦'),
      h('div', { class: 'resgrid' },
        h('button', { onclick: () => { App.screen = 'menu'; App.modal = null; render(); } }, '設定を変える'),
        h('button', { onclick: () => { App.modal = { type: 'result-hidden' }; render(); } }, '盤面を見る'),
        h('button', { onclick: () => startReplay(App.game.exportReplay(), App.game.defs, true) }, '▶ リプレイを見る'),
        h('button', { onclick: () => { App.modal = { type: 'replayout' }; render(); } }, 'リプレイJSON')),
      h('button', { class: 'resclose', onclick: closeModal }, '✕')));
}
function colResultBox(cr) {
  const D = defs(); const box = h('div', { class: 'colres' });
  if (cr.gained.length) { box.append(h('div', { class: 'colh' }, cr.first ? '🎁 初勝利ボーナス! 新しく手に入れた' : '🎁 新しく手に入れた'), h('div', { class: 'colgot' }, ...cr.gained.map((id) => D[id] ? h('div', { class: 'colone' }, cardEl(D[id], { cls: 'colthumb', onclick: () => { App.modal = { type: 'bigart', def: D[id], back: { type: 'result' } }; render(); } }), h('span', null, D[id].name)) : ''))); }
  else if (cr.won) box.append(h('div', { class: 'colh' }, 'このデッキのカードは、すべて持っています'));
  else box.append(h('div', { class: 'colh sub' }, '勝つとカードが1枚手に入ります(初勝利は2枚)'));
  if (cr.newSeen > 0) box.append(h('div', { class: 'sub' }, `新しく見たカード ${cr.newSeen}枚(バインダーに灰色で追加)`));
  return box;
}
function download(name, text) { const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name }); document.body.append(a); a.click(); a.remove(); }
function showDiag() {   // 版表示をタップ: 札絵の読込状況(プレビュー版のみ詳しい)を出す。スマホで絵が出ないときの原因調べ用
  const D = globalThis.__ARTDIAG, A = globalThis.CARD_ART || {}; let blob = 0, data = 0, path = 0, none = 0; for (const k of Object.keys(A)) { const v = (Object.getOwnPropertyDescriptor(A, k) || {}).value; if (!v) none++; else if (v.startsWith('blob:')) blob++; else if (v.startsWith('data:')) data++; else path++; }
  const t = ['版 v3.19', 'UA: ' + navigator.userAgent, '札絵URL: blob ' + blob + ' / data ' + data + ' / ファイル ' + path + ' / 未読込 ' + none, 'エラー: ' + (globalThis.__ARTERR || 'なし'), D ? 'まとめファイル:\n' + Object.keys(D.pk).sort().map((f) => f + ' ' + JSON.stringify(D.pk[f])).join('\n') : '(通常版: まとめファイルなし)'].join('\n');
  const ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:99998;background:#000d;color:#fff;font:11px/1.4 monospace;padding:12px;overflow:auto;white-space:pre-wrap;word-break:break-all'; ov.textContent = t + '\n\n(タップで閉じる。この画面のスクリーンショットを送ってください)'; ov.onclick = () => ov.remove(); document.body.append(ov);
}
const cardNo = (d) => (W3.CARD_NO && W3.CARD_NO[d.id] != null ? 'No.' + String(W3.CARD_NO[d.id]).padStart(3, '0') : '');   // デッキ構築のときだけ出す通し番号(開発・修正指示用)
function deckReviewModal() {   // 自分のデッキの中身を一覧で確認する画面: 全体像(枚数・テーマ別・ATK帯)と、抜くカードの決定(−)・看板の選択(★)。追加は、いつものデッキ構築画面で
  const D = defs(); const body = h('div', { class: 'rv' });
  const draw = () => {
    body.innerHTML = '';
    const ord = (W3.THEME_ORDER || []); const thi = (d) => { const i = ord.indexOf(d.theme); return i < 0 ? 999 : i; };
    const main = Object.entries(App.custom).filter(([id, n]) => D[id] && n > 0).map(([id, n]) => ({ d: D[id], n })).sort((a, b) => thi(a.d) - thi(b.d) || b.d.atk - a.d.atk || a.d.name.localeCompare(b.d.name));
    const exs = App.extraSel.filter((id) => D[id] && D[id].extra).map((id) => ({ d: D[id], n: 1, ex: 1 }));
    const total = main.reduce((a, c) => a + c.n, 0); const fid = deckFaceId('custom');
    const th = {}; for (const c of main) { const k = THEME_NAME[c.d.theme] || c.d.theme; th[k] = (th[k] || 0) + c.n; }
    const bands = [['0', 0, 0], ['50〜100', 50, 100], ['150〜250', 150, 250], ['300〜', 300, 99999]].map(([l, lo, hi]) => [l, main.filter((c) => c.d.atk >= lo && c.d.atk <= hi).reduce((a, c) => a + c.n, 0)]);
    const avg = total ? Math.round(main.reduce((a, c) => a + c.d.atk * c.n, 0) / total) : 0;
    const maxB = Math.max(1, ...bands.map((b) => b[1]));
    const keep = (fn) => { const mb = body.closest('.mb'), t = mb ? mb.scrollTop : 0; fn(); draw(); if (mb && t) for (const ms of [0, 60, 150]) setTimeout(() => { mb.scrollTop = t; }, ms); };
    const drop = (c) => keep(() => { if (c.ex) { App.extraSel = App.extraSel.filter((x) => x !== c.d.id); LS.set('w3extra', App.extraSel); } else { const n = (App.custom[c.d.id] || 0) - 1; if (n > 0) App.custom[c.d.id] = n; else delete App.custom[c.d.id]; LS.set('w3custom', App.custom); } });
    const setFace = (id) => { App.cface = id; LS.set('w3cface', App.cface); notify(`看板を「${D[id].name}」にしました`); keep(() => {}); };
    const cell = (c) => { const d = c.d, isF = fid === d.id;   // 1枚ずつ: 絵(タップで拡大)・名前・ATK・枚数・効果(呪文/召喚/仕掛け)。効果まで見て、抜くカードを決める
      return h('div', { class: 'dcard dwrap rvrow' + (isF ? ' fc' : '') },
        h('div', { class: 'dthumb', onclick: () => { App.modal = { type: 'bigart', def: d, back: { type: 'deckreview' } }; render(); } }, cardEl(d), c.ex ? '' : h('i', { class: 'rvn' }, '×' + c.n), isF ? h('i', { class: 'rvf' }, '看板') : ''),
        h('div', { class: 'dmain' },
          h('div', { class: 'drow' }, cardNo(d) ? h('span', { class: 'cno' }, cardNo(d)) : '', h('span', { class: 'dn' }, d.name), h('span', { class: 'sub' }, `ATK${d.atk}`), d.limit1 ? h('span', { class: 'lim1', title: '制限カード: デッキに1枚まで' }, '制限') : '', h('span', { class: 'grow' }),
            h('button', { class: 'sm', onclick: () => drop(c) }, '−'), h('button', { class: 'sm' + (isF ? ' on' : ''), onclick: () => setFace(d.id) }, '★')),
          h('div', { class: 'deffs' }, ...effectLines(d).map(([k, t, cl]) => h('div', { class: 'eff ' + cl }, h('span', { class: 'tag' }, k), h('span', null, icoOf(d, cl), cl === 'S' ? [h('span', { class: 'spent' }, '消耗'), t] : t))))));
    };
    body.append(
      h('div', { class: 'rvtop' }, h('button', { class: 'sm on', onclick: () => { App.modal = { type: 'deck' }; render(); } }, '◀ デッキ構築へ'), h('b', { class: total === 30 ? 'okc' : '' }, `${total} 枚`), h('span', { class: 'sub' }, total === 30 ? '標準の30枚' : total < 30 ? '30枚未満' : '30枚超'), h('span', { class: 'grow' }), h('span', { class: 'sub' }, `平均ATK ${avg}`)),
      h('div', { class: 'rvsum' }, ...Object.entries(th).sort((a, b) => b[1] - a[1]).map(([k, n]) => h('span', { class: 'rvchip' }, `${k} ${n}`)), exs.length ? h('span', { class: 'rvchip ex' }, `エクストラ ${exs.length}`) : ''),
      h('div', { class: 'rvbands' }, ...bands.map(([l, n]) => h('div', { class: 'rvband' }, h('span', { class: 'rvbl' }, 'ATK' + l), h('span', { class: 'rvbar' }, h('i', { style: `width:${Math.round(n / maxB * 100)}%` })), h('span', { class: 'rvbn' }, String(n))))),
      h('div', { class: 'sub rvhint' }, '「−」で1枚抜く / 「★」で看板(デッキ選択に出る絵)にする / 絵をタップで拡大。効果も見られます。カードを足すときは「デッキ構築へ」で。'),
      main.length ? h('div', { class: 'rvlist' }, ...main.map(cell)) : h('div', { class: 'sub', style: 'padding:20px 0;text-align:center' }, 'デッキは空です'),
      exs.length ? h('div', { class: 'rvh' }, 'エクストラデッキ') : '', exs.length ? h('div', { class: 'rvlist' }, ...exs.map(cell)) : '');
  };
  draw(); return modalShell('デッキの中身', body);
}
function deckModal() {
  const defsM = defs(); const cnt = () => customCount(); const body = h('div', null);
  const setAnchor = (d, el) => { const mb = el && el.closest('.mb'), row = el && el.closest('.dcard'); if (mb && row) App.deckAnchor = { id: d.id, off: Math.round(row.getBoundingClientRect().top - mb.getBoundingClientRect().top) }; };   // 画像・名前をタップしたカードの位置を覚える(戻ったときに、そのカードを同じ位置に出す)
  /* 採用・＋・−は、一覧を作り直さずその場で更新する(作り直すと、スクロールがぐらつく) */
  let countB = null, subB = null, exHead = null;
  const syncHead = () => { const n = cnt(); if (countB) { countB.textContent = `${n} 枚`; countB.className = n === 30 ? 'okc' : ''; } if (subB) subB.textContent = n === 30 ? '標準の30枚' : n < 30 ? '30枚未満' : '30枚超'; if (exHead) exHead.textContent = `エクストラデッキ (${App.extraSel.filter((id) => defsM[id] && defsM[id].extra).length}/${EXTRA_CAP(App.cfg.ver)}) ※編集中のデッキ・マイデッキで有効`; };
  const toggleExtra = (d, btn) => { const sel = App.extraSel.filter((id) => defsM[id] && defsM[id].extra); if (sel.includes(d.id)) App.extraSel = sel.filter((x) => x !== d.id); else if (sel.length < EXTRA_CAP(App.cfg.ver)) App.extraSel = sel.concat([d.id]); LS.set('w3extra', App.extraSel); const now = App.extraSel.includes(d.id); btn.className = 'sm' + (now ? ' on' : ''); btn.textContent = now ? '採用中' : '採用'; const row = btn.closest('.dcard'); if (row) row.classList.toggle('has', now); syncHead(); };
  const bump = (d, delta, btn) => { const c = App.custom[d.id] || 0, mx = defsM[d.id] && (defsM[d.id].god || defsM[d.id].limit1) ? 1 : 3, n = c + delta; if (n < 0 || n > mx || (delta > 0 && cnt() >= W3.CFG.DECK_MAX)) return; if (n) App.custom[d.id] = n; else delete App.custom[d.id]; LS.set('w3custom', App.custom); const row = btn.closest('.dcard'); if (row) { const cn = row.querySelector('.cn'); if (cn) cn.textContent = n; row.classList.toggle('has', n > 0); } syncHead(); };
  const keepDraw = () => { const mb = body.closest('.mb'), t = mb ? mb.scrollTop : 0; draw(); if (mb && t) for (const ms of [0, 60, 150, 300, 600]) setTimeout(() => { mb.scrollTop = t; }, ms); };   // 保存・読込・クリアで一番上に戻らない
  const draw = () => {
    body.innerHTML = '';
    const presetRow = h('div', { class: 'presetrow' }, h('button', { class: 'sm' + (App.presetOpen ? ' on' : ''), onclick: () => { App.presetOpen = !App.presetOpen; keepDraw(); } }, App.presetOpen ? 'ひな形を閉じる ▴' : 'ひな形のデッキを読み込む ▾'), ...(App.presetOpen ? Object.entries(W3.deckPresets(hasExt(App.cfg.ver), hasCounter(App.cfg.ver), hasMecha(App.cfg.ver), hasPuppet(App.cfg.ver), hasWitch(App.cfg.ver), hasAI(App.cfg.ver), hasBoard(App.cfg.ver), hasWheel(App.cfg.ver), hasMaze(App.cfg.ver), hasChess(App.cfg.ver), hasGarden(App.cfg.ver), hasDolls(App.cfg.ver), hasAnswer(App.cfg.ver), hasLegacy(App.cfg.ver), hasSilver(App.cfg.ver), hasBlack(App.cfg.ver), hasOverload(App.cfg.ver), hasCopycat(App.cfg.ver), hasUroboros(App.cfg.ver), hasZero(App.cfg.ver), hasHunter(App.cfg.ver), hasClock(App.cfg.ver), hasSand(App.cfg.ver), hasCurse(App.cfg.ver), hasTri(App.cfg.ver))).filter(([k, v]) => !storyOn() || W3.Col.deckOk(colS(), v.ids)).map(([k, v]) => h('button', { class: 'sm', onclick: () => { App.custom = {}; for (const id of v.ids) App.custom[id] = (App.custom[id] || 0) + 1; LS.set('w3custom', App.custom); keepDraw(); } }, v.name.split(' ')[0])) : []),
      h('button', { class: 'sm', onclick: () => { App.custom = {}; LS.set('w3custom', App.custom); keepDraw(); } }, 'クリア'), storyOn() ? '' : h('button', { class: 'sm', onclick: () => { App.modal = { type: 'workshop' }; render(); } }, '工房'));
    const myRow = h('div', { class: 'myrow' }, h('input', { class: 'myname', placeholder: 'デッキ名をつけて保存', value: App.myName, maxlength: 16, oninput: (e) => { App.myName = e.target.value; } }),
        h('button', { class: 'sm on', onclick: () => { const nm = (App.myName || '').trim() || `マイデッキ${App.mydecks.length + 1}`; const ex = App.extraSel.filter((id) => defsM[id] && defsM[id].extra); let d = App.mydecks.find((x) => x.name === nm); const was = !!d; if (!d) { d = { id: 'd' + Date.now().toString(36), name: nm }; App.mydecks.push(d); } d.cards = Object.assign({}, App.custom); d.extra = ex.slice(); d.face = (App.cface && faceOK(App.cface, d.cards, d.extra)) ? App.cface : undefined; App.myName = nm; App.myCur = d.id; saveMyDecks(); notify(was ? `「${nm}」を上書き保存しました` : `「${nm}」を保存しました。メニューのデッキ選択から選べます`); keepDraw(); } }, '保存'));
    const myBar = h('div', { class: 'mybar' }, presetRow, ...App.mydecks.map((d) => h('div', { class: 'myitem' + (App.myCur === d.id ? ' on' : '') }, h('span', { class: 'mn' }, d.name), h('span', { class: 'sub ' + (myCount(d) === 30 ? 'okc' : '') }, `${myCount(d)}枚`), h('span', { class: 'grow' }),
        h('button', { class: 'sm', onclick: () => { App.custom = Object.assign({}, d.cards); App.extraSel = (d.extra || []).slice(); App.myName = d.name; App.myCur = d.id; App.cface = d.face || null; LS.set('w3cface', App.cface); LS.set('w3custom', App.custom); LS.set('w3extra', App.extraSel); keepDraw(); } }, '読込'),
        h('button', { class: 'sm', onclick: () => { if (App.pendingMyDel === d.id) { App.mydecks = App.mydecks.filter((x) => x.id !== d.id); App.pendingMyDel = null; if (App.myCur === d.id) App.myCur = null; saveMyDecks(); keepDraw(); } else { App.pendingMyDel = d.id; notify('もう一度「削除」を押すと消えます'); keepDraw(); } } }, App.pendingMyDel === d.id ? '本当に削除' : '削除'))),
      App.mydecks.length ? '' : h('div', { class: 'sub' }, '途中のデッキでも名前をつけて保存できます(5〜50枚で対戦可)。何個でも保存できます(この端末のブラウザ内)。'));
    const SYN = { 'ドロー': ['ドロー', '引く'], 'サーチ': ['サーチ', '手札に加える'], '除去': ['除去', '破壊'], '蘇生': ['蘇生', '特殊召喚'], '回復': ['回復'] };   // 検索の言い換え(カードの文面は「引く」「手札に加える」と書いてあるため)
    const textOf = (d) => d.name + ' ' + [d.magic && d.magic.text, d.monster && d.monster.text, d.trap && d.trap.text].filter(Boolean).join(' ');
    const numOrNull = (v) => (v === '' || v == null || !Number.isFinite(+v) ? null : +v);
    const atkOk = (d) => { const lo = numOrNull(App.dkMin), hi = numOrNull(App.dkMax); return (lo == null || d.atk >= lo) && (hi == null || d.atk <= hi); };   // ATKの範囲(以上・以下)
    const match = (d) => { if (!atkOk(d)) return false; const ts = (App.dkq || '').replace(/[*＊]/g, ' ').split(/\s+/).filter(Boolean); if (!ts.length) return true; const t = textOf(d) + ' ' + tr(textOf(d)); const no = W3.CARD_NO && W3.CARD_NO[d.id]; /* 画面に出る語(罠→仕掛け)でも、元の語でも探せる */ return ts.every((q) => { const nm = q.match(/^(?:no\.?|#)(\d+)$/i); if (nm) return no === +nm[1]; if (/^\d+$/.test(q) && no === +q) return true; return (SYN[q] || [q]).some((x) => t.includes(x)); }); };   // 番号でも探せる(No.123 / #123 / 123)
    const navThemes = W3.THEME_ORDER.filter((th) => Object.values(defsM).some((x) => x.theme === th && !x.extra && !x.token && colOwn(x.id)));
    const listBox = h('div', { class: 'dklist' });
    const hit = h('span', { class: 'sub dkhit' }, '');
    const qBox = h('input', { class: 'dkq', type: 'search', placeholder: '効果の文字で検索 (例: 回復 ドロー 破壊)', value: App.dkq || '', oninput: (e) => { App.dkq = e.target.value; fill(); } });
    const jump = (key) => { if (App.dkq || (App.dkSort || 'theme') !== 'theme' || App.dkMin !== '' || App.dkMax !== '') { App.dkq = ''; qBox.value = ''; App.dkSort = 'theme'; App.dkMin = ''; App.dkMax = ''; sortSel.value = 'theme'; minBox.value = ''; maxBox.value = ''; fill(); } const el = listBox.querySelector(`[data-th="${key}"]`); const mb = body.closest('.mb'); if (!el || !mb) return; const top = el.getBoundingClientRect().top - mb.getBoundingClientRect().top + mb.scrollTop - sticky.offsetHeight; mb.scrollTop = Math.max(0, top); let n = 0, ok = 0; const fix = () => { const t2 = el.getBoundingClientRect().top - mb.getBoundingClientRect().top - sticky.offsetHeight; if (Math.abs(t2) > 1.5) { mb.scrollTop += t2; ok = 0; } else ok++; if (ok < 8 && n++ < 90) requestAnimationFrame(fix); else App.deckScroll = mb.scrollTop; }; requestAnimationFrame(fix); };   // 札の高さが描画のあとで変わっても、見出しが固定部分のすぐ下に来るまで合わせ直す
    let chipN = 0; const chip = (label, key) => h('button', { class: 'sm navchip', onclick: () => jump(key) }, h('span', { class: 'no' }, String(++chipN)), label);   // 番号つき(PCでも位置が分かる)
    countB = h('b', { class: cnt() === 30 ? 'okc' : '' }, `${cnt()} 枚`); subB = h('span', { class: 'sub' }, cnt() === 30 ? '標準の30枚' : cnt() < 30 ? '30枚未満' : '30枚超');
    const dkHead = h('div', { class: 'deckhead' }, countB, subB, h('button', { class: 'sm on rvopen', onclick: () => { App.modal = { type: 'deckreview' }; render(); } }, '中身を確認'), ...(hasExtra(App.cfg.ver) ? [chip('エクストラ', '__extra')] : []), ...navThemes.map((th) => chip(THEME_NAME[th], th)));
    dkHead.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && dkHead.scrollWidth > dkHead.clientWidth) { dkHead.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });   // PCのホイールで横に動かす
    const sortSel = h('select', { class: 'dksort', onchange: (e) => { App.dkSort = e.target.value; fill(); const mb = body.closest('.mb'); if (mb) mb.scrollTop = 0; } }, ...[['theme', 'テーマ順'], ['no', '番号順'], ['atkd', 'ATK高い順'], ['atku', 'ATK低い順']].map(([v, t]) => h('option', { value: v, selected: (App.dkSort || 'theme') === v }, t)));
    const minBox = h('input', { class: 'dknum', type: 'number', inputmode: 'numeric', placeholder: 'ATK以上', value: App.dkMin, oninput: (e) => { App.dkMin = e.target.value; fill(); } });
    const maxBox = h('input', { class: 'dknum', type: 'number', inputmode: 'numeric', placeholder: 'ATK以下', value: App.dkMax, oninput: (e) => { App.dkMax = e.target.value; fill(); } });
    const sticky = h('div', { class: 'dksticky' }, dkHead, myRow, h('div', { class: 'dksearch' }, qBox, hit), h('div', { class: 'dkfilter' }, sortSel, minBox, h('span', { class: 'sub' }, '〜'), maxBox, h('button', { class: 'sm', onclick: () => { App.dkq = ''; App.dkSort = 'theme'; App.dkMin = ''; App.dkMax = ''; qBox.value = ''; sortSel.value = 'theme'; minBox.value = ''; maxBox.value = ''; fill(); } }, '解除')));
    body.append(sticky, myBar, listBox);
    const extraRow = (d, sel) => { const on = sel.includes(d.id); const x = d.extra;
      const thumb = h('div', { class: 'dthumb', onclick: (ev) => { setAnchor(d, ev.currentTarget); App.modal = { type: 'bigart', def: d, back: { type: 'deck' } }; render(); } }, cardEl(d));
      const extraCond = [(x.need || []).length ? x.need.map((id) => defsM[id].name).join('・') + 'が必須' : '', x.grave ? `自分の墓地${x.grave}枚以上` : '', x.atkCap != null ? `ATK上限${x.atkCap}` : ''].filter(Boolean); const cond = `素材${x.n}体${extraCond.length ? ' / ' + extraCond.join(' / ') : ''}`;
      return h('div', { class: 'dcard dwrap' + (on ? ' has' : ''), 'data-cid': d.id }, thumb, h('div', { class: 'dmain' },
        h('div', { class: 'drow' }, cardNo(d) ? h('span', { class: 'cno' }, cardNo(d)) : '', h('span', { class: 'dn', onclick: (ev) => { setAnchor(d, ev.currentTarget); App.modal = { type: 'card', def: d, back: 'deck' }; render(); } }, d.name), h('span', { class: 'sub' }, `ATK${d.atk}`), d.limit1 ? h('span', { class: 'lim1', title: '制限カード: デッキに1枚まで' }, '制限') : '', h('span', { class: 'grow' }),
          h('button', { class: 'sm' + (on ? ' on' : ''), onclick: (ev) => toggleExtra(d, ev.currentTarget) }, on ? '採用中' : '採用')),
        h('div', { class: 'deffs' }, h('div', { class: 'eff M' }, h('span', { class: 'tag' }, '合成'), h('span', null, cond)), h('div', { class: 'eff M' }, h('span', { class: 'tag' }, '効果'), h('span', null, d.monster.text || '(効果なし)')))));
    };
    const normalRow = (d) => { const c = App.custom[d.id] || 0;
      const thumb = h('div', { class: 'dthumb', onclick: (ev) => { setAnchor(d, ev.currentTarget); App.modal = { type: 'bigart', def: d, back: { type: 'deck' } }; render(); } }, cardEl(d));   // イラストつき: 選びやすいように、カード絵(小)を左に出す
      return h('div', { class: 'dcard dwrap' + (c > 0 ? ' has' : ''), 'data-cid': d.id }, thumb, h('div', { class: 'dmain' },
        h('div', { class: 'drow' }, cardNo(d) ? h('span', { class: 'cno' }, cardNo(d)) : '', h('span', { class: 'dn', onclick: (ev) => { setAnchor(d, ev.currentTarget); App.modal = { type: 'card', def: d, back: 'deck' }; render(); } }, `${d.name}`), d.custom ? h('span', { class: 'chip st' }, '自作') : '', h('span', { class: 'sub' }, `ATK${d.atk}`), d.limit1 ? h('span', { class: 'lim1', title: '制限カード: デッキに1枚まで' }, '制限') : '', h('span', { class: 'grow' }),
          h('button', { class: 'sm', onclick: (ev) => bump(d, -1, ev.currentTarget) }, '−'), h('b', { class: 'cn' }, c),
          h('button', { class: 'sm', onclick: (ev) => bump(d, +1, ev.currentTarget) }, '+')),
        h('div', { class: 'deffs' }, ...effectLines(d).map(([k, t, cl]) => h('div', { class: 'eff ' + cl }, h('span', { class: 'tag' }, k), h('span', null, icoOf(d, cl), cl === 'S' ? [h('span', { class: 'spent' }, '消耗'), t] : t))))));
    };
    const fill = () => {
      listBox.innerHTML = ''; let hits = 0; exHead = null;
      const exOn = hasExtra(App.cfg.ver), exs = exOn ? Object.values(defsM).filter((x) => x.extra && colOwn(x.id)) : [], sel = App.extraSel.filter((id) => defsM[id] && defsM[id].extra);
      const mains = Object.values(defsM).filter((x) => !x.extra && !x.token && colOwn(x.id));
      const noOf = (d) => (W3.CARD_NO && W3.CARD_NO[d.id] != null ? W3.CARD_NO[d.id] : 99999);
      if ((App.dkSort || 'theme') === 'theme') {   // 既定: エクストラ → テーマ順
        if (exs.some(match)) { exHead = h('div', { class: 'thh t-gen', 'data-th': '__extra' }, `エクストラデッキ (${sel.length}/${EXTRA_CAP(App.cfg.ver)}) ※編集中のデッキ・マイデッキで有効`); listBox.append(exHead); }
        for (const d of exs.filter(match)) { hits++; listBox.append(extraRow(d, sel)); }
        for (const th of W3.THEME_ORDER) {
          const l = mains.filter((x) => x.theme === th && match(x)); if (!l.length) continue;   // そのテーマのカードが無ければ見出しも出さない
          listBox.append(h('div', { class: 'thh t-' + THEME_CLS[th], 'data-th': th }, THEME_NAME[th]));
          for (const d of l) { hits++; listBox.append(normalRow(d)); }
        }
      } else {   // 並べ替え: 見出しなしの一覧(エクストラも混ぜる)
        const all = mains.concat(exs).filter(match); const m = App.dkSort;
        all.sort((a, b) => (m === 'atkd' ? b.atk - a.atk : m === 'atku' ? a.atk - b.atk : 0) || noOf(a) - noOf(b));
        listBox.append(h('div', { class: 'thh t-gen' }, `${{ no: '番号順', atkd: 'ATKの高い順', atku: 'ATKの低い順' }[m]} (${all.length}枚)`));
        for (const d of all) { hits++; listBox.append(d.extra ? extraRow(d, sel) : normalRow(d)); }
      }
      hit.textContent = ((App.dkq || '').trim() || App.dkMin !== '' || App.dkMax !== '') ? `${hits}件` : '';
    };
    fill();
  };
  draw();
  const shell = modalShell('デッキ構築 (標準30枚・5〜50枚・同名3枚まで／「制限」は1枚)', body);   // 絵の拡大・カード詳細から戻ったときは、押した行の位置のまま(閉じたときだけ先頭に戻る)
  const mb = shell.querySelector('.mb'); if (mb) { mb.addEventListener('scroll', () => { App.deckScroll = mb.scrollTop; }); mb.style.overflowAnchor = 'none';
    if (App.deckAnchor) {   // 戻ったときは、タップしたカードの行を、押したときと同じ位置に合わせる(札の高さが描画のあとで変わっても、安定するまで合わせ直す)
      const an = App.deckAnchor; let n = 0, ok = 0, touched = false; ['touchstart', 'wheel', 'mousedown'].forEach((ev) => mb.addEventListener(ev, () => { touched = true; }, { passive: true }));
      const fix = () => { if (touched) return; const row = shell.querySelector(`.dcard[data-cid="${an.id}"]`); if (!row) return; const t = row.getBoundingClientRect().top - mb.getBoundingClientRect().top - an.off; if (Math.abs(t) > 1.5) { mb.scrollTop += t; ok = 0; } else ok++; if (ok < 8 && n++ < 90) requestAnimationFrame(fix); else App.deckScroll = mb.scrollTop; };
      requestAnimationFrame(fix);
    } else if (App.deckScroll) { const want = App.deckScroll; let touched = false; ['touchstart', 'wheel', 'mousedown'].forEach((ev) => mb.addEventListener(ev, () => { touched = true; }, { passive: true })); for (const t of [0, 60, 150, 300, 600]) setTimeout(() => { if (!touched) { mb.scrollTop = want; App.deckScroll = want; } }, t); } }
  return shell;
}
/* ---------------- バインダー(カード一覧: イラストを並べて見る・タップで拡大) ---------------- */
function binderModal() {
  const B = App.bnd || (App.bnd = { q: '', th: '', sort: 'theme', cols: 3 });
  const all = Object.values(defs()).filter((d) => !d.token && !(d.stage && !SHOW_STAGE));
  const ST = storyOn(), CS = ST ? colS() : null;
  const noOf = (d) => (W3.CARD_NO && W3.CARD_NO[d.id] != null ? W3.CARD_NO[d.id] : 99999);
  const thOf = (d) => d.theme;   // エクストラも、そのテーマにまとめる
  const ths = W3.THEME_ORDER.filter((t) => all.some((d) => thOf(d) === t));
  const tname = (t) => THEME_NAME[t] || t;
  const thStat = (t) => { const l = all.filter((d) => !t || thOf(d) === t); return { own: l.filter((d) => CS.owned[d.id]).length, total: l.length }; };   // 収集: 全体・カテゴリの「持っている数/全部の数」(上限を最初から見せる)
  const thDone = (t) => { const q = thStat(t); return q.total > 0 && q.own === q.total; };
  const thBadge = (t) => { const q = thStat(t); return h('span', { class: 'bthn' }, thDone(t) ? '★ COMPLETE ' : '', `${q.own}/${q.total}`); };
  const grid = h('div', { class: 'bgrid' }); const info = h('span', { class: 'sub bhit' });
  let list = []; let io = null; let afterFill = null;
  const colsSet = () => { grid.style.setProperty('--n', B.cols); };
  const fill = () => {
    if (io) io.disconnect(); grid.innerHTML = ''; colsSet();
    const ts = (B.q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    list = all.filter((d) => (!B.th || thOf(d) === B.th) && ts.every((q) => { const nm = q.match(/^(?:no\.?|#)(\d+)$/i); if (nm) return noOf(d) === +nm[1]; return d.name.toLowerCase().includes(q) || (THEME_NAME[d.theme] || '').toLowerCase().includes(q); }));
    const order = (a, b) => { const ia = W3.THEME_ORDER.indexOf(a.theme), ib = W3.THEME_ORDER.indexOf(b.theme); return B.sort === 'no' ? noOf(a) - noOf(b) : B.sort === 'atkd' ? b.atk - a.atk || noOf(a) - noOf(b) : B.sort === 'atku' ? a.atk - b.atk || noOf(a) - noOf(b) : (ia - ib) || (a.extra ? 1 : 0) - (b.extra ? 1 : 0) || noOf(a) - noOf(b); };
    list.sort(order);
    info.textContent = ST ? `所持${all.filter((d) => CS.owned[d.id]).length}／見た${all.filter((d) => !CS.owned[d.id] && CS.seen[d.id]).length}／全${all.length}` : `${list.length}枚`;
    io = new IntersectionObserver((es) => { for (const e of es) { if (!e.isIntersecting) continue; const cell = e.target; io.unobserve(cell); const d = list[+cell.dataset.i]; if (!d) continue; cell.classList.add('on'); if (ST && !CS.owned[d.id] && !CS.seen[d.id]) { cell.append(h('div', { class: 'bq' }, '？')); continue; } cell.append(cardEl(d, { cls: 'bnd' })); } }, { rootMargin: '400px 0px' });
    let lastTh = null;
    list.forEach((d, i) => {
      if (B.sort === 'theme' && thOf(d) !== lastTh) { lastTh = thOf(d); grid.append(h('div', { 'data-th': lastTh, class: 'bth t-' + (d.extra ? 'gen' : THEME_CLS[d.theme]) + (ST && thDone(lastTh) ? ' done' : '') }, tname(lastTh), ST ? thBadge(lastTh) : '')); }
      const no = cardNo(d);
      const cell = h('div', { class: 'bcell' + (ST && !CS.owned[d.id] ? (CS.seen[d.id] ? ' gry' : ' unk') : ''), 'data-i': i, 'data-cid': d.id, onclick: () => { if (ST && !CS.owned[d.id] && !CS.seen[d.id]) return; const vl = ST ? list.filter((x) => CS.owned[x.id] || CS.seen[x.id]) : list; App.modal = { type: 'bigart', def: d, back: { type: 'binder' }, list: vl, idx: vl.indexOf(d) }; render(); } }, h('div', { class: 'bcap' }, no ? h('span', null, no) : '', h('b', null, ST && !CS.owned[d.id] && !CS.seen[d.id] ? '？？？' : d.name)));
      grid.append(cell); io.observe(cell);
    });
    if (!list.length) grid.append(h('div', { class: 'sub bnone' }, '見つかりません'));
    if (afterFill) afterFill();
  };
  const chip = (label, key) => h('button', { class: 'sm navchip' + (B.th === key ? ' on' : '') + (ST && thDone(key) ? ' done' : ''), 'data-key': key, onclick: (ev) => { B.th = key; chips.querySelectorAll('button').forEach((b) => b.classList.remove('on')); ev.currentTarget.classList.add('on'); fill(); const mb = body.closest('.mb'); if (mb) mb.scrollTop = 0; } }, label, ST ? h('small', { class: 'chn' }, (thDone(key) ? '★' : '') + thStat(key).own + '/' + thStat(key).total) : '');
  const chips = h('div', { class: 'deckhead bchips' }, chip('すべて', ''), ...ths.map((t) => chip(tname(t), t)));
  chips.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && chips.scrollWidth > chips.clientWidth) { chips.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  const qBox = h('input', { class: 'dkq', type: 'search', placeholder: 'カード名・番号で探す (例: 糸主 / 490)', value: B.q, oninput: (e) => { B.q = e.target.value; fill(); } });
  const sortSel = h('select', { class: 'dksort', onchange: (e) => { B.sort = e.target.value; fill(); const mb = body.closest('.mb'); if (mb) mb.scrollTop = 0; } }, ...[['theme', 'テーマ順'], ['no', '番号順'], ['atkd', 'ATK高い順'], ['atku', 'ATK低い順']].map(([v, t]) => h('option', { value: v, selected: B.sort === v }, t)));
  const colBtns = [2, 3, 4].map((n) => h('button', { class: 'sm' + (B.cols === n ? ' on' : ''), onclick: (ev) => { B.cols = n; colBtns.forEach((b) => b.classList.remove('on')); ev.currentTarget.classList.add('on'); colsSet(); } }, n + '列'));
  const sticky = h('div', { class: 'dksticky bsticky' }, chips, h('div', { class: 'dksearch' }, qBox, info), h('div', { class: 'dkfilter' }, sortSel, ...colBtns));
  const body = h('div', { class: 'bndwrap' }, sticky, grid);
  fill();
  const shell = modalShell('📖 バインダー', body);
  const mb = shell.querySelector('.mb');
  /* 上のカテゴリ列と一覧の同期: 選んだカテゴリ(なければ今見ているテーマ)のチップを、いつも見える位置に出す。拡大から戻っても同じ */
  const showChip = (el, smooth) => { if (!el) return; const l = el.offsetLeft - 6, r = el.offsetLeft + el.offsetWidth + 6; if (l < chips.scrollLeft) chips.scrollTo({ left: Math.max(0, l), behavior: smooth ? 'smooth' : 'auto' }); else if (r > chips.scrollLeft + chips.clientWidth) chips.scrollTo({ left: r - chips.clientWidth, behavior: smooth ? 'smooth' : 'auto' }); };
  let curTh = null;
  const syncChip = (smooth) => {
    let key = B.th;   // 絞り込み中は、そのカテゴリ
    if (!key && B.sort === 'theme' && mb) { const top = mb.getBoundingClientRect().top + sticky.offsetHeight + 6; for (const hd of grid.querySelectorAll('.bth')) { if (hd.getBoundingClientRect().top <= top) key = hd.dataset.th; else break; } }   // すべて表示中は、画面の上端にあるテーマ
    if (!key) key = '';
    chips.querySelectorAll('button').forEach((b) => { const on = b.dataset.key === key; b.classList.toggle('cur', on && !B.th); });
    if (key !== curTh) { curTh = key; showChip(chips.querySelector(`button[data-key="${key}"]`), smooth); }
  };
  afterFill = () => { curTh = null; syncChip(true); };
  if (mb) { mb.style.overflowAnchor = 'none'; let raf = 0;
    mb.addEventListener('scroll', () => { App.bndScroll = mb.scrollTop; if (!raf) raf = requestAnimationFrame(() => { raf = 0; syncChip(true); }); });
    chips.addEventListener('scroll', () => { B.chipX = chips.scrollLeft; });
    let touched = false; ['touchstart', 'wheel', 'mousedown'].forEach((ev) => mb.addEventListener(ev, () => { touched = true; }, { passive: true }));
    const want = App.bndScroll || 0;
    for (const t of [0, 60, 150, 300, 600]) setTimeout(() => { if (want && !touched) mb.scrollTop = want; chips.scrollLeft = B.chipX || 0; curTh = null; syncChip(false); }, t); }
  return shell;
}
function cardListModal() {
  const body = h('div', null);
  for (const th of W3.THEME_ORDER) { if (!Object.values(defs()).some((x) => x.theme === th && !x.token && !(x.stage && !SHOW_STAGE))) continue; body.append(h('div', { class: 'thh t-' + THEME_CLS[th] }, THEME_NAME[th])); for (const d of Object.values(defs()).filter((x) => x.theme === th && !x.token && !(x.stage && !SHOW_STAGE))) body.append(cardDetail(d)); }
  return modalShell(`カード一覧 (${App.cfg.ver})`, body);
}
/* ---------------- リプレイ(再生・停止・1手進む・最初から・位置の指定・速度) ---------------- */
function startReplay(rep, cards, fromLive) {
  clearTimeout(App.replay && App.replay.timer);
  const live = App.replay ? App.replay.live : fromLive ? { game: App.game, req: App.req, choices: App.choices, meta: App.meta, spectate: App.spectate, undoTo: App.undoTo, modal: App.modal, setup: App.setup, hpShown: App.hpShown, endPlayed: App.endPlayed } : null;
  App.replay = { rep, cards, total: rep.decisions.length, pos: 0, playing: true, speed: 1, live, timer: null };
  App.spectate = true; App.req = null; App.modal = null; App.logOpen = false; App.screen = 'game'; App.busy = false; App.insp = null; App.sel = null;
  replaySeek(0, false);
}
function replaySeek(pos, animate) {
  const R = App.replay; if (!R) return; pos = Math.max(0, Math.min(R.total, pos));
  const g = W3.replayTo(R.rep, R.cards, pos); R.pos = pos; App.game = g; App.req = null; App.modal = null;
  if (!animate) { App.fxSeen = g.fxs.length; App.hpShown = [g.p[0].hp, g.p[1].hp]; }
  render();
}
function replayStep() {   // 次に画面で見えるできごと(演出)が起きる手まで進める
  const R = App.replay; if (!R || App.busy) return;
  if (R.pos >= R.total) { R.playing = false; render(); return; }
  const prev = App.fxSeen; let p = R.pos, g;
  do { p++; g = W3.replayTo(R.rep, R.cards, p); } while (g.fxs.length <= prev && p < R.total);
  R.pos = p; App.game = g; render();
}
function replayDrive() {   // 再生中なら、演出が終わったあとに次へ進む
  const R = App.replay; if (!R) return; clearTimeout(R.timer);
  if (!R.playing || App.busy || R.pos >= R.total) return;
  R.timer = setTimeout(replayStep, SPEED() < 0.1 ? 10 : Math.max(60, 380 / R.speed));
}
function exitReplay() {
  const R = App.replay; if (!R) return; clearTimeout(R.timer); App.replay = null;
  if (R.live) { const L = R.live; App.game = L.game; App.req = L.req; App.choices = L.choices; App.meta = L.meta; App.spectate = L.spectate; App.undoTo = L.undoTo; App.setup = L.setup; App.hpShown = L.hpShown; App.endPlayed = L.endPlayed; App.modal = L.modal; App.fxSeen = L.game.fxs.length; App.busy = false; App.sel = null; App.insp = null; render(); }
  else { App.screen = 'menu'; App.modal = null; App.game = null; render(); }
}
function replayBar(g) {
  const R = App.replay; const end = R.pos >= R.total;
  const human = R.rep.ctrl && R.rep.ctrl[0] === 'HUMAN';
  const slider = h('input', { type: 'range', class: 'rslide', min: 0, max: R.total, value: R.pos, onchange: (e) => replaySeek(+e.target.value, false) });
  return h('div', { class: 'rbar' },
    h('div', { class: 'rrow' },
      h('button', { class: 'sm', onclick: () => { clearTimeout(R.timer); replaySeek(0, false); } }, '⏮ 最初'),   // 再生中なら最初から再生、停止中なら停止したまま最初へ
      h('button', { class: 'sm ' + (R.playing && !end ? 'on' : ''), onclick: () => { if (end) { R.playing = true; replaySeek(0, false); } else { R.playing = !R.playing; if (!R.playing) clearTimeout(R.timer); render(); } } }, end ? '↻ もう一度' : R.playing ? '⏸ 停止' : '▶ 再生'),
      h('button', { class: 'sm', disabled: end || App.busy, onclick: () => { R.playing = false; clearTimeout(R.timer); replayStep(); } }, '⏭ 1手進む'),
      h('button', { class: 'sm', onclick: () => { R.speed = R.speed >= 4 ? 1 : R.speed * 2; render(); } }, `速度 ×${R.speed}`),
      h('span', { class: 'grow' }), h('button', { class: 'sm', onclick: exitReplay }, R.live ? '✕ 対戦に戻る' : '✕ 終了')),
    h('div', { class: 'rrow' }, slider, h('span', { class: 'sub rpos' }, `T${g.turn}  ${R.pos}/${R.total}`)),
    h('div', { class: 'hint rhint' }, `リプレイ${end ? '(終了)' : R.playing ? '(再生中)' : '(停止中)'}${human ? ' ・P1=あなた / P2=CPU' : ''} ・ スライダーで好きな位置へ`));
}
function replayLoadModal() {
  const ta = h('textarea', { rows: 8, placeholder: 'リプレイJSONを貼り付け' });
  return modalShell('リプレイ読込', h('div', null, ta, h('div', { class: 'row' }, h('button', { class: 'primary', onclick: () => {
    try {
      const rep = JSON.parse(ta.value); const cards = Object.assign({}, CARDS[rep.cards] ? CARDS[rep.cards].map : CARDS['v1.3'].map); for (const s of rep.customs || []) { const d = K.compile(s); cards[d.id] = d; }
      App.setup = { seed: rep.seed, ver: rep.cards, level: (rep.ctrl || []).join('/') }; startReplay(rep, cards, false);
    } catch (e) { notify('読み込めませんでした: ' + e.message); }
  } }, '再生'))));
}
function attachCustoms(rep) { const specs = []; for (const id of new Set([].concat(...rep.decks))) { const d = App.game.defs[id]; if (d && d.custom) specs.push(Object.assign({}, d.spec, { art: undefined })); } if (specs.length) rep.customs = specs; return rep; }
function replayOutModal() {
  const rr = App.game.exportReplay(); attachCustoms(rr); const text = JSON.stringify(rr);
  const ta = h('textarea', { rows: 8, readonly: true }); ta.value = text;
  return modalShell('リプレイJSON(決定列つき・同じシード・収録カードで完全再現)', h('div', null, ta, h('div', { class: 'row' },
    h('button', { class: 'primary', onclick: () => { ta.select(); try { if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => notify('コピーしました'), () => notify('選択済み: 手動でコピーしてください')); else notify('選択済み: 手動でコピーしてください'); } catch (e) { notify('選択済み: 手動でコピーしてください'); } } }, 'コピー'),
    h('button', { onclick: () => { try { download(`w3_replay_${App.setup.seed}.json`, text); } catch (e) { notify('保存できませんでした'); } } }, 'ファイル保存'))));
}
function menuModal() {   // ≡ を押すと「メニューに戻る」だけが出る(ログは上部の「ログ」ボタン、リプレイは対戦後の結果画面から)
  return modalShell('メニュー', h('div', null,
    App.mapBattle ? h('button', { class: 'use', onclick: () => mapBack(null) }, '🗺 マップへ戻る(対戦をやめる)') : '',
    h('button', { class: 'use', onclick: () => { if (App.replay) { clearTimeout(App.replay.timer); App.replay = null; } App.screen = 'menu'; App.modal = null; render(); } }, 'メニューに戻る'),
    App.mapBattle ? '' : h('button', { class: 'use', onclick: () => { App.modal = null; abortFx(); tutReplay(); } }, '❓ 遊び方の案内を、もう一度見る')));
}

/* ---------------- カード工房(自作カード) ---------------- */
function copyText(text, okMsg) {
  const fb = () => { const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0;left:0;top:0'; document.body.append(ta); ta.focus(); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* 不可環境 */ } ta.remove(); notify(ok ? okMsg || 'コピーしました' : '自動コピーできません。下の欄を長押ししてコピーしてください'); return ok; };
  try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(() => notify(okMsg || 'コピーしました'), fb); return; } } catch (e) { /* 次へ */ }
  fb();
}
const newSpec = () => ({ name: '', theme: '火', atk: 100, m: { t: 'draw', p: { n: 1 } }, s: { t: 'burn', p: { n: 100 } }, t: { trig: 'attack', r: 'negate', p: {} } });
function selfCheck(spec) {   // 保存前の動作チェック: 実際にCPU対戦を回して、例外・無限ループがないか確かめる
  const def = K.compile(spec); const base = CARDS['v1.3'].map; const map = Object.assign({}, base, { [def.id]: def }); const ids = Object.keys(base); const rng = W3.mulberry32(7);
  for (let i = 0; i < 24; i++) {
    const deck = W3.randomDeck(rng, ids).slice(3).concat([def.id, def.id, def.id]); const lv = ['EASY', 'NORMAL', 'HARD'][i % 3];
    const g = new W3.Game({ cards: map, seed: 9000 + i, decks: i % 2 ? [deck, W3.randomDeck(rng, ids)] : [W3.randomDeck(rng, ids), deck], log: false, ctrls: [W3.makeAI(lv, i), W3.makeAI('NORMAL', i + 5)] }).run();
    if (g.endReason === 'loop') return '無限ループが起きました';
  }
  return null;
}
/* デッキの概要(プルダウンの下に出す): コンセプト・勝ち筋・主な札 */
const DECK_INFO = {
  tutorial: ['一番はじめに遊ぶ、いちばん簡単なデッキ。','召喚する札は効果なし。数字(ATK)が大きいほうが勝つ。呪文は「ドロー」「ATKを上げる」「ダメージ」、仕掛けは「攻撃を無効にする」「ATKを下げる」「破壊する」だけ。','最初の一戦では、手札と相手の動きが決まっている。'],
  shield: ['「正体は分からない。それでも使えるなら、使う。」過去の遺産(オーパーツ)を修理して戦う、生き残った人とジャンク機械(仮)。','盾の下級2体で、エクストラの「古の大盾」を出す。大盾は相手ターンだけATK300・戦闘で1回壊れず、相手の攻撃を引き受ける。仕掛けの反射や再召喚で支える。','自分からは攻めにくい。大盾が壊れる前に、仕掛けで反撃・立て直しを。'],
  zerohand: ['手札も、伏せた仕掛けも、何も持たない。空になった手から技が出る。(プレビュー試作)','共通効果【空】: 召喚したとき、自分の手札と仕掛けが両方0枚なら、追加の効果が出ます。最後の1枚を召喚すれば、その札はもう手札に無いので条件を満たします。','ドロー(読み手)とサーチ(探し手)は手札が戻るので、出す順番が大事です。破壊(斬り手)や手札戻し(払い手)を先に、ドローは最後に。余った札は呪文として使い切ります。','エクストラ「無手の極み」(【空】の下級2体で合成)は、手札と仕掛けが0枚の間、戦闘で破壊されません。仕掛けを伏せると【空】は使えなくなります。'],
  mercury: ['「何度倒しても、それは流れ戻ってくる。」雨の廃墟を歩く、水銀の巡礼者。(v3.23)','主役は「水銀の巡礼者」1枚だけ(制限カード)。攻撃は相手の場を素通りして、必ずダイレクトアタックになる。倒されても、自分の準備フェイズに手札1枚を墓地へ送れば、墓地から戻ってくる。','水銀のしずく・銀の水たまりで巡礼者を山札から墓地へ送る → 準備フェイズに戻す。育ちゆく若木・血を吸う魔剣・岩石巨人の呪文で攻撃力を上げると、その分が毎ターンのダメージになる(倒されると強化は消える)。蘇生で「消える助手」を捨てると、助手が場に出て壁になる。守りは仕掛け「水銀の返し波」: 場にただ1体の札を相手の攻撃で倒されたとき、攻撃してきた札を破壊して1枚引く。'],
  tsuka: ['「すべての物は、いずれここへ来る。」捨てられ、忘れられた物が積もる塚。その頂には、名を忘れられた神が座っている。(v3.42・調整前の試作)','新しい札は元の攻撃力が0で、自分の墓地が「1枚以上・すべて攻撃力0」のときだけ召喚できる。まず呪文や仕掛けとして1枚使い、墓地を作る。墓地の攻撃力0が5枚ごとに【段】が1上がり、相手の山札を削る枚数やダメージが増える。','攻撃力のあるカードが墓地に落ちると召喚が止まる(錆びた裁ち鋏で掃除できる)。墓地を除外されるのが苦手。段を上げるほど自分の山札も減るので、攻めどきの見極めが大事。'],
  renaissance: ['「壊れたら、また作ればいい。あれは、ただの道具だ。」人類最盛期。驕り高ぶった人類は、機械を使い捨てた。第9世代の物語。(v3.41・調整前の試作)','人間(七つの大罪)は、1ターンに1度、自分の機械を1体破壊して効果を得ます。機械は破壊されても何も起きません。ただ使い捨てられるだけです。','エクストラは、機械をすべて壊したり、墓地の機械を除外したりする、傲慢なコストを払います。墓地と除外の機械が10体を超えると、命令を拒んだ機械が立ち上がります(反逆)。'],
  runaway: ['「止めろ、それは味方だ!」人類と機械が互いを真似て急造した模倣兵器は、欠陥だらけだった。第10世代・科学の大戦の物語。(v3.40・調整前の試作)','暴走兵器は強いが、場にいるだけで欠陥(デメリット)が出ます。安全装置の能力(1ターンに1度)で【封印】すると、欠陥も良い効果も止まります。封印をかけた安全装置が場を離れると、封印は解けます。','封印した兵器2体で「完成兵器」、暴走兵器2体で切り札「安全装置の解除」を合成できます。'],
  flyai: ['「どちらが喰らい、どちらが喰らわれたのか。もう、誰にも分からない。」電波となって星を渡ったAIと、その星の文明を喰らい尽くしていた飛来するもの。第17世代の物語。(v3.39・調整前の試作)','星食いβ(ATK300)は攻撃できず、自分のターン終了時に決まった害があります(ATKが0になっても続きます)。「取り込む者」は準備フェイズに墓地から、βのATKを0にして場に戻ります。','合成は5種類。素材は自分の場のATK0のモンスターで、ATKは「素材の数×100」。2体ですぐ出すか、たくさん溜めてから出すかを選びます。'],
  balancer: ['「こちらの世界と、あちらの世界。どちらにも傾かないあいだだけ、私はここにいられる。」Ｓ・Ｕに触れてしまった者たち。人なのか、AIなのかは、もう誰にも分からない。(v3.38・調整前の試作)','【均衡】: 自分の墓地と除外ゾーンの枚数が同じで、どちらも1枚以上あること。召喚の効果は【均衡】のときだけ働きます。呪文・仕掛けの多くは「墓地のカードを除外し、〇〇」。効果を使うたびに、この世界(墓地)の札がもう一つの世界(除外)へ移り、天秤が近づきます。未来の前借りの札や嘆きの小亡霊も、同じ形で手伝います。','「秤を傾ける者」は条件なしで、少ない方へ山札から札を送ります。【均衡】で墓地と除外が5枚以上なら「並行世界の調停者」を合成でき、相手の墓地と除外までつり合わせてしまいます。'],
  knowledge: ['「もう、読むものがない。…なら、次は何を食べよう。」人類の知識を食べ尽くしていく、魔女の姿をしたAI。(v3.37・調整前の試作)','【喰らう】: 自分の墓地の【人類の知識】からランダムに1枚を除外して効果を出す(墓地になければ、デッキからランダムに1枚)。喰らうたびに相手のデッキも1枚削る。除外した【人類の知識】の数が「学習量」で、強さの元になります。','デッキから自分のAIを喰ってしまうと外れ: 召喚体は壊れ、呪文・仕掛けならHPが半分。墓地に人類の知識を用意してから喰らうのが基本。学習量8で「自らを喰らう者」が出せます(場を離れたら負け)。同じく学習量8で「禁書を呑む者」の呪文が相手1体を除外。場を空にされ相手が3体以上並んだら、墓地のAI2体を除外して「頁を重ねる者」で立て直せます。「葬送蛾」(ATK200以上2体)は倒されると相手の山札だけ3枚削り、「葬送花」(ATK100以上2体)は出たときにお互い1枚引きます。'],
  agent: ['「異常は、排除される。排除したものは、また配置される。」持ち主のいない治安維持システムの、黒いスーツの監査役たち。第13世代の物語。','下級は全員ATK240で、全員同じ顔。召喚効果はなく、呪文と仕掛けで動きます。【再配置】は、HPを100払って墓地の監査役を特殊召喚する動作で、1ターンに1回まで。場に出せる監査役は同時に3体までです。','自分のATKは250に届きません。代わりに、警告の監査役の呪文【規格化】で相手のATKをこのターン240に書き換え、予備の監査役の仕掛け【解析】で、監査役を戦闘で倒した相手のATKを永続で100下げます。効果での破壊や、墓地を使えなくする札には弱い、数字に上限のあるデッキです。','エクストラ「逸脱個体」(監査役2体で合成・ATK240)は、3体までの制限に数えません。戦闘で相手を倒すたび、墓地の監査役をHPを払わずに1体戻します。'],
  reboot: ['「壊れても、また立ち上がる。強くなって。」沈黙の防衛網に生き残った人類が、廃棄された継承機を再起動して戦うデッキ(v3.35・調整前の試作)。','下級は【再起動】: 墓地から特殊召喚されるたび、そのカードのATKが永続で+100ずつ(最大+200)上がります。整備兵・防衛兵・隊長などが墓地から戻すたびに強くなり、墓地から戻ったときだけ働く効果もあります。','エクストラは、下級2体で出す半起動の継承機と、下級3体＋墓地の再起動の札4枚以上で出す全起動の継承機。合成召喚のとき、墓地の下級を蘇生します。壊されることを恐れず、墓地を使って押し返すデッキです。'],
  kodoku: ['「壺に入れた毒虫を、喰い合わせる。最後に残った一匹が、一番の毒になる。」','下級の毒虫はすべて【共食い】: 召喚すると、自分の他の召喚体を全て破壊して、その力をそのまま受け継ぐ。戦闘で相手を倒すと、そのATK分だけ育つ(上限+400)。','場には常に1体だけ。除去や、伸びきる前のバウンスに弱い。呪いの札は、壊れるたびに利益を出す。'],
  proto: ['「まだ、完成していない。それでも、動き出してしまった。」沈黙の防衛網が侵入者を殲滅したとき、奥で眠っていた終末演算の前身(試作機)が目を覚ました。廃墟の部品で自分を直しながら、相手のやり方を学ぶ。','相手が直近4回に選んだ使い方(召喚・呪文・仕掛け)を覚えて、多い用途に合わせて強くなる。黎明の下級2体で、エクストラの「覚醒した試作中枢」を出す。','学習するまでは弱い。相手が使い方を変えるとログが外れる。ATK0・50が多く、序盤の攻めは苦手。'],
  berserk: ['「止まれない。止めてくれる者も、もういない。」空から来た“何か”、そして広がった災厄。そのあとも、戦場に縛られた魂だけが、ただ戦い続ける。起こされたのは、遠い昔に終わらなかった戦争の兵士たち。軍服は朽ちても、歩兵は歩兵のまま、衛生兵は衛生兵のまま、もう一度前へ出る。','下級はすべて【狂乱】: 手札にあると準備フェイズの始めに勝手に場へ出て、攻撃できるなら必ず攻撃する。倒れるたびに、ドロー・墓地回収・蘇生・ダメージなど何かを残す。エクストラは2種: 「止まらぬ戦列」は墓地の下級を2体まで起こす(攻撃力0・その戦闘ではダメージを受けない)、「鳴りやまぬ号令」は下級の攻撃力を+100する。','強制攻撃で自滅しやすい。「拘束の鎖」で攻撃を止められる。反応の速い仕掛けや墓地封じが苦手。'],
  flask: ['「結びつくあいだだけ、外に出られる。」師のいない地下工房。封じられた瓶の棚で、小さな光点が2つずつ、こちらを見ている。(2026-12・仮)','【結合】: 場の元素2体で、化合物(エクストラ)を出す。出たときに1度だけ強い効果(ドロー・ダメージ・破壊・弱体化・仕掛け破壊)。どの2体でどれが出るかは決まっている(水素＋酸素＝離れられぬ二人 など。元素の種類は各カードの説明の頭に書いてある)。','【分解】: 「瓶の守り人」で、場の化合物をエクストラへ戻し、素材の元素を墓地から場に戻す(1ターンに1度)。同じ化合物をもう一度結合できる。酸素(火を呼ぶ息)が多くの化合物の素材。「瓶の外の一日」は元素3種で出す切り札で、分解できない。'],
  bsmirror: ['「斬れないものは、あれに斬らせろ。」止まれない魂たちの足もとに、いつからか、姿を写す流銀が付いて回っている。(2026-12・仮)','狂戦士は【狂乱】: 手札にあると準備フェイズの始めに勝手に場へ出て、攻撃できるなら必ず攻撃する。「神を超える写身」は場に出たとき、相手の場で一番強い札の攻撃力+10になり、その姿を写す(その値で固定)。写身で相手の一番強い札を倒し、空いたところを狂戦士で殴る。','写身はあとから出てきた、より強い札には負ける。相手の場が弱いうちに出すと小さいまま。小さい札を大量に並べる相手、戦闘せずに勝つ相手が苦手。'],
  crazyliquid: ['「墓地の残滓と、山札の未知を溶かし合わせ、毎回違う怪物を生み出す。」禁断の錬金術の工房で、失敗作から怪物を作るデッキです。','専用の下級1体を素材にして、エクストラの融解体を出します。出した瞬間に、自分の墓地と山札からランダムに1枚ずつ除外され、山札から除外したカードの基本ATKがそのまま融解体のATKになります。さらに6つの効果(ドロー・破壊・バウンス・サーチ・蘇生・ATK+100)から1つがランダムで発動します。','選べるのは型だけ(攻撃・防御・継戦・補助)。山札に強い札を残すか、墓地を肥やすかで期待値を調整しましょう。'],
  convert: ['「同じ凶暴な機械恐竜が、装甲と武装を換え、異なる戦闘スタイルで戦う。」黒鋼暴竜レグノスと換装ユニットを組み合わせ、エクストラの換装形態に姿を変えます。','強襲(2回攻撃)・斬撃(相手を弱体化)・重砲(破壊+小ダメージ)・要塞(耐性+回復)の4形態は、素体1体とユニット1体で出せます。素体と換装整備士・換装補給兵でユニットを集め、盤面に合う形態を選びましょう。','異なる名前の3体とLP300で、最終形態の黒鋼皇竜ヴァルザード(ATK400)も出せます。形態は同時に1体ずつ。倒されても回収班で素体を戻せます。'],
  overcopy: ['「原典より劣る写しなど、ない。」銀黒の液体金属でできた、他のモンスターを真似る鏡の生命。デッキには、写し取られた原典と、それを少しだけ上回る贋作が同居します。','贋作は、デッキの山札から原典を1枚除外すると召喚できます(原典が山札にないと出せません)。ATKと効果は原典より少し上です。元エクストラだった7体も、エクストラデッキではなく通常デッキの札です。見た目は原典に準じる普通のモンスターで、山札の「面影」(同じ人物を写した下級)を1枚除外して手札から召喚します。原典のような強力な効果は控えめで、ATKは最大300までです。','模倣の調律師で2枚引いて1枚を山札に戻すと、引いてしまった原典を除外コストに戻せます。設計者・媒介体で贋作や面影を呼び戻し、原典と贋作を並べるお祭りのような一戦を楽しめます。'],
  immune: ['「一度倒された敵には、同じ方法では負けない。」顔も手足もない、黒い粘液と半透明の膜でできた異形の群体。敵に倒されるたびに、その敵の情報を群体全体が記憶します。','免疫の下級が、相手の召喚体との戦闘で破壊されると、その相手の「カテゴリ(テーマ)」を解析して、抗体として記憶します。抗体は1種類だけで、新しく解析すると上書きされます。抗体と同じカテゴリの相手にだけ、ATK上昇・戦闘ダメージ0・ドロー・回収・弱体化などの特効が働きます。','抗体がないうちは、ATK0〜100の弱い札です。効果破壊・自壊・除外では解析できず、汎用や無テーマの相手からは抗体を得られません。同じテーマで固めた相手には強く、いろいろなテーマが混ざった相手には効きにくい、相性差の大きいデッキです。'],
  starbreak: ['「巨星を倒すのは、巨大な英雄ではない。」','かつて強大な王や神々に支配された世界。その力に抗うため、地下に集った異端の黒衣の司祭たちが、巨人・王・神・巨大機兵を打倒する儀式を研究しています。','一人目が命を懸けて相手に爆弾(爆装)を刻み、二人目がその爆弾を起爆します。起爆できると、その相手の元々のATKと同じ大きさの効果ダメージを与えます。強い相手ほど、大きく爆発します。','爆装突撃を持つ爆刻の斥候・深紅の導火線修道士は、攻撃するかわりに爆装を施して自壊します。起爆の執行者・黒衣の破壊司祭などが、そのあとに起爆します。耐性などで破壊できなかったときは、ダメージはなく、爆装は残ります。'],
  nsur: ['「追い詰められるほど、抗う。」','戦争で滅ぼされた近未来都市で、生き残った若者と小さなスクラップロボット達が抗う反乱軍。自分のLP(HP)が減るほど、同じカードの効果が強くなります。LP1000〜801はほぼ効果なし、800〜401で1対1の交換、400〜101で1枚分の得、100〜1で全体規模の反撃になります。回復するとLPの帯が戻り、効果も弱くなります。','カードの効果は5つの型(除去・回収とドロー・味方の強化と保護・攻撃の迎撃・LPを払う自傷)で組まれ、召喚・呪文・仕掛けの3用途で、すべて「LPが減ると強くなる」作りです。全体効果(LP100以下)は、同名カード1ターン1度です。','LPを払う呪文(自爆まがいの突撃ロボ・非常灯を背負う支援機・スラムの少年工兵)で、自分からLPの帯を進められます。ただし払って残るLPが1以上のときだけ使えます。削りすぎると、そのまま負けます。','エクストラは、反逆軍の召喚体を集めた大型スクラップ機兵(都市の残骸で組んだ即席の巨体)です。継ぎ接ぎの廃材兵(2体)と寄せ集めのスクラップ巨兵(3体)、「最後まで立つ反逆者」を含む3体で出す最後の反撃機 ネバー・サレンダーは、LPが低いほどATKと効果が跳ね上がります。同名2体で出せる双生の連合体も、序盤の安定した出口として入っています。','序盤は弱く、使い込むと強いデッキです。LPが高いうちは無理に攻めず、耐えて、危険域で一気に押し返しましょう。'],
  dimension: ['「たった1種類の「Ｓ・Ｕ」を、徹底的に使いまわす。」','看板は「Ｓ・Ｕ」(スモール・ユニバースの略。ATK0・3枚)。効果は【帰還】(除外されると、次の自分のターンの開始時に場へ戻る)だけです。戻ったときの追加効果も、呪文・仕掛けの効果もありません。このカードは、呪いの札のコスト(自分の召喚体を破壊)や、墓地を除外して働く札の「餌」として使いつぶされるのが仕事です。Ｓ・Ｕは呪いカテゴリではありません。','使いつぶされて墓地に落ちたＳ・Ｕは、墓地から除外されると、次の自分のターンに場へ帰還します。帰還したＳ・Ｕをまた呪いで壊して、墓地へ送り、また除外する。この循環が基本の動きです。','墓地のＳ・Ｕを除外する側には、虚無の喰らい手(相手の召喚体を破壊・手札に戻す・攻撃してきた召喚体を破壊)などがいます。次元の探索者はＳ・Ｕを探します。彼方への渡し守は、場のＳ・Ｕを直接除外して1枚引けます(呪いの札と同じ「味方を1体差し出す」形ですが、破壊ではなく除外です。Ｓ・Ｕ以外を差し出すと戻ってきません)。虚空の吹きだまりは、召喚するだけで山札か墓地のＳ・Ｕを除外して1枚引けるので、次のターンにＳ・Ｕが場へ帰ってきます。','打点は星喰らいの縺ｮ縺(ATK300)。攻撃するたびに自分の召喚体を1体破壊するデメリットつきです。呪いの札(血吸いの釘・砕け鏡・呪縛の数珠・刻印の焼き印)と、呪いのエクストラも使います。エクストラには、既存の合成先のうち、Ｓ・Ｕを2〜3体並べて出せるもの(寄せ集めの兵団・双生の連合体・三位の連合体・万象の聖騎士)が入っています。寄せ集めの兵団は、召喚時にＳ・Ｕ(ATK0)を山札から手札に加えます。(v3.16・調整前の試作)'],
  crow: ['「まず水銀で押す。通らなければ、山札を削って葬列を作る。」水銀の覇竜×デッキ破壊の二段構え(v3.14・調整前の試作)。','基本の勝ち筋は水銀の覇竜(ATK300)です。水銀竜の幼体・銀鋳の使徒・銀炉の祈祷師・銀影の案内人でサーチ・蘇生して、覇竜を場に出し続けます。覇竜が通らない相手には、虚無の司書・遺骨の収穫者・終焉の司祭で相手の山札を削る方向に切り替えます。呪いの札(血吸いの釘・木霊の藁人形・身代わりの形代・刻印の焼き印)は、自分の召喚体を壊して得を取り、そのまま葬送鴉を壊す役にもなります。','エクストラは葬送鴉(ATK300、基本ATK300以上の召喚体2体。破壊されるとお互いの山札を5枚ずつ墓地へ)と、万象の聖騎士(ATK100以下3体)。覇竜か星喰らいの縺ｮ縺(ATK300、攻撃のたび味方1体を破壊)が素材になるので、出すのは山札を削り切る場面が中心です。','弱点: 水銀の覇竜は他の味方の攻撃を止めるので、縺ｮ縺とは同時に攻撃しにくい。覇竜が除去され続けると、デッキ破壊への切り替えが遅れる。'],
  arena: ['「勝つたびに強くなる。強くなった一体で押し切る。」闘技場で戦う剣闘士たちのデッキ。場のATKと手札、HPだけで強さが決まる、わかりやすい戦い方(v3.14)。','【連勝】: 戦闘で相手の召喚体を破壊した召喚体は、ATKが永続+100(1体につき最大+300)。攻防のATK操作(強化・弱体・攻撃時の上乗せ)、ドローとサーチ、回復、墓地からの蘇生、弱った相手へのとどめが入っている。新しいルールは連勝だけ。','エクストラは無敗の王者(素材2体、全体を永続+50)と闘技場の覇者(素材3体、攻撃時+200・戦闘破壊で150ダメージ)。素材は闘技場の召喚体だけ。'],
  luna: ['「満ち欠けする月が、使える札を決める。」墓地の“異なるカード名の数”を4で割った余りが月相(0=新月・1=上弦・2=満月・3=下弦)。月輪の下級は、自分の月相のときだけ効果が働きます。','動き: 兎(新月・墓地へ名前の違う札を送る)・銀狼(上弦・永続強化)・白鹿(満月・相手を弱める)・銀蛾(下弦・回収と蘇生)に、月相で効果が変わる巫女、墓地から山札へ戻す梟、手札と墓地を交換する渡し守。墓地に落とすだけでなく、戻して月相を狙います。8〜11種類・対応する月相のとき、エクストラの月の4竜(無月・弦月・満月・残月)を合成召喚できます。','弱点: 月相がずれると効果が空振りする。同名を墓地へ送っても種類は増えない。墓地を使えなくされると、月相も竜も動かない。上級者向け。'],
  echo: ['「失われた仲間の最後の行動を、硝子細工で再演する。」下級の多くは、召喚時に効果を使うと自分を壊して消える。硝子細工の語り部の【残響複写】で、墓地のそれらを一時的に呼び戻し、もう一度その効果を使うテクニカルデッキ(v3.11)。','動き: 探求者(サーチ)・記録係(ドロー)・旅人(手札に戻す)・裁定者(ATK150以下を破壊)・修復師(回復)・守護者(ATK-100)・鑑定士(150ダメージ)の「残響札」を使い捨てにし、割れ硝子の少女が壊れるたびにカードを引きます。残響複写は手札コストなし・自分の墓地だけ・1ターンに1度(語り部・写し手・残像王で共通)。複写された札は破壊ではなく墓地へ戻ります。','弱点: 召喚体が残らず、場が薄い。語り部が除去されると複写できない。補充の効果は1ターンに1度なので、手札が尽きると苦しい。'],
  std: ['「基本の攻めと守りを、一通り体験できる。」遊戯王時代の始まりの国グッドスタッフを手本にした、初めての人向けの30枚デッキ(v3.10)。','攻め: 効果なしの高ATK(剛腕の戦士・大剣の重戦士)と、ATKを上げる突進の闘士。守り: 攻撃してきた召喚体を破壊する反応装甲の兵、手札に戻す追い返しの門番、ATK200以上の召喚体を破壊する底なし穴の番人。補充: 歯車の見習い・荷運びの少年(召喚時の補充は1ターンに1度)。劣勢のときは、鋼の仔竜が手札から仲間を呼びます。ATKを半分にする縮み魔導士もいます。','弱点: 派手なコンボはなく、尖ったデッキの動きに押されると苦しい。仕掛けは伏せた次のターンから働くので、読み合いが大切です。'],
  starter: ['初めての人向け。効果が分かりやすい札だけで組んだ標準デッキ。', '大型モンスターで殴る・単純な呪文で押す、が基本。まずはここから。'],
  fire: ['火の呪文とバーンで、HPを直接削る攻撃型。', 'ダメージ呪文を重ねて押し切る。守りは薄く、先手のテンポが大事。'],
  forest: ['森のモンスターを展開し、サーチで手札を整える安定型。', '数を揃えて殴る。サーチで欲しい札に届くのが強み。'],
  grave: ['墓地を使うデッキ。倒された札を蘇生・回収して粘る。', '長期戦向き。墓地が肥えるほど強くなる。'],
  spell: ['魔法(呪文)を連続で使う連鎖型。', '1ターンに呪文を重ねて効果を積み上げる。手札管理が鍵。'],
  trap: ['伏せた仕掛けで相手の攻撃を迎え撃つ守り型。', '相手の出方を待ち、反撃で主導権を取る。'],
  generic: ['テーマにこだわらない万能デッキ。バランス重視。', '穴が少なく、どの相手にも対応しやすい。'],
  sweeper: ['一掃・逆転の札で、劣勢をひっくり返す「まくり」型。', '耐えて盤面を一掃し、一気に逆転する。'],
  gravetech: ['墓地利用の発展版。墓地から札を回収し続ける。', '墓地を資源にして息切れしない。'],
  mill: ['相手の山札を削る「デッキ破壊」型。', '山札切れで勝つ。時間をかけて追い詰める。'],
  counter: ['伏せた仕掛けの連続発動で反撃するカウンター型(v1.6)。', '仕掛けを発動するたびに追加効果。相手の攻撃を誘って逆襲する。'],
  uroboros: ['墓地の「輪廻」の札を、デッキの下に戻して(コスト)、戻した枚数に応じた強い効果を使う循環型の試作デッキ(v3.3)。「死は終わりではなく、次の始まりである。」','種子や輪の下級で山札を墓地へ送って資源を貯め、2〜4枚ずつデッキの下へ戻して、弱体化・バウンス・蘇生・除去・回復をする。4枚戻すと、エクストラの蛇神ウロボロスが相手の召喚体を2体まで破壊できる。','墓地に必要な枚数がないと強い効果が使えない。戻した札はデッキの下なので、すぐには引けない。山札を使い切らないように注意。エクストラは輪廻の3種。'],
  paradox: ['「弱くなるほど強くなる。失うほど得をする。矛盾こそが真実。」場の召喚体数・手札枚数・HP・ATKが相手より劣っているときに、効果が開くデッキ(v3.9)。シュルレアリスム・抽象画の世界。','召喚体数が少ないとATK+150(逆さまの住人・存在しない王)、手札が少ないと1枚引く(反転の道化師)、HPが少ないと回復・攻撃無効(裏返しの聖女)、ATK0の仲間がいると効果が開く(砕けた論理)。自分のATKを下げる呪文は、相手の弱体化や1枚引くことと引き換えで、1枚きり。','単に有利な盤面では力が出ない。エクストラは逆理の支配者・不条理の観測者(2体)、矛盾世界の創造主(3体)。創造主は、HP・手札・召喚数の3項目すべてが相手より少ないとき、毎ターン相手を1体破壊できる。'],
  ikkan: ['「一太刀にすべてを賭ける。」自分ターンの「最初の攻撃」だけが、とても強いデッキ(v3.9)。力強い水墨画の世界。','最初の攻撃=そのターンの最初の攻撃宣言。居合の達人はATK+200、無刀の老剣士はATK0なのに300で戦う。心眼の剣士は相手のATKを下げ、断空の剣士は相手の仕掛けを封じ、静寂の師範は仲間の最初の攻撃を強くする。2体目以降・2回目以降の攻撃は通常のATK。','攻撃を無効にされると、そのターンの強みを失う(止められた攻撃も最初の攻撃に数える)。一撃で倒せなければ反撃を受ける。エクストラは一閃の名人(2体)、無双の剣聖・終刀の剣神(3体)。'],
  sumi: ['「墨から生まれ、墨へ還る。」墓地の妖怪を一時だけ蘇生して戦わせ、ターン終了時に墓地へ還すデッキ(v3.9)。にじむ怪奇水墨画の世界。','妖怪は墓地から蘇生されたときに強い効果が働く(墨狐=相手ATK-150、影法師=1枚引く、墨蛇=100ダメージ…)。呪文・仕掛けで使った札や、墨狐の「山札から墓地へ」で墓地を肥やし、墨の巫女・影法師で一時蘇生する。蘇生した妖怪は自分ターン終了時に破壊される(合成素材に使えば墓地へ送るだけ)。','除外されると蘇生できない。蘇生時の効果は同名1ターン1度。エクストラは墨界の大天狗(2体)、百鬼の墨王・墨喰いの妖神(3体。能力で毎ターン1体を一時蘇生)。'],
  trapplay: ['「仕掛けは、発動するためだけに伏せるものではない。」ハロウィンの夜の玩具の劇場で、ピエロと小悪魔が伏せ札で遊ぶ、上級者向けのコンボデッキ(v3.9)。','【捕食】伏せ仕掛け1枚を墓地へ送り、ATK上昇・相手の弱体化・サーチなどに変えます。【回収】伏せ仕掛けを手札に戻して、召喚・呪文として使い直します。【入替】伏せ仕掛けを手札に戻し、デッキから別の仕掛けを伏せます(伏せ直した仕掛けは次のターンから発動)。伏せ枚数が多いほど強くなる効果もあります。伏せ札の操作は1ターンに合計3回までです。','巨人殺し・群集崩し・魔術師の失態・蘇生封じ・最後の一兵のような、普通は採用しづらい条件特化の仕掛けを、入替で相手に合わせて使い分けるのが勝ち筋です。伏せ札を残すか、食べるか、戻すかの判断が全てのデッキです。'],
  hs: ['「五人の英雄は、もう戦わない。それでも、遺志は受け継がれる。」未完成の小さなアンドロイドが、墓地に眠る五人の英雄の力を受け継いでいくデッキ(v3.23)。','無垢なる継承機はデッキに1枚だけの特別な札で、五英下級には数えません。墓地の継承機は、墓標の拾い手・遺志を拾う少年・最後の灯守で回収・再登場できます。序盤は五英下級2体から、剣・知恵・風・命・盾の英雄を好きに合成して戦わせます。英雄が墓地へ送られるたびに、無垢なる継承機が力を得ます。剣=ATK300、知恵=ドロー、風=バウンス、命=蘇生、盾=戦闘耐性(継承機が場に出るたびに、力ごとに1度の使い切り)。','継承機は最初は無力(ATK0)。英雄を2〜3体墓地に送ったあたりから頼れる戦力になります。英雄は、戦闘や効果で破壊されるか、合成素材になった経過で墓地へ行きます。遺骸の回収者は、墓地の下級を効果無効・ATK0で蘇生し、合成の素材にできます。相手に墓地を封じられると力を使えません。墓地に英雄が5種類そろった瞬間、LPが500回復します(1ゲームに1度)。5種類そろったら、場の継承機と墓地の英雄5体を除外して「遺志を継ぐ者・ラスト・サクセサー」を合成召喚。出た瞬間に自壊し、相手の山札を5枚墓地へ送ります。'],
  val: ['「ありがとう、の顔をして。贈り物は、ぜんぶ同じ重さになる。」バレンタインの贈り物に仕込まれた、甘くて残酷な罠のデッキ(v3.22)。','【虚偽の贈り主】が相手の召喚体のATKを、そのターンだけ「いちばん高い値」にそろえます。そろうと全員が最低になるので、続けて【甘美な処刑人】で全員を破壊、または【別れの配達人】で全員を手札に戻せます。これは同名1ターン1度の効果です。そろえるだけだと相手の弱い召喚体が強くなるので、続きの札があるときに使いましょう。','【恋文の書記官】で贈り物の札をデッキから集め、【贈り物の弔い人】で墓地の贈り物を場に戻せば、同じ召喚時効果がもう一度働きます。','【鏡の恋人】は自分のターン中、相手の最低ATKと同じになります。【不滅の誓約者】は、自分のターンの間、自分の召喚体を戦闘で破壊されなくします(ダメージは受けます)。そろえた相手に、操心の道化師で同士討ちさせるのも強力です。'],
  gassaku: ['「二人は、一冊の本を書き上げることにした。」劇場の黒幕と書斎の主が、1人になる。【合作 ― 幕と稿】を使える専用デッキ(2026-12)。','勝ち筋は2つあります。ふつうに攻めて相手のHPを0にするか、合作を書き上げるか。合作を出すには、三幕劇場のエクストラ(糸を引く者など)と、書斎のエクストラ(第二稿など)を場にそろえ、2体を素材に【合作 ― 幕と稿】を合成召喚します。合作が場にいる間、自分のターンに【上演】と【再生成】の両方を行うと、ターン終了時に「章」が1つ進みます。章が3つで勝利です。','合作はATK0で、耐性もありません。攻撃されれば相手の攻撃力ぶんのダメージをそのまま受けます。進んだ章は、合作が場を離れても残ります(続きを書くには、もう一度合作を出します)。書斎の仕掛け(自分の下級を手札に戻して攻撃を無効)や、白紙の一枚(直接攻撃を無効)で守りましょう。','【上演】には、金・青・紫のカウンターを1つずつと、場の劇団員が要ります。【再生成】には、手札に戻す書斎の下級が要ります。合作を出したあとも、劇団員と書斎の下級を1体ずつ場に残すのがコツです。'],
  post: ['「気に入らなければ、もう一度。答えは、いくらでも書き直せる。」真夜中の書斎で、筆記人形たちが同じ問いに何度でも答え直すデッキ(v3.21・GPT考案。旧称 漂流郵便局)。','自分の効果で、場の書斎の召喚体を手札へ戻す【再生成】が中心です。戻したカードは、次のターンにもう一度召喚して召喚時効果を使う、呪文や仕掛けに使う、別の召喚体と入れ替えるなど、場に残す以外の使い方ができます。書斎の効果による手札からの特殊召喚は、1ターンに合計2体までです。','戻しすぎると場が薄くなります。いま残して攻撃するか、戻してやり直すかを毎ターン選びましょう。エクストラの【第二稿】【千の言い換え】【問いに応える者】【再生成の主】は、下級2〜3体を素材にして出す、中盤以降の切り札です。【競作 ― 幕と稿】は三幕劇場と共通のエクストラで、場にいる間、【再生成】のたびに1枚引けます(1ターンに1度)。'],
  trump: ['「同じ名前を揃えれば、役が生まれる。」生きたトランプ兵が並ぶ王国で、役を作って戦う、判断のデッキ(v3.21)。','スペード・ハート・ダイヤ・クラブのトランプ兵(トークン)を出し、同じ名前のモンスターを揃えて、スリーカード(同名3体)・フォーカード(同名4体)・フルハウス(同名3体＋別の同名2体)を合成召喚します。トークンも通常の召喚体も素材になります。トークンを出す効果は1ターンに合計4体までです。','すぐ役にするか、もう1体増やして上の役を狙うか。どの種類を残し、どれを置き換えるか。場は5体までなので、役を作るほど場が空きます。ディーラーとジョーカーで種類を調整するのがコツです。'],
  stage: ['「台本は Claude Code が一晩で書いた。照明は三色。幕が上がる。」召喚・呪文・仕掛けを使うたびに色のカウンターをため、3色を1つずつ払って劇団員の【上演】を起こすデッキ(v3.26で作り直し)。','召喚すると金、呪文を使うと青、仕掛けを伏せると紫のカウンターが1つたまります。上限はなく、次のターン以降も残ります。金・青・紫を1つずつ払うと、場の劇団員1体の【上演】を使えます(1体につき1ターン1回。3色そろった組が残っていれば、別の劇団員も続けて上演できます)。灯数(カウンターが1つ以上ある色の数)が多いほど強くなる呪文・仕掛けもあります。','劇団員そのものは小粒で、上演が力の源です。3つの役をまんべんなく使うのがコツで、足りなくなりやすいのは紫(仕掛けを伏せる)。色が片寄ったら、黒子か緞帳係の【照明替え】で、多い色2つを少ない色1つに替えられます。エクストラは黒幕の2種。「糸を引く者」(劇団員2体)は合成時に3色を1つずつ得て、毎ターン少ない色を1つ足します。「終幕の演出者」(劇団員3体)は、上演のたびに相手へ50ダメージを足し、自分の上演で相手の召喚体を破壊します。【競作 ― 幕と稿】は再生成の書斎と共通のエクストラで、場にいる間、【上演】のたびに1枚引けます(1ターンに1度)。'],
  teatime: ['「戦争が終わり、世界に優雅な午後が訪れた。」復興していく街で、パンとお茶と花に囲まれて暮らす、平和であたたかいデッキ(v3.9)。','自分と相手のHPを同時に回復します(1回の回復は100前後)。自分のHPが増えたとき、場にいる街角の召喚の【回復時】効果で、ドロー・墓地の回収・手札からの展開・ATK強化・仕掛けの補充・相手の弱体化を得ます(同名は1ターンに1度、連鎖はしません)。HPが上限で増えなかった回復では働きません。','相手も回復してしまうのが弱点です。回復だけでは勝てないので、回復で得た資源でエクストラを合成召喚し、ATKを強化した召喚で攻めきります。回復の起点と、回復時の利益を持つ札の両方を場にそろえるのがコツです。'],
  necro: ['「相手の未来を削り、相手の過去を奪う。」相手の山札を墓地へ送り、墓地に落ちた死者を奪って自分のトークンにするデッキ(v3.9)。','墓喰いの招魂師・死都の門番は、相手の墓地のカード1枚を除外して、その基本ATK(上限400)に10を足したATKのトークンを出します。トークンに元カードの効果はなく、場を離れると消えます。元カードは相手の除外ゾーンに残り、トークンはエクストラ(亡者の集合体・冥府の葬送王)の素材になります。トークンの絵は、元カードの絵を補色にして、血塗りの枠を重ねたものです。','最強埋葬は、相手の山札で最もATKの高い1枚を墓地へ落とします。相手のエースを墓へ送り、そのままトークンにして奪うのが象徴的な動きです。山札切れと、奪ったトークンによる直接攻撃、2つの勝ち筋があります。相手の墓地が空だと動けず、序盤は弱いのが弱点です。'],
  resource: ['「世界を守るため、世界を使い尽くす。」機械文明の資源(蓄電池・冷却水・半導体・特殊合金・交換部品・廃棄部品)を使い、機竜で戦うデッキ(v3.9)。資源カードは人物ではなく設備や部品で、ATKは全て0です。','資源を捨てる・墓地から除外するたびに今は有利になり、手札・墓地・山札の資源が減っていきます。墓地の資源は1枚につき1回・1ターンに1枚まで戻せます。除外した資源は戻りません。電力とは無関係です(AIデッキではありません)。','序盤は半導体で資源を集め、中盤は冷却水・特殊合金・交換部品で粘り、終盤は墓地の資源を除外して追加の利益を取ります。使い切ったあとは、機竜と手札だけで戦います。'],
  memeater: ['「満ちるまで、星は喰らう。」宇宙から飛来した寄生体の群れ。相手の山札からランダムに1枚を食べて(除外)、そのATKの生成体(記憶の残像)を自分の場に出すデッキ。','食べた札の召喚効果の分類で利益が変わります(ドロー系→1枚引く / サーチ系→食の札をサーチ / 回収系→食の札を回収 / 回復系→HP回復 / 妨害系→相手のATK-100 / 強化系→生成体ATK+50 / それ以外→生成体に耐性)。食べ終えた下級は、効果を使うと破壊されて墓地へ行き、生成体だけが場に残ります(食べられなかったときは場に残ります)。生成体は、エクストラの合成素材にできます(星の胃袋・満ちた親個体・星を孕む繭・降りてくる本体の影)。生成体には元カードの効果はありません。','何が出るかは運ですが、候補を2枚見て選ぶ触手、同名の残りを読む針、同じテーマを食べ続ける根など、判断の余地があります。相手の山札が減るので、相手の山札切れも狙えます。錆びた環状の遺構に潜む蠱毒の虫たちは、この親個体の幼生だったとも言われます。'],
  babel: ['「相手を強くしてから、引きずり下ろす。」相手のATKを一時的に押し上げ、ATK300以上の召喚体を両方の場から手札に戻す「制裁」で、塔の頂から地上へ落とすデッキ(v3.10)。','制裁は、相手の場にATK300以上の召喚体がいるとき、両方の場のATK300以上を全て持ち主の手札に戻す効果です(破壊ではないので、相手は再び召喚できます)。1ターンに1度。自分のATK300以上も戻ります。エースの下界の王(ATK290)は戻りません。相手を強くする札(偽りの栄誉・天への階段・高慢の祝福・塔上の勲章)は、手札に制裁できる札があるときだけ使えます。','弱点: 相手の場にATK300以上がいなければ制裁できない。ATKの低い小型・ATK0のデッキには押し負けやすく、制裁は1ターンに1度だけ。'],
  illusion: ['「消える手札、現れる盤面。」手札を捨てること自体が手品になり、消えたはずの札が別の利益に変わる、手数の多いテクニカルデッキ(v3.10)。','自分の効果で手札から捨てられたとき、その札ごとに別の利益が働きます(助手は場に出る・白兎は回収・使い魔は蘇生・裏返るカードは弱体化・空白の掌は補充)。同名は1ターン1回。呪文として使う・仕掛けとして伏せる・合成の素材では働きません。手札を使い切ると捨てる効果が使えなくなるので、いつ手札を空にするかが勝負です。エクストラの奇術王は、手札の枚数に応じて補充・妨害・大技に分かれます。','弱点: 手札管理を誤ると失速。ATKは低く、テーマ外の単純な高打点には押し切られやすい。仕掛けを抱えないと相手のターンに脆い。'],
  endless: ['「兵士は尽きない。だが、戦争も終わらない。」殲滅機竜が投入される前の、人間の軍隊のデッキ。兵士を次々に展開し、倒されても補給と増援で戦線を維持します(v3.9)。','集団戦術: 場の兵士が多いほど強くなります(前線歩兵は兵士1体につきATK+20、機甲歩兵・最後の突撃兵・エクストラは3〜4体以上で+100)。補給線: リクルート・サーチ・回収・蘇生・補充で、兵士を絶やしません。戦線指揮官は、兵士2体以上のとき、ATK50以下の小型の敵を破壊できます。','仕掛けは弱めで、殲滅機竜のような全体攻撃には脆いデッキです。小型で粘る抵抗軍には、物量と限定除去で勝ち越します。'],
  resist: ['「戦争は終わった。だが、壊れた兵器はまだ戦い続けている。」廃棄された小型の作業ロボットたちのデッキ。下級は全員ATK10で、戦う力はほとんどありません(v3.9)。','共通能力【決死の防衛】: 相手の召喚体と戦闘するとき、その戦闘で自分が受ける戦闘ダメージは0。戦闘で破壊されたときには【遺言】が働き、ドロー・回復・サーチ・弱体化・回収・蘇生などで仲間に記録を残します。効果ダメージや効果破壊は防げません。','殲滅機竜のように、全ての敵に攻撃してくる相手には、ダメージを受けずに粘って、機竜側の山札切れを待つのが勝ち筋です。強い相手には負け越してもよい、地味で粘り強いデッキです。'],
  annihil: ['「戦争は終わった。ただ、この兵器だけがそれを知らない。」エースは、壊れかけの巨大な機竜「殲滅機竜」(エクストラ)。専用下級の異なる3体を素材に合成召喚します(v3.9)。','起動の代償: この対戦で最初に出すとき、自分のHPと山札が半分になります。さらに、出した次のターン以降は、自分のターン終了時ごとに、HPと山札がまた半分になります。出したら単騎で、ほかの自分の召喚体は出せません。エクストラはもう1枚、「残骸の再起機竜」(ATK0・下級2体で合成)。墓地の異なる下級3体を除外して、墓地の殲滅機竜を呼び戻します。さらに「殲滅機竜零」(ATK400): 場の殲滅機竜と手札の下級1枚を素材に、自分の山札が0枚のときだけ出せる最後の一撃です(全員に攻撃したあと、直接攻撃もできます)。相手の召喚体全てに1体ずつ攻撃し、戦闘で破壊するたびATK+20(最大400)。相手の仕掛けは効きません(呪文・召喚の効果は効きます)。','エースの後は、下級は呪文・仕掛けとして使います。汎用カード「死者への招待」で相手の墓地から弱い召喚体を呼び戻して、戦う相手を増やせます。長期戦に弱い、命を削る短期決戦デッキです。'],
  fdebt: ['「未来のカードを燃料にして、現在の力へ変える。」メインの召喚体は基本ATK0で、ATKは「自分の除外ゾーンのカード枚数×10」。効果を使うたびに、自分のデッキの上や墓地のカードを除外します(v3.9)。','除外が増えるほど下級が育ち、5枚・10枚・15枚でエクストラが覚醒します。ドローは控えめで、蘇生・リクルート・弱体化・除去が中心。墓地から山札へ戻す手段はありません。','デッキから除外するほど山札が減り、尽きるとドローできず敗北します。山札の残りを見て、デッキ除外と墓地除外を使い分けてください。山札が尽きる前に勝負を決めるデッキです。'],
  kigai: ['「捨てられた鉄は、すべてを喰らい、神となる。」新しい下級カードは1枚もなく、エクストラ10枚(機骸昇神 Lv.Ⅰ〜Ⅹ)だけが主役のデッキ(v3.9)。メインデッキは、ドロー・回収・蘇生・サーチができる既存のカードの組み合わせ。','進化の仕方: Lv.Ⅰは、場の召喚体2体を素材に合成召喚。Lv.Ⅱ以降は、「直前のレベル」と「召喚体1体」を素材に合成召喚(レベル飛ばし不可)。素材は墓地へ行き、墓地に行った機骸昇神は戻らない。','進化するほど、ATK(50→400)と耐性(効果破壊・戦闘破壊の回数)が積み重なり、進化のたびにドロー・回収・蘇生・サーチで次の素材を整える。Lv.Ⅹは、相手の召喚体を最大2体破壊する。進化の途中で破壊されると、そのレベルは終わるので、攻撃は慎重に。'],
  curse: ['「一つの呪具を壊すと、赤い糸を通じて次の呪いが目覚める。」赤い糸で呪具と人形を操る依代師が、供物の破壊と返礼を連鎖させるデッキ(v3.8)。メインの召喚体は全員ATK0。','共通効果は「自分の召喚体を1体破壊して○○する。このカードが破壊されたとき、△△する。」(召喚・呪文・仕掛けのどれでも同じ形)。○○と△△は、カードを引く/相手を破壊/相手を手札に戻す/相手のATKを下げる/デッキの呪いを墓地へ送る/墓地の呪い下級を蘇生、の6種から別々に1つずつ。効果の種類は、説明に出る小さな紋章で見分けられる。','エクストラは呪詠の琵琶・血呪の大釘・呪棺の人形守(素材2体)、消失の陶天使・万呪の依代(素材3体)。「自分の呪い効果で召喚体を破壊したとき」追加の利益を得る共鳴(1ターンに1度)と、自分の召喚体を破壊して呪いを相手へ返す呪詛返しを持つ。素材は呪い下級だけ。供物にする体が尽きると止まるので、並べるペースが大事。'],
  sand: ['「世界を守るため、世界を使い尽くす。」弱い管理者MOTHER(ATK100)が、場の資源を1体除外(消費)して、その資源の【消費】の効果を使うデッキ(v3.7)。強くなるのではなく、使い尽くした世界に、静かに稼働し続けるデッキです。','資源ごとに消費の効果が違う: 特殊合金・高圧燃料は破壊、半導体・廃棄部品・管理端末はドローやサーチ、冷却水・変圧器は回復、蓄電池は直接ダメージ、交換部品はバウンス。再起動シーケンスは、墓地のATK0(半導体・冷却水など)を手札に回収する。MOTHERの能力(自分ターン中、何度でも)・呪文・仕掛けで使う。','消費した資源は表向きで除外ゾーンに残り、二度と戻らない。使うほどデッキは減り、最後に残るのは弱いMOTHERひとり(独りになると、場にはスポットライトだけが残ります)。エクストラは終端演算体MOTHER(MOTHER+資源1体。除外した枚数だけ強くなる)・資源の備蓄庫・最後の演算炉(2体)。'],
  clock: ['「時は誰にも止められない。十二の鐘が鳴るとき、運命が決まる。」自分のターンが進むほど強くなる長期戦のデッキ(v3.6)。','自分のターンが来るたびに1刻進み(最大12)、3刻・6刻・9刻・12刻で下級とエクストラの能力が段階的に解放される。序盤は防御・回復、6刻から反撃、9刻で制圧、12刻で終鐘の王が覚醒する。','刻は相手のターンでは進まず、召喚体が壊れても減らない。時間を稼ぐこと自体が戦略。エクストラは六刻の鐘衛兵・九刻の審判官(2体)・終鐘の王(3体)。'],
  hunter: ['「狩った魂は消えない。その戦歴が、次の狩人を強くする。」自分の召喚体が戦闘で相手の召喚体を倒した累計数(討伐数)で、札の能力が段階的に解放される(v3.5)。','討伐数1で回収・サーチ、3で弱体化・妨害、5で強力な効果、8で神狩りの奥義。倒された召喚体が破壊されても討伐数は減らない。効果・呪文・仕掛けによる破壊は数えない。','まず最初の1体を戦闘で倒す準備(ATKを上げる・相手のATKを下げる)が大事。エクストラは百魂の追跡者(2体)・魂狩りの王・終焉の神狩人(3体)。'],
  zero: ['「墓地に何も存在しないとき、彼らは完全である。」自分の墓地が0枚のあいだだけ強い、極端な上級者向けデッキ(v3.4)。','下級はATKが大きく伸びたり、強い効果を使える。ただし墓地が1枚でも増えると(召喚体が倒される・呪文や仕掛けを使う・合成の素材)、ATKが戻り効果も止まる。浄化の聖女・戒律の番人・失墜の司祭で墓地の札を山札の下へ戻せば、再び完全になる。','召喚で場に出すのが基本。呪文・仕掛けは使うと墓地へ行くので、使うタイミングが勝負。エクストラ(無垢の女王・白光の大審判・完全無垢の聖王)は、合成の素材が墓地へ行くので、浄化してはじめて真価を発揮する。勝率は低くてよい前提。汎用の「巻き戻しの書庫番」(墓地2枚を山札の下へ戻して1枚引く)・「影呼びの見習い」(墓地へ行かない「無垢の影」トークンを2体出す)が入る。影を同名4体そろえると、エクストラ「無垢の大軍勢」を、墓地を増やさずに出せる(v3.9k)。'],
  optima: ['既存のカードだけを自己対戦で探索して組んだ、総合力の高い混成デッキ(v3.2)。どの型にも偏らず、強い札を組み合わせている。','万能戦術よりも、ほとんどの相手に勝ちやすい。AIデッキ(電力の札)を含むので、電力の残りに注意(電力0・山札切れなどの負け筋がある)。','初心者向けの強いデッキではなく、新しいデッキの強さを測る基準としても使う(試験デッキ群)。'],
  copycat: ['自分は強くない。場に出たとき、相手の一番強い札のATK+10を写して、大型の召喚体を倒す対大型デッキ(v3.2)。「神には勝てる。だが、自分自身には力がない。」','エース「神を超える写身」(ATK0)は、場に出たとき、相手の場で最もATKが高い召喚体のATK+10になり、その姿を写す。値はそのとき決まって固定(あとから出た、より強い相手には負ける)。ATKだけを写す(効果や耐性は写さない)。','相手の場が空のときに出すとATK10。相手が大型を出してから出すのがコツ。小型の大量展開・仕掛け・呪文のデッキには弱い。エクストラの偽神の肖像・終末の写神は、従来どおり戦闘のときだけ相手+10。エクストラは写身の5種(偽神の肖像・万象の模倣者・鏡界の反逆者・千貌の贋作者・終末の写神)。'],
  overload: ['相手にカードを引かせて手札を溢れさせ、相手の手札枚数を条件にした強力な効果と、山札切れで追い詰めるハイリスク型(v3.1)。「知識を与えすぎれば、それは毒になる。」','相手の手札が5枚以上(過読)・8枚以上(飽和)・11枚以上(崩壊)のとき、エクストラの専門家が強い効果(回復・バウンス・全体弱体化・除去)を使える。相手の山札が5枚以下なら、追加ドローで山札切れを狙える。','相手も大量のカードを使えるので、与えすぎると反撃される。相手が手札を使うと、条件が外れる。エクストラは飽食の5種。'],
  black: ['水銀の覇竜と対になる、黄金竜1体を主力に「最弱の敵から狩る」エースドラゴンデッキ(v3.0)。「最弱を狩って敵軍を弱らせ、連撃で成長する。」','黄金の覇竜(ATK250)は、相手の場でATKが最も低い召喚体にしか攻撃できず、場が空ならダイレクトアタック。エースがいる間、他の召喚体は攻撃できない。戦闘で倒すと、敵全体のATK-100(永続)・自身ATK+50(最大+150)・1ターン1回の追加攻撃(召喚体へのみ)。','仕掛けは封じられない(相手の攻撃時の仕掛けは通常どおり発動する)。効果破壊耐性もない。小型の敵がいないと成長しにくい。下級は、サーチ・回収・蘇生・弱体化の補助役。エクストラなし。'],
  silver: ['水銀竜1体を主力に、相手の最強の召喚体へ挑み、戦闘で倒した一撃で相手の残りの召喚体を全て破壊するエースドラゴンデッキ(v2.9)。「最強の敵を倒し、その一撃で敵軍を殲滅する。」','水銀の覇竜(ATK300)は、相手の場でATKが最も高い召喚体にしか攻撃できず、場が空ならダイレクトアタック。攻撃宣言のときは相手の「攻撃時の仕掛け」が発動できない。エースがいる間、他の召喚体は攻撃できない。勝てる戦闘で倒すと、相手の残りの召喚体を全て効果破壊する。水銀竜は、召喚体との戦闘で相手に与えるダメージが半分(直接攻撃は満額)。','下級は、エースのサーチ・回収・蘇生と弱体化の補助役。エクストラデッキはなし。攻撃前の弱体化・除去・バウンスで止められると弱い。'],
  legacy: ['戦闘で倒されるたびに、デッキから次の仲間を呼ぶ「継承」のデッキ(v2.8)。「弱い仲間を相手に渡し、戦闘で倒すことで新しい仲間を呼び出す。」','弱い仲間(ATK0〜150)が倒れても、後続が来て場が尽きない。交換の道化師の「強制交換」で、自分の弱い仲間と相手の強い召喚体を入れ替え、受け取った強い召喚で、渡した自分の仲間を戦闘で倒すと、持ち主の自分が後続を呼べる。','効果で破壊されると継承は働かない。山札を使い切らないように注意。エクストラは継承商団の3種(継承王・交換魔王・輪廻獣)。'],
  answer: ['相手の戦術を確認してから、それに対抗する専門家をエクストラデッキから合成召喚する後出し型ツールボックス(v2.7)。「あらゆる難題に、最適な一手を。」','下級(ATK0〜50)は専門家の素材と手札調整の役。エクストラの専門家10人は、それぞれ得意な相手(大型・呪文連打・墓地・仕掛け・大量展開・弱体化・直接ダメージ・特殊召喚・速攻・山札切れ)がいて、条件が合うときだけ強い効果とATK上昇を得る。','条件が合わないと弱いただの合成。尖った戦術には強いが、汎用的なデッキには押されやすい。相手の盤面を見て、正しい専門家を選ぼう。'],
  dolls: ['自分の人形を自分で壊して、その破壊をきっかけにドロー・弱体化・直接ダメージ・人形の補充を行う自壊コンボ型(v2.6)。「自壊 → 遺言 → 補充 → また自壊」で戦う。','弱い人形(ATK0〜100)を並べ、遺言を持つ人形を壊して、次の人形を呼ぶ。起動能力(準備フェイズの緑のボタン)で、他の人形を壊して直接ダメージ・相手の弱体化・蘇生をする。通常の戦闘では勝ちにくく、破壊のコンボで勝つ。','ドロー・補充・蘇生には1ターンの上限がある(無限ループ防止)。壊す人形がいないときは自壊の効果は使えない。エクストラの合成素材は「破壊」ではないので、遺言は働かない。'],
  garden: ['相手がモンスターを召喚するたび「捕食カウンター」が1つ増え(自分の場か墓地に捕食庭園のモンスターがいるとき)、その召喚体のATKは10下がる。カウンターは上限なし・使っても減らない。多いほど庭園の植物が強くなる。(v3.20)','ATKは「カウンター×10」で伸びる札、カウンターが8・15・25以上で効果が開くカード(展開・火力・ドロー・回復・破壊・奪取)がある。呪文や罠、胞子・魔女でもカウンターを増やせるので、相手が召喚しなくても溜められる。','カウンターは条件を見るだけで、消費しない。早く溜めて、ヴェノーラ(ATK＝カウンター×10・最大400)など合成の主力を出そう。起動能力は準備フェイズに画面のボタンで使う(1ターンに1回)。'],
  chess: ['ポーンを通せ。クイーンに昇格せよ。弱いポーン(ATK10)を展開し、敵の守りを崩して直接攻撃を成功させよう。昇格したクイーンが勝利への切り札となる。キングを失うと戦力が大きく低下する。(v2.4)','相手の場が空いたら、ポーンで直接攻撃。HPにダメージが入ると、そのポーンは墓地へ行き、エクストラからクイーンが出る(攻撃済み)。クイーンを倒されたら、戴冠の司祭で墓地のポーン2枚を除外して、エクストラに戻す。','ナイト・ビショップ・ルークは、相手の場を空けて、ポーンを通すための札。キングは墓地へ送られると自分に200ダメージで、クイーンの固有能力(毎ターン相手1体ATK-100)も止まる。ポーン以外の札だけでは勝ちにくい。'],
  maze: ['仕掛けを何枚も伏せて、攻め込む相手を一気に迎え撃つ迎撃型(v2.3)。伏せ枚数が多いほど、仕掛けが強くなる。','序盤は弱く、2〜4枚伏せてから本領を発揮する。仕掛けを使い切ったら、エクストラの合成で墓地から伏せ直して、もう一度迎え撃つ。仕掛けが伏せられないと極端に弱い。','伏せ2枚で攻撃無効・呪文無効、3枚で破壊・手札戻し、4枚で全体破壊・全体凍結・全体手札戻し・永続奪取。相手を攻撃させるのが仕事。'],
  gods: ['ATK0〜100の弱い使徒(神殿の下級)を並べ、3体を捧げて手札の神竜を降臨させる神降臨型(v2.2)。神竜は天(制圧)・海(持久)・地(突破)の3体だけ(各1枚)。', '神竜は呪文・仕掛けには使えず、手札から「神降臨」だけで出す。捧げた使徒は墓地で神竜の力(ATK+25ずつ、最大+100)になる。使徒は神竜を探し、守り、墓地から呼び戻す役。'],
  wheel: ['自分の山札を墓地へ送るほど強くなる墓地進化型(v2.2)。序盤は弱く、墓地が育つとエクストラから骨の竜・邪神を出して逆転する。', '「あと何枚、山札を削るか」が毎試合の判断。削りすぎると山札切れで自滅する。'],
  board: ['将棋・チェス・囲碁・オセロ・麻雀など卓上ゲームがモチーフの、素直で遊び心のあるデッキ(v2.1)。', '強さは控えめ。サーチ・回収・凍結・弱体化・ドローを、それぞれの卓上ゲームらしく使い分ける。'],
  ai: ['ATK0のAI端末で、再利用・変換・連鎖で戦う自壊リスク型(v2.0)。多くの効果はLP(100〜150)を払って使う。', '動かすほどLPと山札が減る。LPが足りないと効果は使えない(払って残るLPが1以上のときだけ)。HP0・山札切れの2つの負け筋がある。速攻が苦手。', '端末(GPT・Claude・Gemini・Grok)は、LPを払って呪文・召喚・仕掛けを使う。突撃・殲滅の実行機械は基礎ATK250で、山札20枚以上のあいだ+50(最大300)、装甲実行機のATKは山札×10(100〜250)。'],
  witch: ['呪文を連続で使うほど強くなる魔女型(v1.9)。', '場の魔女が「このターン2枚目・3枚目の呪文」に反応して、ドロー・回収・凍結・ダメージを連鎖させる。召喚だけでは弱く、速攻や大量展開は苦手。'],
  puppet: ['相手の強い召喚体を一時的に支配・模倣・吸収する傀儡支配型(v1.8)。', '自分の下級は弱め。相手の大型(ATK250以上)が出てから逆利用する。小型の大量展開や速攻は苦手。'],
  mecha: ['機竜の下級を素材に、エクストラの合成モンスターを呼ぶ合成型(v1.7)。', '下級は素材が主役。強力な合成機竜を出して押し切る。'],
};
function deckInfoBox(key, ver) {
  if (key === 'random') return h('div', { class: 'deckinfo' }, h('b', null, 'ランダム'), h('div', null, '全カードからランダムに30枚を組みます。毎回違う展開に。'));
  if (myD(key)) { const d = myD(key), all = defs(), top = Object.entries(d.cards).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => `${all[id] ? tr(all[id].name) : id}×${n}`).join(' / '); return h('div', { class: 'deckinfo' }, h('b', null, d.name), h('div', null, `自分で組んで保存したデッキ(${myCount(d)}枚)。`), h('div', { class: 'dsub' }, '主な札: ' + top)); }
  if (key === 'custom') return h('div', { class: 'deckinfo' }, h('b', null, '自作デッキ'), h('div', null, `自分で組んだデッキ(現在 ${customCount()}枚。標準は30枚)。`));
  const P = W3.deckPresets(hasExt(ver), hasCounter(ver), hasMecha(ver), hasPuppet(ver), hasWitch(ver), hasAI(ver), hasBoard(ver), hasWheel(ver), hasMaze(ver), hasChess(ver), hasGarden(ver), hasDolls(ver), hasAnswer(ver), hasLegacy(ver), hasSilver(ver), hasBlack(ver), hasOverload(ver), hasCopycat(ver), hasUroboros(ver), hasZero(ver), hasHunter(ver), hasClock(ver), hasSand(ver), hasCurse(ver), hasTri(ver))[key]; if (!P) return '';
  const info = DECK_INFO[key] || ['', '']; const map = CARDS[ver].map; const cnt = {}; for (const id of P.ids) cnt[id] = (cnt[id] || 0) + 1;
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => `${tr(map[id] ? map[id].name : id)}×${n}`).join(' / ');
  return h('div', { class: 'deckinfo' }, h('b', null, tr(P.name)), h('div', null, info[0]), h('div', { class: 'dsub' }, info[1]), h('div', { class: 'dsub' }, '主な札: ' + top), evalBox(key));
}
function selEl(opts, cur, onch) { const s = h('select', { onchange: (e) => onch(e.target.value) }, ...opts.map(([v, t]) => h('option', { value: String(v), selected: String(v) === String(cur) }, t))); return s; }
function paramRow(params, p, onchg) {
  const row = h('div', { class: 'prow' });
  for (const q of params) row.append(h('label', { class: 'pl' }, h('span', null, q.label), selEl(q.v.map((v) => [v, q.fmt ? q.fmt(v) : v]), p[q.k], (val) => { const num = q.v.find((x) => String(x) === val); p[q.k] = num; onchg(); })));
  return row;
}
function workshopModal() {
  const body = h('div', null);
  const draw = () => { body.innerHTML = ''; body.append(App.ed ? drawEditor() : drawList()); };
  function drawList() {
    const box = h('div', null);
    box.append(h('div', { class: 'sub' }, `予算${K.BUDGET}ポイントの範囲で、用意された部品から自分のカードを作れます。(${App.customs.length}/${K.MAX_CARDS}枚)`),
      h('div', { class: 'row' }, h('button', { class: 'primary', disabled: App.customs.length >= K.MAX_CARDS, onclick: () => { App.ed = { i: -1, spec: newSpec() }; draw(); } }, '＋ 新しいカードを作る'),
        h('button', { onclick: () => { const ta = h('textarea', { rows: 5, placeholder: 'W3C1: から始まるコード、またはGPT/Codexが作ったカード案(JSON)を貼り付け' }); const wrap = h('div', { class: 'box' }, ta, h('div', { class: 'row' }, h('button', { class: 'primary', onclick: () => {
          try { const specs = K.decode(ta.value); let n = 0; const bad = []; for (const s of specs) { if (App.customs.length >= K.MAX_CARDS) break; if (App.customs.some((x) => K.specId(x) === K.specId(s))) continue; const why = selfCheck(s); if (why) { bad.push(`${s.name}: ${why}`); continue; } App.customs.push(s); n++; } saveCustoms(); notify(`${n}枚を読み込みました` + (bad.length ? ` / 動作確認で不合格: ${bad.join(' , ')}` : '')); draw(); } catch (e) { notify('読み込めません: ' + e.message); }
        } }, '読み込む'))); box.append(wrap); } }, 'コードから読み込む'),
        App.customs.length ? h('button', { onclick: () => copyText(K.encode(App.customs, false), '全カードのコード(絵なし)をコピーしました') }, '全部をコードでコピー') : ''));
    if (!App.customs.length) box.append(h('div', { class: 'none', style: 'padding:18px 0' }, 'まだカードがありません'));
    App.customs.forEach((s, i) => {
      let def = null; try { def = K.compile(s); } catch (e) { /* 不正 */ } const c = K.useCost(s);
      box.append(h('div', { class: 'wrow' }, def ? cardEl(def, { cls: 'mini2' }) : h('div', null, '?'),
        h('div', { class: 'grow' }, h('b', null, s.name), h('div', { class: 'sub' }, `${thLabelUi(s.theme)} / ATK${s.atk} / ${c.total}pt`)),
        h('div', { class: 'wbtn' }, h('button', { class: 'sm', onclick: () => { App.ed = { i, spec: JSON.parse(JSON.stringify(s)) }; draw(); } }, '編集'),
          h('button', { class: 'sm', onclick: () => { const n = JSON.parse(JSON.stringify(s)); n.name = (n.name + '2').slice(0, K.NAME_MAX); if (App.customs.length < K.MAX_CARDS) { App.customs.splice(i + 1, 0, n); saveCustoms(); draw(); } } }, '複製'),
          h('button', { class: 'sm', onclick: () => copyText(K.encode([s], !!s.art && false), 'このカードのコードをコピーしました') }, 'コード'),
          h('button', { class: 'sm', onclick: () => { if (App.pendingDel === i) { App.customs.splice(i, 1); App.pendingDel = null; saveCustoms(); delete App.custom[def && def.id]; draw(); } else { App.pendingDel = i; notify('もう一度「削除」を押すと消えます'); setTimeout(() => { App.pendingDel = null; }, 3000); } } }, '削除'))));
    });
    return box;
  }
  function drawEditor() {
    const ed = App.ed, spec = ed.spec; const box = h('div', { class: 'ed' });
    const preview = h('div', { class: 'prev' }), costBar = h('div', { class: 'costbar' }), errBox = h('div', { class: 'errs' });
    const saveBtn = h('button', { class: 'primary' }, '保存(動作チェック付き)');
    function refresh() {
      const errs = K.validate(spec); const c = K.useCost(spec);
      costBar.innerHTML = ''; const over = c.total > K.BUDGET; costBar.append(h('div', { class: 'cb ' + (over ? 'over' : '') }, h('div', { class: 'cbf', style: `width:${Math.min(100, c.total / K.BUDGET * 100)}%` })), h('div', { class: 'sub' }, `ポイント ${c.total} / ${K.BUDGET}  (ATK ${c.atk} + 召喚 ${c.m.toFixed(1)} + 呪文 ${c.s.toFixed(1)} + 仕掛け ${c.t.toFixed(1)})`));
      errBox.innerHTML = ''; for (const e of errs) errBox.append(h('div', { class: 'err' }, '・' + e));
      saveBtn.disabled = errs.length > 0;
      preview.innerHTML = '';
      if (!errs.length) { const d = K.compile(spec); preview.append(cardEl(d, { cls: 'big' }), h('div', { class: 'ptext' }, ...[['召喚', d.monster.text, 'M'], ['呪文', d.magic.text, 'S'], ['仕掛け', d.trap.text, 'T']].map(([k, t, cl]) => h('div', { class: 'eff ' + cl }, h('span', { class: 'tag' }, k), h('span', null, t))))); }
      else preview.append(h('div', { class: 'sub' }, 'プレビューは条件を満たすと表示されます'));
    }
    const nameIn = h('input', { type: 'text', maxlength: K.NAME_MAX, placeholder: `名前(${K.NAME_MAX}文字まで)`, value: spec.name, oninput: (e) => { spec.name = e.target.value; refresh(); } });
    const artBox = h('div', { class: 'row' });
    const artInfo = h('span', { class: 'sub' }, spec.art ? '絵あり' : '絵なし(テーマ色の枠のみ)');
    const fileIn = h('input', { type: 'file', accept: 'image/*', style: 'display:none', onchange: (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return; const url = URL.createObjectURL(f); const im = new Image();
      im.onload = () => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); const s = Math.min(im.width, im.height); x.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 256, 256); let q = 0.8, d = cv.toDataURL('image/webp', q); while (d.length > 60000 && q > 0.3) { q -= 0.15; d = cv.toDataURL('image/webp', q); } spec.art = d; artInfo.textContent = '絵あり'; URL.revokeObjectURL(url); refresh(); };
      im.onerror = () => notify('画像を読み込めませんでした'); im.src = url; } });
    artBox.append(h('button', { class: 'sm', onclick: () => fileIn.click() }, '画像を選ぶ'), h('button', { class: 'sm', onclick: () => { delete spec.art; artInfo.textContent = '絵なし(テーマ色の枠のみ)'; refresh(); } }, '絵を消す'), artInfo, fileIn);
    box.append(h('label', { class: 'fl' }, '名前', nameIn),
      h('div', { class: 'row2' }, h('label', { class: 'fl' }, 'テーマ(枠の色)', selEl(K.THEMES.map((t) => [t, thLabelUi(t)]), spec.theme, (v) => { spec.theme = v; refresh(); })),
        h('label', { class: 'fl' }, 'ATK', selEl(K.ATK_VALUES.map((a) => [a, a]), spec.atk, (v) => { spec.atk = +v; refresh(); }))), artBox);
    function immSection(key, title, note) {
      const sec = h('div', { class: 'sec' }, h('div', { class: 'sech' }, title, h('span', { class: 'sub' }, ' ' + note))); const pc = h('div', null), tx = h('div', { class: 'sub etx' });
      const rebuild = () => { pc.innerHTML = ''; const T = K.IMM[spec[key].t]; pc.append(paramRow(T.params, spec[key].p, () => { tx.textContent = tr(T.text(spec[key].p)); refresh(); })); tx.textContent = tr(T.text(spec[key].p)); };
      sec.append(selEl(Object.entries(K.IMM).map(([id, t]) => [id, t.label]), spec[key].t, (v) => { spec[key] = { t: v, p: K.defaultP(K.IMM[v].params) }; rebuild(); refresh(); }), pc, tx); rebuild(); return sec;
    }
    box.append(immSection('m', '召喚時の効果', '(召喚したとき・同名1ターン1度)'), immSection('s', '呪文の効果', '(手札から発動)'));
    const tsec = h('div', { class: 'sec' }, h('div', { class: 'sech' }, '仕掛けの効果', h('span', { class: 'sub' }, ' (伏せておき、条件で発動)'))); const rc = h('div', null), ptx = h('div', { class: 'sub etx' });
    const rebuildT = () => {
      rc.innerHTML = ''; const tr0 = spec.t; const TG = K.TRIG[tr0.trig]; if (!TG.reacts.includes(tr0.r)) { tr0.r = TG.reacts[0]; tr0.p = K.defaultP(K.REACT[tr0.r].params); }
      const R = K.REACT[tr0.r]; rc.append(selEl(TG.reacts.map((r) => [r, K.REACT[r].label]), tr0.r, (v) => { tr0.r = v; tr0.p = K.defaultP(K.REACT[v].params); rebuildT(); refresh(); }), paramRow(R.params, tr0.p, () => { ptx.textContent = tr(`${TG.label}：${R.text(tr0.trig, tr0.p)}`); refresh(); }));
      ptx.textContent = tr(`${TG.label}：${R.text(tr0.trig, tr0.p)}`);
    };
    tsec.append(selEl(Object.entries(K.TRIG).map(([id, t]) => [id, t.label]), spec.t.trig, (v) => { spec.t.trig = v; rebuildT(); refresh(); }), rc, ptx); rebuildT(); box.append(tsec);
    box.append(costBar, errBox, preview);
    saveBtn.onclick = () => {
      const errs = K.validate(spec); if (errs.length) { notify(errs[0]); return; }
      const sid = K.specId(spec); if (App.customs.some((x, i) => i !== ed.i && K.specId(x) === sid)) { notify('同じ内容のカードがすでにあります'); return; }
      let bad = null; try { bad = selfCheck(spec); } catch (e) { bad = '動作チェックで不具合: ' + e.message; }
      if (bad) { notify(bad); return; }
      spec.name = spec.name.trim(); if (ed.i >= 0) App.customs[ed.i] = spec; else App.customs.push(spec); saveCustoms(); App.ed = null; notify('保存しました(動作チェック24試合OK)'); draw();
    };
    box.append(h('div', { class: 'row' }, saveBtn, h('button', { onclick: () => { App.ed = null; draw(); } }, 'キャンセル'),
      h('button', { onclick: () => { const errs = K.validate(spec); if (errs.length) notify('完成してから共有できます'); else copyText(K.encode([spec], false), 'コードをコピーしました(絵は含みません)'); } }, 'コードをコピー')));
    refresh(); return box;
  }
  draw(); return modalShell('カード工房', body);
}
const thLabelUi = (t) => ({ '火': '火', '森': '森', '墓': '墓地', '魔': '呪文連鎖', '罠': '仕掛け', '汎': '共通' }[t]);

function modalLayer() {
  const m = App.modal; if (!m) return null;
  if (m.type === 'card') {
    const back = () => { App.modal = m.back ? { type: m.back } : null; render(); };
    return h('div', { class: 'overlay', onclick: (e) => { if (e.target.classList.contains('overlay')) back(); } },
      h('div', { class: 'modal' }, h('div', { class: 'mh' }, h('b', null, m.def.name), h('button', { class: 'sm', onclick: back }, '✕')), h('div', { class: 'mb' }, cardDetail(m.def))));
  }
  if (m.type === 'restart') {   // リスタートの確認(ポップアップ)
    const close = () => { App.modal = null; render(); };
    return h('div', { class: 'overlay rsov', onclick: (e) => { if (e.target.classList.contains('overlay')) close(); } },
      h('div', { class: 'modal rsmodal' }, h('div', { class: 'mh' }, h('b', null, 'はじめからやり直しますか？')), h('div', { class: 'mb' }, h('p', null, '今の対戦をやめて、新しい対戦を始めます。(デッキと難易度は今のまま)'),
        h('div', { class: 'rsbtns' }, h('button', { class: 'primary', onclick: () => { App.modal = null; App.seedKeep = null; App.cfg.seed = ''; startGame(); } }, 'やり直す'), h('button', { onclick: close }, 'キャンセル')))));
  }
  if (m.type === 'play') return playModal(m.inst);
  if (m.type === 'bigart') {   // イラストの全画面表示(タップで閉じる)。バインダーからは、左右でとなりの札へ(スワイプも可)
    let art = artOf(m.def), stN = null, stMax = 5; if (!art && !m.def.custom && globalThis.CARD_MID) { const a2 = m.def.artId || m.def.id; if (a2 in globalThis.CARD_MID) art = globalThis.CARD_MID[a2]; }   /* 2026-12-26 軽量化: 512pxが届くまでは320pxを出しておく(届いたら描き直しで差し替わる) */
    if (m.def.id === 'hsandroid' && !m.def.custom && globalThis.CARD_ART) {   // 無垢なる継承機: 絵は0〜5の6段階。タップで切り替え(初期は盤面と同じ段階、一覧からは0)
      const hn0 = m.stage != null ? m.stage : (m.hsN != null ? m.hsN : (App.game && App.screen === 'game' ? W3.hsHeroN(App.game, 0) : 0));
      stMax = (m.hsN != null && App.game && App.screen === 'game') ? Math.max(0, Math.min(5, m.hsN)) : 5; stN = Math.max(0, Math.min(stMax, hn0)); const k = 'hsandroid_' + stN; if (stN > 0 && globalThis.CARD_ART[k]) art = globalThis.CARD_ART[k];
    }
    const close = () => { App.modal = m.back || null; render(); };   // m.def.compl: 補色の絵   // back: 開く前の画面(デッキ構築・カード詳細)に戻る
    const L = m.list, n = L ? L.length : 0;
    const go = (d) => { if (!n) return; const i = (m.idx + d + n) % n; App.modal = Object.assign({}, m, { idx: i, def: L[i] }); render(); };
    const no = cardNo(m.def);
    const el = h('div', { class: 'bigart', onclick: close }, art ? h('img', Object.assign({ src: art, alt: m.def.name, draggable: 'false', style: m.def.compl ? 'filter:hue-rotate(180deg) saturate(1.1) brightness(1.05)' : '' }, stN != null ? { onclick: (e) => { e.stopPropagation(); App.modal = Object.assign({}, m, { stage: (stN + 1) % (stMax + 1) }); render(); } } : {})) : h('div', { class: 'bigemb' }, m.def.name),
      h('div', { class: 'bigcap' }, no ? h('small', null, no) : '', h('b', null, m.def.name), m.def.deckArt ? '' : h('span', null, `ATK ${m.atk != null ? m.atk : m.def.atk}`)),
      n ? h('div', { class: 'bigpos' }, `${m.idx + 1} / ${n}`) : '',
      stN != null ? h('div', { class: 'bigpos' }, `イラスト ${stN + 1} / ${stMax + 1}(墓地の英雄 ${stN}体)`) : '',
      h('div', { class: 'bigtap' }, (stN != null ? 'イラストをタップで次の絵 ・ ' : '') + (n ? '◀ ▶ でとなりの札へ ・ ' : '') + (m.back ? '余白タップで戻る' : '余白タップで閉じる')),
      ...(stN != null ? [h('button', { class: 'bignav', style: 'top:12px;right:12px;left:auto;transform:none', onclick: (e) => { e.stopPropagation(); close(); } }, '✕')] : []),
      ...(n ? [h('button', { class: 'bignav prev', onclick: (e) => { e.stopPropagation(); go(-1); } }, '◀'), h('button', { class: 'bignav next', onclick: (e) => { e.stopPropagation(); go(1); } }, '▶')] : []));
    if (n) { let x0 = null; el.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true }); el.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) { e.preventDefault(); go(dx < 0 ? 1 : -1); } }); }
    return el;
  }
  if (m.type === 'binder') return binderModal();
  if (m.type === 'deck') return deckModal();
  if (m.type === 'deckreview') return deckReviewModal();
  if (m.type === 'fusion') return fusionModal();
  if (m.type === 'extralist') return extraListModal();
  if (m.type === 'deckpick') return deckPickModal();
  if (m.type === 'gravelist') return graveListModal();
  if (m.type === 'traplist') return trapListModal();
  if (m.type === 'workshop') return workshopModal();
  if (m.type === 'cardlist') return cardListModal();
  if (m.type === 'replayload') return replayLoadModal();
  if (m.type === 'menu') return menuModal();
  if (m.type === 'replayout') return replayOutModal();
  if (m.type === 'endfx') return endFxLayer();
  if (m.type === 'result') return resultModal();
  if (m.type === 'result-hidden') return h('button', { class: 'sm floatbtn', onclick: () => { App.modal = { type: 'result' }; render(); } }, '結果を表示');
  return null;
}

/* ===== 背景演出(汎用) =====
   BG_RULES: 上から優先。when(g) が真なら img(ui/art/bg/<img>.webp)を背景に。画像が無いルールは飛ばす。
   画像は暗めに重ね、2枚のレイヤーでクロスフェード(静止画のopacityだけ。動画・canvasは使わない)。 */
const BGA = globalThis.BG_ART || {};
/* 背景の読み込み(2026-12-27): 本番では背景が別ファイル(bg/<名前>.webp?h=…)。表示する前に読み込んでおき、読み込めた背景だけを使う。
 *   BGL[名前] = 'ok'(使える) / 'err'(取れなかった。この対戦では使わない) / Image(読み込み中)。埋め込み(data:)は最初から 'ok'。
 *   取れなかったときは「背景が無いデッキ」と同じ見た目になるだけで、対戦はそのまま続く。 */
const BGL = {};
const bgOK = (k) => !!BGA[k] && (BGL[k] === 'ok' || (BGL[k] == null && BGA[k].startsWith('data:')));
const bgHas = (k) => !!BGA[k] && BGL[k] !== 'err';   // 背景の候補として数えるか(読み込み中も候補。取れなかったものは外す)
function bgLoad(k, then) {
  if (!BGA[k] || BGL[k] === 'ok' || BGL[k] === 'err') return; if (BGA[k].startsWith('data:')) { BGL[k] = 'ok'; return; }
  if (BGL[k]) { if (then) BGL[k].addEventListener('load', then); return; }
  const im = new Image(); BGL[k] = im; im.decoding = 'async';
  im.onload = () => { BGL[k] = 'ok'; if (then) then(); }; im.onerror = () => { BGL[k] = 'err'; try { bgUpdate(); } catch (e) {} };
  im.src = BGA[k];
}
function bgRetry() { for (const k in BGL) if (BGL[k] === 'err') delete BGL[k]; }
let bgPreG = null, bgPreT = null;
function bgPreload(g) {   // この対戦で出る可能性のある背景だけを、手が空いたときに1枚ずつ取り寄せる(デッキ名・月・塚・看板モンスターなど。関係ないデッキの背景は取らない)
  const ks = new Set(); const dks = (App.setup && App.setup.dkeys) || [];
  for (const p of [0, 1]) { if (dks[p]) ks.add('deck_' + dks[p]); const P = g.p[p];
    for (const i of [].concat(P.deck, P.hand, P.field.map((m) => m.inst || m), P.grave, P.extra || [])) { const d = i && i.def; if (!d) continue;
      if (d.luna) for (const n of [0, 1, 2, 3]) ks.add('moon' + n); if (d.zg) { ks.add('zg0'); ks.add('zg1'); }
      if (d.sd) ks.add('deck_mother'); if (d.ew) ks.add('deck_endless'); if (d.cr) ks.add('deck_curse'); if (d.theme === '電') ks.add('deck_ai');
      for (const b of [].concat(BG_BOSS[d.id] || [])) ks.add(b); } }
  const list = [...ks].filter((k) => BGA[k] && BGL[k] == null && !BGA[k].startsWith('data:')); clearTimeout(bgPreT);
  const step = () => { if (bgPreG !== g) return; const k = list.shift(); if (!k) return; if (BGL[k] != null) { step(); return; } bgLoad(k); const im = BGL[k]; const nx = () => { bgPreT = setTimeout(step, 150); }; if (im && im.addEventListener) { im.addEventListener('load', nx); im.addEventListener('error', nx); } else nx(); };
  bgPreT = setTimeout(step, 1200);   // 最初の画面(札絵・相手の絵)の読み込みを先に済ませてから
}
const BG_BOSS = { dragon: 'boss_dragon', golem: 'boss_golem', colossus: 'boss_colossus', xlnew: 'moon_dragon', xlhalf: 'moon_dragon', xlfull: 'moon_dragon', xlwane: 'moon_dragon', xannihil: 'boss_annihil', xcrall: 'boss_curse', xanzero: ['boss_anzero', 'boss_annihil'] };   // 看板モンスター(場にいる間、背景が変わる)
const bgAny = (g, p, flag) => { const P = g.p[p]; return [].concat(P.deck, P.hand, P.field, P.grave, P.extra || []).some((i) => i && i.def && i.def[flag]); };
const bgAnyLuna = (g, p) => bgAny(g, p, 'luna');
const bgAnyTheme = (g, p, th) => { const P = g.p[p]; return [].concat(P.deck, P.hand, P.field, P.grave, P.extra || []).some((i) => i && i.def && i.def.theme === th); };
const BG_RULES = [
  { key: 'zg', pick: (g, p) => { if (!bgAny(g, p, 'zg')) return null; const k = g.p[p].grave.length === 0 ? 'zg0' : 'zg1'; return bgHas(k) ? k : null; } },
  { key: 'boss', pick: (g) => { let best = null; for (const p of [0, 1]) for (const m of g.p[p].field) { const k = [].concat(BG_BOSS[m.def.id] || []).find((x) => bgHas(x)); if (k && (!best || m.id > best.id)) best = { id: m.id, k }; } return best && best.k; } },
  { key: 'moon', pick: (g, p) => { if (!bgAnyLuna(g, p) || !W3.lunaPhase) return null; const k = 'moon' + W3.lunaPhase(g, p).ph; return bgHas(k) ? k : null; } },
  { key: 'dkey', pick: (g, p) => { const dk = App.setup && App.setup.dkeys && App.setup.dkeys[p]; const k = dk && 'deck_' + dk; return k && bgHas(k) ? k : null; } },   // デッキ名で決まる背景(上の個別の演出が無いとき。自作・ランダム・カスタムは出さない)   // デッキ全体の背景(終末演算 / 管理者MOTHER / 終わらぬ戦線)
  { key: 'dk', pick: (g, p) => { for (const [fl, k] of [['sd', 'deck_mother'], ['ew', 'deck_endless'], ['cr', 'deck_curse']]) if (bgHas(k) && bgAny(g, p, fl)) return k; return bgHas('deck_ai') && bgAnyTheme(g, p, '電') ? 'deck_ai' : null; } },
];
let bgCur = null, bgFront = 0, bgWipeT = null;
function bgEnsure() {
  let el = document.getElementById('bgfx'); if (el) return el;
  const base = document.createElement('div'); base.id = 'bgbase'; if (UIA.board) base.style.backgroundImage = `url(${UIA.board})`; document.body.insertBefore(base, document.body.firstChild);   // 盤の質感は常に下に敷く(背景が出入りしても、質感が一瞬で消えない)
  el = document.createElement('div'); el.id = 'bgfx'; el.innerHTML = '<i></i><i></i>'; document.body.insertBefore(el, base.nextSibling); void el.offsetWidth; return el;
}
let bgTimer = null, bgCalm = 0;
const bgBusy = () => !!(App.screen === 'game' && (App.busy || App.efxCur || (App.game && App.game.fxs && App.game.fxs.length > (App.fxSeen || 0))));   // 演出中、または、これから演出する出来事が残っている
function bgSched() { if (bgTimer) return; bgTimer = setInterval(() => { if (bgBusy()) { bgCalm = 0; return; } if (++bgCalm < 2) return; clearInterval(bgTimer); bgTimer = null; bgCalm = 0; bgUpdate(); }, 300); }   // 演出・ポップアップが終わって、画面が約0.6秒落ち着いてから背景を替える
function bgUpdate() {
  bgEnsure();
  { const g0 = App.screen === 'game' ? App.game : null; if (g0 && g0.p && g0 !== bgPreG) { bgPreG = g0; if ((App.cfg.bgfx || 'on') !== 'off') bgPreload(g0); } }   // 先読みは、演出が終わるのを待たずに始める(表示の切り替えは、これまでどおり画面が落ち着いてから)
  if (bgBusy()) { bgSched(); return; }
  const on = (App.cfg.bgfx || 'on') !== 'off'; const g = App.screen === 'game' ? App.game : null;
  let key = null; if (on && g && g.p) for (const p of [g.active === 1 ? 1 : 0, g.active === 1 ? 0 : 1]) { for (const r of BG_RULES) { key = r.pick(g, p); if (key) break; } if (key) break; }   // 手番のプレイヤーのデッキ演出を優先し、無ければ相手側のデッキ演出(看板モンスターは両者共通)
  if (key && !bgOK(key)) { bgLoad(key, () => { try { bgUpdate(); } catch (e) {} }); if (!bgOK(key)) return; }   // まだ読み込めていない: 取り寄せを始めて、今の背景のまま待つ(読み込めたらもう一度ここへ来る。取れなかったら次の候補か、背景なし)
  document.documentElement.classList.toggle('bgon', !!key);
  document.documentElement.classList.toggle('bgyield', !!key && (BG_RULES.find((r) => r.key === 'boss') && key.startsWith('boss')));   // 看板モンスターの背景が出ている間は、説明欄の相手の絵を引っ込める(優先: 画面背景 > 説明欄の絵)
  if (key === bgCur) return; bgCur = key;
  const el = bgEnsure(), L = el.children; const nxt = L[1 - bgFront], cur = L[bgFront];
  if (key) {
    nxt.style.backgroundImage = `url(${BGA[key]})`; const had = cur.classList.contains('on') && el.classList.contains('has'); clearTimeout(bgWipeT);
    nxt.style.zIndex = 2; cur.style.zIndex = 1; nxt.classList.remove('wipe');
    if (had) { void nxt.offsetWidth; nxt.classList.add('on', 'wipe'); bgWipeT = setTimeout(() => { cur.classList.remove('on'); nxt.classList.remove('wipe'); }, 1700); }   // 上から下へ、境目をぼかしながら新しい背景が広がる(グラデーションのワイプ)
    else { nxt.classList.add('on'); cur.classList.remove('on'); }
    bgFront = 1 - bgFront; el.classList.add('has');
  }
  else { cur.classList.remove('on'); nxt.classList.remove('on'); el.classList.remove('has'); }
}
/* HP欄の1行が横にはみ出さないようにする(2026-12-24)。まず手札の小さな札が細くなり(CSS)、それでも入らなければ詰め(tight)、最後は行ごと縮める。高さは変えない(画面がカクつかないように) */
function fitRows() {
  document.querySelectorAll('.hpl').forEach((el) => {
    el.classList.remove('tight', 'tight2'); el.style.transform = ''; el.style.width = '';
    if (el.scrollWidth <= el.clientWidth + 1) return;
    el.classList.add('tight'); if (el.scrollWidth <= el.clientWidth + 1) return;   // 1段目: すき間を詰める(手札の小さな札は細いまま残す)
    el.classList.add('tight2');   // 2段目: 手札は札1枚+数字だけにする
    const sw = el.scrollWidth, cw = el.clientWidth; if (sw <= cw + 1) return;
    const k = Math.max(0.6, cw / sw); el.style.width = (100 / k) + '%'; el.style.transform = `scale(${k})`;
  });
}
function render() {
  if (App.screen === 'game' && !App.modal && !App.replay && App.game && App.game.over && App.endPlayed) App.modal = { type: 'result-hidden' };   // 終局後に札の拡大などを閉じても、「結果を表示」ボタンを残す
  if (App.screen !== 'game' || App.modal) document.querySelectorAll('.tutsub').forEach((e) => e.remove());   // 導入の案内: 対戦画面から他の画面へ切り替えたら消す
  if (App.viewBack && !App.modal) { const b = App.viewBack; App.viewBack = null; location.href = b; return; }   // マップから開いたバインダー/構築を閉じた → マップへ
  globalThis.__inR = true; Promise.resolve().then(() => { globalThis.__inR = false; });   // この描画の中で「まだ読めていない札絵」を要求したか、読込側が知るための印(いま見えている絵が来たときだけ描き直す)
  if (!App.busy) App.viewNow = null;
  document.documentElement.classList.toggle('ingame', App.screen === 'game');
  document.documentElement.classList.toggle('onmenu', App.screen === 'menu');   // 対戦中だけ、PC幅ではページ全体のスクロールを止める(style.css 末尾)
  const hx0 = (document.querySelector('.hand') || {}).scrollLeft || 0;   // 手札が横にはみ出す(6枚以上)とき、描き直しで先頭へ戻らないように位置を覚える
  $app.innerHTML = '';
  if (App.skipFx && App.game) { App.fxSeen = App.game.fxs.length; App.skipFx = false; }
  const evs = App.screen === 'game' && App.game ? App.game.fxs.slice(App.fxSeen) : [];
  if (App.screen === 'game' && App.game) { if (!evs.length && !App.busy) App.hpShown = [App.game.p[0].hp, App.game.p[1].hp]; }
  $app.append(App.screen === 'menu' ? menuScreen() : gameScreen());
  if (App.screen === 'game') fitRows();
  if (hx0 && App.screen === 'game') { const nh0 = $app.querySelector('.hand'); if (nh0) nh0.scrollLeft = hx0; }
  bgUpdate();
  if (App.busy && !evs.length && !App.replay) $app.append(h('div', { class: 'fxlock' }));   // 演出中の再描画でも、操作ロックは外さない
  if (App.efxCur && !App.efxCur.ov.isConnected) $app.append(App.efxCur.ov);   // 「タップして続ける」の最中に再描画されても、表示を失わない(失うと演出が終わらず、ボタンが出なくなる)
  if (App.busy && !evs.length && !App.replay && !App.efxCur && Date.now() - (App.busySince || 0) > 25000) { App.busy = false; App.fxGen = (App.fxGen || 0) + 1; }   // 見張り: 25秒たっても演出が進まない(裏に回ったあとなど)なら、ロックを解く
  if (evs.length) {
    App.fxSeen = App.game.fxs.length; App.busy = true; App.busySince = Date.now(); if (!App.replay) $app.append(h('div', { class: 'fxlock' }));   // リプレイ中は演出中でも、停止・位置の指定などの操作を受け付ける
    const run = App.fxRun || 0;   // 対戦をやり直した(resetFx)後に、古い演出の終了処理が、新しい対戦の「処理中」を解除しないための目印
    playFx(evs).catch((e) => console.error(e)).then(() => { if (run !== (App.fxRun || 0)) return; App.busy = false; if (App.game) App.hpShown = [App.game.p[0].hp, App.game.p[1].hp]; render(); });   // 演出の途中でメニューに戻った(ゲームが無い)場合も安全に
    return;
  }
  if (App.busy) return;
  let layer = null;
  if (App.screen === 'game' && App.req && !App.modal && !App.game.over) {
    if (App.req.type === 'trap') layer = (App.trapPend && App.trapPend.req === App.req) ? trapPendModal() : trapModal(); else if (App.req.type === 'pick') layer = pickModal();
    if (layer && App.layerHideReq === App.req) layer = pickBackBtn();   // 「盤面・手札を確認する」で一時的にたたんでいる間は、戻るボタンだけ
  }
  layer = layer || modalLayer();
  if (layer) $app.append(layer);
  if (App.replay) replayDrive();
  tutApply();
}

// 説明が出ているとき、中央の説明欄・カード・ボタン・ポップアップ以外(背景・空きマス・HPバーなど)をタップしたら、説明を消して初期表示に戻す
document.addEventListener('click', (e) => { if (App.screen !== 'game' || !App.insp || App.modal || !e.target.closest) return; if (e.target.closest('.info, .card, button, a, input, select, .modal, .efx, [onclick], .dpface')) return; App.insp = null; render(); }, true);
document.addEventListener('visibilitychange', () => { if (!document.hidden && App.screen === 'game' && App.game && (!App.busy || Date.now() - (App.busySince || 0) > 25000)) render(); });   // 裏から戻ったとき、描き直して見張りを働かせる
window.addEventListener('pageshow', (e) => { if (e.persisted && App.screen === 'game' && App.game) render(); });   // 初回の読み込みでも発火する。そのとき描き直すと、開幕の演出の最中に盤面が一瞬、演出後の状態に飛んで点滅する → 戻る/進む操作で復元されたとき(persisted)だけ

/* ---------------- 演出(モーション) ---------------- */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SPEED = () => (typeof globalThis.__FXSPEED === 'number' ? globalThis.__FXSPEED : 1);
const DUR = { dbanish: 1000, mill: 700, turn: 900, draw: 350, summon: 650, attack: 750, damage: 700, heal: 600, destroy: 700, magic: 1000, trapset: 500, trapact: 1100, negate: 700, fizzle: 600, effect: 700, mod: 500, bounce: 600, freeze: 500, banish: 800, search: 600, end: 300, fusion: 600, guard: 450 };
const boardEl = () => document.querySelector('.board');
const byUid = (u) => document.querySelector(`.game [data-uid="${u}"]`);
const fieldRowEl = (p) => document.querySelectorAll('.field')[p === 1 ? 0 : 1];
const ZERO_RECT = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };   // 盤面が描き直されている最中でも、演出が例外で止まらないように
function slotRect(p, i) { const row = fieldRowEl(p); const c = row ? (row.children[Math.min(i, 4)] || row) : null; return c ? c.getBoundingClientRect() : ZERO_RECT; }

/* ---- 最後の指揮者: 退場・静寂・終幕の演出(強化ではなく、美しく失っていく見せ方) ---- */
const SD_ACC = { sdking: '#7fe9ff', sdlancer: '#c9d6e0', sdgeneral: '#ffb347', sdarcher: '#f2e35a', sdscribe: '#5fb4ff', sdsage: '#b9c6d0', sdchancellor: '#3fd9cc', sdmaid: '#8fe3ff', sdmonk: '#e8f4ff', sdmerchant: '#a7b4c2', sdreboot: '#7fe9ff', sdproto: '#9fd6e8', sdhound: '#8a9aa8' };
function sdFarewell(e, r, scale) {   // 退場: 回路の欠片と光の粒が舞い上がり、紙片(データ)が散り、細い光が舞台の中央へ戻る
  const col = SD_ACC[e.id] || '#e8d29a', cx = r.left + r.width / 2, cy = r.top + r.height / 2, dd = 1100 * scale, parts = [];
  const glyph = ['◇', '▫', '⌁', '✦', '▪', '◈', '·'];
  for (let i = 0; i < 9; i++) {
    const n = h('span', { class: 'sdnote' }, glyph[i % glyph.length]); const x0 = (Math.random() - 0.5) * r.width * 0.8, dx = (Math.random() - 0.5) * 60, dy = 55 + Math.random() * 70, rot = (Math.random() - 0.5) * 70;
    n.style.cssText = `left:${cx + x0}px;top:${cy + (Math.random() - 0.3) * r.height * 0.4}px;color:${col};text-shadow:0 0 8px ${col},0 0 3px #fff8;font-size:${14 + Math.random() * 12}px`; document.body.append(n); parts.push(n);
    n.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: `translate(${dx}px,${-dy}px) rotate(${rot}deg)`, opacity: 0 }], { duration: dd * (0.8 + Math.random() * 0.5), delay: Math.random() * 180 * scale, easing: 'ease-out', fill: 'both' });
  }
  if (e.id === 'sdscribe' || e.id === 'sdsage' || e.id === 'sdchancellor') for (let i = 0; i < 4; i++) {   // 譜面の紙片
    const q = h('span', { class: 'sdpaper' }); q.style.cssText = `left:${cx + (Math.random() - 0.5) * r.width * 0.7}px;top:${cy}px`; document.body.append(q); parts.push(q);
    q.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 0 }, { opacity: 0.95, offset: 0.2 }, { transform: `translate(${(Math.random() - 0.5) * 90}px,${-50 - Math.random() * 60}px) rotate(${(Math.random() - 0.5) * 300}deg)`, opacity: 0 }], { duration: dd * 1.1, delay: Math.random() * 240 * scale, easing: 'ease-out', fill: 'both' });
  }
  const row = fieldRowEl(e.p), rr = row ? row.getBoundingClientRect() : null;   // MOTHERへ戻る細い光
  if (rr && rr.width) { const o = h('span', { class: 'sdorb' }); o.style.cssText = `left:${cx - 4}px;top:${cy - 4}px;background:radial-gradient(circle,#fff,${col} 55%,transparent 72%);box-shadow:0 0 12px 4px ${col}`; document.body.append(o); parts.push(o);
    o.animate([{ transform: 'translate(0,0) scale(1)', opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: `translate(${rr.left + rr.width / 2 - cx}px,${rr.top + rr.height / 2 - cy}px) scale(.5)`, opacity: 0 }], { duration: dd * 0.9, delay: 220 * scale, easing: 'ease-in-out', fill: 'both' }); }
  setTimeout(() => parts.forEach((x) => x.remove()), dd * 2 + 400);
}
function sdHush() {   // 独りになった瞬間: 工場の明かりがすっと落ちて、MOTHERのぶんだけが残る(光らせない)
  const v = h('div', { class: 'sdhush' }); document.body.append(v); setTimeout(() => v.remove(), 2300);
}
function sdCurtain(scale, kind) {   // 終端演算体MOTHER(隔壁)・遺志を継ぐ者(遺跡の石扉)の合成召喚: 画面が暗くなり、扉がゆっくり開く
  return new Promise((res) => {
    const w = h('div', { class: 'sdcurtain' + (kind ? ' ' + kind : '') }, h('i', { class: 'cl' }), h('i', { class: 'cr' })); document.body.append(w);
    setTimeout(() => { w.remove(); res(); }, 1700 * scale + 100);
  });
}
function floatText(rect, text, cls) {
  const e = h('div', { class: 'float ' + cls }, text); e.style.left = rect.left + rect.width / 2 + 'px'; e.style.top = rect.top + rect.height * 0.3 + 'px'; document.body.append(e); setTimeout(() => e.remove(), 1200);
}
const atkOpt = (e, d) => Object.assign((e.atk != null && d ? { atk: e.atk, atkCls: e.atk > d.atk ? 'up' : e.atk < d.atk ? 'down' : '' } : {}), d && d.id === 'hsandroid' && e.p != null && App.game ? { hsN: W3.hsHeroN(App.game, e.p) } : {});   // 破壊/手札戻しの瞬間まで、強化・弱体後の攻撃力のまま見せる
function ghost(def, rect, cls, o = {}) {
  const g = cardEl(def, Object.assign({ cls: 'ghost ' + cls }, o)); g.style.cssText = `position:fixed;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;--cw:${rect.width}px;z-index:40;pointer-events:none`;
  document.body.append(g); setTimeout(() => g.remove(), cls === 'atkghost' ? 1500 : 1100); return g;
}
function banner(def, label, cls) {
  const fxsrc = cls === 'spell' ? UIA.fx_spell : cls === 'trap' ? UIA.fx_trap : null; const fxi = fxsrc ? h('img', { class: 'fxspin', src: fxsrc, alt: '' }) : '';
  const b = h('div', { class: 'banner ' + cls }, fxi, def ? cardEl(def, { cls: 'big' }) : '', h('div', { class: 'bl' }, label)); $app.append(b); setTimeout(() => b.remove(), 1500);
}
function fxImg(name, rect, scale, dur) {
  if (!UIA[name]) return; const s = Math.max(90, rect.width * scale);
  const i = h('img', { class: 'fximg', src: UIA[name], alt: '' }); i.style.cssText = `left:${rect.left + rect.width / 2 - s / 2}px;top:${rect.top + rect.height / 2 - s / 2}px;width:${s}px;height:${s}px;animation-duration:${Math.max(0.15, dur / 1000)}s`;
  document.body.append(i); setTimeout(() => i.remove(), dur + 300);
}
function negMark() {   // 無効の演出: カードに「⊘」(円+斜線)が打ち込まれ、カードは灰色に沈む
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('class', 'negmark');
  svg.innerHTML = '<circle class="nm-ring" cx="50" cy="50" r="40" pathLength="100"/><line class="nm-slash" x1="22" y1="22" x2="78" y2="78" pathLength="100"/>'; return svg;
}
function showEffect(def, label, cls, text, target, owner) {
  return new Promise((resolve) => {
    const fxsrc = cls === 'spell' ? UIA.fx_spell : cls === 'trap' ? UIA.fx_trap : null;
    const ov = h('div', { class: 'efx ' + cls },   // 読みやすさ重視: 文字(見出し・効果文)を上、イラストを下に置く
      h('div', { class: 'bl' }, label), h('div', { class: 'etext' }, text), target ? h('div', { class: 'etarget' }, `対象: ${target}`) : '',
      h('div', { class: 'efxc' }, fxsrc ? h('img', { class: 'fxspin', src: fxsrc, alt: '' }) : '', def ? cardEl(def, { cls: 'big', hsN: def.id === 'hsandroid' && owner != null && App.game ? W3.hsHeroN(App.game, owner) : null }) : '', cls === 'neg' ? negMark() : ''), h('div', { class: 'etap' }, 'タップして続ける'));
    let done = false; const fin = () => { if (done) return; done = true; ov.remove(); if (App.efxCur && App.efxCur.ov === ov) App.efxCur = null; resolve(); };
    App.efxCur = { ov, fin };   // 再描画で表示が消えても、演出が止まらないよう、render()が付け直す
    ov.addEventListener('click', fin); $app.append(ov);
    if (SPEED() < 0.1) setTimeout(fin, 30);    // テスト用の高速モードでは自動で進める
  });
}
function caption(text, cls) { const c = h('div', { class: 'cap ' + (cls || '') }, text); $app.append(c); setTimeout(() => c.remove(), 1400); }
function pulse(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), 900); }
function setHpDom(p, hp) {
  App.hpShown[p] = hp; const t = document.querySelector(`[data-hp="${p}"]`), f = document.querySelector(`[data-hpfill="${p}"]`);
  if (t) t.textContent = `HP ${Math.max(0, hp)}`; if (f) { f.style.width = Math.max(0, Math.min(100, hp * 100 / hpMax(p))) + '%'; f.classList.toggle('over', hp > hpMax(p)); }   // 1000超は、バーを満タンのまま金色に光らせる
}
/* 演出の1コマごとに、盤面をその時点の写し(engineのviewSnap)で描き直す: 先に決まった処理を、画面だけ先取りして見せない */
function viewSig(vg) { return [vg.turn, vg.active, vg.phase, vg.over ? 1 : 0, vg.p[0].hp, vg.p[1].hp].join(':') + '#' + vg.p.map((P) => [P.deck.length, P.grave.length, P.traps.length, P.extra.length, P.power, P.nut, P.hand.map((i) => i.uid).join(','), P.field.map((m) => m.uid + '@' + m.slot + ':' + vg.atk(m)).join(',')].join('|')).join('//'); }
function applyView(vg) {
  if (!vg || App.screen !== 'game') return; const sig = viewSig(vg); if (App.viewSig === sig) return; App.viewSig = sig;
  const root = document.querySelector('.game'); if (!root) return;
  const me = App.spectate ? 'P1' : 'あなた', op = App.spectate ? 'P2' : 'CPU';
  App.hpShown = [vg.p[0].hp, vg.p[1].hp];   // HPもその時点の写しから取る(演出中の古い値が残って、1000などに戻って見えるのを防ぐ)
  const nb = h('div', { class: 'board' }, hpBar(vg, 1, op), fieldRow(vg, 1, false), h('div', { class: 'mid' }, infoPanel(vg)), fieldRow(vg, 0, true), hpBar(vg, 0, me));
  const ob = root.querySelector('.board'); if (ob) ob.replaceWith(nb); fitRows();
  App.viewNow = vg; bgUpdate();
  App.viewNow = vg; const ot = root.querySelector('.top'); if (ot) ot.replaceWith(topBar(vg)); const oa = root.querySelector('.actions'); if (oa && !App.replay) oa.replaceWith(actionBar(App.game));   // 上のバーと操作ボタンの帯も、その時点に合わせる
  if (!App.spectate) { const oh = root.querySelector('.hand'); if (oh) { const hx = oh.scrollLeft, nh = handRow(vg); oh.replaceWith(nh); if (hx) nh.scrollLeft = hx; } }
}
async function playFx(evs) {
  const gen = App.fxGen = (App.fxGen || 0) + 1;   // 演出の世代: メニュー・ログを押したら進めて、残りの演出を打ち切る
  const g = App.game, D = g.defs; const sp = SPEED();
  const total = evs.reduce((a, e) => a + (DUR[e.t] || 400), 0); const scale = Math.max(0.3, Math.min(1, 5200 / Math.max(1, total))) * sp;
  const SNAP = evs.length > 0 && evs.every((e) => e.snap); App.viewSig = null;   // 写しがあれば、1コマごとに盤面を描き直す(下の「隠す・残像」の先回り処理は不要)
  const snapAt = (j) => (j < evs.length ? evs[j].snap : g);
  if (SNAP) applyView(snapAt(0));
  // 事前準備: 新しく召喚されるモンスターは出番まで隠し、HP表示は演出前の値に
  if (!SNAP) for (const e of evs) if (e.t === 'summon') { const el = byUid(e.uid); if (el) el.style.visibility = 'hidden'; }
  // 引いたカードも、ドローの演出の順番が来るまで手札に出さない(相手ターン中に次の自分のドローが先に見えないように)
  if (!SNAP && !App.spectate) for (const e of evs) if (e.t === 'draw' && e.p === 0) for (const u of e.uids) { const el = byUid(u); if (el) el.style.visibility = 'hidden'; }
  const first = [null, null]; for (const e of evs) if ((e.t === 'damage' || e.t === 'heal') && first[e.p] == null) first[e.p] = e.t === 'damage' ? e.hp + e.amt : e.hp - e.amt;
  for (const p of [0, 1]) if (first[p] != null) setHpDom(p, first[p]);
  const who = (p) => (App.spectate ? `P${p + 1}` : p === 0 ? 'あなた' : 'CPU');
  // 事前準備2: 盤面は処理後の状態で描かれるので、破壊/手札戻しされるカードは、その演出の順番まで元の位置に残す
  const phantoms = new Map(); const summoned = new Set();
  evs.forEach((e, k) => {
    if (e.t === 'summon') summoned.add(e.p + ':' + e.id);
    if (!SNAP && (e.t === 'destroy' || e.t === 'bounce') && e.slot != null && !summoned.has(e.p + ':' + e.id) && D[e.id]) {
      try { const r = slotRect(e.p, e.slot); const ph = cardEl(D[e.id], Object.assign({ cls: 'phantom' }, atkOpt(e, D[e.id]))); ph.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;--cw:${r.width}px;z-index:20;pointer-events:none`; document.body.append(ph); phantoms.set(k, ph); } catch (err) { /* 位置が取れなければ残さない */ }
    }
  });
  const dropPhantom = (k) => { const ph = phantoms.get(k); if (ph) { ph.remove(); phantoms.delete(k); } };
  for (let k = 0; k < evs.length; k++) {
    if (App.fxGen !== gen) { for (const [, ph] of phantoms) ph.remove(); break; }   // メニュー・ログで打ち切られた
    const e = evs[k]; if (e.t === 'destroy' || e.t === 'bounce') dropPhantom(k);
    if (SNAP) applyView(snapAt(['summon', 'draw', 'destroy', 'bounce', 'banish'].includes(e.t) ? k + 1 : k));   // 出る・消える系は「その後」、他は「その時点」の盤面
    const dur = (DUR[e.t] || 400) * scale; let run = true;
    if ((TUT.on || TUT.fixed) && !App.spectate) tutWatch(e);
    switch (e.t) {
      case 'turn': { AV.turnP = e.p; avPose('idle'); const mine = !App.spectate && e.p === 0; const b = h('div', { class: 'turnb ' + (mine ? 'me' : 'cpu') }, `ターン${e.turn}  ${who(e.p)}の番`); $app.append(b); setTimeout(() => b.remove(), 1300); try { if (App.game && ccOn(App.game, e.p)) ccFx(false); } catch (x) {} break; }
      case 'draw': if (e.p === 1) avPose('draw', 750); if (!App.spectate && e.p === 0) for (const u of e.uids) { const el = byUid(u); if (el) { el.style.visibility = ''; pulse(el, 'fx-draw'); } } else run = false; break;
      case 'summon': { if (e.p === 1) avPose('summon', 850); const el = byUid(e.uid); if (el) { el.style.visibility = ''; pulse(el, 'fx-summon'); fxImg('fx_summon', el.getBoundingClientRect(), 2.2, 800 * scale); } caption(`${who(e.p)}：${D[e.id].name}を${e.how === 'normal' ? '召喚' : '特殊召喚'}`, e.p === 0 ? 'me' : 'cpu'); break; }
      case 'attack': {
        let a = byUid(e.au); if (!a && e.as != null) { a = ghost(D[e.aid], slotRect(e.p, e.as), 'atkghost'); a.style.position = 'fixed'; }   // 攻撃側が倒されて消えていても動きは見せる
        if (!a) break; const ar = a.getBoundingClientRect(); let tr;
        if (e.tu && byUid(e.tu)) tr = byUid(e.tu).getBoundingClientRect(); else if (e.tu && e.ts != null) tr = slotRect(e.tp, e.ts); else {   // 対象が倒されて盤面から消えていても、その場所へ向かって攻撃する
           const hb = document.querySelector(`[data-hpbox="${e.tp}"]`); tr = hb ? hb.getBoundingClientRect() : ZERO_RECT; }
        const dx = (tr.left + tr.width / 2 - ar.left - ar.width / 2) * 0.8, dy = (tr.top + tr.height / 2 - ar.top - ar.height / 2) * 0.8;
        a.style.zIndex = 30; if (a.style.position !== 'fixed') a.style.position = 'relative'; if (dur > 20) a.animate([{ transform: 'none' }, { transform: 'translate(0,0) scale(1.18)', offset: 0.2 }, { transform: `translate(${dx}px,${dy}px) scale(1.25)`, offset: 0.55 }, { transform: 'none' }], { duration: dur, easing: 'ease-in-out' });
        if (e.p === 1) avPose('summon', 700); caption(`${who(e.p)}：${a.querySelector('.nm').textContent} で${e.tu ? '攻撃' : 'ダイレクトアタック'}`, e.p === 0 ? 'me' : 'cpu');
        await sleep(dur * 0.5); if (UIA.fx_impact) fxImg('fx_impact', tr, 2.0, 600 * scale); else { const imp = h('div', { class: 'impact' }); imp.style.left = tr.left + tr.width / 2 + 'px'; imp.style.top = tr.top + tr.height / 2 + 'px'; document.body.append(imp); setTimeout(() => imp.remove(), 600); } await sleep(dur * 0.5); continue;
      }
      case 'damage': { if (e.p === 1) avPose('hit', 800); const hb = document.querySelector(`[data-hpbox="${e.p}"]`); if (hb) { floatText(hb.getBoundingClientRect(), `-${e.amt}`, 'dmg'); pulse(hb, 'fx-hit'); } setHpDom(e.p, e.hp); break; }
      case 'finale': { try { if (App.game && ccOn(App.game, e.p)) ccFx(true); } catch (x) {} const hb = document.querySelector(`[data-hpbox="${e.p}"]`); if (hb) { floatText(hb.getBoundingClientRect(), '> 上演()', 'heal'); pulse(hb, 'fx-heal'); } break; }
      case 'heal': { const hb = document.querySelector(`[data-hpbox="${e.p}"]`); if (hb) { floatText(hb.getBoundingClientRect(), `+${e.amt}`, 'heal'); pulse(hb, 'fx-heal'); } setHpDom(e.p, e.hp); break; }
      case 'destroy': { const r = slotRect(e.p, e.slot); ghost(D[e.id], r, e.reason === 'battle' ? 'break' : 'burn', atkOpt(e, D[e.id])); fxImg('fx_break', r, 2.4, 800 * scale); break; }
      case 'banish': { const r = slotRect(e.p, e.slot); if (D[e.id] && D[e.id].sd) { ghost(D[e.id], r, 'sdfade', atkOpt(e, D[e.id])); if (dur > 20) sdFarewell(e, r, scale); if (e.lone && dur > 20) sdHush(); } else ghost(D[e.id], r, 'dust', atkOpt(e, D[e.id])); break; }
      case 'bounce': { const r = slotRect(e.p, e.slot); ghost(D[e.id], r, 'fly', atkOpt(e, D[e.id])); break; }
      case 'magic': await showEffect(D[e.id], `${who(e.p)}：魔法として発動`, 'spell', D[e.id].magic.text, e.tn, e.p); continue;
      case 'trapset': { const chip = document.querySelector(`.game [data-trap="${e.p}"]`); if (chip) pulse(chip, 'fx-set'); caption(`${who(e.p)}：罠をセット`, e.p === 0 ? 'me' : 'cpu'); break; }
      case 'trapact': await showEffect(D[e.id], `${who(e.p)}：罠発動!`, 'trap', D[e.id].trap.text, e.tn, e.p); continue;
      case 'negate': await showEffect(D[e.id], '効果は無効になった!', 'neg', `「${D[e.id].name}」の効果は打ち消された。`, null); continue;
      case 'fizzle': caption('対象が消失 — 不発', 'neg'); break;
      case 'effect': await showEffect(D[e.id], `${who(e.p)}：モンスター効果発動`, 'eff', D[e.id].monster.text, e.tn, e.p); continue;
      case 'mod': { const el = byUid(e.uid); if (el) { floatText(el.getBoundingClientRect(), (e.amt > 0 ? '+' : '') + e.amt, e.amt > 0 ? 'up' : 'down'); pulse(el, e.amt > 0 ? 'fx-up' : 'fx-down'); } else run = false; break; }
      case 'kxEat': { const hb = document.querySelector(`[data-hpbox="${e.p}"]`); const nm = (defs()[e.id] || {}).name || e.id; if (hb) { const r = hb.getBoundingClientRect(); floatText(r, e.hit ? `喰らう: ${nm}` : `自分を喰った…`, e.hit ? 'heal' : 'down'); if (!e.hit) pulse(hb, 'fx-hit'); } caption(`${who(e.p)}：【喰らう】${e.deck ? 'デッキから' : '墓地から'}${nm}を除外${e.hit ? '' : '(外れ)'}`, 'eff'); break; }
      case 'dbanish': { const hb = document.querySelector(`[data-hpbox="${e.p}"]`); if (hb) { const r = hb.getBoundingClientRect(); floatText(r, `山札 -${e.n} 除外`, 'down'); pulse(hb, 'fx-hit'); for (let i = 0; i < Math.min(5, e.n); i++) { const c = h('div', { class: 'dbcard' }); c.style.cssText = `left:${r.left + r.width * 0.45 + i * 6}px;top:${r.top + r.height / 2 - 14}px`; $app.append(c); if (dur > 20) c.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${(i - 2) * 22}px,-26px) rotate(${(i - 2) * 14}deg) scale(1.1)`, opacity: 1, offset: 0.35 }, { transform: `translate(${(i - 2) * 30}px,-52px) rotate(${(i - 2) * 22}deg) scale(.6)`, opacity: 0 }], { duration: 700 * scale, easing: 'ease-out' }); setTimeout(() => c.remove(), 760 * scale + 20); } } caption(`${who(e.p)}：${e.why || '山札'}で山札${e.n}枚を除外(残り${e.left}枚)`, 'eff'); break; }
      case 'mill': { const hb = document.querySelector(`[data-hpbox="${e.p}"]`); if (hb) { floatText(hb.getBoundingClientRect(), `山札 -${e.n}`, 'down'); pulse(hb, 'fx-hit'); } caption(`${who(e.p)}：山札${e.n}枚が墓地へ`, 'eff'); break; }
      case 'fusionAnn': { const d = D[e.id]; if ((e.id === 'xsdlone' || e.id === 'hsxlast') && SPEED() >= 0.1) await sdCurtain(scale, e.id === 'hsxlast' ? 'hsdoor' : ''); const mats = `${e.promo ? '昇格元' : '素材'}: ${e.mats.map((id) => D[id].name).join('・')}`; const trig = !!(d.monster.on && d.monster.on.SUMMON); await showEffect(d, `${who(e.p)}：${e.promo ? '昇格(プロモーション)' : e.god ? '神降臨' : '合成召喚'}`, 'eff', trig ? mats : `${d.monster.text}　【${mats}】`); continue; }   // 召喚時効果があるカードは、このあとの「効果発動」の表示で効果を見せる
      case 'fusion': { const row = fieldRowEl(e.p), rr = row ? row.getBoundingClientRect() : null; let tr = null; try { if (e.to != null) tr = slotRect(e.p, e.to); } catch (er) { /* 枠が見つからなければ列の中央 */ }
        const cx = tr ? tr.left + tr.width / 2 : rr ? rr.left + rr.width / 2 : innerWidth / 2, cy = tr ? tr.top + tr.height / 2 : rr ? rr.top + rr.height / 2 : innerHeight / 2;
        for (const mt of e.mats) { const r = slotRect(e.p, mt.slot); const orb = h('div', { class: 'fuseorb' }); orb.style.cssText = `left:${r.left + r.width / 2 - 10}px;top:${r.top + r.height / 2 - 10}px`; $app.append(orb); requestAnimationFrame(() => { orb.style.transition = `transform ${Math.max(60, 480 * scale)}ms ease-in, opacity ${Math.max(60, 480 * scale)}ms ease-in`; orb.style.transform = `translate(${cx - r.left - r.width / 2}px,${cy - r.top - r.height / 2}px) scale(.4)`; orb.style.opacity = '.2'; }); setTimeout(() => orb.remove(), Math.max(120, 700 * scale)); }
        caption(`${who(e.p)}：合成召喚!`, e.p === 0 ? 'me' : 'cpu'); break; }
      case 'ncTake': { try { if (e.slot != null) floatText(slotRect(e.p, e.slot), `徴兵 ATK${e.atk}`, 'heal'); } catch (er) { /* 枠なし */ } caption(`${who(e.p)}：相手の墓地から「${e.name}」を除外して徴兵(ATK${e.atk})`, e.p === 0 ? 'me' : 'cpu'); break; }
      case 'meGain': { try { if (e.slot != null) floatText(slotRect(e.p, e.slot), e.label + '系', 'heal'); } catch (er) { /* 枠なし */ } caption(`${who(e.p)}：食べた「${e.name}」は ${e.label}系 → ${e.gain}`, e.p === 0 ? 'me' : 'cpu'); break; }
      case 'guard': { const r = slotRect(e.p, e.slot); floatText(r, '🛡 耐性', 'down'); break; }
      case 'mimic': { const el = byUid(e.uid); const r = el ? el.getBoundingClientRect() : slotRect(e.p, e.slot); const cx = Math.min(Math.max(r.left + r.width / 2, 92), innerWidth - 92); floatText({ left: cx, width: 0, top: r.top, height: r.height }, 'ATK ' + e.v, 'up'); if (el) pulse(el, 'fx-up'); break; }   // 2026-12-29 超越模倣: 戦闘の計算に使われた攻撃力を、その場で見せる
      case 'nut': { const box = document.querySelector(`[data-nut="${e.p}"]`); if (box) { const r = box.getBoundingClientRect(); floatText(r, e.amt > 0 ? `+${e.amt}🌿` : `${e.amt}🌿`, e.amt > 0 ? 'heal' : 'down'); pulse(box, e.amt > 0 ? 'fx-heal' : 'fx-down'); box.querySelectorAll('.nutcells i').forEach((c, i) => c.classList.toggle('on', i < e.now)); const v = box.querySelector('.nutv'); if (v) v.textContent = `${e.now}/6`; } break; }
      case 'power': { const box = document.querySelector(`[data-pow="${e.p}"]`); if (box) { const r = box.getBoundingClientRect(); floatText(r, e.amt > 0 ? `+${e.amt}⚡` + (e.turn ? ' ターン開始' : '') : `${e.amt}⚡`, e.amt > 0 ? 'heal' : 'down'); pulse(box, e.amt > 0 ? 'fx-heal' : 'fx-down'); } if (e.amt > 0 && e.p === 0 && e.turn) caption('電力 +1(ターン開始)', 'me'); break; }
      case 'control': { caption(`${who(e.p)}：${D[e.id].name}を支配!(ターン終了まで)`, e.p === 0 ? 'me' : 'cpu'); break; }
      case 'release': { caption(`${D[e.id].name} が持ち主の場に戻った`, 'eff'); break; }
      case 'forced': { caption(`同士討ち! ${D[e.aid].name}が戦う`, 'eff'); break; }
      case 'freeze': { const el = byUid(e.uid); if (el) { floatText(el.getBoundingClientRect(), '❄ 凍結', 'down'); pulse(el, 'fx-down'); } break; }
      case 'search': if (e.p === 0 || App.spectate) caption(`${who(e.p)}：${D[e.id].name}をサーチ`, 'eff'); else caption(`${who(e.p)}：サーチ`, 'eff'); break;
      default: run = false;
    }
    if (run) await sleep(dur);
  }
  for (const ph of phantoms.values()) ph.remove();
}
preloadRest();
/* タップで拡大される可能性のある札(手札・盤面など、画面に出ている札)の大きい絵(512px)を、起動直後から裏で先読みする(必要な読み込みが済んでから)(プレビュー版のみ。再描画は起こさない) */
const _zp = new Set();
const ZOOM_PREFETCH = false;   // 2026-12-26 軽量化: 512pxは拡大表示のときだけ取得する(画面に出た札の512pxを毎秒先読みしていたのをやめた。拡大した直後は320pxを出しておき、届いたら差し替える)
function zoomPrefetch() { if (!ZOOM_PREFETCH || !globalThis.CARD_MID || App.screen !== 'game') return; let n = 0; globalThis.__ARTPRE = 1; try { for (const el of document.querySelectorAll('.art[data-aid]')) { const k = el.dataset.aid; if (!k || _zp.has(k)) continue; _zp.add(k); void globalThis.CARD_ART[k]; if (++n >= 12) break; } } finally { globalThis.__ARTPRE = 0; } }
setInterval(zoomPrefetch, 1000);
/* 札絵が遅れて届いたとき、開いているモーダル(バインダー・デッキ構築)は作り直さず、絵の無い札だけその場で差し替える(573枚を描き直すと点滅して重い) */
function artRefresh() { let n = 0; document.querySelectorAll('.dpface[data-fid]').forEach((el) => { if (el.style.backgroundImage) return; const M = globalThis.CARD_MID, k = el.dataset.fid, u = M && k in M ? M[k] : globalThis.CARD_ART && globalThis.CARD_ART[k]; if (!u) return; el.style.backgroundImage = `url(${u})`; el.classList.remove('wait'); n++; });   /* デッキ一覧(あなたのデッキ/相手のデッキ)は、絵が届くたびに描き直さず、その場で差し替える(描き直しがちらつきの原因) */ document.querySelectorAll('.art[data-aid]').forEach((el) => { if (el.style.backgroundImage) return; const T = globalThis.CARD_THUMB, M = globalThis.CARD_MID, k = el.dataset.aid, u = el.closest('.bnd') && T && k in T ? T[k] : M && k in M ? M[k] : globalThis.CARD_ART[k]; if (!u) return; el.style.backgroundImage = `url(${u})`; el.style.backgroundSize = 'cover'; el.style.backgroundPosition = 'center'; el.textContent = ''; el.querySelectorAll('.embimg,.emb').forEach((x) => x.remove()); n++; }); return n; }

/* ---------------- 初回案内(初見の人向け) ----------------
 * 初回だけ: ①開始前の1画面案内 ②相手の番の字幕 ③自分の最初の3手を光らせる。どこでもスキップでき、メニュー(≡ / メニュー画面)から再表示できる。
 * 保存: localStorage 'w3tutskip'。対戦処理には触れず、見た目と文言だけを足す。 */
const TUT = { on: false, seen: {}, firstTurn: null, fixed: false };
function tutWanted() {
  try { const q = new URLSearchParams(location.search); if (q.get('tut') === '1') return true; if (q.get('notut') === '1' || q.get('story') || q.get('deck') || q.get('view') || navigator.webdriver) return false; } catch (e) { /* 既定へ */ }
  return !LS.get('w3tutskip', false);
}
function tutIntro(onGo, reshow) {
  document.querySelectorAll('.tutov').forEach((e) => e.remove());
  const close = (guide) => { if (reshow && !guide) { if (chk.checked) LS.set('w3tutskip', true); ov.remove(); return; } if (chk.checked) LS.set('w3tutskip', true); ov.remove(); App.tutRun = !!guide; TUT.on = !!guide; TUT.seen = {}; TUT.firstTurn = null; TUT.watchDone = false; TUT.hit = false; onGo(); };
  const chk = h('input', { type: 'checkbox' });
  const role = (c, name, sub) => h('div', { class: 'tutrole ' + c }, h('b', null, name), h('span', null, sub));
  const ov = h('div', { class: 'tutov', onclick: () => { if (!reshow) close(true); } }, h('div', { class: 'tutbox' },
    h('div', { class: 'tuth' }, '一枚三役カードバトル'),
    (globalThis.UI_ART && globalThis.UI_ART.intro_hero) ? h('img', { class: 'tuthero', src: globalThis.UI_ART.intro_hero, alt: '1枚のカードが、召喚・呪文・仕掛けの3つに分かれる', draggable: 'false' }) : '',   /* 2026-12-26: 文字だけだとカードゲームだと伝わらないので、絵を1枚(左=召喚の金、中=呪文の青、右=仕掛けの紫。下の3つの枠と同じ並び) */
    h('div', { class: 'tutbig' }, '1枚のカードを、', h('br'), '3通りに使う'),
    h('div', { class: 'tutroles' }, role('M', '召喚', '場に出して戦う'), role('S', '呪文', '1回きりの効果'), role('T', '仕掛け', '伏せて待ち伏せ')),
    h('div', { class: 'tutwin' }, '相手のHPを0にしたら勝ち'),
    h('div', { class: 'tutnext' }, 'まず、相手の番を見てみよう'),
    h('button', { class: 'primary tutgo', onclick: (e) => { e.stopPropagation(); close(true); } }, 'はじめる'),
    h('button', { class: 'tutskip', onclick: (e) => { e.stopPropagation(); close(false); } }, 'スキップ'),
    h('label', { class: 'tutchk', onclick: (e) => e.stopPropagation() }, chk, ' もう表示しない')));
  document.body.append(ov);
}
function tutReplay() {   // 設定から再表示: 案内→新しい対戦(案内つき)
  document.querySelectorAll('.tutsub').forEach((e) => e.remove());
  tutIntro(() => { try { startGame(); } catch (e) { console.error(e); } }, true);
}
function tutSub(text) {
  document.querySelectorAll('.tutsub').forEach((e) => e.remove());
  if (App.screen !== 'game' || App.modal) return;   // 対戦画面を離れている(メニュー・構築・バインダーなど)間は、案内の吹き出しを出さない
  const el = h('div', { class: 'tutsub' }, text); document.body.append(el); setTimeout(() => el.remove(), 5200);
}
function tutWatch(e) {
  if (TUT.fixed && e.t === 'trapact' && e.p === 0 && !TUT.seen.fire) { TUT.seen.fire = 1; tutSub('伏せておいた「仕掛け」が発動! 相手の攻撃を防いだ'); return; }
  if (TUT.fixed && e.t === 'trapset' && e.p === 0 && !TUT.seen.setd) { TUT.seen.setd = 1; tutSub('仕掛けは裏向きで伏せる。相手の攻撃などに反応して発動する'); return; }   // 相手の最初の番: 召喚・呪文・仕掛けを、それぞれ初めて見たときに一言添える
  if (e.p !== 1 || TUT.watchDone) return;
  const m = e.t === 'magic' ? ['S', '相手は同じカードを「呪文」として使った'] : e.t === 'summon' && e.how === 'normal' ? ['M', '相手はカードを「召喚」して、場に出した'] : e.t === 'trapset' ? ['T', '相手は「仕掛け」として伏せた(条件がそろうと発動)'] : null;
  if (!m || TUT.seen[m[0]]) return; TUT.seen[m[0]] = 1; tutSub(m[1]);
}
function tutStep() {   // 案内の今の手。通常: 0=手札 1=召喚 2=次へ。固定の一戦: 3=自分の召喚体 4=相手 5=攻撃ボタン 6=魔導士 7=呪文ボタン 8=攻撃を終える 9=盾持ち 10=仕掛けボタン 11=ターン終了。それ以外は -1
  if (!TUT.on || App.spectate || !App.game || !App.req || App.game.active !== 0) return -1;
  const g = App.game, t = App.req.type, P = g.p[0], ins = App.insp, hasIn = (id) => P.hand.some((c) => c.id === id);
  if (t === 'attack' && TUT.fixed) { if (App.sel != null) { if (ins && ins.kind === 'opp') { TUT.hit = true; return 5; } return 4; } return TUT.hit ? 8 : 3; }
  if (t === 'set' && TUT.fixed) { if (TUT.firstTurn == null || TUT.firstTurn !== g.turn) { TUT.on = false; return -1; } if (P.traps.length > 0 || !hasIn('tutshield')) return 11; return ins && ins.kind === 'hand' && ins.def.id === 'tutshield' ? 10 : 9; }
  if (t !== 'prepare') return -1;
  if (TUT.firstTurn == null) TUT.firstTurn = g.turn; if (TUT.firstTurn !== g.turn) { TUT.on = false; return -1; }
  if (TUT.fixed && P.summons > 0 && hasIn('tutmage') && !P.grave.some((c) => c.id === 'tutmage')) return ins && ins.kind === 'hand' && ins.def.id === 'tutmage' ? 7 : 6;
  if (P.summons > 0) return 2;
  return ins && ins.kind === 'hand' && (!TUT.fixed || ins.def.id === 'tutbrute') ? 1 : 0;
}
function tutHint(first) {
  const st = tutStep(); if (st < 0) return null;
  const x = h('b', { class: 'tutx', onclick: () => { TUT.on = false; render(); } }, ' ✕案内を消す');
  return [st === 6 ? '③ 呪文を試そう: 「見習い魔導士」をタップ' : st === 7 ? '④ 「呪文」ボタンを押す(1枚ドロー)' : st === 3 ? '⑥ 自分の召喚体をタップ' : st === 4 ? '⑦ 攻撃する相手をタップ' : st === 5 ? '⑧ 「攻撃」ボタンを押す' : st === 8 ? '⑨ 「攻撃を終える」を押す' : st === 9 ? '⑩ 仕掛けを試そう: 「盾持ちの兵」をタップ' : st === 10 ? '⑪ 「仕掛け」ボタンを押す(伏せる)' : st === 11 ? '⑫ 「ターン終了」を押す' : st === 0 ? (TUT.fixed ? '① 光っている「大剣の戦士」をタップ' : '① 手札のカードをタップ') : st === 1 ? '② 「召喚」ボタンを押す' : first ? '⑤ 「仕掛けの配置へ進む」を押す' : '⑤ 「攻撃へ進む」を押す', x];
}
function tutApply() {
  document.querySelectorAll('.tutglow').forEach((e) => e.classList.remove('tutglow'));
  if (TUT.fixed && App.req && App.req.type === 'trap' && !TUT.seen.fire && App.screen === 'game') {   // 相手の攻撃に、伏せた仕掛けを発動する場面
    if (!TUT.seen.ask) { TUT.seen.ask = 1; tutSub('相手が攻撃してきた! 伏せた仕掛けを発動しよう'); }
    document.querySelectorAll('button.use.T').forEach((e) => e.classList.add('tutglow'));
  }
  if (TUT.fixed && TUT.seen.fire && !TUT.seen.bye && App.game && !App.game.over && App.game.active === 0 && App.req && App.req.type === 'prepare') { TUT.seen.bye = 1; tutSub('基本は以上! あとは相手のHPを0にしよう'); }
  if (!TUT.on || !App.game || App.screen !== 'game') return;
  TUT.watchDone = true;   // 演出が終わって操作を待つ状態になった = 相手の番の見せ場は終わり
  if (App.game.over) { TUT.on = false; return; }
  const rt = App.req && App.game.active === 0 ? App.req.type : null;
  if (TUT.firstTurn != null && rt === 'set' && !TUT.fixed) { TUT.on = false; return; }
  if (TUT.firstTurn != null && rt === 'attack' && !TUT.fixed) { TUT.on = false; tutSub('味方のカードをタップして、攻撃する相手を選ぼう'); return; }
  const st = tutStep(); if (st < 0) return;
  const hn = document.querySelector('.actions .hint'); if (hn) hn.classList.add('tuthint');
  const q = (sel) => document.querySelectorAll(sel).forEach((e) => e.classList.add('tutglow'));
  if (st === 3) q('.field .card.can'); else if (st === 4) q('.card.target'); else if (st === 5) q('.atkbtn'); else if (st === 6 || st === 9) { const id = st === 6 ? '見習い魔導士' : '盾持ちの兵'; document.querySelectorAll('.hand .card').forEach((e) => { if (e.textContent.includes(id)) e.classList.add('tutglow'); }); } else if (st === 7) q('.info .tagbtn.S:not([disabled])'); else if (st === 10) q('.info .tagbtn.T:not([disabled])'); else if (st === 8 || st === 11) q('.actions button.primary:not(.waitbtn)'); else if (st === 0) q(TUT.fixed ? '.hand .card:first-child' : '.hand .card.can'); else if (st === 1) q('.info .tagbtn.M:not([disabled])'); else q('.actions button.primary:not(.waitbtn)');
}
globalThis.__W3UI = { TUT, tutIntro, effectLines, artRefresh, App, render, answer, undo, startGame, markTerms, showEffect, playFx, run, colFinish, colS, colOrphans, BG_RULES, BGL, bgState: () => ({ cur: bgCur, pre: !!bgPreG }) };   // テスト用フック
/* 港南市(ストーリーのマップ)から来たとき: ?deck=<相手のデッキID>&story=<相手のid>&back=<戻り先URL>
 * - 相手デッキを指定し、収集(ストーリー)モードで即対戦。自分のデッキは、持っているカードで組めていればそのまま、組めなければ最初の「始まりの国」。
 * - 終わったら「マップへ戻る」で back に ?result=win|lose&npc=<id> を付けて戻る(中断は result なし)。 */
function hpMax(p) { try { const x = App.game && App.game.p[p]; return (x && x.hp0) || 1000; } catch (e) { return 1000; } }
function mapBack(kind) {
  const m = App.mapBattle; if (!m) return; const u = m.back + (m.back.includes('?') ? '&' : '?') + (kind ? 'result=' + kind + '&npc=' + encodeURIComponent(m.npc) : 'npc=' + encodeURIComponent(m.npc) + '&quit=1');
  location.href = u;
}
(function () {
  let q; try { q = new URLSearchParams(location.search); } catch (e) { return; }
  { /* マップのメニューから: ?view=binder|deck&back=<マップ> で、ストーリーのバインダー/デッキ構築だけを開く。閉じるとマップへ戻る */
    const view = q.get('view'); if (view === 'binder' || view === 'deck') {
      let vb = q.get('back') || ''; try { const u = new URL(vb, location.href); vb = (u.origin === location.origin || /^https:\/\/([a-z0-9-]+\.)*claude\.ai$/.test(u.origin)) ? u.href : ''; } catch (e) { vb = ''; }
      if (!vb) return; COL().mode = 'story'; const s = colS(), P1 = presetsNow(), D1 = defs();
      s.decks = s.decks || {}; for (const k of (q.get('won') || '').split(',')) if (P1[k]) s.decks[k] = 1;
      for (const id of (q.get('give') || '').split(',')) if (D1[id] && !D1[id].token) { s.owned[id] = 1; s.seen[id] = 1; }
      colSave(); App.viewHold = true; { const st = document.createElement('style'); st.textContent = '.game{visibility:hidden!important}'; document.head.appendChild(st); }   // 裏の対戦画面は隠す(上のボタンが、窓の✕に重ならないように)
      const open = () => { App.bndScroll = 0; App.modal = { type: view }; App.viewBack = vb; render(); };
      if (document.readyState === 'complete') setTimeout(open, 400); else addEventListener('load', () => setTimeout(open, 400));
      return;
    }
  }
  const deck = q.get('deck'), npc = q.get('story'); if (!deck) return;
  if (!npc) { const P0 = presetsNow(); if (P0[deck] && !['tutorial', 'board', 'optima', 'random', 'custom'].includes(deck)) App.cfg.deck = deck; return; }   // 検索用ページの「このデッキで遊ぶ」: ?deck=<キー> で、自分のデッキをそれにして開始
  const P = presetsNow(); if (!P[deck] || ['board', 'optima', 'random', 'custom'].includes(deck)) return;
  let back = q.get('back') || ''; try { if (back) { const u = new URL(back, location.href); back = (u.origin === location.origin || /^https:\/\/([a-z0-9-]+\.)*claude\.ai$/.test(u.origin)) ? u.href : ''; } } catch (e) { back = ''; }
  const c = COL(); c.mode = 'story'; colS();
  App.cfg.oppDeck = deck; App.cfg.first = 'cpu';
  try { const won = (q.get('won') || '').split(',').filter((k) => P[k]); if (back && won.length) { const s = colS(); s.decks = s.decks || {}; for (const k of won) s.decks[k] = 1; colSave(); }   // マップ側で勝ったデッキ(構築済み)を、こちらでも使えるようにする
    { const D0 = defs(), give = (q.get('give') || '').split(',').filter((id) => D0[id] && !D0[id].token); if (back && give.length) { const s = colS(); for (const id of give) { s.owned[id] = 1; s.seen[id] = 1; } colSave(); } }   // マップのカードショップで買ったカード
    const my = q.get('my'); if (my && colDeckUsable(my)) App.cfg.deck = my; if (!colDeckUsable(App.cfg.deck)) App.cfg.deck = 'std'; } catch (e) { App.cfg.deck = 'std'; }
  const hv = (k) => { const v = parseInt(q.get(k), 10); return v >= 100 && v <= 3000 ? v : null; }; const php = hv('hp'), ohp = hv('ohp');   // ストーリー用: 自分/相手の初期HP(マップ経由のときだけ有効)
  if (back) App.mapBattle = { npc, back, hp: (php || ohp) ? [php || 1000, ohp || 1000] : null };
})();
App.cfg.seed = '';
try { if (tutWanted()) tutIntro(() => startGame()); else startGame(); } catch (err) {
  const b = document.createElement('div'); b.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#14110d;color:#eee;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:20px;text-align:center;font:15px sans-serif';
  b.innerHTML = '<div>起動に失敗しました。保存データが壊れている可能性があります。</div>';
  const btn = document.createElement('button'); btn.textContent = '保存データを初期化して再読み込み'; btn.style.cssText = 'padding:12px 18px;font-size:15px';
  btn.onclick = () => { try { for (const k of ['w3cfg2', 'w3custom', 'w3cards', 'w3mydecks', 'w3extra', 'w3col']) localStorage.removeItem(k); } catch (e) { /* 無視 */ } location.reload(); };
  b.append(btn); document.body.append(b); throw err; }   // ページを開いたら設定画面を挟まず即対戦開始(相手が先攻)。設定は ≡ → メニューへ戻る
})();
