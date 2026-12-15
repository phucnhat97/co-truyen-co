// Giao diện cờ tự động. Luật nằm trong arena.js, số liệu trong du-lieu-co.js, hiệu ứng đánh trong hieu-ung.js.
const { createMatch, traits, statsOf, combine, price, nameOf, info, roundKind, hasMarket, hasCore, colOf,
  PARTS, START_HP, FRONT, SLOTS, MAX_LEVEL, XP_NEED, XP_COST, ODDS } = Arena;
const { STEPS, EL_BONUS, CLANS, SKILLS, HEROES, ITEMS, CORES } = CO_DATA;
const $ = (id) => document.getElementById(id);
const COLORS = { kim: '#b9c4d6', moc: '#4fb85f', thuy: '#3a9be8', hoa: '#f0602a', tho: '#c98f3c' };
const AVATARS = ['cuoi', 'lythong', 'chantinh', 'daibang'];
const arriving = new Set(); // uid của quân đang bay tới, tạm ẩn trên bàn
let online = null; // phong.js đặt khi đang chơi cùng bạn
let seat = 0;      // ghế của mình
let seenMarket = 0; // vòng có Chợ Tiên đã xem xong
let m, run = 0, fast = 1, fighting = false, foeIndex = 1;
let picked = null;   // uid quân đang chọn
let holding = null;  // vị trí vật phẩm đang cầm
let scouting = null; // đang xem đội của ai
let shownHp = [];    // Máu đang hiện (trận chưa chiếu xong thì chưa cho thấy kết quả)
let reached = {};    // mốc hệ, tộc đã đạt, để biết khi nào vừa kích hoạt mới

const sleep = (ms) => new Promise((r) => setTimeout(r, ms / fast));
const me = () => m.players[seat];
// Mọi thao tác của người chơi đi qua đây: chơi một mình thì làm ngay, chơi cùng bạn thì báo cả chủ phòng.
const act = (name, ...args) => (online ? online.act(name, args) : m[name](me(), ...args));
const mine = () => [...me().board, ...me().bench].filter(Boolean);
const busy = () => fighting || m.winner !== null || !me().alive || !$('modal').hidden;
const picture = (id) => `img/${id === 'thachsanh' ? 'thachsanh_that' : id}.jpg`;
// Ảnh chưa có thì hiện biểu tượng.
// Chữ dài cho máy tính, chữ ngắn cho điện thoại.
const label = (long, short) => `<span class="long">${long}</span><span class="short">${short}</span>`;
const photo = (id) => `<b class="emo">${info(id).icon}</b><img src="${picture(id)}" alt="${nameOf(id)}" draggable="false" onerror="this.remove()">`;
const itemIcon = (key) => `<i class="item ${ITEMS[key].part ? '' : 'full'}" data-tip="item:${key}"><b>${ITEMS[key].icon}</b><img src="img/${ITEMS[key].img}.jpg" alt="" draggable="false" onerror="this.remove()"></i>`;
const colorOf = (id) => COLORS[info(id).el];
const traitInfo = (key) => (CLANS[key] ? CLANS[key] : { ...ELEMENTS[key], ...EL_BONUS[key], color: COLORS[key] });

// Hoa văn trống đồng trên nền sân.
function drawFloor() {
  const at = (r, deg) => `${(r * Math.cos((deg * Math.PI) / 180)).toFixed(1)},${(r * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`;
  const each = (n, fn) => Array.from({ length: n }, (_, i) => fn((i * 360) / n, i)).join('');
  const star = each(28, (d, i) => `${at(i % 2 ? 20 : 58, d)} `);
  $('floor').innerHTML = `<svg viewBox="-200 -200 400 400" fill="none" stroke="#e6bf74" stroke-width="1.5">
    <polygon points="${star}" fill="#e6bf74" stroke="none"/>
    ${[64, 70, 88, 94, 126, 132, 150, 156, 178, 184].map((r) => `<circle r="${r}"/>`).join('')}
    ${each(36, (d) => `<circle cx="${at(79, d).split(',')[0]}" cy="${at(79, d).split(',')[1]}" r="4.5"/>`)}
    ${each(18, (d) => `<path fill="#e6bf74" stroke="none" d="M${at(112, d - 8)} L${at(120, d)} L${at(112, d + 8)} L${at(109, d + 1)} L${at(100, d)} L${at(108, d - 2)}Z"/>`)}
    ${each(72, (d) => `<path d="M${at(134, d)} L${at(148, d + 2.5)}"/>`)}
    ${each(48, (d) => `<path d="M${at(158, d)} L${at(176, d + 3.75)} L${at(158, d + 7.5)}"/>`)}
  </svg>`;
}

// ---------- Quân và sân ----------
// Một quân: đế tròn nằm trên sân, lá bài nhiều lớp (có độ dày) đứng trên đế.
function unitEl(u, { atk, hp }, { enemy = false, synergy = false } = {}) {
  const d = document.createElement('div');
  d.className = `piece s${u.star} ${enemy ? 'enemy' : ''} ${synergy ? 'synergy' : ''}`;
  d.style.setProperty('--c', colorOf(u.id));
  d.dataset.uid = u.uid;
  d.dataset.tip = 'unit';
  Object.assign(d, { unit: u, base: { atk, hp } }); // cho bảng gợi ý
  d.innerHTML = `<i class="disc"></i><i class="disc b"></i><i class="disc t"></i>
    <div class="unit"><div class="body">
      ${[5, 4, 3, 2, 1].map((i) => `<i class="edge" style="--i:${i}"></i>`).join('')}
      <div class="face">${photo(u.id)}</div>
      <div class="hud">${u.star > 1 ? `<span class="stars">${'★'.repeat(u.star)}</span>` : ''}<span class="dizzy">💫</span>
        <span class="life"><i style="width:100%"></i><b></b></span><span class="mana"><i></i></span>
        <span class="gear">${(u.items || []).map(itemIcon).join('')}</span>
        <span class="tag">⚔<span class="atk">${atk}</span> ♥<span class="hp">${hp}</span></span></div></div></div>`;
  return d;
}

