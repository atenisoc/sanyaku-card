/* 拡張カード(v1.2): まくり札・墓地利用・デッキ破壊 9種。数値は v1.1(縮小後)のスケールで定義。
 * 元の30種(cards.js)には一切手を入れず、W3.buildCards(patch, label, {ext:true}) で追加される。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const TH = (t, max = 9999) => (i) => i.def.theme === t && i.def.atk <= max;
const selfSummon = (g, m, ev) => ev.mon === m;
const enemy = (g, c) => g.p[1 - c.player].field;
const own = (g, c) => g.p[c.player].field;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const oppAtk = (c) => c.ev.player !== c.player;
const strongest = (g, arr) => arr.slice().sort((a, b) => g.atk(b) - g.atk(a));
const raw = [];
const def = (o) => raw.push(o);

/* ================= まくり札 ================= */
def({ id: 'bellkeeper', name: '終末の鐘守', theme: '汎', atk: 250, n: { tCount: 4, tKill: 2, sGap: 1 },
  monster: { kind: 'removal', text: '召喚時：自分の場の他のモンスターが相手より少ないなら、相手のATK最大のモンスター1体を破壊する。', hint: 'kill',
    on: { SUMMON: selfSummon }, target: (g, c) => { const e = enemy(g, c); if (!e.length || own(g, c).length - 1 >= e.length) return []; return [strongest(g, e)[0]]; },
    resolve: (g, c) => g.destroy(c.target, 'effect') },
  magic: { kind: 'sweep', text: '相手の場のモンスターが自分より多いとき、双方の場のモンスターを全て破壊する。(効果破壊・プレイヤーダメージなし)',
    can: (g, c) => enemy(g, c).length >= 2 && enemy(g, c).length >= own(g, c).length + c.def.n.sGap,
    resolve: (g, c) => { for (const m of [...enemy(g, c), ...own(g, c)]) g.destroy(m, 'effect'); } },
  trap: { kind: 'destroy', trig: 'summon', text: '相手の召喚後、相手の場が4体以上なら、相手のATKが高いモンスター2体を破壊する。',
    cond: (g, c) => oppAtk(c) && g.p[1 - c.player].field.length >= c.def.n.tCount,
    resolve: (g, c) => { for (const m of strongest(g, g.p[1 - c.player].field).slice(0, c.def.n.tKill)) g.destroy(m, 'effect'); } } });

