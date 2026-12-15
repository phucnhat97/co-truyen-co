// Luật cờ tự động. Không đụng giao diện: sau này máy chủ online dùng lại được file này.
(function (root) {
  const node = typeof require !== 'undefined';
  const { CARDS: C, ELEMENTS: E } = node ? require('./cards.js') : { CARDS, ELEMENTS };
  const D = node ? require('./du-lieu-co.js') : CO_DATA;
  const { STEPS, EL_BONUS, CLANS, SKILLS, HEROES, ITEMS, CORES, CREEPS, WAVES } = D;

  const ROSTER = Object.keys(HEROES);
  const PARTS = Object.keys(ITEMS).filter((k) => ITEMS[k].part);
  const START_HP = 100, INCOME = 5, BENCH = 8, FRONT = 7, SLOTS = FRONT + 6, SHOP = 5, MAX_LEVEL = 8, MAX_ITEMS = 3;
  const XP_COST = 4, XP_GAIN = 4;
  const XP_NEED = [0, 0, 2, 6, 10, 18, 28, 40]; // XP_NEED[cấp] = kinh nghiệm để lên cấp kế tiếp
  const ODDS = [0, 0, [100, 0, 0], [75, 25, 0], [55, 40, 5], [40, 47, 13], [27, 48, 25], [18, 45, 37], [12, 38, 50]];
  const COPIES = [0, 18, 15, 12]; // số bản mỗi tướng trong kho chung, theo giá
  const OVERTIME = 10; // từ lượt này sát thương tăng dần để trận không kéo dài

  // Ô 0-6 là hàng trước, 7-12 là hàng sau (lệch nửa ô, nằm giữa hai ô hàng trước).
  const colOf = (slot) => (slot < FRONT ? slot : slot - FRONT + 0.5);
  const isFront = (slot) => slot < FRONT;

  const nameOf = (id) => (id === 'thachsanh' ? 'Thạch Sanh' : C[id] ? C[id].name : CREEPS[id].name);
  const info = (id) => (HEROES[id] ? { ...HEROES[id], el: C[id].el, icon: C[id].icon, name: nameOf(id) } : CREEPS[id]);
  const price = (id) => HEROES[id].cost;
  const sumItems = (u, key) => (u.items || []).reduce((s, k) => s + (ITEMS[k][key] || 0), 0);
  const statsOf = (u) => {
    const mult = 2 ** (u.star - 1), h = info(u.id);
    return { atk: Math.round(h.atk * mult * (1 + sumItems(u, 'atk'))), hp: Math.round(h.hp * mult * (1 + sumItems(u, 'hp'))) };
  };
  const combine = (a, b) => Object.keys(ITEMS).find((k) => ITEMS[k].from === `${a}+${b}` || ITEMS[k].from === `${b}+${a}`);

  const roundKind = (r) => (r === 1 || r % 5 === 0 ? 'creep' : 'duel');
  const hasMarket = (r) => r % 4 === 0 && r % 5 !== 0;
  const hasCore = (r) => r === 3 || r === 7 || r === 11;

  // Đếm quân KHÁC NHAU theo hệ và tộc. level = số mốc đã đạt (0 = chưa).
  function traits(team) {
    const plus = (team.cores || []).filter((k) => CORES[k].clanPlus).length;
    const seen = {};
    for (const u of team.board.filter((x) => x && HEROES[x.id])) {
      for (const key of [C[u.id].el, HEROES[u.id].clan]) (seen[key] ||= new Set()).add(u.id);
    }
    return Object.fromEntries(Object.entries(seen).map(([key, set]) => {
      const n = set.size + (CLANS[key] && set.size >= 2 ? plus : 0);
      return [key, { n, level: STEPS.filter((s) => n >= s).length }];
    }));
  }

  function fight(teamA, teamB, rng = Math.random) {
    const teams = [teamA, teamB].map((t) => ({ board: t.board, cores: t.cores || [] }));
    const active = teams.map(traits);
    const squads = teams.map((team, side) => {
      const core = (key) => team.cores.reduce((s, k) => s + (CORES[k][key] || 0), 0);
      const bonus = (key) => {
        const t = active[side][key];
        return t && t.level ? (EL_BONUS[key] || CLANS[key]).values[t.level - 1] : 0;
      };
      return team.board.map((u, slot) => {
        if (!u) return null;
        const h = info(u.id), own = (key) => (h.el === key || h.clan === key ? bonus(key) : 0);
        const base = statsOf(u), item = (key) => sumItems(u, key);
        const atk = Math.round(base.atk * (1 + own('kim') + core('atk') + (isFront(slot) ? 0 : core('backAtk'))));
        const hp = Math.round(base.hp * (1 + own('tho') + core('hp')));
        return {
          side, slot, id: u.id, star: u.star, items: [...(u.items || [])], el: h.el, skill: h.skill, skillName: h.skillName,
          on: own(h.el) > 0 || own(h.clan) > 0, atk, hp, max: hp, stun: 0,
          shield: Math.round(hp * (own('danlanh') + item('shield') + (isFront(slot) ? core('frontShield') : 0))),
          energy: Math.min(100, 10 + item('energy') + core('energy')),
          crit: own('dungsi') + item('crit'), spell: 1 + own('thanlinh') + item('spell'),
          steal: own('yeuquai') + core('steal') + item('steal'), regen: own('moc'), turnRegen: item('regen'), feed: item('feed'),
          guard: (u.items || []).reduce((g, k) => g * (1 - (ITEMS[k].guard || 0)), 1 - own('thuy')),
          splash: own('hoa') + item('splash'), double: item('double'), thorns: item('thorns'), calm: item('calm'), revive: item('revive'),
          clash: core('clash') || 1.5,
        };
      });
    });
    const alive = (s) => squads[s].filter((u) => u && u.hp > 0);
    const foes = (u) => alive(1 - u.side);
    const events = [], opening = [];

    // Mưu Sĩ: đầu trận làm choáng những địch có Công cao nhất.
    for (const side of [0, 1]) {
      const t = active[side].muusi;
      if (!t || !t.level) continue;
      const strongest = alive(1 - side).filter((x) => !x.calm).sort((a, b) => b.atk - a.atk);
      for (const f of strongest.slice(0, CLANS.muusi.values[t.level - 1])) {
        f.stun = 1;
        opening.push({ side: f.side, slot: f.slot });
      }
    }
    const start = squads.map((s) => s.map((u) => u && { ...u }));

    // Đánh hàng trước trước, chọn quân gần cột mình nhất.
    function pick(u, except) {
      const list = foes(u).filter((f) => f !== except);
      const front = list.filter((f) => isFront(f.slot));
      const far = (f) => Math.abs(colOf(f.slot) - colOf(u.slot));
      return (front.length ? front : list).sort((a, b) => far(a) - far(b))[0];
    }

    let rage = 1; // hệ số hiệp phụ
    function strike(u, t, scale) {
      const clash = E[u.el].beats === t.el ? u.clash : E[t.el].beats === u.el ? 0.75 : 1;
      const crit = rng() < u.crit;
      const dmg = Math.max(1, Math.round(u.atk * scale * clash * t.guard * (crit ? 2 : 1) * rage));
      const blocked = Math.min(t.shield, dmg);
      t.shield -= blocked;
      t.hp = Math.max(0, t.hp - (dmg - blocked));
      t.energy = Math.min(100, t.energy + 12);
      const hit = { side: t.side, slot: t.slot, dmg, blocked: blocked === dmg, clash: clash > 1, crit };
      if (!t.hp && t.revive) {
        t.hp = Math.round(t.max * Math.min(1, t.revive));
        t.revive = 0;
        t.stun = 0;
        hit.revived = true;
      }
      hit.dead = t.hp <= 0;
      if (t.thorns) u.hp = Math.max(1, u.hp - Math.round(dmg * t.thorns)); // phản đòn không giết được
      return hit;
    }

    function act(u) {
      const ev = { side: u.side, slot: u.slot, el: u.el, hits: [], heals: [], shields: [], stunned: [] };
      const heal = (t, amount) => {
        const got = Math.min(t.max - t.hp, Math.round(amount));
        if (got > 0) { t.hp += got; ev.heals.push({ side: t.side, slot: t.slot, amount: got }); }
      };
      if (u.turnRegen) heal(u, u.max * u.turnRegen);
      if (u.feed) for (const t of alive(u.side)) heal(t, t.max * u.feed);

      let scale = 1, targets = [pick(u)];
      if (u.energy >= 100) {
        const team = alive(u.side);
        ev.skill = u.skill;
        ev.name = u.skillName;
        u.energy = 0;
        scale = SKILLS[u.skill].power * u.spell;
        if (u.skill === 'sweep') targets = foes(u);
        if (u.skill === 'row') targets = foes(u).filter((f) => isFront(f.slot) === isFront(targets[0].slot));
        if (u.skill === 'snipe') targets = [foes(u).sort((a, b) => a.hp - b.hp)[0]];
        if (u.skill === 'heal') team.sort((a, b) => a.hp / a.max - b.hp / b.max).slice(0, 2).forEach((t) => heal(t, u.max * scale));
        if (u.skill === 'shield') {
          for (const t of team) {
            const amount = Math.round(u.max * scale);
            t.shield += amount;
            ev.shields.push({ side: t.side, slot: t.slot, amount });
          }
        }
        if (u.skill === 'rage') u.atk = Math.round(u.atk * (1 + scale));
        if (['heal', 'shield', 'rage'].includes(u.skill)) scale = 1;
      } else u.energy = Math.min(100, u.energy + 34);

      const main = targets[0];
      for (const t of targets) ev.hits.push(strike(u, t, scale));
      if (ev.skill === 'stun' && main.hp > 0 && !main.calm) {
        main.stun = 1;
        ev.stunned.push({ side: main.side, slot: main.slot });
      }
      // Đòn phụ: lan sang quân đứng gần nhất cùng hàng, hoặc bắn thêm mục tiêu.
      if (u.splash && targets.length === 1) {
        const near = foes(u).filter((f) => f !== main && isFront(f.slot) === isFront(main.slot))
          .sort((a, b) => Math.abs(a.slot - main.slot) - Math.abs(b.slot - main.slot))[0];
        if (near) ev.hits.push(strike(u, near, u.splash));
      }
      if (u.double && targets.length === 1) {
        const extra = pick(u, main);
        if (extra) ev.hits.push(strike(u, extra, 0.5));
      }
      const dealt = ev.hits.reduce((s, h) => s + h.dmg, 0);
      const back = dealt * u.steal + u.max * u.regen + (ev.skill === 'drain' ? ev.hits[0].dmg : 0);
      if (back) heal(u, back);
      // Trạng thái mọi quân sau đòn này, để giao diện vẽ theo.
      ev.after = [...squads[0], ...squads[1]].filter(Boolean)
        .map((x) => ({ side: x.side, slot: x.slot, hp: x.hp, shield: x.shield, energy: x.energy, stun: x.stun, atk: x.atk }));
      events.push(ev);
    }

    // Bên ít quân hơn được đi trước, bằng nhau thì bốc thăm.
    const size = [alive(0).length, alive(1).length];
    const first = size[0] === size[1] ? (rng() < 0.5 ? 0 : 1) : size[0] < size[1] ? 0 : 1;
    for (let turn = 0; turn < 40 && alive(0).length && alive(1).length; turn++) {
      rage = 1 + Math.max(0, turn - OVERTIME + 1) * 0.35;
      if (turn === OVERTIME && events.length) events[events.length - 1].overtime = true;
      for (let i = 0; i < SLOTS; i++) {
        for (const s of [first, 1 - first]) {
          const u = squads[s][i];
          if (!u || u.hp <= 0 || !foes(u).length) continue;
          if (u.stun) { u.stun--; continue; }
          act(u);
        }
      }
    }
    const left = [alive(0).length, alive(1).length];
    const winner = left[0] && !left[1] ? 0 : left[1] && !left[0] ? 1 : null;
    const killed = squads.map((s) => s.filter((u) => u && u.hp <= 0).map((u) => u.slot));
    return { start, opening, events, winner, left, killed, traits: active };
  }

  // seats: [{ name, bot }] khi chơi cùng bạn; bỏ trống thì ghế 0 là người, còn lại là máy.
  function createMatch(count = 2, rng = Math.random, seats = null) {
    const m = { round: 0, winner: null, players: [], market: null };
    const pool = Object.fromEntries(ROSTER.map((id) => [id, COPIES[price(id)]]));
    const names = ['Bạn', 'Máy Tí', 'Máy Sửu', 'Máy Dần'];
    for (let i = 0; i < count; i++) {
      m.players.push({
        name: seats ? seats[i].name : names[i], bot: seats ? !!seats[i].bot : i > 0, place: 0, made: i * 100000, hp: START_HP, gold: 0, level: 2, xp: 0, streak: 0, items: [], cores: [], coreOffer: null, coreRerolled: false,
        shop: Array(SHOP).fill(null), locked: false, freeRoll: 0, income: null,
        bench: Array(BENCH).fill(null), board: Array(SLOTS).fill(null), alive: true,
      });
    }

    const one = (list) => list[Math.floor(rng() * list.length)];
    const shuffle = (list) => {
      const a = [...list];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const bonusOf = (p, key) => p.cores.reduce((s, k) => s + (CORES[k][key] || 0), 0);
    const limit = (p = m.players[0]) => p.level + bonusOf(p, 'slot');
    const units = (p) => [...p.board, ...p.bench].filter(Boolean);
    const copies = (u) => 3 ** (u.star - 1);
    const worth = (u) => price(u.id) * copies(u);

    // ----- Cửa hàng: kho tướng dùng chung, lá người khác giữ thì mình khó gặp hơn -----
    function draw(level) {
      let r = rng() * 100, tier = 1;
      for (const chance of ODDS[level]) {
        if (r < chance) break;
        r -= chance;
        tier++;
      }
      const bag = ROSTER.filter((id) => price(id) === Math.min(3, tier) && pool[id] > 0);
      const list = bag.length ? bag : ROSTER.filter((id) => pool[id] > 0);
      let at = rng() * list.reduce((s, id) => s + pool[id], 0);
      const id = list.find((x) => (at -= pool[x]) < 0) || list[0];
      pool[id]--;
      return id;
    }
    function clearShop(p) {
      p.shop.forEach((id) => { if (id) pool[id]++; });
      p.shop = Array(SHOP).fill(null);
    }
    function roll(p) {
      clearShop(p);
      p.shop = p.shop.map(() => draw(p.level));
    }
    function reroll(p) {
      if (p.freeRoll > 0) p.freeRoll--;
      else if (p.gold >= 1) p.gold--;
      else return false;
      p.locked = false;
      roll(p);
      return true;
    }
    const toggleLock = (p) => { p.locked = !p.locked; };

    // ----- Cấp độ -----
    function gainXp(p, amount) {
      p.xp += amount;
      while (p.level < MAX_LEVEL && p.xp >= XP_NEED[p.level]) {
        p.xp -= XP_NEED[p.level];
        p.level++;
      }
      if (p.level === MAX_LEVEL) p.xp = 0;
    }
    function buyXp(p) {
      if (p.gold < XP_COST || p.level >= MAX_LEVEL) return false;
      p.gold -= XP_COST;
      gainXp(p, XP_GAIN);
      return true;
    }

    // ----- Vật phẩm: nguyên liệu gặp nguyên liệu thì tự ghép thành món xịn -----
    function attach(u, key) {
      if (ITEMS[key].part) {
        const i = u.items.findIndex((k) => ITEMS[k].part);
        if (i >= 0) return (u.items[i] = combine(u.items[i], key));
      }
      if (u.items.length >= MAX_ITEMS) return null;
      u.items.push(key);
      return key;
    }
    // Trả về món vừa có trên quân, hoặc null nếu quân đã đầy.
    function equip(p, index, id) {
      const u = units(p).find((x) => x.uid === id);
      if (!u || !p.items[index]) return null;
      const made = attach(u, p.items[index]);
      if (made) p.items.splice(index, 1);
      return made;
    }

    // ----- Quân -----
    // 3 lá giống nhau cùng sao thì gộp làm 1 lá sao cao hơn, giữ lại đồ.
    function merge(p) {
      for (const u of units(p)) {
        const same = units(p).filter((o) => o.id === u.id && o.star === u.star);
        if (u.star >= 3 || same.length < 3) continue;
        const keep = same.find((o) => p.board.includes(o)) || same[0];
        for (const o of same.filter((x) => x !== keep).slice(0, 2)) {
          for (const list of [p.board, p.bench]) if (list.includes(o)) list[list.indexOf(o)] = null;
          for (const k of o.items) if (!attach(keep, k)) p.items.push(k);
        }
        keep.star++;
        return merge(p);
      }
    }

    // Đưa quân mới vào hàng chờ. Hàng chờ đầy thì chỉ nhận khi gộp được ngay.
    function recruit(p, id, items = []) {
      const unit = { uid: ++p.made, id, // mỗi người một dải số riêng, máy chủ và máy khách tính ra giống nhau
        star: 1, items };
      const spot = p.bench.indexOf(null);
      const completes = units(p).filter((o) => o.id === id && o.star === 1).length >= 2;
      if (spot >= 0) p.bench[spot] = unit;
      else if (completes) p.bench.push(unit);
      else return false;
      merge(p);
      p.bench.length = BENCH;
      return true;
    }
    function buy(p, index) {
      const id = p.shop[index];
      if (!id || p.gold < price(id) || !recruit(p, id)) return false;
      p.gold -= price(id);
      p.shop[index] = null;
      return true;
    }

    const locate = (p, id) => {
      for (const list of [p.board, p.bench]) {
        const i = list.findIndex((u) => u && u.uid === id);
        if (i >= 0) return [list, i];
      }
      return null;
    };
    // Chuyển quân tới một ô (đổi chỗ nếu ô đã có quân). zone: 'board' | 'bench'.
    function move(p, id, zone, index) {
      const from = locate(p, id);
      if (!from || !['board', 'bench'].includes(zone) || !(index in p[zone])) return false;
      const [list, i] = from;
      const dest = p[zone];
      if (zone === 'board' && list === p.bench && !dest[index] && p.board.filter(Boolean).length >= limit(p)) return false;
      [list[i], dest[index]] = [dest[index], list[i]];
      return true;
    }
    function release(p, u) {
      p.items.push(...u.items);
      pool[u.id] += copies(u);
    }
    function sell(p, id) {
      const at = locate(p, id);
      if (!at) return false;
      const [list, i] = at;
      p.gold += worth(list[i]);
      release(p, list[i]);
      list[i] = null;
      return true;
    }

    // ----- Lõi nâng cấp -----
    function offerCores(p, skip = []) {
      p.coreOffer = shuffle(Object.keys(CORES).filter((k) => !p.cores.includes(k) && !skip.includes(k))).slice(0, 3);
    }
    function rerollCore(p) {
      if (!p.coreOffer || p.coreRerolled) return false;
      p.coreRerolled = true;
      offerCores(p, p.coreOffer);
      return true;
    }
    function pickCore(p, index) {
      const key = p.coreOffer && p.coreOffer[index];
      if (!key) return false;
      const c = CORES[key];
      p.cores.push(key);
      p.coreOffer = null;
      p.gold += c.gold || 0;
      p.hp = Math.min(START_HP, p.hp + (c.heal || 0));
      p.freeRoll += c.freeRoll || 0;
      for (let i = 0; i < (c.parts || 0); i++) p.items.push(one(PARTS));
      if (c.xp) gainXp(p, c.xp);
      return true;
    }

    // ----- Chợ Tiên: mỗi người lấy 1 tướng kèm vật phẩm, ai ít Máu chọn trước -----
    function openMarket() {
      const living = m.players.map((_, i) => i).filter((i) => m.players[i].alive);
      const order = shuffle(living).sort((a, b) => m.players[a].hp - m.players[b].hp);
      const tier = m.round >= 12 ? 3 : 2;
      const bag = shuffle(ROSTER.filter((id) => price(id) === tier && pool[id] > 0)).slice(0, order.length + 3);
      bag.forEach((id) => { pool[id]--; });
      m.market = { order, turn: 0, closed: false, offers: bag.map((id, i) => ({ id, item: PARTS[i % PARTS.length], by: null })) };
      marketBots();
    }
    function take(who, index) {
      const p = m.players[who], o = m.market.offers[index];
      if (!o || o.by !== null) return false;
      o.by = who;
      if (!recruit(p, o.id, [o.item])) { // hết chỗ thì đổi tướng ra vàng
        p.gold += price(o.id);
        p.items.push(o.item);
        pool[o.id]++;
      }
      m.market.turn++;
      return true;
    }
    function marketBots() {
      const k = m.market;
      while (k.turn < k.order.length && m.players[k.order[k.turn]].bot) {
        const p = m.players[k.order[k.turn]];
        const open = k.offers.map((o, i) => i).filter((i) => k.offers[i].by === null);
        take(k.order[k.turn], open.sort((a, b) => want(p, k.offers[b].id) - want(p, k.offers[a].id))[0]);
      }
      if (k.turn >= k.order.length && !k.closed) {
        k.closed = true;
        k.offers.filter((o) => o.by === null).forEach((o) => { pool[o.id]++; });
      }
    }
    function marketPick(p, index) {
      const k = m.market, who = m.players.indexOf(p);
      if (!k || k.closed || k.order[k.turn] !== who || !take(who, index)) return false;
      marketBots();
      return true;
    }

    // ----- Máy chơi -----
    function want(p, id) {
      const own = units(p).filter((u) => u.id !== id);
      const kinds = (same) => new Set(own.filter(same).map((u) => u.id)).size;
      return units(p).filter((u) => u.id === id).length * 5 + price(id) * 1.5
        + kinds((u) => C[u.id].el === C[id].el) + kinds((u) => HEROES[u.id].clan === HEROES[id].clan);
    }
    // Đưa quân mạnh nhất ra sân: máu trâu đứng trước.
    function arrange(p) {
      const power = new Map(units(p).map((u) => [u, worth(u) * 10 + u.items.length * 8 + want(p, u.id)]));
      const all = units(p).sort((a, b) => power.get(b) - power.get(a));
      const team = [], spare = [];
      // Không xếp hai quân trùng nhau vì không được tính thêm hệ, tộc.
      for (const u of all) (team.length < limit(p) && !team.some((x) => x.id === u.id) ? team : spare).push(u);
      while (team.length < limit(p) && spare.length) team.push(spare.shift());
      team.sort((a, b) => statsOf(b).hp - statsOf(a).hp);
      p.board.fill(null);
      p.bench.fill(null);
      team.forEach((u, i) => { p.board[[3, 2, 4, 9, 10, 8, 11, 1, 5][i]] = u; });
      spare.slice(0, BENCH).forEach((u, i) => { p.bench[i] = u; });
      spare.slice(BENCH).forEach((u) => { p.gold += worth(u); release(p, u); });
    }
    function botTurn(p) {
      if (p.coreOffer) pickCore(p, Math.floor(rng() * p.coreOffer.length));
      const reserve = m.round < 4 || p.hp < 35 ? 0 : Math.min(30, m.round * 3); // để dành lấy lãi
      if (m.round >= 4 && p.gold >= reserve + XP_COST) buyXp(p);
      for (let tries = 0; tries < 8; tries++) {
        const wanted = p.shop.map((id, i) => [id, i]).filter(([id]) => id).sort((a, b) => want(p, b[0]) - want(p, a[0]));
        for (const [id, i] of wanted) {
          if (units(p).length < limit(p) + 2 || units(p).some((u) => u.id === id) || price(id) === 3) buy(p, i);
        }
        arrange(p);
        if (p.gold < reserve + 3 || !reroll(p)) break;
      }
      // Hết chỗ chờ thì bán quân yếu nhất để vòng sau còn mua được.
      const weak = p.bench.filter(Boolean).sort((a, b) => worth(a) - worth(b))[0];
      if (weak && p.bench.every(Boolean)) sell(p, weak.uid);
      // Dồn đồ cho quân mạnh nhất trước.
      const carry = p.board.filter(Boolean).sort((a, b) => worth(b) - worth(a) || statsOf(b).atk - statsOf(a).atk);
      for (const u of carry) while (p.items.length && equip(p, 0, u.uid));
    }

    // Người chơi hết giờ mà chưa xếp xong: chọn lõi giúp, đưa quân chờ ra ô trống.
    function autofill(p) {
      if (p.coreOffer) pickCore(p, Math.floor(rng() * p.coreOffer.length));
      for (const slot of [3, 2, 4, 9, 10, 8, 11, 1, 5, 7, 12, 0, 6]) {
        const next = p.bench.filter(Boolean).sort((a, b) => worth(b) - worth(a))[0];
        if (!next || p.board.filter(Boolean).length >= limit(p)) break;
        if (!p.board[slot]) move(p, next.uid, 'board', slot);
      }
    }

    // ----- Vòng đấu -----
    const interestOf = (p) => Math.min(bonusOf(p, 'interest') || 5, Math.floor(p.gold / 10));
    const streakGold = (p) => {
      const n = Math.abs(p.streak);
      return n >= 5 ? 3 : n >= 4 ? 2 : n >= 2 ? 1 : 0;
    };
    function nextRound() {
      if (m.winner !== null) return;
      m.round++;
      m.market = null;
      for (const p of m.players.filter((x) => x.alive)) {
        p.income = { base: INCOME, interest: interestOf(p), streak: streakGold(p) };
        p.gold += p.income.base + p.income.interest + p.income.streak;
        if (m.round > 1) gainXp(p, 2);
        p.freeRoll = bonusOf(p, 'freeRoll');
        if (p.locked) p.shop = p.shop.map((id) => id || draw(p.level));
        else roll(p);
        p.locked = false;
        if (hasCore(m.round)) {
          p.coreRerolled = false;
          offerCores(p);
        }
      }
      if (hasMarket(m.round)) openMarket();
    }

    function creepBattle(who) {
      const n = Math.floor(m.round / 5), wave = WAVES[Math.min(n, WAVES.length - 1)];
      const board = Array(SLOTS).fill(null);
      wave.forEach(([id, slot]) => { board[slot] = { id, star: 1, items: [] }; });
      const r = { a: who, b: null, creep: true, ...fight(m.players[who], { board }, rng), damage: [0, 0], drops: {} };
      // Quái nào chết thì rơi đồ quái đó mang.
      const parts = n >= 2 ? 3 : 2;
      wave.forEach(([, slot], i) => {
        if (r.killed[1].includes(slot)) r.drops[slot] = i < parts ? { item: one(PARTS) } : { gold: 2 + n };
      });
      if (r.winner !== 0) r.damage[0] = 2 * r.left[1];
      return r;
    }

    // Mọi người mua xong: máy đi, chia cặp, đánh, trừ máu.
    function battle() {
      m.players.filter((p) => p.bot && p.alive).forEach(botTurn);
      const live = shuffle(m.players.map((_, i) => i).filter((i) => m.players[i].alive));
      const results = [];
      if (roundKind(m.round) === 'creep') live.forEach((i) => results.push(creepBattle(i)));
      else {
        const hurt = (left) => 2 + Math.floor(m.round * 0.8) + 2 * left;
        for (let i = 0; i < live.length; i += 2) {
          const a = live[i];
          // Lẻ người: đấu với bản sao đội của người khác, người bị sao không mất máu.
          const ghost = i + 1 >= live.length;
          const b = ghost ? live[0] : live[i + 1];
          const r = { a, b, ghost, ...fight(m.players[a], m.players[b], rng), damage: [0, 0] };
          if (r.winner !== 0) r.damage[0] = hurt(r.left[1]);
          if (r.winner !== 1 && !ghost) r.damage[1] = hurt(r.left[0]);
          results.push(r);
        }
      }
      for (const r of results) {
        [r.a, r.b].forEach((who, side) => {
          if (who === null || (r.ghost && side === 1)) return;
          const p = m.players[who];
          p.hp = Math.max(0, p.hp - r.damage[side]);
          if (r.creep) {
            for (const d of Object.values(r.drops)) {
              if (d.item) p.items.push(d.item);
              else p.gold += d.gold;
            }
          } else if (r.winner === side) {
            p.gold += 1;
            p.streak = Math.max(1, p.streak + 1);
          } else p.streak = Math.min(-1, p.streak - 1);
        });
      }
      for (const p of m.players) {
        if (!p.alive || p.hp > 0) continue;
        p.alive = false; // bị loại thì trả tướng về kho chung
        p.place = m.players.filter((x) => x.hp > 0).length + 1;
        clearShop(p);
        units(p).forEach((u) => { pool[u.id] += copies(u); });
      }
      const left = m.players.filter((p) => p.alive);
      if (left.length <= 1) m.winner = left.length ? m.players.indexOf(left[0]) : -1;
      else if (left.every((p) => p.bot)) m.winner = -1; // không còn người thật thì dừng
      return results;
    }

    // Ảnh chụp cả ván để gửi qua mạng hoặc lưu lại, và dựng lại ván từ ảnh chụp đó.
    const snapshot = () => JSON.parse(JSON.stringify({ round: m.round, winner: m.winner, players: m.players, market: m.market, pool }));
    function load(s) {
      Object.assign(m, { round: s.round, winner: s.winner, players: s.players, market: s.market });
      Object.assign(pool, s.pool);
    }

    Object.assign(m, {
      snapshot, load, autofill,
      pool, buy, sell, reroll, toggleLock, buyXp, equip, move, arrange, botTurn, battle, nextRound, limit, worth,
      pickCore, rerollCore, marketPick, interestOf, streakGold,
    });
    nextRound();
    return m;
  }

  const api = {
    createMatch, fight, traits, statsOf, combine, price, nameOf, info, roundKind, hasMarket, hasCore, colOf,
    ROSTER, PARTS, START_HP, FRONT, SLOTS, BENCH, MAX_LEVEL, XP_NEED, XP_COST, ODDS, COPIES,
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Arena = api;
})(this);