function setBars(el, max, { hp, shield = 0, energy = 0, stun = 0, atk }) {
  el.live = { hp, shield, energy, stun, atk };
  const total = Math.max(max, hp + shield);
  el.querySelector('.life i').style.width = `${(100 * hp) / total}%`;
  el.querySelector('.life b').style.width = `${(100 * shield) / total}%`;
  el.querySelector('.mana i').style.width = `${energy}%`;
  el.querySelector('.hp').textContent = hp;
  if (atk !== undefined) el.querySelector('.atk').textContent = atk;
  el.classList.toggle('stunned', stun > 0 && hp > 0);
}

function tile(cls, child, onClick) {
  const t = document.createElement('div');
  t.className = `tile ${cls}`;
  if (child) t.append(child);
  if (onClick) t.onclick = onClick;
  return t;
}

// Hàng trước (7 ô) của hai bên giáp vạch giữa, hàng sau (6 ô) nằm lệch nửa ô: sân đối xứng.
function arenaTile(side, i, child, cls = '', onClick) {
  const back = i >= FRONT;
  const t = tile(`${side} ${cls}`, child, onClick);
  t.dataset.tip = `tile:${side === 'foe' ? 'foe' : back ? 'back' : 'front'}`;
  t.style.setProperty('--row', side === 'foe' ? (back ? 0 : 1) : (back ? 3 : 2));
  t.style.setProperty('--col', colOf(i));
  return t;
}

function onSpot(zone, i, u) {
  if (busy()) return;
  if (holding !== null) {
    if (u) equipItem(u);
    else { holding = null; render(); }
    return;
  }
  if (picked === null) picked = u ? u.uid : null;
  else if (u && u.uid === picked) picked = null;
  else {
    const before = places();
    if (!act('move', picked, zone, i)) banner(`Cấp ${me().level} chỉ được ${m.limit(me())} quân. Mua kinh nghiệm để lên cấp`, 1500);
    picked = null;
    render();
    hopAll(before);
    return;
  }
  render();
}

function equipItem(u) {
  const key = me().items[holding];
  const made = act('equip', holding, u.uid);
  if (!made) return banner(`${nameOf(u.id)} đã đủ 3 vật phẩm`, 1200);
  holding = null;
  render();
  const el = pieceOf(u.uid);
  sizeFX();
  FX.burst(center(el), made === key ? '#9fd8ff' : '#ffd23f');
  el.animate([{ transform: 'none' }, { transform: 'translateZ(30px) scale3d(1.15,1.15,1.15)', offset: .4 }, { transform: 'none' }], 380);
  if (made !== key) {
    FX.star(center(el));
    float(el, `${ITEMS[made].icon} ${ITEMS[made].name}`, '#ffd23f', 24);
  }
}

// ---------- Bảng hai bên ----------
function renderPlayers() {
  $('players').replaceChildren(...m.players.map((p, i) => {
    const d = document.createElement('div'), hp = shownHp[i] ?? p.hp, hot = Math.abs(p.streak) >= 2 && !fighting;
    d.className = `player ${i === seat ? 'me' : (fighting && i === foeIndex) || i === scouting ? 'foe' : ''} ${hp > 0 ? '' : 'out'}`;
    d.dataset.tip = `player:${i}`;
    d.innerHTML = `<i class="avatar" style="background-image:url(${picture(AVATARS[i])})"></i>
      <div><b class="who">${p.alive ? '' : p.place ? `<em>#${p.place}</em> ` : ''}${online ? online.mark(i) : ''}${p.name}</b><span>${hot ? `<i class="run">${p.streak > 0 ? '🔥' : '❄️'}${Math.abs(p.streak)}</i>` : ''} ♥${hp}</span><div class="meter"><i style="width:${(100 * hp) / START_HP}%"></i></div></div>`;
    d.onclick = () => { if (i !== seat && !fighting && $('modal').hidden && p.alive) { scouting = scouting === i ? null : i; render(); } };
    return d;
  }));
}

function renderTraits(list, box = $('syn')) {
  const rows = Object.entries(list).sort((a, b) => b[1].level - a[1].level || b[1].n - a[1].n);
  box.innerHTML = rows.map(([key, { n, level }]) => {
    const t = traitInfo(key), next = STEPS[level];
    return `<div class="trait lv${level}" data-key="${key}" data-tip="trait:${key}" style="--c:${t.color}">
      <span class="hex">${t.icon}</span><div><b>${t.name} <em>${n}${next ? `/${next}` : ''}</em></b>${level ? `<span class="does">${t.text(level - 1)}</span>` : ''}</div></div>`;
  }).join('') || '<div class="trait"><span class="hex">✦</span><div>Đặt 2 quân khác nhau cùng hệ hoặc cùng tộc để được thưởng</div></div>';
}

// Vừa đạt mốc mới: cột sáng dưới chân mọi quân của hệ, tộc đó.
function celebrateTraits(list) {
  const fresh = Object.entries(list).filter(([key, t]) => t.level > (reached[key] || 0));
  reached = Object.fromEntries(Object.entries(list).map(([key, t]) => [key, t.level]));
  if (!fresh.length) return;
  const token = run;
  setTimeout(() => {
    if (token !== run || busy()) return;
    sizeFX();
    for (const [key, t] of fresh) {
      const i = traitInfo(key);
      glowTrait(key, me().board);
      $('syn').querySelector(`[data-key="${key}"]`)?.animate([{ transform: 'scale(1)', filter: 'brightness(3)' }, { transform: 'scale(1.12)', offset: .3 }, { transform: 'none', filter: 'none' }], 700);
      banner(`${i.icon} Kích hoạt ${i.name} ${STEPS[t.level - 1]} · ${i.text(t.level - 1)}`, 1500);
    }
  }, 480);
}
function glowTrait(key, board) {
  for (const u of board.filter(Boolean)) {
    const el = pieceOf(u.uid);
    if (el && (info(u.id).el === key || info(u.id).clan === key)) FX.aura(center(el), traitInfo(key).color);
  }
}