def({ id: 'underdog', name: '逆境の旗手', theme: '汎', atk: 200, n: { aura: 100, heal: 200, down: 150 },
  monster: { kind: 'static', text: '自分のHPが相手より低い間、自分の他のモンスターのATK+100。',
    aura: (g, t, s) => (t.owner === s.owner && g.p[s.owner].hp < g.p[1 - s.owner].hp ? s.def.n.aura : 0) },
  magic: { kind: 'removal', text: '自分のHPが相手より低いとき、相手のATK最大のモンスター1体を破壊し、自分のHPを200回復する。', hint: 'kill',
    target: (g, c) => { const e = enemy(g, c); return e.length ? [strongest(g, e)[0]] : []; }, can: (g, c) => g.p[c.player].hp < g.p[1 - c.player].hp,
    resolve: (g, c) => { g.destroy(c.target, 'effect'); g.heal(c.player, c.def.n.heal); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手のダイレクトアタック宣言時：攻撃を無効にし、攻撃モンスターのATKを永続-150。',
    cond: (g, c) => oppAtk(c) && !c.ev.target, resolve: (g, c) => { c.ev.negated = true; g.addMod(c.ev.attacker, -c.def.n.down, true); } } });

def({ id: 'stormcaller', name: '嵐を呼ぶ者', theme: '魔', atk: 300, n: { mDown: 200, sDown: 100 },
  monster: { kind: 'debuff', text: '破壊されたとき、場のモンスター全て(双方)のATKをこのターン-200する。',
    on: { DESTROYED: (g, m, ev) => ev.mon === m }, resolve: (g, c) => { for (const m of [...g.p[0].field, ...g.p[1].field]) g.addMod(m, -c.def.n.mDown, false); } },
  magic: { kind: 'debuff', text: '相手のモンスター全てのATKを永続-100する。', can: (g, c) => enemy(g, c).length > 0,
    resolve: (g, c) => { for (const m of enemy(g, c).slice()) g.addMod(m, -c.def.n.sDown, true); } },
  trap: { kind: 'negate', trig: 'activate', text: '相手が魔法を発動したとき：その効果を無効にし、相手のATK最大のモンスター1体を破壊する。',
    cond: (g, c) => c.link.kind === 'magic', resolve: (g, c) => { c.link.negated = true; const e = g.p[1 - c.player].field; if (e.length) g.destroy(strongest(g, e)[0], 'effect'); } } });

/* ================= 墓地利用 ================= */
def({ id: 'undertaker', name: '墓所の葬儀屋', theme: '墓', atk: 150, n: { mMill: 2, sMill: 3, minDeck: 8 },
  monster: { kind: 'selfmill', text: '召喚時：自分の山札の上から2枚を墓地へ送る。その中に墓カードがあれば、カードを1枚ドローする。(同名1ターン1度)',
    on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => { const out = g.mill(c.player, c.def.n.mMill); if (out.some((i) => i.def.theme === '墓')) g.draw(c.player, 1); } },
  magic: { kind: 'selfmill', text: '自分の山札の上から3枚を墓地へ送る。(山札が8枚以上のときのみ)', can: (g, c) => g.p[c.player].deck.length >= c.def.n.minDeck,
    resolve: (g, c) => { g.mill(c.player, c.def.n.sMill); } },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：墓地のカード1枚を山札の一番下に戻す。',
    cond: (g, c) => c.ev.player === c.player && g.p[c.player].grave.length > 0 && !g.graveDenied(c.player),
    resolve: (g, c) => { const gr = g.p[c.player].grave; if (!gr.length) return; const pk = g.pick(c.player, 'card', '山札に戻すカード', U(gr)); g.move(gr.find((i) => i.id === pk.id), 'deck'); } } });

def({ id: 'returnghost', name: '還りの亡霊', theme: '墓', atk: 200, n: { need: 5, per: 25, cap: 200, rMax: 250 },
  monster: { kind: 'static', text: '自分の墓地のカードが5枚以上のとき、このカードのATKが墓地の枚数×25上がる(最大+200)。',
    selfBonus: (g, m) => { const k = g.p[m.owner].grave.length; return k >= m.def.n.need ? Math.min(m.def.n.cap, k * m.def.n.per) : 0; } },
  magic: { kind: 'revive', text: '自分の墓地の別のカード2枚を除外し、墓地のATK250以下のカード1枚を場に出す。', hint: 'revive',
    target: (g, c) => graveOf(g, c.player, (i) => i.def.atk <= c.def.n.rMax), can: (g, c) => g.canSummon(c.player) && g.p[c.player].grave.length >= 3,
    resolve: (g, c) => { const t = c.target; for (let k = 0; k < 2; k++) { const rest = g.p[c.player].grave.filter((i) => i !== t); if (rest.length < 1) return; const pk = g.pick(c.player, 'banishOwn', '除外する墓地のカード', U(rest)); g.banishInst(rest.find((i) => i.id === pk.id)); } g.reviveInst(c.player, t); } },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分の墓テーマのモンスターが破壊されたとき：それを墓地から手札に戻す。',
    cond: (g, c) => c.ev.player === c.player && c.ev.mon.def.theme === '墓' && !g.graveDenied(c.player), resolve: (g, c) => g.salvageInst(c.player, c.ev.mon.inst) } });

