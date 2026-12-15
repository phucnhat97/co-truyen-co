// Chơi cùng bạn 2-4 người. Chủ phòng giữ ván đấu và tính mọi thứ; các máy khác gửi lệnh rồi nhận kết quả.
// Các trình duyệt nối thẳng với nhau bằng PeerJS, máy chủ PeerJS chỉ giúp tìm nhau theo mã phòng.
(() => {
  const VERSION = 1, PREFIX = 'tcdgvn-ctc-', MAX = 4;
  const PREP = 45, PREP_LONG = 65, PICK = 20, WATCH = 80; // giây: xếp quân, vòng đầu hoặc chọn lõi, mỗi lượt Chợ Tiên, xem trận
  const GRACE = 25000; // rớt mạng dưới mức này thì cả phòng còn chờ, quá thì máy chơi thay
  const SILENT = 15000; // không nghe thấy gì lâu hơn mức này thì coi như rớt mạng
  const INSTANT = ['buy', 'sell', 'move', 'equip', 'buyXp', 'toggleLock']; // máy khách tự tính trước được
  const COMMANDS = [...INSTANT, 'reroll', 'rerollCore', 'pickCore', 'marketPick'];
  const params = new URLSearchParams(location.search);
  const web = /^https?:\/\//.test(params.get('web') || '') ? params.get('web').split('#')[0] : '';
  const now = () => Date.now();
  const clean = (s) => String(s || '').replace(/[<>&"'`]/g, '').trim().slice(0, 14) || 'Người chơi';
  const keep = (store, key, value) => { try { if (value === undefined) return store.getItem(key); if (value === null) store.removeItem(key); else store.setItem(key, value); } catch (e) { /* trình duyệt chặn lưu thì thôi */ } return null; };
  const myId = keep(sessionStorage, 'ctc-id') || Math.random().toString(36).slice(2, 12);
  keep(sessionStorage, 'ctc-id', myId);
  let myName = keep(localStorage, 'ctc-ten') || '';

  let peer = null, link = null, gen = 0; // link: kết nối của khách tới chủ phòng. gen tăng là bỏ mọi việc đang dở.
  let host = false, code = '', phase = 'off', endsAt = 0, tries = 0, welcomed = false, fill = 0;
  let seats = [];           // { id, name, bot, conn, rx } theo thứ tự ghế
  let flags = [];           // máy khách: tình trạng từng ghế do chủ phòng báo
  let ready = new Set(), done = new Set();
  let seq = 0, acks = [];   // số thứ tự lệnh, để máy khách không bị kết quả cũ đè lên thao tác mới
  let lastRx = 0;

  // ---------- Kết nối ----------
  let loading = null;
  const loadPeer = () => (loading ||= new Promise((ok, no) => {
    if (window.Peer) return ok();
    const s = document.createElement('script');
    s.src = 'peerjs.min.js';
    s.onload = ok;
    s.onerror = () => { loading = null; no(new Error('peerjs')); };
    document.head.append(s);
  }));
  function drop() {
    gen++;
    if (peer) try { peer.destroy(); } catch (e) { /* đã hỏng sẵn */ }
    peer = link = null;
  }
  function notice(text) { $('net').hidden = !text; $('net').textContent = text || ''; }
  const post = (conn, data) => { if (conn && conn.open) try { conn.send(data); } catch (e) { /* sẽ bị coi là rớt mạng */ } };

  async function openRoom(wanted) {
    drop();
    const g = gen;
    host = true;
    code = wanted || String(Math.floor(Math.random() * 10000)).padStart(4, '0');
    try { await loadPeer(); } catch (e) { return g === gen && menu('Không tải được phần kết nối. Kiểm tra mạng rồi thử lại.'); }
    if (g !== gen) return;
    peer = new Peer(PREFIX + code);
    peer.on('open', () => { if (g === gen) { notice(); if (phase === 'off') { phase = 'lobby'; seats = [{ id: myId, name: myName }]; } if (phase === 'lobby') lobby(); push(); } });
    peer.on('connection', (c) => {
      c.on('data', (d) => { if (g === gen) hostGot(c, d); });
      c.on('close', () => { if (g === gen) lost(c); });
    });
    peer.on('disconnected', () => { if (g === gen) setTimeout(() => { if (g === gen && peer.disconnected && !peer.destroyed) peer.reconnect(); }, 1500); });
    peer.on('error', (e) => {
      if (g !== gen || e.type === 'peer-unavailable') return;
      if (e.type === 'unavailable-id') {
        if (!wanted) return openRoom(); // trùng mã phòng khác: lấy mã mới
        return setTimeout(() => { if (g === gen) openRoom(wanted); }, 3000); // mở lại phòng cũ: chờ máy chủ nhả mã
      }
      if (phase === 'off') { drop(); menu('Không tạo được phòng. Kiểm tra mạng rồi thử lại.'); }
    });
  }

  async function joinRoom(to) {
    drop();
    const g = gen;
    host = false;
    code = to;
    const again = (text) => {
      if (g !== gen) return;
      drop();
      const next = gen;
      if (!welcomed && ++tries > 4) { tries = 0; return menu(text); }
      if (welcomed) notice('Mất kết nối với chủ phòng, đang nối lại…');
      setTimeout(() => { if (next === gen) joinRoom(to); }, 2500);
    };
    if (!welcomed) wait(`Đang vào phòng ${code}…`);
    try { await loadPeer(); } catch (e) { return again('Không tải được phần kết nối. Kiểm tra mạng rồi thử lại.'); }
    if (g !== gen) return;
    peer = new Peer();
    setTimeout(() => { if (!link || !link.open) again('Không nối được tới chủ phòng. Thử đổi sang wifi khác, hoặc để người khác tạo phòng.'); }, 15000);
    peer.on('open', () => {
      if (g !== gen) return;
      link = peer.connect(PREFIX + code, { reliable: true });
      link.on('open', () => { if (g === gen) { lastRx = now(); post(link, { t: 'hello', v: VERSION, id: myId, name: myName }); } });
      link.on('data', (d) => { if (g === gen) { lastRx = now(); guestGot(d); } });
      link.on('close', () => again('Phòng đã đóng.'));
    });
    peer.on('error', (e) => again(e.type === 'peer-unavailable' ? `Không thấy phòng ${code}. Kiểm tra lại mã, và nhắc chủ phòng mở trang game.` : 'Không kết nối được. Kiểm tra mạng rồi thử lại.'));
  }

  function leave(text) {
    if (host) seats.forEach((s) => post(s.conn, { t: 'bye' }));
    else post(link, { t: 'leave' });
    const g = ++gen;
    setTimeout(() => { if (g === gen) drop(); }, 300); // chờ lời chào gửi đi xong
    keep(sessionStorage, 'ctc-phong', null);
    phase = 'off';
    welcomed = false;
    online = null;
    seats = [];
    tries = 0;
    notice();
    chrome();
    start();
    if (text) menu(text); else $('room').hidden = true;
  }

  // ---------- Chủ phòng ----------
  const active = (i) => i === seat || !!(seats[i].conn && seats[i].conn.open);
  const gone = (i) => !active(i) && now() - (seats[i].left || 0) > GRACE;
  const humans = () => seats.map((_, i) => i).filter((i) => !seats[i].bot);
  const save = () => keep(sessionStorage, 'ctc-phong', JSON.stringify(host
    ? { code, host, phase, fill, t: now(), seats: seats.map(({ id, name, bot }) => ({ id, name, bot })), s: phase === 'lobby' ? null : m.snapshot() }
    : { code, t: now() }));

  function push(fresh = false) {
    if (!host || phase === 'off') return;
    save();
    const lob = phase === 'lobby';
    const base = lob ? { t: 'lobby' } : { t: 'state', phase, fresh, left: Math.max(0, endsAt - now()), s: m.snapshot() };
    base.seats = seats.map((s, i) => ({ name: s.name, bot: !!s.bot, on: active(i), ready: ready.has(i) }));
    seats.forEach((s, i) => post(s.conn, { ...base, you: i, ack: acks[i] || 0 }));
    if (lob && !$('room').hidden) lobby();
  }
  const pushTo = (i) => { // người vừa vào lại: gửi đầy đủ như vòng mới
    post(seats[i].conn, { t: 'state', phase, fresh: true, left: Math.max(0, endsAt - now()), s: m.snapshot(), you: i, ack: acks[i] || 0,
      seats: seats.map((s, k) => ({ name: s.name, bot: !!s.bot, on: active(k), ready: ready.has(k) })) });
  };

  function hostGot(conn, d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'hello') return hello(conn, d);
    const i = seats.findIndex((s) => s.conn === conn);
    if (i < 0) return;
    seats[i].rx = now();
    const p = phase !== 'lobby' && m.players[i];
    if (d.t === 'leave') {
      seats[i].conn = null;
      if (phase === 'lobby') seats.splice(i, 1);
      else { seats[i].bot = p.bot = true; banner(`${p.name} đã rời phòng, máy chơi thay`, 1800); }
      others();
      push();
    } else if (d.t === 'cmd' && p) {
      const before = marketKey();
      if (phase === 'prep' && p.alive && COMMANDS.includes(d.name) && Array.isArray(d.args)) {
        m[d.name](p, ...d.args.map((a) => (a === 'board' || a === 'bench' ? a : Number(a))));
      }
      acks[i] = d.n;
      if (marketKey() !== before) marketMoved();
      others();
      push();
    } else if (d.t === 'ready' && phase === 'prep') {
      if (d.v) ready.add(i); else ready.delete(i);
      others();
      push();
    } else if (d.t === 'done') done.add(i);
  }

  function hello(conn, d) {
    if (d.v !== VERSION) return post(conn, { t: 'no', why: 'Hai máy đang mở hai phiên bản khác nhau. Cả hai tải lại trang rồi thử lại.' });
    const name = clean(d.name), id = String(d.id);
    let i = seats.findIndex((s) => s.id === id);
    if (i < 0 && phase !== 'lobby') i = seats.findIndex((s, k) => !s.bot && !active(k) && s.name === name); // đóng trang rồi mở lại
    if (i === seat || (i < 0 && (phase !== 'lobby' || seats.length >= MAX))) {
      return post(conn, { t: 'no', why: phase === 'lobby' ? 'Phòng đã đủ 4 người.' : 'Phòng đang chơi dở. Chờ hết ván rồi vào lại nhé.' });
    }
    if (i < 0) i = seats.push({}) - 1;
    const old = seats[i].conn;
    Object.assign(seats[i], { id, conn, rx: now(), name: phase === 'lobby' ? uniqueName(name, i) : seats[i].name });
    if (old && old !== conn) old.close();
    if (phase === 'fight') done.add(i); // vào giữa trận thì không có gì để xem, đừng bắt cả phòng chờ
    if (phase !== 'lobby') pushTo(i);
    others();
    push();
  }
  function uniqueName(name, i) {
    let n = name, k = 2;
    while (seats.some((s, j) => j !== i && s.name === n)) n = `${name.slice(0, 11)} ${k++}`;
    return n;
  }
  function lost(conn) {
    const i = seats.findIndex((s) => s.conn === conn);
    if (i < 0) return;
    seats[i].conn = null;
    seats[i].left = now();
    if (phase === 'lobby') seats.splice(i, 1);
    others();
    push();
  }

  function startGame() {
    const total = Math.max(fill, seats.length);
    if (total < 2) return;
    ['Máy Tí', 'Máy Sửu', 'Máy Dần'].forEach((name) => { if (seats.length < total) seats.push({ id: name, name, bot: true }); });
    m = createMatch(seats.length, Math.random, seats);
    seat = 0;
    acks = [];
    freshMatch();
    online = api;
    chrome();
    prep();
  }
  function prep() {
    phase = 'prep';
    ready.clear();
    endsAt = now() + 1000 * (m.market && !m.market.closed ? PICK : m.round === 1 || hasCore(m.round) ? PREP_LONG : PREP);
    push(true);
    $('room').hidden = true;
    enterRound();
  }
  const marketKey = () => (m.market ? `${m.round}:${m.market.turn}:${m.market.closed}` : '');
  const marketMoved = () => { endsAt = now() + 1000 * (m.market.closed ? PREP : PICK); };

  async function fight() {
    phase = 'fight';
    endsAt = now() + WATCH * 1000;
    ready.clear();
    done.clear();
    picked = holding = scouting = null;
    humans().filter((i) => m.players[i].alive).forEach((i) => (active(i) ? m.autofill(m.players[i]) : m.botTurn(m.players[i])));
    render();
    const hp = m.players.map((p) => p.hp), results = m.battle();
    if (m.winner !== null) phase = 'over';
    save();
    const s = m.snapshot();
    seats.forEach((x, i) => post(x.conn, { t: 'fight', r: fightOf(results, i), hp, s, phase, left: WATCH * 1000 }));
    if (await showFight(fightOf(results, seat), hp)) watched();
  }
  // Xem xong trận của mình, chờ mọi người.
  function watched() {
    if (phase === 'over') return finish();
    fighting = true;
    if (host) done.add(seat); else post(link, { t: 'done' });
    $('hint').textContent = 'Chờ các bạn khác xem xong trận…';
  }
  function finish() {
    clearStage();
    render();
    banner(m.winner === seat ? '🏆 BẠN VÔ ĐỊCH!' : m.winner >= 0 ? `🏆 ${m.players[m.winner].name} vô địch!` : 'Máy thắng ván này!', 4000);
  }

  function tick() {
    if (online && phase !== 'lobby') {
      const left = Math.max(0, Math.ceil((endsAt - now()) / 1000));
      $('clock').hidden = phase !== 'prep';
      $('clock').textContent = `⏱ ${left}`;
      $('clock').classList.toggle('hurry', left <= 10);
    }
    if (host) {
      for (const s of [...seats]) if (s.conn && now() - s.rx > SILENT) { const c = s.conn; lost(c); c.close(); }
      if (phase === 'prep') {
        const k = m.market;
        if (k && !k.closed) {
          const who = k.order[k.turn];
          if (seats[who].bot || gone(who) || now() >= endsAt) {
            m.marketPick(m.players[who], k.offers.findIndex((o) => o.by === null));
            marketMoved();
            others();
            push();
          }
        } else {
          const waiting = humans().filter((i) => !gone(i) && m.players[i].alive);
          if (now() >= endsAt || (waiting.length && waiting.every((i) => ready.has(i)))) fight();
        }
      } else if (phase === 'fight' && (now() >= endsAt || humans().filter(active).every((i) => done.has(i)))) {
        m.nextRound();
        prep();
      }
    } else if (link && link.open && now() - lastRx > SILENT) link.close();
  }
  setInterval(tick, 400);
  setInterval(() => { if (host) seats.forEach((s) => post(s.conn, { t: 'p' })); else post(link, { t: 'p' }); }, 4000);

  // ---------- Máy khách ----------
  function guestGot(d) {
    if (!d || d.t === 'p') return;
    if (d.t === 'no' || d.t === 'bye') {
      const text = d.t === 'no' ? clean200(d.why) : 'Chủ phòng đã đóng phòng.';
      return leave(text);
    }
    welcomed = true;
    tries = 0;
    notice();
    if (d.seats) flags = d.seats.map((s) => ({ ...s, name: clean(s.name) }));
    if (d.s) d.s.players.forEach((p) => { p.name = clean(p.name); });
    if (d.t === 'lobby') {
      seat = d.you;
      if (online) { online = null; start(); chrome(); seat = d.you; }
      phase = 'lobby';
      save();
      return lobby();
    }
    if (d.left !== undefined) endsAt = now() + d.left;
    if (d.t === 'fight') {
      phase = d.phase;
      m.load(d.s);
      $('clock').hidden = true;
      return showFight(d.r, d.hp).then((ok) => ok && watched());
    }
    if (d.t !== 'state') return;
    const first = !online;
    if (first) {
      m = createMatch(d.s.players.length, Math.random, flags);
      online = api;
      save();
    }
    seat = d.you;
    if (first) { freshMatch(); chrome(); seq = Math.max(seq, d.ack); }
    const turned = phase !== d.phase;
    phase = d.phase;
    $('room').hidden = true;
    if (d.fresh || first) {
      m.load(d.s);
      enterRound();
      if (phase === 'fight') { fighting = true; $('hint').textContent = 'Đang giao chiến, chờ vòng sau…'; }
      if (phase === 'over') finish();
      return;
    }
    if (phase !== 'prep' && !turned) return;
    const was = JSON.stringify(me()), market = marketKey(), mineNow = me();
    m.load(d.s);
    if (d.ack < seq) m.players[seat] = mineNow; // còn lệnh chưa được chủ phòng xử lý
    if (was !== JSON.stringify(me())) {
      const choosing = JSON.parse(was).coreOffer;
      render();
      if (JSON.stringify(choosing) !== JSON.stringify(me().coreOffer)) openChoices();
    } else others();
    if (market !== marketKey() && !fighting) openChoices();
  }
  const clean200 = (s) => String(s || '').replace(/[<>&]/g, '').slice(0, 200);

  // Người khác vừa thao tác: chỉ vẽ lại phần liên quan, không làm ngắt hiệu ứng của mình.
  let lastMarket = '';
  function others() {
    if (!online || fighting || phase === 'lobby') return;
    if (scouting !== null) render(); else { renderPlayers(); api.button($('fight')); }
    if (host && marketKey() !== lastMarket) { lastMarket = marketKey(); if (m.market) openChoices(); }
  }

  // ---------- Nối với giao diện chính ----------
  const flag = (i) => (host ? { bot: seats[i].bot, on: active(i), ready: ready.has(i) } : flags[i] || {});
  const api = {
    get host() { return host; },
    act(name, args) {
      if (phase !== 'prep') return false;
      if (host) {
        const before = marketKey(), result = m[name](me(), ...args);
        if (marketKey() !== before) marketMoved();
        lastMarket = marketKey();
        push();
        return result;
      }
      if (!link || !link.open) return false;
      post(link, { t: 'cmd', n: ++seq, name, args });
      return INSTANT.includes(name) ? m[name](me(), ...args) : true;
    },
    ready() {
      if (phase === 'over') { if (host) { seats = seats.filter((s, i) => !s.bot && active(i)); ready.clear(); phase = 'lobby'; online = null; start(); chrome(); lobby(); push(); } return; }
      if (phase !== 'prep' || busy()) return;
      const v = !flag(seat).ready;
      if (host) { if (v) ready.add(seat); else ready.delete(seat); push(); }
      else { (flags[seat] ||= {}).ready = v; post(link, { t: 'ready', v }); }
      render();
    },
    mark(i) { const f = flag(i); return f.bot ? '🤖 ' : !f.on ? '🔌 ' : f.ready && phase === 'prep' ? '✅ ' : ''; },
    button(btn) {
      if (phase === 'over') {
        btn.disabled = !host;
        btn.textContent = host ? '🔁 Chơi ván nữa' : 'Chờ chủ phòng';
        $('hint').textContent = m.winner === seat ? '🏆 Bạn vô địch!' : `${m.winner >= 0 ? `${m.players[m.winner].name} vô địch. ` : ''}Bạn hạng ${me().place || 1}`;
      } else if (!me().alive) { btn.disabled = true; btn.textContent = '👀 Đang xem'; }
      else btn.textContent = flag(seat).ready ? '✅ Đã sẵn sàng' : '⚔ SẴN SÀNG';
    },
    leave() { if (confirm(host ? 'Bạn là chủ phòng. Rời phòng thì ván của mọi người kết thúc. Vẫn rời?' : 'Rời phòng? Máy sẽ chơi thay bạn.')) leave(); },
  };
  // Thanh trên cùng đổi theo chơi một mình hay chơi cùng bạn.
  function chrome() {
    $('count').hidden = $('friends').hidden = !!online;
    $('restart').textContent = online ? `Rời phòng ${code}` : 'Ván mới';
    if (!online) $('clock').hidden = true;
  }

  // ---------- Màn hình phòng ----------
  const screen = (html) => { $('room').innerHTML = `<div>${html}</div>`; $('room').hidden = false; };
  const on = (id, fn) => { if ($(id)) $(id).onclick = fn; };

  function menu(error = '', invited = '') {
    screen(`<h2>Chơi với bạn</h2><p>2 đến 4 người, mỗi người một máy</p>${error ? `<p class="err">${error}</p>` : ''}
      <input id="r-name" maxlength="14" placeholder="Tên của bạn" value="${myName && clean(myName)}" aria-label="Tên của bạn">
      ${invited ? '' : '<button id="r-new" class="big">Tạo phòng</button><p>hoặc nhập mã bạn bè gửi</p>'}
      <div class="join"><input id="r-code" inputmode="numeric" maxlength="4" placeholder="Mã 4 số" value="${invited}" aria-label="Mã phòng"><button id="r-join" class="${invited ? 'big' : ''}">Vào phòng</button></div>
      <button id="r-close">Chơi với máy</button>`);
    const named = () => { myName = clean($('r-name').value); keep(localStorage, 'ctc-ten', myName); welcomed = false; tries = 0; phase = 'off'; };
    on('r-new', () => { named(); wait('Đang tạo phòng…'); openRoom(); });
    on('r-join', () => { const c = $('r-code').value.trim(); if (!/^\d{4}$/.test(c)) return $('r-code').focus(); named(); joinRoom(c); });
    on('r-close', () => { drop(); $('room').hidden = true; });
  }
  function wait(text) {
    screen(`<h2>Chơi với bạn</h2><p>${text}</p><button id="r-stop">Hủy</button>`);
    on('r-stop', () => { drop(); phase = 'off'; menu(); });
  }
  function lobby() {
    const list = host ? seats.map((s, i) => ({ name: s.name, on: active(i) })) : flags;
    const url = web ? `${web}#phong=ctc-${code}` : location.protocol === 'file:' ? '' : `${location.origin}${location.pathname}?phong=${code}`;
    const bots = host ? Math.max(0, fill - seats.length) : 0, enough = seats.length + bots >= 2;
    screen(`<h2>Phòng chờ</h2><p>Gửi mã này cho bạn bè</p><div class="code">${code}</div>
      ${url ? '<button id="r-copy">🔗 Gửi link mời</button>' : ''}
      <ul>${Array.from({ length: MAX }, (_, i) => (list[i] ? `<li><i style="background-image:url(${picture(AVATARS[i])})"></i>${clean(list[i].name)}<small>${i === 0 ? 'chủ phòng' : ''}${i === seat ? ' (bạn)' : ''}</small></li>`
    : `<li class="empty"><i></i>${i < list.length + bots ? '🤖 Máy' : 'Chỗ trống'}</li>`)).join('')}</ul>
      ${host ? `<select id="r-fill" aria-label="Thêm máy"><option value="0">Không thêm máy</option>${[2, 3, 4].map((n) => `<option value="${n}" ${fill === n ? 'selected' : ''}>Thêm máy cho đủ ${n} người</option>`).join('')}</select>
        <button id="r-go" class="big" ${enough ? '' : 'disabled'}>${enough ? 'Bắt đầu' : 'Chờ thêm người…'}</button>` : '<p>Chờ chủ phòng bấm Bắt đầu…</p>'}
      <button id="r-leave">Rời phòng</button>`);
    on('r-copy', () => share(url));
    on('r-go', startGame);
    on('r-leave', () => leave());
    if ($('r-fill')) $('r-fill').onchange = (e) => { fill = Number(e.target.value); lobby(); save(); };
  }
  async function share(url) {
    const text = `Vào chơi Cờ Truyện Cổ với mình, mã phòng ${code}`;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) try { return await navigator.share({ text, url }); } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); $('r-copy').textContent = '✅ Đã chép link, dán vào Zalo, Messenger…'; }
    catch (e) { prompt('Chép link này gửi cho bạn bè:', url); }
  }
  $('friends').onclick = () => { if (!fighting || confirm('Bỏ ván đang chơi với máy?')) menu(); };

  // ---------- Mở trang: theo link mời, hoặc vào lại phòng đang chơi dở ----------
  const asked = /^\d{4}$/.test(params.get('phong') || '') ? params.get('phong') : '';
  let saved = null;
  try { saved = JSON.parse(keep(sessionStorage, 'ctc-phong') || 'null'); } catch (e) { /* dữ liệu hỏng thì bỏ */ }
  if (saved && now() - saved.t > 30 * 60000) saved = null;
  if (saved && (!asked || asked === saved.code)) {
    code = saved.code;
    if (!saved.host) joinRoom(code);
    else {
      host = true;
      ({ fill } = saved);
      seats = saved.seats;
      seats.forEach((s) => { s.left = now(); }); // chờ mọi người nối lại
      if (!saved.s) { seats = seats.slice(0, 1); phase = 'lobby'; lobby(); } else {
        m = createMatch(seats.length, Math.random, seats);
        freshMatch();
        m.load(saved.s);
        online = api;
        chrome();
        if (m.winner !== null) { phase = 'over'; finish(); } else { if (saved.phase === 'fight') m.nextRound(); prep(); }
      }
      notice('Đang mở lại phòng…');
      openRoom(code);
    }
  } else if (asked) {
    if (myName) joinRoom(asked); else menu('', asked);
  }
})();