function renderItems() {
  const p = me();
  $('cores').innerHTML = p.cores.map((k) => `<span class="core" data-tip="core:${k}">${CORES[k].icon}<span class="nm"> ${CORES[k].name}</span></span>`).join('');
  $('items').innerHTML = p.items.length ? '' : '<small>Đánh thắng quái để nhặt vật phẩm</small>';
  p.items.forEach((key, i) => {
    const b = document.createElement('button');
    b.className = `slot ${i === holding ? 'held' : ''}`;
    b.innerHTML = itemIcon(key);
    b.onclick = () => { if (!busy()) { holding = holding === i ? null : i; picked = null; render(); } };
    $('items').append(b);
  });
}

const chip = (key) => `<span class="chip" style="--c:${traitInfo(key).color}">${traitInfo(key).icon} ${traitInfo(key).name}</span>`;

// Bảng giải thích quân hoặc vật phẩm đang chọn.
function showInfo(u) {
  const box = $('info');
  if (matchMedia('(hover: hover)').matches) return; // có chuột thì đã có bảng gợi ý (goi-y.js)
  const key = holding !== null ? me().items[holding] : null;
  box.hidden = !u && !key;
  if (key) {
    const recipes = ITEMS[key].part ? `<ul>${PARTS.map((x) => [x, combine(key, x)]).map(([x, r]) => `<li>${itemIcon(x)} → ${itemIcon(r)} <span><b>${ITEMS[r].name}</b>: ${ITEMS[r].text}</span></li>`).join('')}</ul>` : '';
    box.innerHTML = `<h3>${itemIcon(key)} ${ITEMS[key].name}</h3><p>${ITEMS[key].text}</p>${recipes ? '<p class="dim">Lắp 2 nguyên liệu vào cùng một quân thì tự ghép:</p>' + recipes : ''}`;
  } else if (u) {
    const h = info(u.id), s = SKILLS[h.skill], { atk, hp } = statsOf(u);
    box.innerHTML = `<h3>${nameOf(u.id)} <span class="gold">${'★'.repeat(u.star)}</span></h3><p>${chip(h.el)}${chip(h.clan)} ⚔ Công ${atk} · ♥ Máu ${hp}</p>
      <p><b>${s.icon} ${h.skillName}</b> (đầy Năng lượng thì tung)<br>${s.text}</p>
      ${(u.items || []).length ? `<ul>${u.items.map((k) => `<li>${itemIcon(k)} <span><b>${ITEMS[k].name}</b>: ${ITEMS[k].text}</span></li>`).join('')}</ul>` : ''}`;
  }
}

// ---------- Cửa hàng ----------
function renderShop(p) {
  const team = traits(p);
  $('shop').replaceChildren(...p.shop.map((id, i) => {
    const d = document.createElement('div');
    if (!id) { d.className = 'offer sold'; return d; }
    const h = info(id), { atk, hp } = statsOf({ id, star: 1 });
    const same = mine().filter((u) => u.id === id && u.star === 1).length;
    // Đưa lá này ra sân thì hệ hoặc tộc vừa đủ mốc mới.
    const helps = !p.board.some((u) => u && u.id === id) && [h.el, h.clan].some((key) => team[key] && STEPS.includes(team[key].n + 1));
    d.className = `offer t${price(id)} ${p.gold < price(id) ? 'poor' : ''} ${same === 2 ? 'ready' : ''}`;
    d.style.setProperty('--c', COLORS[h.el]);
    d.innerHTML = `${photo(id)}<span class="kind" data-tip="trait:${h.el}">${ELEMENTS[h.el].icon}<span class="nm"> ${ELEMENTS[h.el].name}</span></span><span class="kind clan" data-tip="trait:${h.clan}" style="--c:${CLANS[h.clan].color}">${CLANS[h.clan].icon}<span class="nm"> ${CLANS[h.clan].name}</span></span>
      ${same ? `<span class="own">${same}/3</span>` : helps ? '<span class="own help">' + label('đủ mốc', '✨') + '</span>' : ''}<span class="stat">⚔${atk} ♥${hp} ${SKILLS[h.skill].icon}</span>
      <div class="info"><span>${nameOf(id)}</span><span>💰${price(id)}</span></div>`;
    d.dataset.tip = `hero:${id}`;
    d.onclick = () => {
      if (busy()) return;
      if (p.gold < price(id)) return banner('Không đủ vàng', 800);
      buyCard(i, d);
    };
    return d;
  }));
  $('odds').innerHTML = ODDS[p.level].map((v, i) => `<span class="t${i + 1}">💰${i + 1}: ${v}%</span>`).join('');
}

// Các vòng sắp tới: đánh người, đánh quái, chợ, lõi.
function renderTrack() {
  const from = Math.max(1, m.round - 1);
  $('round').innerHTML = `<b>Vòng ${m.round}</b>` + Array.from({ length: 7 }, (_, i) => from + i).map((r) => {
    const icon = roundKind(r) === 'creep' ? '🐾' : hasMarket(r) ? '🏮' : hasCore(r) ? '💠' : '⚔';
    return `<span class="${r < m.round ? 'past' : r === m.round ? 'now' : ''}" data-tip="round:${r}">${icon}</span>`;
  }).join('');
}