def({ id: 'tombstone', name: '彷徨える墓標', theme: '墓', atk: 250, n: {},
  monster: { kind: 'static', text: '場にいる間、相手は墓地からの蘇生・回収を1ターンに1回までしかできない。', static: { graveLimit: true } },
  magic: { kind: 'util', text: '相手の墓地のカード1枚を除外し、自分の墓地のカード1枚を手札に加える。', hint: 'card',
    target: (g, c) => graveOf(g, c.player), can: (g, c) => g.p[1 - c.player].grave.length > 0,
    resolve: (g, c) => { const og = g.p[1 - c.player].grave; if (og.length) { const pk = g.pick(c.player, 'banish', '除外する相手の墓地のカード', U(og)); g.banishInst(og.find((i) => i.id === pk.id)); } g.salvageInst(c.player, c.target); } },
  trap: { kind: 'destroy', trig: 'summon', text: '相手が墓地からカードを特殊召喚したとき：そのモンスターを破壊して除外する。',
    cond: (g, c) => oppAtk(c) && c.ev.from === 'grave', resolve: (g, c) => { const i = c.ev.mon.inst; if (g.destroy(c.ev.mon, 'effect')) g.banishInst(i); } } });

/* ================= デッキ破壊 ================= */
def({ id: 'voidlibrarian', name: '虚無の司書', theme: '魔', atk: 200, n: { mMill: 2, sMill: 4, tMill: 2 },
  monster: { kind: 'mill', text: '召喚時：相手の山札の上から2枚を墓地へ送る。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => { g.mill(1 - c.player, c.def.n.mMill); } },
  magic: { kind: 'mill', text: '相手の山札の上から4枚を墓地へ送る。', can: (g, c) => g.p[1 - c.player].deck.length > 0, resolve: (g, c) => { g.mill(1 - c.player, c.def.n.sMill); } },
  trap: { kind: 'mill', trig: 'activate', text: '相手が効果を発動したとき：相手の山札の上から2枚を墓地へ送る。', cond: (g, c) => true, resolve: (g, c) => { g.mill(1 - c.player, c.def.n.tMill); } } });

def({ id: 'hourglass', name: '砂時計の番人', theme: '汎', atk: 150, n: { thr: 10, mMill: 1, sMill: 6, tMill: 3 },
  monster: { kind: 'mill', text: '場にいる間、相手のターン開始時、相手の山札が10枚以下ならその山札の上から1枚を墓地へ送る。',
    on: { TURNSTART: (g, m, ev) => m.onField && ev.player !== m.owner && g.p[ev.player].deck.length <= m.def.n.thr && g.p[ev.player].deck.length > 0 },
    resolve: (g, c) => { g.mill(1 - c.player, c.def.n.mMill); } },
  magic: { kind: 'mill', text: '相手の山札が10枚以下のとき、相手の山札の上から6枚を墓地へ送る。', can: (g, c) => { const d = g.p[1 - c.player].deck.length; return d > 0 && d <= c.def.n.thr; }, resolve: (g, c) => { g.mill(1 - c.player, c.def.n.sMill); } },
  trap: { kind: 'mill', trig: 'activate', text: '相手が魔法を発動したとき：相手の山札の上から3枚を墓地へ送る。', cond: (g, c) => c.link.kind === 'magic', resolve: (g, c) => { g.mill(1 - c.player, c.def.n.tMill); } } });

def({ id: 'oblivion', name: '忘却の魔術師', theme: '魔', atk: 250, n: { mDisc: 1, sDisc: 1, sMill: 2, tMax: 15, tMill: 3 },
  monster: { kind: 'mill', text: '召喚時：相手の手札をランダムに1枚捨てさせる。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => { g.discardRandom(1 - c.player, c.def.n.mDisc); } },
  magic: { kind: 'mill', text: '相手の手札をランダムに1枚捨てさせ、相手の山札の上から2枚を墓地へ送る。', can: (g, c) => g.p[1 - c.player].hand.length + g.p[1 - c.player].deck.length > 0,
    resolve: (g, c) => { g.discardRandom(1 - c.player, c.def.n.sDisc); g.mill(1 - c.player, c.def.n.sMill); } },
  trap: { kind: 'mill', trig: 'summon', text: '相手の召喚時：相手の山札が15枚以下なら、相手の山札の上から3枚を墓地へ送る。',
    cond: (g, c) => oppAtk(c) && g.p[1 - c.player].deck.length <= c.def.n.tMax, resolve: (g, c) => { g.mill(1 - c.player, c.def.n.tMill); } } });

W3.EXT_DEFS = raw;
W3.EXT_IDS = raw.map((d) => d.id);
})();
