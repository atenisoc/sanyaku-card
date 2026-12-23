/* 暴走兵器と安全装置 v3.40(プレビュー試作): 第5世代・科学の大戦。
 * 人類と機械が互いを真似て急造した模倣兵器は欠陥だらけ。強いが暴れる。安全装置(リミッター)で封印すると大人しくなるが、尖った性能も失う。
 * 【封印】安全装置の能力(1ターンに1度)で、自分の暴走兵器1体を封印する。封印された兵器は、良い効果もデメリットも働かない。
 *  封印は永続。ただし封印をかけた安全装置が場を離れると、その封印は解ける。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const ownBroken = (g, c) => c.ev.player === c.player;
const raw = [];
const def = (o) => raw.push(Object.assign({ theme: '暴', rw: true, n: {} }, o));
const WEAPON = (i) => !!i.def.rwWeapon;
const sealed = (m) => !!(m && m.sealBy && m.sealBy.onField && m.sealBy.owner === m.owner);
W3.RW_SEALED = sealed;
const live = (m) => !sealed(m);   // 封印されていない = 効果が働く
const pickFoe = (g, c, k, label, f) => { const l = foe(g, c).filter(f || (() => true)); return l.length ? g.pick(c.player, 'debuff', label || '対象を選択', l, { def: c.def, k }) : null; };
const pickOwn = (g, c, k, label, f) => { const l = own(g, c).filter(f || (() => true)); return l.length ? g.pick(c.player, 'buff', label || '対象を選択', l, { def: c.def, k }) : null; };
const draw1 = (g, p) => { if (g.p[p].deck.length) g.draw(p, 1); };
const negAtk = (g, c) => oppAtk(c) && c.ev.attacker.onField;
const oppSum = (g, c) => oppAtk(c) && c.ev.mon.onField;
const dn = (g, c, n) => { if (c.ev.mon.onField) g.addMod(c.ev.mon, -n, false); };
/* 封印できる対象: 自分の場の、まだ封印されていない暴走兵器 */
const sealable = (g, p) => g.p[p].field.filter((m) => WEAPON(m) && !m.ctrl && !sealed(m));
const RISK = (m) => (m.def.rwRisk || 0);
const doSeal = (g, by, t) => { if (!t || !t.onField) return; t.sealBy = by; g.stat('rwSeal', by.owner); g.logOn && g.L(`${g.nm(by.owner)}：${by.def.name}が、${t.def.name}にリミッターをかけた(封印)`); };
const pickSeal = (g, by) => { const l = sealable(g, by.owner); if (!l.length) return null; if (l.length === 1) return l[0]; return g.pick(by.owner, 'buff', '封印する暴走兵器を選択', l.slice().sort((a, b) => RISK(b) - RISK(a)), { def: by.def, k: 'M' }); };
const SEAL_AB = { label: '【封印】自分の暴走兵器1体にリミッターをかける', can: (g, m) => sealable(g, m.owner).length > 0, resolve: (g, m) => doSeal(g, m, pickSeal(g, m)) };
const ST = '\n(【封印】されている間、このカードの効果はすべて働かない)';
const weapon = (o) => def(Object.assign({ rwWeapon: true }, o));
const atkHit = (g, m, ev) => ev.attacker === m && live(m);
const killOthers = (g, m) => { const l = g.p[m.owner].field.filter((x) => x !== m); for (const x of l) if (x.onField) g.destroy(x, 'effect'); g.stat('rwSelfKill', m.owner, l.length); g.logOn && g.L(`${m.def.name}が暴走し、味方を巻き込んだ`); };