function render() {
  const p = me();
  const team = traits(p);
  const onBoard = p.board.filter(Boolean).length;
  const chosen = mine().find((u) => u.uid === picked);
  shownHp = [];
  renderPlayers();
  renderTraits(team);
  renderTrack();
  renderItems();
  showInfo(chosen);

  const free = (u) => (picked !== null && !u ? 'free' : holding !== null && u ? 'free' : '');
  const piece = (u, on) => {
    if (!u) return null;
    const s = statsOf(u), el = unitEl(u, s, { synergy: on });
    setBars(el, s.hp, { hp: s.hp });
    el.team = team;
    el.classList.toggle('picked', u.uid === picked);
    el.classList.toggle('waiting', arriving.has(u.uid));
    return el;
  };
  const lit = (u) => u && (team[info(u.id).el].level > 0 || team[info(u.id).clan].level > 0);
  const other = scouting !== null ? m.players[scouting].board : Array(SLOTS).fill(null);
  const otherTeam = scouting !== null ? traits(m.players[scouting]) : {};
  const visitor = (u) => u && Object.assign(unitEl(u, statsOf(u), { enemy: true }), { team: otherTeam });
  $('arena').replaceChildren(
    ...other.map((u, i) => arenaTile('foe', i, visitor(u))),
    ...p.board.map((u, i) => arenaTile('mine', i, piece(u, lit(u)), free(u), () => onSpot('board', i, u))),
  );
  $('bench').replaceChildren(...p.bench.map((u, i) => {
    const t = tile(free(u), piece(u, false), () => onSpot('bench', i, u));
    t.dataset.tip = 'tile:bench';
    return t;
  }));
  renderShop(p);

  const over = m.winner !== null, top = p.level >= MAX_LEVEL;
  $('gold').textContent = `💰 ${p.gold}`;
  $('income').textContent = `Vòng sau: 5 + lãi ${m.interestOf(p)} + chuỗi ${m.streakGold(p)}`;
  $('level').innerHTML = `<b>Cấp ${p.level}</b> · ${onBoard}/${m.limit(p)} quân <div class="meter xp"><i style="width:${top ? 100 : (100 * p.xp) / XP_NEED[p.level]}%"></i></div>${top ? 'Cấp cao nhất' : `<span>${p.xp}/${XP_NEED[p.level]}<span class="long"> kinh nghiệm</span></span>`}`;
  $('buyxp').disabled = fighting || over || !p.alive || top || p.gold < XP_COST;
  $('reroll').disabled = fighting || over || !p.alive || (p.gold < 1 && !p.freeRoll);
  $('reroll').innerHTML = p.freeRoll ? label('Đổi quân (miễn phí)', 'Đổi lá<br>miễn phí') : label('Đổi quân (1 vàng)', 'Đổi lá<br>1💰');
  $('lock').innerHTML = p.locked ? label('🔒 Đang giữ', '🔒<br>Đang giữ') : label('🔓 Giữ cửa hàng', '🔓<br>Giữ lá');
  $('lock').classList.toggle('held', p.locked);
  $('lock').disabled = fighting || over;
  $('sell').disabled = !chosen || fighting;
  $('sell').innerHTML = chosen ? label(`Bán (+${m.worth(chosen)} vàng)`, `Bán<br>+${m.worth(chosen)}💰`) : label('Bán quân', 'Bán<br>quân');
  document.body.classList.toggle('fighting', fighting);

  const canBuy = p.shop.some((id) => id && p.gold >= price(id)) && p.bench.includes(null);
  $('hint').textContent = over ? ''
    : !p.alive ? `Bạn đã bị loại (hạng ${p.place}). Đang xem các bạn khác chơi tiếp`
    : scouting !== null ? `Đang xem đội của ${m.players[scouting].name}. Chạm lại để đóng`
    : holding !== null ? `${ITEMS[p.items[holding]].name}: chạm quân để lắp vào`
    : chosen ? `${nameOf(chosen.id)}: chạm ô sáng xanh để đặt, hoặc bấm Bán`
    : onBoard < m.limit(p) && p.bench.some(Boolean) ? 'Chạm quân ở hàng chờ, rồi chạm ô trên sân'
    : canBuy && onBoard < m.limit(p) ? 'Chạm lá trong cửa hàng để mua quân'
    : p.items.length ? 'Bạn có vật phẩm: chạm vật phẩm, rồi chạm quân để lắp'
    : online ? 'Đội hình xong rồi thì bấm SẴN SÀNG' : 'Đội hình sẵn sàng, bấm ĐÁNH';

  const btn = $('fight');
  btn.disabled = fighting || (!over && !onBoard && (canBuy || p.bench.some(Boolean)));
  btn.textContent = !over ? (roundKind(m.round) === 'creep' ? '🐾 ĐÁNH QUÁI' : '⚔ ĐÁNH') : m.winner === seat ? '🏆 Vô địch! Chơi lại' : 'Bị loại. Chơi lại';
  if (online) online.button(btn);
  celebrateTraits(team);
}

function banner(text, ms = 1300) {
  const b = $('banner');
  b.textContent = text;
  b.classList.add('show');
  clearTimeout(b.timer);
  b.timer = setTimeout(() => b.classList.remove('show'), ms);
}

// ---------- Chọn lõi và Chợ Tiên ----------
function openChoices() {
  if (me().alive && me().coreOffer) return coreModal();
  if (m.market && seenMarket !== m.round) return marketModal();
  $('modal').hidden = true;
}

