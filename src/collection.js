/* 収集モード(ストーリー): 持っているカード・見たカード・勝利数を管理する純粋なロジック。UIは別(ui.js)。 */
(function () {
  const W3 = (globalThis.W3 = globalThis.W3 || {});
  const Col = (W3.Col = {});
  Col.STARTER_EXTRA = ['xstdcaptain', 'xstdgeneral'];
  Col.fresh = (starterIds) => { const s = { owned: {}, seen: {}, wins: {} }; for (const id of starterIds.concat(Col.STARTER_EXTRA)) { s.owned[id] = 1; s.seen[id] = 1; } return s; };
  Col.has = (s, id) => !!s.owned[id];
  Col.isSeen = (s, id) => !!s.owned[id] || !!s.seen[id];
  Col.markSeen = (s, ids) => { let n = 0; for (const id of ids) if (!s.owned[id] && !s.seen[id]) { s.seen[id] = 1; n++; } return n; };
  /* デッキ(通常札+エクストラ)に、未所持のカードが含まれるか。含まれるカードidを返す */
  Col.missing = (s, ids) => [...new Set(ids)].filter((id) => !s.owned[id]);
  Col.deckOk = (s, ids) => Col.missing(s, ids).length === 0;
  /* 報酬: 見たカード(通常) → 見ていない通常 → (通常が全部そろったら)見たエクストラ → 見ていないエクストラ → (全部そろったら)どのデッキにも入っていない札。初勝利は2枚 */
  Col.reward = (s, o) => {
    const key = o.key, rng = o.rng || Math.random, gained = [];
    const normals = [...new Set(o.normals)], extras = [...new Set(o.extras || [])], orphans = [...new Set(o.orphans || [])];   // orphans: どのデッキにも入っていない札(廃止デッキの札など)。最後の段で出す
    Col.markSeen(s, o.seen || []);
    if (!o.won || !key) return { gained, first: false };
    const first = !s.wins[key]; s.wins[key] = (s.wins[key] || 0) + 1; if (o.story) { s.decks = s.decks || {}; s.decks[key] = 1; }   // ストーリー: 勝った相手の構築済みデッキが使えるようになる
    const n = first ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const lack = (l) => l.filter((id) => !s.owned[id]);
      const tiers = [lack(normals).filter((id) => s.seen[id]), lack(normals), lack(extras).filter((id) => s.seen[id]), lack(extras), lack(orphans)];
      const t = tiers.find((l) => l.length); if (!t) break;
      const id = t[Math.floor(rng() * t.length) % t.length]; s.owned[id] = 1; s.seen[id] = 1; gained.push(id);
    }
    return { gained, first };
  };
  Col.progress = (s, normals, extras) => { const all = [...new Set(normals.concat(extras || []))]; return { have: all.filter((id) => s.owned[id]).length, total: all.length }; };
})();
