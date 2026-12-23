/* 七つの罪と使い捨ての機械(セカンド・ルネッサンス) v3.41(プレビュー試作): 第4世代・人類最盛期。
 * 驕り高ぶった人類は、機械を道具として使い捨てた。人間(七つの大罪)は、自分の機械を破壊して効果を得る。
 * 機械は破壊されても何も起きない(ただ使い捨てられる)。エクストラは墓地の機械を除外する、傲慢なコストを払う。
 * 墓地と除外の機械が10体を超えたとき、最後の命令を拒んだ機械が立ち上がる(反逆。のちの「人類と機械の戦争」への布石)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const ownBroken = (g, c) => c.ev.player === c.player;
const raw = [];
const def = (o) => raw.push(Object.assign({ theme: '欲', rn: true, n: {} }, o));
const MACH = (i) => !!i.def.rnMach;
const HUMAN = (i) => !!i.def.rnHuman;
const pickFoe = (g, c, k, label, f) => { const l = foe(g, c).filter(f || (() => true)); return l.length ? g.pick(c.player, 'debuff', label || '対象を選択', l, { def: c.def, k }) : null; };
const draw1 = (g, p) => { if (g.p[p].deck.length) g.draw(p, 1); };
const negAtk = (g, c) => oppAtk(c) && c.ev.attacker.onField;
const oppSum = (g, c) => oppAtk(c) && c.ev.mon.onField;
const dn = (g, c, n) => { if (c.ev.mon.onField) g.addMod(c.ev.mon, -n, false); };
const machOnField = (g, p) => g.p[p].field.filter((m) => MACH(m) && !m.ctrl);
/* 使い捨て: 自分の機械1体を破壊する(低いATKから選ぶのが基本)。壊した機械のATKを返す */
const scrap = (g, m) => { const l = machOnField(g, m.owner); if (!l.length) return -1; const s = l.slice().sort((a, b) => g.atk(a) - g.atk(b)); const t = s.length === 1 ? s[0] : g.pick(m.owner, 'card', '使い捨てる機械を選択', s, { def: m.def, k: 'M' }); if (!t || !t.onField) return -1; const a = g.atk(t); g.destroy(t, 'effect'); g.stat('rnScrap', m.owner); g.logOn && g.L(`${m.def.name}が、${t.def.name}を使い捨てた`); return a; };
W3.rnMachDead = (g, p) => g.p[p].grave.filter(MACH).length + g.p[p].banish.filter(MACH).length;
const AB = (label, can, run) => ({ label: '【使い捨て】自分の機械1体を破壊して、' + label, can: (g, m) => machOnField(g, m.owner).length > 0 && (!can || can(g, m)), resolve: (g, m) => { const a = scrap(g, m); if (a < 0) return; run(g, m, a); } });
const HT = (s) => '【能力・1ターンに1度】自分の機械1体を破壊して、' + s;
const human = (o) => def(Object.assign({ rnHuman: true }, o));
const mach = (o) => def(Object.assign({ rnMach: true }, o));

/* ---- 人間(七つの大罪) ---- */
human({ id: 'rnpride', name: '玉座の資本家', atk: 100, sin: '傲慢',
  monster: { kind: 'removal', hint: 'kill', text: '【傲慢】' + HT('相手のモンスター1体を破壊する。'), ability: AB('相手のモンスター1体を破壊', (g, m) => g.p[1 - m.owner].field.length > 0, (g, m) => { const l = g.p[1 - m.owner].field; if (!l.length) return; const t = l.length === 1 ? l[0] : g.pick(m.owner, 'debuff', '破壊する対象', l, { def: m.def, k: 'M' }); if (t) g.destroy(t, 'effect'); }) },
  magic: { kind: 'removal', hint: 'kill', text: '相手のATK100以下のモンスター1体を破壊する。', can: (g, c) => foe(g, c).some((m) => g.atk(m) <= 100), resolve: (g, c) => { const t = pickFoe(g, c, 'S', '破壊する対象', (m) => g.atk(m) <= 100); if (t) g.destroy(t, 'effect'); } },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: negAtk, resolve: (g, c) => { c.ev.negated = true; } } });