function coreModal() {
  const p = me(), box = $('modal');
  box.hidden = false;
  box.innerHTML = `<h2>Chọn 1 lõi nâng cấp</h2><p>Lõi có tác dụng tới hết ván</p>
    <div class="cores3">${p.coreOffer.map((k, i) => `<button class="corecard" data-i="${i}" style="animation-delay:${i * 90}ms"><i>${CORES[k].icon}</i><b>${CORES[k].name}</b><span>${CORES[k].text}</span></button>`).join('')}</div>
    <button id="recore" ${p.coreRerolled ? 'disabled' : ''}>Đổi 3 lõi khác (1 lần)</button>`;
  box.querySelectorAll('.corecard').forEach((b) => {
    b.onclick = () => {
      const c = CORES[p.coreOffer[b.dataset.i]];
      FX.star(center(b));
      act('pickCore', Number(b.dataset.i));
      if (online && !online.host) box.hidden = true; // chờ chủ phòng trả kết quả
      else openChoices();
      render();
      banner(`${c.icon} ${c.name} · ${c.text}`, 1600);
    };
  });
  $('recore').onclick = () => { act('rerollCore'); coreModal(); };
}

// Vòng tròn tướng xoay, người ít Máu chọn trước.
function marketModal() {
  const k = m.market, box = $('modal'), n = k.offers.length;
  const turn = k.closed ? -1 : k.order[k.turn], myTurn = turn === seat;
  box.hidden = false;
  box.innerHTML = `<h2>🏮 Chợ Tiên</h2><p>${k.closed ? 'Mọi người đã chọn xong' : myTurn ? 'Đến lượt bạn! Lấy miễn phí 1 tướng kèm vật phẩm' : `Đang chờ ${m.players[turn].name} chọn. Ai ít Máu hơn được chọn trước`}</p>
    <div class="order">${k.order.map((who) => `<span class="${who === seat ? 'me' : ''} ${who === turn ? 'turn' : ''}">${m.players[who].name}</span>`).join(' → ')}</div>
    <div class="ring ${k.closed ? 'still' : ''}"><div class="spin">${k.offers.map((o, i) => `<div class="arm" style="--a:${(360 * i) / n}deg"><div class="turn"><button data-tip="hero:${o.id}" class="lot t${price(o.id)}" data-i="${i}" ${o.by !== null || !myTurn ? 'disabled' : ''} style="--c:${colorOf(o.id)}">
      ${photo(o.id)}${itemIcon(o.item)}<span>${nameOf(o.id)}<small>${ELEMENTS[info(o.id).el].icon} ${ELEMENTS[info(o.id).el].name} · ${CLANS[info(o.id).clan].name}</small></span>${o.by !== null ? `<em>${o.by === seat ? 'Bạn' : m.players[o.by].name} lấy</em>` : ''}</button></div></div>`).join('')}</div></div>
    ${k.closed ? '<button id="leave">Vào trận</button>' : ''}`;
  box.querySelectorAll('.lot:not(:disabled)').forEach((b) => {
    b.onclick = () => {
      FX.star(center(b));
      act('marketPick', Number(b.dataset.i));
      marketModal();
    };
  });
  if (k.closed) $('leave').onclick = () => { seenMarket = m.round; openChoices(); render(); };
}