/* ---- 暴走兵器(7種) ---- */
weapon({ id: 'rwcannon', name: '欠陥砲台', atk: 300, rwRisk: 3,
  monster: { kind: 'none', text: '【欠陥】このカードが場にいる間、ATKは0になる。' + ST, selfBonus: (g, m) => (live(m) ? -300 : 0) },
  magic: { kind: 'burn', text: '相手に150ダメージを与える。', resolve: (g, c) => g.burn(1 - c.player, 150) },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKをこのターン-150する。', cond: oppSum, resolve: (g, c) => dn(g, c, 150) } });
weapon({ id: 'rwrush', name: '暴走する突撃機', atk: 300, rwRisk: 4,
  monster: { kind: 'none', text: '【性能】このカードが攻撃するとき、このターンATK+100。\n【欠陥】このカードが攻撃するとき、自分の他のモンスターをすべて破壊する。' + ST,
    on: { ATTACK: atkHit }, resolve: (g, c) => { const m = c.mon; if (!m || !m.onField) return; g.addMod(m, 100, false); killOthers(g, m); } },
  magic: { kind: 'removal', hint: 'kill', text: '相手のATK150以下のモンスター1体を破壊する。', can: (g, c) => foe(g, c).some((m) => g.atk(m) <= 150), resolve: (g, c) => { const t = pickFoe(g, c, 'S', '破壊する対象', (m) => g.atk(m) <= 150); if (t) g.destroy(t, 'effect'); } },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: negAtk, resolve: (g, c) => { c.ev.negated = true; } } });
weapon({ id: 'rwreactor', name: '不安定な動力炉', atk: 250, rwRisk: 2,
  monster: { kind: 'draw', text: '【性能】自分のターン終了時：カードを1枚引く。\n【欠陥】このカードが攻撃するとき、自分に200ダメージ。' + ST,
    endHarm: (g, m) => { if (live(m) && g.p[m.owner].deck.length > 1) { g.draw(m.owner, 1); g.stat('rwDraw', m.owner); } },
    on: { ATTACK: atkHit }, resolve: (g, c) => { g.damage(c.player, 200); g.stat('rwBurnSelf', c.player); } },
  magic: { kind: 'draw', text: 'カードを1枚引く。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => ownBroken(g, c) && g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) } });
weapon({ id: 'rwarmor', name: '漏電する装甲兵', atk: 300, rwRisk: 2,
  monster: { kind: 'none', text: '【欠陥】自分のターン終了時：自分に100ダメージ。' + ST, endHarm: (g, m) => { if (live(m)) { g.damage(m.owner, 100); g.stat('rwBurnSelf', m.owner); } } },
  magic: { kind: 'heal', text: '自分のHPを200回復する。', resolve: (g, c) => g.heal(c.player, 200) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-200する。', cond: negAtk, resolve: (g, c) => { if (c.ev.attacker.onField) g.addMod(c.ev.attacker, -200, false); } } });
weapon({ id: 'rwmimic', name: '模倣兵器・試作型', atk: 100, rwRisk: 1,
  monster: { kind: 'copy', text: '【性能】召喚時：相手のモンスター1体を選ぶ。このカードのATKは、そのATKと同じになる(最大300)。\n【欠陥】このカードは攻撃できない。' + ST,
    selfBonus: (g, m) => (live(m) && m.rwCopy ? Math.max(0, m.rwCopy - 100) : 0), atkOk: (g, m) => sealed(m),
    on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[1 - m.owner].field.length > 0 }, resolve: (g, c) => { const m = c.mon; const t = pickFoe(g, c, 'M', 'ATKを写し取る相手'); if (t && m && m.onField) { m.rwCopy = Math.min(300, g.atk(t)); g.logOn && g.L(`${m.def.name}が${t.def.name}を解析し、ATK${m.rwCopy}を写し取った`); } } },
  magic: { kind: 'debuff', hint: 'debuff', text: '相手のモンスター1体のATKを永続-100する。', can: (g, c) => foe(g, c).length > 0, resolve: (g, c) => { const t = pickFoe(g, c, 'S', 'ATKを下げる対象'); if (t) g.addMod(t, -100, true); } },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚引く。', cond: (g, c) => oppAtk(c) && g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) } });
weapon({ id: 'rwdrone', name: '暴走ドローン群', atk: 150, rwRisk: 2,
  monster: { kind: 'burn', text: '【性能】このカードが攻撃するとき、相手に100ダメージ。\n【欠陥】自分のターン終了時：手札をランダムに1枚捨てる。' + ST,
    on: { ATTACK: atkHit }, resolve: (g, c) => g.burn(1 - c.player, 100),
    endHarm: (g, m) => { if (live(m) && g.p[m.owner].hand.length) { g.discardRandom(m.owner, 1); g.stat('rwDiscard', m.owner); } } },
  magic: { kind: 'buff', hint: 'buff', text: '自分のモンスター1体のATKをこのターン+150する。', can: (g, c) => own(g, c).length > 0, resolve: (g, c) => { const t = pickOwn(g, c, 'S', 'ATKを上げる対象'); if (t) g.addMod(t, 150, false); } },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKをこのターン-100する。', cond: oppSum, resolve: (g, c) => dn(g, c, 100) } });
weapon({ id: 'rwcore', name: '臨界の主砲', atk: 300, rwRisk: 5,
  monster: { kind: 'removal', hint: 'kill', text: '召喚時：相手のATK300以下のモンスター1体を破壊する。\n【欠陥】このカードが攻撃するとき、自分の他のモンスターをすべて破壊する。自分のターン終了時：自分に100ダメージ。' + ST,
    on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[1 - m.owner].field.some((x) => g.atk(x) <= 300), ATTACK: atkHit },
    resolve: (g, c) => { if (c.ev && c.ev.type === 'ATTACK') { if (c.mon && c.mon.onField) killOthers(g, c.mon); return; } const t = pickFoe(g, c, 'M', '破壊する対象', (x) => g.atk(x) <= 300); if (t) { g.destroy(t, 'effect'); g.stat('rwCoreKill', c.player); } },
    endHarm: (g, m) => { if (live(m)) { g.damage(m.owner, 100); g.stat('rwBurnSelf', m.owner); } } },
  magic: { kind: 'removal', hint: 'kill', text: '自分に200ダメージを受け、相手のATK250以下のモンスター1体を破壊する。', can: (g, c) => foe(g, c).some((m) => g.atk(m) <= 250) && g.p[c.player].hp > 250, resolve: (g, c) => { g.damage(c.player, 200); const t = pickFoe(g, c, 'S', '破壊する対象', (m) => g.atk(m) <= 250); if (t) g.destroy(t, 'effect'); } },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：自分に100ダメージを受け、その攻撃を無効にする。', cond: negAtk, resolve: (g, c) => { g.damage(c.player, 100); c.ev.negated = true; } } });

/* ---- 安全装置(3種): デメリットなし。1ターンに1度、封印 ---- */
const SEALTXT = '\n【能力・1ターンに1度】自分の暴走兵器1体に、リミッターをかける(封印)。このカードが場を離れると、このカードのかけた封印は解ける。';
def({ id: 'rwlimiter', name: '安全装置・リミッター', atk: 50,
  monster: { kind: 'buff', text: '召喚時：自分の暴走兵器1体に、すぐリミッターをかける(封印)。' + SEALTXT, ability: SEAL_AB, on: { SUMMON: (g, m, ev) => ev.mon === m && sealable(g, m.owner).length > 0 }, opt: true, resolve: (g, c) => { if (c.mon && c.mon.onField) doSeal(g, c.mon, pickSeal(g, c.mon)); } },
  magic: { kind: 'negate', text: '自分の場の暴走兵器1体を選ぶ。このターン、そのカードは戦闘で破壊されない。', can: (g, c) => own(g, c).some(WEAPON), resolve: (g, c) => { const t = pickOwn(g, c, 'S', '守る暴走兵器', WEAPON); if (t) t.bimm = g.turn; } },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: negAtk, resolve: (g, c) => { c.ev.negated = true; } } });
def({ id: 'rwoperator', name: '制御オペレーター', atk: 100,
  monster: { kind: 'search', text: '召喚時：デッキから暴走兵器1枚を手札に加える。' + SEALTXT, ability: SEAL_AB, on: { SUMMON: (g, m, ev) => ev.mon === m && g.deckHas(m.owner, WEAPON) }, opt: true, resolve: (g, c) => { g.search(c.player, WEAPON); } },
  magic: { kind: 'search', text: 'デッキから安全装置1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, (i) => i.def.rw && !WEAPON(i) && !i.def.extra), resolve: (g, c) => { g.search(c.player, (i) => i.def.rw && !WEAPON(i) && !i.def.extra); } },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => ownBroken(g, c) && g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) } });
def({ id: 'rwkill', name: '遠隔停止プログラム', atk: 0,
  monster: { kind: 'buff', text: '召喚時：自分の暴走兵器1体に、すぐリミッターをかける(封印)。' + SEALTXT, ability: SEAL_AB, on: { SUMMON: (g, m, ev) => ev.mon === m && sealable(g, m.owner).length > 0 }, opt: true, resolve: (g, c) => { if (c.mon && c.mon.onField) doSeal(g, c.mon, pickSeal(g, c.mon)); } },
  magic: { kind: 'debuff', hint: 'debuff', text: '相手のモンスター1体を凍結する。(次の相手ターン、攻撃できない)', can: (g, c) => foe(g, c).length > 0, resolve: (g, c) => { const t = pickFoe(g, c, 'S', '凍結する対象'); if (t) g.freeze(t); } },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKをこのターン-200する。', cond: oppSum, resolve: (g, c) => dn(g, c, 200) } });

/* ===== エクストラ(2種) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
raw.push({ id: 'xrwdone', name: '完成兵器', theme: '暴', rw: true, atk: 300, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '暴', n: 2, noReuse: true, matFn: (g, m) => (WEAPON(m) && sealed(m)) || (m.def.rw && !WEAPON(m) && !m.def.extra), condFn: (g, p) => (g.p[p].field.some((m) => WEAPON(m) && sealed(m)) && g.p[p].field.some((m) => m.def.rw && !WEAPON(m) && !m.def.extra) ? null : '封印された暴走兵器と、安全装置が1体ずつ必要') },
  monster: { kind: 'removal', hint: 'kill', text: '【合成: 封印された暴走兵器＋安全装置】\n安全装置を組み込んで欠陥を取り除いた、完成した兵器。(デメリットなし)\n合成召喚時：相手のモンスター1体を破壊する。', on: { SUMMON: (g, m, ev) => ev.mon === m && ev.from === 'extra' && g.p[1 - m.owner].field.length > 0 }, resolve: (g, c) => { const t = pickFoe(g, c, 'M', '破壊する対象'); if (t) { g.destroy(t, 'effect'); g.stat('rwDone', c.player); } } } });
raw.push({ id: 'xrwfree', name: '安全装置の解除', theme: '暴', rw: true, atk: 300, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '暴', n: 2, noReuse: true, matFn: (g, m) => WEAPON(m) },
  monster: { kind: 'removal', hint: 'kill', text: '【合成: 暴走兵器 2体】\nリミッターを外した、暴走の切り札。\nこのカードが攻撃するとき、相手のモンスターをすべて破壊し、自分も300ダメージを受ける。', on: { ATTACK: (g, m, ev) => ev.attacker === m }, resolve: (g, c) => { const l = g.p[1 - c.player].field.slice(); for (const x of l) if (x.onField) g.destroy(x, 'effect'); g.damage(c.player, 300); g.stat('rwFree', c.player); } } });

W3.RW_DEFS = raw; W3.RW_IDS = raw.map((d) => d.id);
W3.RW_MAIN = ['rwcannon', 'rwcannon', 'rwcannon', 'rwrush', 'rwrush', 'rwrush', 'rwreactor', 'rwreactor', 'rwreactor', 'rwarmor', 'rwarmor', 'rwarmor', 'rwmimic', 'rwmimic', 'rwmimic',
  'rwdrone', 'rwdrone', 'rwdrone', 'rwcore', 'rwcore', 'rwcore', 'rwlimiter', 'rwlimiter', 'rwlimiter', 'rwoperator', 'rwoperator', 'rwoperator', 'rwkill', 'rwkill', 'rwkill'];
})();