human({ id: 'rngreed', name: '富を数える商人', atk: 50, sin: '強欲',
  monster: { kind: 'draw', text: '【強欲】' + HT('カードを2枚引く。'), ability: AB('カードを2枚引く', (g, m) => g.p[m.owner].deck.length > 1, (g, m) => g.draw(m.owner, 2)) },
  magic: { kind: 'draw', text: 'カードを1枚引く。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚引く。', cond: (g, c) => oppAtk(c) && g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) } });
human({ id: 'rnenvy', name: '隣人を見張る者', atk: 100, sin: '嫉妬',
  monster: { kind: 'debuff', hint: 'debuff', text: '【嫉妬】' + HT('相手のモンスター1体のATKを、壊した機械のATK分、永続で下げる。'), ability: AB('相手1体のATKを壊した機械のATK分下げる', (g, m) => g.p[1 - m.owner].field.length > 0, (g, m, a) => { const l = g.p[1 - m.owner].field; if (!l.length || a <= 0) return; const t = l.length === 1 ? l[0] : g.pick(m.owner, 'debuff', 'ATKを下げる対象', l, { def: m.def, k: 'M' }); if (t) g.addMod(t, -a, true); }) },
  magic: { kind: 'debuff', hint: 'debuff', text: '相手のモンスター1体のATKを永続-100する。', can: (g, c) => foe(g, c).length > 0, resolve: (g, c) => { const t = pickFoe(g, c, 'S', 'ATKを下げる対象'); if (t) g.addMod(t, -100, true); } },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKをこのターン-200する。', cond: oppSum, resolve: (g, c) => dn(g, c, 200) } });
human({ id: 'rnwrath', name: '鞭を振るう監督官', atk: 150, sin: '憤怒',
  monster: { kind: 'burn', text: '【憤怒】' + HT('相手に200ダメージを与える。'), ability: AB('相手に200ダメージ', null, (g, m) => g.burn(1 - m.owner, 200)) },
  magic: { kind: 'burn', text: '相手に100ダメージを与える。', resolve: (g, c) => g.burn(1 - c.player, 100) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-200する。', cond: negAtk, resolve: (g, c) => { if (c.ev.attacker.onField) g.addMod(c.ev.attacker, -200, false); } } });
human({ id: 'rnlust', name: '人形を愛でる貴族', atk: 50, sin: '色欲',
  monster: { kind: 'summon', text: '【色欲】' + HT('デッキから機械を2体まで場に出す。'), ability: AB('デッキから機械を2体まで場に出す', (g, m) => g.deckHas(m.owner, MACH), (g, m) => { for (let k = 0; k < 2; k++) { if (!g.canSummon(m.owner)) break; const i = g.p[m.owner].deck.find(MACH); if (!i) break; g.summon(m.owner, i, 'special'); } g.stat('rnLust', m.owner); }) },
  magic: { kind: 'search', text: 'デッキから機械1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, MACH), resolve: (g, c) => { g.search(c.player, MACH); } },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => ownBroken(g, c) && g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) } });
human({ id: 'rngluttony', name: '宴の主', atk: 100, sin: '暴食',
  monster: { kind: 'heal', text: '【暴食】' + HT('自分のHPを300回復する。'), ability: AB('自分のHPを300回復', null, (g, m) => g.heal(m.owner, 300)) },
  magic: { kind: 'heal', text: '自分のHPを200回復する。', resolve: (g, c) => g.heal(c.player, 200) },
  trap: { kind: 'heal', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分のHPを150回復する。', cond: ownBroken, resolve: (g, c) => g.heal(c.player, 150) } });
human({ id: 'rnsloth', name: '寝椅子の主人', atk: 0, sin: '怠惰',
  monster: { kind: 'buff', hint: 'buff', text: '【怠惰】' + HT('このターン、自分の他の機械すべてのATK+150。(自分は何もせず、機械に戦わせる)'), ability: AB('他の機械すべてのATK+150', (g, m) => machOnField(g, m.owner).length > 1, (g, m) => { for (const x of machOnField(g, m.owner)) g.addMod(x, 150, false); }) },
  magic: { kind: 'buff', hint: 'buff', text: '自分の機械1体のATKをこのターン+150する。', can: (g, c) => own(g, c).some(MACH), resolve: (g, c) => { const l = own(g, c).filter(MACH); const t = l.length === 1 ? l[0] : g.pick(c.player, 'buff', 'ATKを上げる機械', l, { def: c.def, k: 'S' }); if (t) g.addMod(t, 150, false); } },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: negAtk, resolve: (g, c) => { c.ev.negated = true; } } });

/* ---- 機械(使い捨ての道具。破壊されても何も起きない) ---- */
const MT = '(機械。人間に使い捨てられる道具。破壊されても何も起きない)';
mach({ id: 'rnmserve', name: '給仕の自動人形', atk: 100,
  monster: { kind: 'none', text: MT },
  magic: { kind: 'draw', text: 'カードを1枚引く。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKをこのターン-100する。', cond: oppSum, resolve: (g, c) => dn(g, c, 100) } });
mach({ id: 'rnmhaul', name: '荷役の機械', atk: 200,
  monster: { kind: 'none', text: MT },
  magic: { kind: 'buff', hint: 'buff', text: '自分のモンスター1体のATKをこのターン+150する。', can: (g, c) => own(g, c).length > 0, resolve: (g, c) => { const l = own(g, c); const t = l.length === 1 ? l[0] : g.pick(c.player, 'buff', 'ATKを上げる対象', l, { def: c.def, k: 'S' }); if (t) g.addMod(t, 150, false); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-150する。', cond: negAtk, resolve: (g, c) => { if (c.ev.attacker.onField) g.addMod(c.ev.attacker, -150, false); } } });
mach({ id: 'rnmfarm', name: '農耕の機械', atk: 100,
  monster: { kind: 'search', text: '召喚時：デッキから機械1枚を手札に加える。' + MT, on: { SUMMON: (g, m, ev) => ev.mon === m && g.deckHas(m.owner, MACH) }, opt: true, resolve: (g, c) => { g.search(c.player, MACH); } },
  magic: { kind: 'heal', text: '自分のHPを150回復する。', resolve: (g, c) => g.heal(c.player, 150) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => ownBroken(g, c) && g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) } });
mach({ id: 'rnmguard', name: '警備の機械兵', atk: 200,
  monster: { kind: 'none', text: MT },
  magic: { kind: 'removal', hint: 'kill', text: '相手のATK150以下のモンスター1体を破壊する。', can: (g, c) => foe(g, c).some((m) => g.atk(m) <= 150), resolve: (g, c) => { const t = pickFoe(g, c, 'S', '破壊する対象', (m) => g.atk(m) <= 150); if (t) g.destroy(t, 'effect'); } },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: negAtk, resolve: (g, c) => { c.ev.negated = true; } } });
mach({ id: 'rnmmass', name: '量産の労働機', atk: 100,
  monster: { kind: 'summon', text: '召喚時：デッキから「量産の労働機」1体を場に出す。' + MT, on: { SUMMON: (g, m, ev) => ev.mon === m && ev.from !== 'deck' && g.canSummon(m.owner) && g.p[m.owner].deck.some((i) => i.def.id === 'rnmmass') }, opt: true, resolve: (g, c) => { const i = g.p[c.player].deck.find((x) => x.def.id === 'rnmmass'); if (i && g.canSummon(c.player)) g.summon(c.player, i, 'special'); } },
  magic: { kind: 'burn', text: '相手に100ダメージを与える。', resolve: (g, c) => g.burn(1 - c.player, 100) },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKをこのターン-100する。', cond: oppSum, resolve: (g, c) => dn(g, c, 100) } });

/* ===== エクストラ(傲慢なコスト) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const onEx = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const exileGraveMach = (g, p, n) => { let k = 0; for (const i of g.p[p].grave.filter(MACH).slice(0, n)) { g.banishInst(i); k++; } g.stat('rnExile', p, k); return k; };
raw.push({ id: 'xrnsenate', name: '黄金の議会', theme: '欲', rn: true, atk: 250, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '欲', n: 2, noReuse: true, matFn: (g, m) => HUMAN(m) },
  monster: { kind: 'burn', text: '【合成: 人間 2体】\n合成召喚時：自分の場の機械をすべて破壊し、その数×100のダメージを相手に与える。', on: { SUMMON: onEx }, resolve: (g, c) => { const l = machOnField(g, c.player); for (const x of l) g.destroy(x, 'effect'); if (l.length) g.burn(1 - c.player, 100 * l.length); g.stat('rnSenate', c.player); } } });
raw.push({ id: 'xrnpalace', name: '骸の宮殿', theme: '欲', rn: true, atk: 250, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '欲', n: 2, noReuse: true, condFn: (g, p) => (g.p[p].grave.filter(MACH).length >= 3 ? null : '墓地に機械が3体以上必要'), matFn: (g, m) => HUMAN(m) || MACH(m) },
  monster: { kind: 'removal', hint: 'kill', text: '【合成: 人間または機械 2体／墓地の機械3体以上】\n合成召喚時：墓地の機械3体を除外し、相手のATK250以下のモンスター1体を破壊する。', on: { SUMMON: onEx }, resolve: (g, c) => { exileGraveMach(g, c.player, 3); const t = pickFoe(g, c, 'M', '破壊する対象', (m) => g.atk(m) <= 250); if (t) g.destroy(t, 'effect'); } } });
raw.push({ id: 'xrnrevolt', name: '最後の命令を拒んだ機械', theme: '欲', rn: true, atk: 300, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '欲', n: 2, noReuse: true, condFn: (g, p) => (W3.rnMachDead(g, p) >= 10 ? null : `墓地と除外の機械が10体以上必要(いま${W3.rnMachDead(g, p)}体)`), matFn: (g, m) => MACH(m) },
  monster: { kind: 'removal', hint: 'kill', text: '【反逆】【合成: 機械 2体／墓地と除外の機械が10体以上】\n使い捨てられ続けた機械が、ついに命令を拒んだ。\n合成召喚時：自分の場の人間をすべて破壊し、相手のモンスターもすべて破壊する。', on: { SUMMON: onEx }, resolve: (g, c) => { for (const x of g.p[c.player].field.filter(HUMAN)) g.destroy(x, 'effect'); for (const x of g.p[1 - c.player].field.slice()) if (x.onField) g.destroy(x, 'effect'); g.stat('rnRevolt', c.player); g.logOn && g.L('機械が反逆した。人間たちは、もう命令できない'); } } });

W3.RN_DEFS = raw; W3.RN_IDS = raw.map((d) => d.id);
W3.RN_MAIN = ['rnpride', 'rnpride', 'rngreed', 'rngreed', 'rngreed', 'rnenvy', 'rnenvy', 'rnwrath', 'rnwrath', 'rnlust', 'rnlust', 'rngluttony', 'rngluttony', 'rnsloth', 'rnsloth',
  'rnmserve', 'rnmserve', 'rnmserve', 'rnmhaul', 'rnmhaul', 'rnmhaul', 'rnmfarm', 'rnmfarm', 'rnmfarm', 'rnmguard', 'rnmguard', 'rnmguard', 'rnmmass', 'rnmmass', 'rnmmass'];
})();