// ---------- Tiện ích ----------
const center = (el) => {
  const r = (el.querySelector('.face') || el).getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
const pieceOf = (uid) => document.querySelector(`.piece[data-uid="${uid}"]`);
const sizeFX = () => { FX.unit = document.querySelector('#arena .mine').getBoundingClientRect().width; };

// Toạ độ một ô TRÊN MẶT SÂN (chưa nghiêng), để quân di chuyển đúng trong không gian 3D.
function spot(t) {
  let x = t.offsetWidth / 2, y = t.offsetHeight / 2;
  for (let e = t; e && e.id !== 'world'; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
  return { x, y };
}
const places = () => new Map(mine().map((u) => [u.uid, spot(pieceOf(u.uid).parentElement)]));

// ---------- Mua và xếp quân ----------
// Quân nhảy vòng cung từ ô cũ sang ô mới rồi đáp xuống.
function hopAll(before) {
  sizeFX();
  for (const u of mine()) {
    const el = pieceOf(u.uid), from = before.get(u.uid);
    if (!el || !from) continue;
    const to = spot(el.parentElement), dx = from.x - to.x, dy = from.y - to.y;
    if (!dx && !dy) continue;
    el.animate([
      { transform: `translate3d(${dx}px, ${dy}px, 26px)` },
      { transform: `translate3d(${dx * .5}px, ${dy * .5}px, 150px) rotateZ(${dx > 0 ? -10 : 10}deg)`, offset: .5, easing: 'cubic-bezier(.5,0,.9,.5)' },
      { transform: 'none' },
    ], { duration: 460, easing: 'cubic-bezier(.1,.5,.5,1)' });
    setTimeout(landed, 460, u.uid);
  }
}

// Nhún một cái, bụi và ánh sáng toả ra. Ra sân đấu thì mạnh hơn xuống hàng chờ.
function landed(uid) {
  const el = pieceOf(uid);
  const u = mine().find((x) => x.uid === uid);
  if (!el || !u) return;
  const onBoard = me().board.includes(u);
  FX.land(center(el), colorOf(u.id), onBoard);
  el.animate([{ transform: 'scale3d(1.18, 1.18, .7)' }, { transform: 'translateZ(12px) scale3d(.95, .95, 1.1)', offset: .45 }, { transform: 'none' }], 300);
  if (onBoard) shakeStage(4);
}

function buyCard(index, offer) {
  const p = me(), id = p.shop[index];
  const before = new Map(mine().map((u) => [u.uid, u.star]));
  const start = offer.getBoundingClientRect();
  if (!act('buy', index)) return banner('Hàng chờ đầy: bán bớt hoặc đưa quân ra sân', 1500);
  picked = holding = null;
  // Quân mới, hoặc quân cũ vừa được gộp lên sao.
  const target = mine().find((u) => before.get(u.uid) !== u.star);
  const upgraded = before.has(target.uid) || target.star > 1;
  if (!upgraded) arriving.add(target.uid);
  render();
  sizeFX();
  flyCard(id, start, target.uid, () => {
    arriving.delete(target.uid);
    const el = pieceOf(target.uid);
    if (!el) return;
    el.classList.remove('waiting');
    landed(target.uid);
    if (upgraded) {
      FX.star(center(el));
      float(el, `LÊN ${'★'.repeat(target.star)}`, '#ffd23f', 26);
    }
  });
}

// Lá bài bay khỏi cửa hàng, lật một vòng rồi thu nhỏ lại đúng cỡ quân trên bàn.
function flyCard(id, start, uid, done) {
  const goal = pieceOf(uid).querySelector('.face').getBoundingClientRect();
  const token = run, h = start.height * 1.05, w = h * .75;
  const g = document.createElement('div');
  g.className = 'ghost';
  g.style.setProperty('--c', colorOf(id));
  Object.assign(g.style, { width: `${w}px`, height: `${h}px`, left: `${start.left + start.width / 2 - w / 2}px`, top: `${start.top + start.height / 2 - h / 2}px` });
  g.innerHTML = photo(id);
  document.body.append(g);
  const dx = goal.left + goal.width / 2 - start.left - start.width / 2;
  const dy = goal.top + goal.height / 2 - start.top - start.height / 2;
  const s = goal.height / h;
  g.animate([
    { transform: 'perspective(900px) translate(0, 0) scale(1) rotateY(0deg)' },
    { transform: 'perspective(900px) translate(0, -46px) scale(1.22) rotateX(14deg) rotateY(-18deg)', offset: .22, easing: 'cubic-bezier(.4,0,.7,1)' },
    { transform: `perspective(900px) translate(${dx * .7}px, ${dy - 110}px) scale(${(1 + s) / 2}) rotateY(250deg) rotateZ(${dx > 0 ? 8 : -8}deg)`, offset: .72, easing: 'cubic-bezier(.5,0,1,.7)' },
    { transform: `perspective(900px) translate(${dx}px, ${dy}px) scale(${s}) rotateY(360deg)` },
  ], { duration: 720, fill: 'forwards' });
  (function trail() {
    if (!g.isConnected) return;
    FX.trail(center(g), colorOf(id));
    requestAnimationFrame(trail);
  })();
  setTimeout(() => { g.remove(); if (token === run) done(); }, 720);
}

// ---------- Phát lại trận ----------
function float(el, text, color, size, rise = 14) {
  const at = center(el), f = document.createElement('div');
  f.className = 'float';
  f.textContent = text;
  Object.assign(f.style, { left: `${at.x}px`, top: `${at.y - rise}px`, color, fontSize: `${size}px` });
  document.body.append(f);
  const mid = 'translate(-50%,-50%) ';
  f.animate([{ transform: mid + 'scale(2)', opacity: 0 }, { transform: mid + 'scale(1)', opacity: 1, offset: .2 },
    { transform: mid + 'translateY(-14px)', opacity: 1, offset: .65 }, { transform: mid + 'translateY(-46px)', opacity: 0 }],
  { duration: 950 / fast, fill: 'forwards' });
  setTimeout(() => f.remove(), 950 / fast);
}

// Quái chết làm rơi túi đồ: nảy lên rồi bay về kho của mình.
function dropLoot(at, loot) {
  const f = document.createElement('div'), goal = center($(loot.item ? 'items' : 'gold'));
  f.className = 'loot';
  f.innerHTML = loot.item ? itemIcon(loot.item) : '💰';
  Object.assign(f.style, { left: `${at.x}px`, top: `${at.y}px` });
  document.body.append(f);
  FX.burst(at, '#ffd23f');
  f.animate([{ transform: 'translate(-50%,-50%) scale(.2)' }, { transform: 'translate(-50%,-160%) scale(1.5)', offset: .2 }, { transform: 'translate(-50%,-20%) scale(1.2)', offset: .35 },
    { transform: 'translate(-50%,-30%) scale(1.2)', offset: .6, easing: 'ease-in' }, { transform: `translate(calc(-50% + ${goal.x - at.x}px), calc(-50% + ${goal.y - at.y}px)) scale(.7)` }], { duration: 1500 / fast, fill: 'forwards' });
  setTimeout(() => {
    f.remove();
    float($(loot.item ? 'items' : 'gold'), loot.item ? `+${ITEMS[loot.item].name}` : `+${loot.gold} vàng`, '#ffd76a', 18);
  }, 1500 / fast);
}

const shakeStage = (power) => $('stage').animate(
  [0, 1, -1, .6, -.3, 0].map((k) => ({ transform: `translate(${k * power}px, ${-k * power * .7}px)` })), 300 / fast);

// Mỗi hệ ra đòn một dáng khác nhau. (dx, dy) tính trên mặt sân, trục z là độ cao.
const POSES = {
  kim: (dx, dy) => [{ transform: 'none' }, { transform: `translate3d(${-dx * .12}px, ${-dy * .12}px, 14px)`, offset: .3 }, { transform: `translate3d(${dx * .62}px, ${dy * .62}px, 30px)`, offset: .6 }, { transform: 'none' }],
  moc: () => [{ transform: 'none' }, { transform: 'translateZ(10px) rotateZ(-22deg)', offset: .3 }, { transform: 'translateZ(16px) rotateZ(18deg) scale3d(1.12, 1.12, 1.12)', offset: .65 }, { transform: 'none' }],
  thuy: (dx, dy) => [{ transform: 'none' }, { transform: `translate3d(${-dx * .1}px, ${-dy * .1}px, 6px)`, offset: .35 }, { transform: `translate3d(${dx * .18}px, ${dy * .18}px, 34px) scale3d(1.12, 1.12, 1.12)`, offset: .6 }, { transform: 'none' }],
  hoa: () => [{ transform: 'none' }, { transform: 'scale3d(.9, .9, .85)', offset: .25 }, { transform: 'translateZ(40px) scale3d(1.2, 1.2, 1.2)', offset: .5 }, { transform: 'none' }],
  tho: () => [{ transform: 'none' }, { transform: 'translateZ(95px)', offset: .42 }, { transform: 'scale3d(1.2, 1.2, .75)', offset: .6 }, { transform: 'none' }],
};
const CHARGE_MS = 340;

// Phát lại trận đánh theo danh sách sự kiện mà arena.js đã tính.
async function replay(result, mySide, token) {
  const nodes = [{}, {}], tiles = [];
  for (const [name, side] of [['foe', 1 - mySide], ['mine', mySide]]) {
    result.start[side].forEach((u, i) => {
      const el = u && unitEl({ ...u, uid: `t${side}-${i}` }, u, { enemy: name === 'foe', synergy: u.on });
      if (el) {
        nodes[side][i] = { el, u, max: u.max };
        setBars(el, u.max, u);
        el.team = result.traits[side];
        if (result.creep && name === 'foe') el.classList.add('creep');
      }
      tiles.push(arenaTile(name, i, el));
    });
  }
  $('arena').replaceChildren(...tiles);
  sizeFX();
  // Đội địch từ trên cao đáp xuống, đội mình đã đứng sẵn.
  Object.values(nodes[1 - mySide]).forEach(({ el, u }, i) => {
    el.animate([{ transform: 'translateZ(420px)', opacity: 0 }, { transform: 'translateZ(260px)', opacity: 1, offset: .3 }, { transform: 'none', opacity: 1 }],
      { duration: 420 / fast, delay: (i * 80) / fast, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'backwards' });
    setTimeout(() => { if (token === run) FX.land(center(el), colorOf(u.id), true); }, (420 + i * 80) / fast);
  });
  await sleep(1150);
  if (token !== run) return;

  // Mở màn: hệ, tộc đã kích hoạt toả sáng, khiên hiện lên, Mưu Sĩ làm choáng.
  let shown = false;
  for (const side of [0, 1]) {
    for (const [key, t] of Object.entries(result.traits[side])) {
      if (!t.level) continue;
      shown = true;
      for (const { el, u } of Object.values(nodes[side])) if (info(u.id).el === key || info(u.id).clan === key) FX.aura(center(el), traitInfo(key).color);
    }
    for (const { el, u } of Object.values(nodes[side])) if (u.shield) FX.shield(center(el));
  }
  for (const s of result.opening) { const { el } = nodes[s.side][s.slot]; FX.stun(center(el)); float(el, 'CHOÁNG', '#ffe45a', 20); }
  await sleep(shown ? 900 : 200);

  const sync = (ev) => ev.after.forEach((s) => setBars(nodes[s.side][s.slot].el, nodes[s.side][s.slot].max, s));

  async function play(ev) {
    const from = nodes[ev.side][ev.slot].el, who = nodes[ev.side][ev.slot].u;
    const main = nodes[ev.hits[0].side][ev.hits[0].slot].el;
    if (ev.skill) {
      FX.charge(center(from), colorOf(who.id));
      float(from, `${SKILLS[ev.skill].icon} ${ev.name}!`, '#fff2b8', 24, 60);
      await sleep(CHARGE_MS);
      if (token !== run) return;
    }
    const a = center(from), p = spot(from.parentElement), q = spot(main.parentElement);
    from.animate(POSES[ev.el](q.x - p.x, q.y - p.y), { duration: 520 / fast, easing: 'ease-in-out' });
    await sleep(130);
    await sleep(Math.max(...ev.hits.map((h) => FX.cast(ev.el, a, center(nodes[h.side][h.slot].el)))));
    if (token !== run) return;
    sync(ev);
    for (const h of ev.hits) {
      const el = nodes[h.side][h.slot].el, at = center(el);
      FX.hit(ev.el, at, h.clash || h.dead || !!ev.skill);
      if (h.blocked) FX.shield(at);
      const label = `${h.crit ? 'CHÍ MẠNG ' : h.clash ? 'KHẮC! ' : ''}-${h.dmg}`;
      float(el, label, h.crit ? '#ff4fa0' : h.clash ? '#ffd76a' : h.blocked ? '#9fe0ff' : '#ff6a4c', h.crit || h.clash ? 26 : 22);
      if (h.revived) { FX.star(at); float(el, 'SỐNG LẠI!', '#ffd23f', 26, 50); }
      if (h.dead) {
        FX.death(at, colorOf(result.start[h.side][h.slot].id));
        el.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateZ(70px) rotateZ(50deg) scale3d(.4, .4, .4)' }], { duration: 450 / fast, fill: 'forwards' });
        if (result.creep && h.side !== mySide && result.drops[h.slot]) dropLoot(at, result.drops[h.slot]);
      } else {
        el.animate([0, -10, 10, -5, 0].map((x) => ({ transform: `translateX(${x}px) rotateZ(${x / 2}deg)` })), 280 / fast);
        el.querySelector('.face').animate([{ filter: 'brightness(3)' }, { filter: 'none' }], 260 / fast);
      }
    }
    for (const s of ev.stunned) { const { el } = nodes[s.side][s.slot]; FX.stun(center(el)); float(el, 'CHOÁNG', '#ffe45a', 20, 50); }
    for (const s of ev.shields) { const { el } = nodes[s.side][s.slot]; FX.shield(center(el)); float(el, `Khiên +${s.amount}`, '#9fe0ff', 17, 40); }
    for (const s of ev.heals) { const { el } = nodes[s.side][s.slot]; FX.heal(center(el)); float(el, `+${s.amount}`, '#7dffa0', 19, 34); }
    if (ev.skill || ev.hits.some((h) => h.dead || h.clash || h.crit) || ev.el === 'tho') shakeStage(ev.skill ? 10 : 6);
    if (ev.overtime) banner('HIỆP PHỤ · sát thương tăng dần', 1200);
  }

  // Trận càng nhiều đòn thì các đòn càng gối lên nhau, để trận lớn vẫn gọn.
  const pace = Math.min(760, Math.max(270, 26000 / result.events.length));
  for (const ev of result.events) {
    if (token !== run) return;
    play(ev);
    await sleep(pace + (ev.skill ? CHARGE_MS : 0));
  }
  await sleep(result.creep ? 1900 : 900);
}

async function onFight() {
  if (online) return online.ready();
  if (fighting || !$('modal').hidden) return;
  if (m.winner !== null) return start();
  picked = holding = scouting = null;
  render(); // vẽ trước khi đánh, để đồ nhặt được chưa lộ ra
  const hp = m.players.map((p) => p.hp);
  const r = fightOf(m.battle(), seat);
  if (!await showFight(r, hp)) return;
  m.nextRound();
  enterRound();
}

// Trận của một người chơi. Ưu tiên trận thật, không lấy trận mà đội mình chỉ là bản sao. Đã bị loại thì xem trận đầu.
const fightOf = (results, who) => results.find((x) => x.a === who || (!x.ghost && x.b === who)) || results[0];

// Chiếu một trận đã tính xong. hp là Máu trước trận. Trả về false nếu bị cắt ngang (ván mới, vòng mới).
async function showFight(r, hp) {
  const token = run;
  $('modal').hidden = true;
  picked = holding = scouting = null;
  fighting = true;
  document.body.classList.add('fighting');
  shownHp = hp;
  ['buyxp', 'reroll', 'lock', 'sell', 'fight'].forEach((id) => { $(id).disabled = true; });
  $('hint').textContent = 'Đang giao chiến…';
  const watching = r.a !== seat && (r.ghost || r.b !== seat); // đã bị loại, xem trận người khác
  const side = watching || r.a === seat ? 0 : 1, names = [r.a, r.b].map((i) => (i === null ? 'Quái' : m.players[i].name));
  foeIndex = r.creep ? null : side === 0 ? r.b : r.a;
  renderPlayers();
  banner(watching ? `Đang xem: ${names[0]} đấu ${names[1]}` : r.creep ? 'Quái xuất hiện! Hạ quái để nhặt đồ' : `Giao chiến với ${m.players[foeIndex].name}`, 900 / fast);
  await replay(r, side, token);
  if (token !== run) return false;
  const lost = r.damage[side], won = r.winner === side;
  banner(watching ? (r.winner === null ? 'HÒA' : `${names[r.winner]} THẮNG`) : won ? (r.creep ? 'HẠ HẾT QUÁI' : 'CHIẾN THẮNG · +1 vàng') : `${r.winner === null ? 'HÒA' : 'THẤT BẠI'} · -${lost} Máu`, 1400);
  shownHp = [];
  renderPlayers();
  await sleep(1500);
  if (token !== run) return false;
  fighting = false;
  return true;
}

// Vào vòng mới: dọn những gì còn sót của trận trước rồi vẽ lại.
let lastLevel = 2;
function enterRound() {
  clearStage();
  render();
  const level = lastLevel;
  lastLevel = me().level;
  if (me().level > level) banner(`LÊN CẤP ${me().level} · được đặt ${m.limit(me())} quân`, 1400);
  if (m.winner === null) openChoices();
}

function clearStage() {
  run++;
  arriving.clear();
  picked = holding = scouting = null;
  fighting = false;
  document.querySelectorAll('.ghost, .loot, .float').forEach((e) => e.remove());
  $('modal').hidden = true;
}

function start() {
  m = createMatch(Number($('count').value));
  seat = 0;
  freshMatch();
  render();
}
function freshMatch() {
  clearStage();
  foeIndex = 1;
  reached = {};
  seenMarket = 0;
  lastLevel = 2;
}

$('fight').onclick = onFight;
$('reroll').onclick = () => { if (!busy()) { act('reroll'); render(); } };
$('lock').onclick = () => { if (!busy()) { act('toggleLock'); render(); } };
$('buyxp').onclick = () => {
  if (busy()) return;
  const level = me().level;
  act('buyXp');
  render();
  lastLevel = me().level;
  if (me().level > level) { FX.star(center($('level'))); banner(`LÊN CẤP ${me().level} · được đặt ${m.limit(me())} quân`, 1400); }
};
$('sell').onclick = () => { if (!busy() && picked !== null) { act('sell', picked); picked = null; render(); } };
$('speed').onclick = () => {
  fast = fast === 1 ? 2 : fast === 2 ? 4 : 1;
  FX.speed = fast;
  $('speed').innerHTML = `<span class="long">Tốc độ </span>x${fast}`;
};
$('restart').onclick = () => (online ? online.leave() : start());
$('count').onchange = start;
$('menu').onclick = (e) => { e.stopPropagation(); document.body.classList.toggle('menu'); document.querySelector('details').open = true; };
addEventListener('click', (e) => { if (!e.target.closest('details, #count')) document.body.classList.remove('menu'); });
// Phím tắt giống cờ tự động quen thuộc.
addEventListener('keydown', (e) => {
  const id = { d: 'reroll', f: 'buyxp', e: 'sell', g: 'lock' }[e.key.toLowerCase()];
  if (id && e.target.tagName !== 'INPUT' && !e.ctrlKey && !e.metaKey && !e.repeat) $(id).click();
});
drawFloor();
start();
