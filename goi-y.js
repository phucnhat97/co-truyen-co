// Bảng gợi ý khi rê chuột. Phần tử nào có data-tip="loại:khóa" thì được giải thích ở đây.
// Trên điện thoại: chạm hệ, tộc, người chơi để xem; quân, lá bài, nút bấm thì giữ ngón tay (chạm là dùng luôn).
(() => {
  const box = document.createElement('div');
  box.id = 'tip';
  box.hidden = true;
  document.body.append(box);
  let target = null, html = '';

  const heroesOf = (key) => Arena.ROSTER.filter((id) => info(id).el === key || HEROES[id].clan === key)
    .sort((a, b) => price(a) - price(b) || nameOf(a).localeCompare(nameOf(b), 'vi'));
  const line = (icon, name, text, cls = '') => `<li class="${cls}">${icon} <span><b>${name}</b>: ${text}</span></li>`;
  const itemLine = (key) => line(itemIcon(key), ITEMS[key].name, ITEMS[key].text);
  const tag = (key) => `<span class="chip" style="--c:${traitInfo(key).color}">${traitInfo(key).icon} ${traitInfo(key).name}</span>`;
  const elName = (key) => `${ELEMENTS[key].icon} ${ELEMENTS[key].name}`;
  const beatenBy = (key) => Object.keys(ELEMENTS).find((k) => ELEMENTS[k].beats === key);
  const steps = (key, level) => STEPS.map((n, i) => `<li class="${i + 1 === level ? 'on' : ''}"><b class="step">${n}</b> <span>${traitInfo(key).text(i)}</span></li>`).join('');

  const TIPS = {
    // Hệ hoặc tộc: các mốc và mọi nhân vật thuộc về nó.
    trait(key) {
      const t = traitInfo(key), state = traits(me())[key] || { n: 0, level: 0 };
      const onBoard = new Set(me().board.filter(Boolean).map((u) => u.id)), waiting = new Set(me().bench.filter(Boolean).map((u) => u.id));
      const list = heroesOf(key), have = list.filter((id) => onBoard.has(id)).length;
      const el = ELEMENTS[key];
      return `<h3>${t.icon} ${CLANS[key] ? 'Tộc' : 'Hệ'} ${t.name} <small>đang có ${state.n} quân trên sân</small></h3>
        ${el ? `<p>Khắc ${elName(el.beats)} (gây thêm 50% sát thương) · bị ${elName(beatenBy(key))} khắc</p>` : ''}
        <ul>${steps(key, state.level)}</ul>
        <p class="dim">${list.length} nhân vật, bạn đã ra sân ${have}. Quân trùng nhau chỉ tính 1.</p>
        <div class="heroes">${list.map((id) => {
    const at = onBoard.has(id) ? 'ra sân' : waiting.has(id) ? 'hàng chờ' : '', other = info(id).el === key ? HEROES[id].clan : info(id).el;
    return `<div class="t${price(id)} ${at ? 'have' : ''}" style="--c:${colorOf(id)}"><i>${photo(id)}<em>💰${price(id)}</em>${at ? `<u>${at}</u>` : ''}</i>${nameOf(id)}<small>${traitInfo(other).icon} ${traitInfo(other).name}</small></div>`;
  }).join('')}</div>`;
    },

    item(key) {
      const it = ITEMS[key];
      const from = it.from ? it.from.split('+') : null;
      return `<h3>${itemIcon(key)} ${it.name}</h3><p>${it.text}</p>
        ${from ? `<p class="dim">Ghép từ ${from.map((k) => `${itemIcon(k)} ${ITEMS[k].name}`).join(' + ')}</p>`
    : `<p class="dim">Nguyên liệu. Lắp chung một quân với:</p><ul>${PARTS.map((k) => [k, combine(key, k)]).map(([k, r]) => line(`${itemIcon(k)}→${itemIcon(r)}`, ITEMS[r].name, ITEMS[r].text)).join('')}</ul>`}`;
    },

    core: (key) => `<h3>${CORES[key].icon} ${CORES[key].name}</h3><p>${CORES[key].text}</p><p class="dim">Lõi nâng cấp, có tác dụng tới hết ván</p>`,

    // Lá trong cửa hàng hoặc Chợ Tiên.
    hero(id) {
      const own = mine().filter((u) => u.id === id), team = traits(me());
      const placed = me().board.some((u) => u && u.id === id);
      const after = [info(id).el, HEROES[id].clan].map((key) => {
        const t = team[key] || { n: 0, level: 0 }, n = t.n + (placed ? 0 : 1);
        const gain = !placed && STEPS.includes(n);
        return `<li class="${gain ? 'on' : ''}">${tag(key)} <span>${placed ? `đang có ${t.n}` : `ra sân thì thành ${n}`}${gain ? `: kích hoạt! ${traitInfo(key).text(STEPS.indexOf(n))}` : ''}</span></li>`;
      }).join('');
      return unitBody({ id, star: 1, items: [] }, statsOf({ id, star: 1 })) + `<ul>${after}</ul>
        <p class="dim">Giá ${price(id)} vàng · ${own.length ? `bạn đang có ${own.map((u) => '★'.repeat(u.star)).join(', ')}` : 'bạn chưa có'} · gom 3 quân giống nhau để lên sao</p>`;
    },

    // Quân đang đứng trên bàn. Trong trận thì số liệu chạy theo trận.
    unit(_, el) {
      const u = el.unit, live = el.live || {};
      const key = holding !== null && !fighting && mine().includes(u) ? me().items[holding] : null;
      let preview = '';
      if (key) {
        const part = ITEMS[key].part && u.items.find((k) => ITEMS[k].part), made = part ? combine(part, key) : key;
        preview = !part && u.items.length >= 3 ? '<p class="warn">Quân này đã đủ 3 vật phẩm</p>'
          : `<ul><li class="on">${itemIcon(made)} <span>${part ? 'Lắp vào sẽ ghép thành' : 'Lắp vào:'} <b>${ITEMS[made].name}</b>. ${ITEMS[made].text}</span></li></ul>`;
      }
      const on = [info(u.id).el, info(u.id).clan].filter((k) => k && el.team && el.team[k] && el.team[k].level)
        .map((k) => `<li class="on">${tag(k)} <span>${traitInfo(k).text(el.team[k].level - 1)}</span></li>`).join('');
      return preview + unitBody(u, { atk: live.atk ?? el.base.atk, hp: live.hp ?? el.base.hp, max: el.base.hp, shield: live.shield, energy: fighting && el.team ? live.energy : undefined, stun: live.stun })
        + (on ? `<ul>${on}</ul>` : '');
    },

    player(i) {
      const p = m.players[i], team = Object.entries(traits(p)).filter(([, t]) => t.level);
      return `<h3>${p.name} <small>♥${shownHp[i] ?? p.hp} Máu · Cấp ${p.level}</small></h3>
        ${fighting || Math.abs(p.streak) < 2 ? '' : `<p>${p.streak > 0 ? '🔥 Chuỗi thắng' : '❄️ Chuỗi thua'} ${Math.abs(p.streak)} trận</p>`}
        <p>${team.length ? team.map(([key, t]) => `<span class="chip" style="--c:${traitInfo(key).color}">${traitInfo(key).icon} ${traitInfo(key).name} ${t.n}</span>`).join('') : 'Chưa kích hoạt hệ, tộc nào'}</p>
        <div class="heroes small">${p.board.filter(Boolean).map((u) => `<div class="have t${price(u.id)}" style="--c:${colorOf(u.id)}"><i>${photo(u.id)}</i>${'★'.repeat(u.star)}</div>`).join('')}</div>
        ${p.cores.length ? `<ul>${p.cores.map((k) => line(CORES[k].icon, CORES[k].name, CORES[k].text)).join('')}</ul>` : ''}
        ${Number(i) !== seat ? '<p class="dim">Chạm để xem đội hình trên sân</p>' : ''}`;
    },

    round(r) {
      r = Number(r);
      const wave = CO_DATA.WAVES[Math.min(CO_DATA.WAVES.length - 1, Math.floor(r / 5))];
      const text = roundKind(r) === 'creep'
        ? `<b>🐾 Đánh quái.</b> Hạ quái để nhặt vật phẩm và vàng.<br>Gặp: ${[...new Set(wave.map(([id]) => id))].map((id) => `${info(id).icon} ${nameOf(id)} ×${wave.filter(([x]) => x === id).length}`).join(', ')}`
        : hasMarket(r) ? '<b>🏮 Chợ Tiên,</b> rồi đấu người chơi. Lấy miễn phí 1 tướng kèm vật phẩm, ai ít Máu chọn trước.'
          : hasCore(r) ? '<b>💠 Chọn lõi,</b> rồi đấu người chơi. Chọn 1 trong 3 lõi có tác dụng tới hết ván.'
            : '<b>⚔ Đấu người chơi.</b> Thua thì mất Máu, càng về sau mất càng nhiều.';
      return `<h3>Vòng ${r} <small>${r < m.round ? 'đã qua' : r === m.round ? 'đang diễn ra' : `còn ${r - m.round} vòng`}</small></h3><p>${text}</p>`;
    },

    gold() {
      const p = me(), next = (Math.floor(p.gold / 10) + 1) * 10;
      return `<h3>💰 Vàng: ${p.gold}</h3><ul>${line('🪙', 'Mỗi vòng', '5 vàng')}${line('🏦', 'Tiền lãi', `cứ 10 vàng để dành được thêm 1 (tối đa 5). Hiện +${m.interestOf(p)}${p.gold < 50 ? `, đủ ${next} vàng thì +${next / 10}` : ''}`)}
        ${line('🔥', 'Chuỗi', `thắng hoặc thua liền 2 trận +1, 4 trận +2, 5 trận +3. Hiện +${m.streakGold(p)}`)}${line('🏆', 'Thắng trận', '+1 vàng')}</ul>`;
    },

    level() {
      const p = me();
      return `<h3>Cấp ${p.level}</h3><p>Đặt được ${m.limit(p)} quân trên sân. ${p.level < MAX_LEVEL ? `Còn ${XP_NEED[p.level] - p.xp} kinh nghiệm để lên cấp ${p.level + 1}.` : 'Đã đạt cấp cao nhất.'}</p>
        <p class="dim">Mỗi vòng tự tăng 2 kinh nghiệm. Cấp càng cao càng dễ gặp tướng giá 3 vàng.</p>`;
    },

    odds() {
      const p = me();
      return `<h3>Tỉ lệ gặp tướng theo giá</h3><table><tr><th>Cấp</th><th>1 vàng</th><th>2 vàng</th><th>3 vàng</th></tr>
        ${ODDS.map((o, lv) => (o ? `<tr class="${lv === p.level ? 'on' : ''}"><td>${lv}</td>${o.map((v) => `<td>${v}%</td>`).join('')}</tr>` : '')).join('')}</table>`;
    },

    tile(kind) {
      return {
        front: '<h3>Hàng trước</h3><p>Bị đánh trước. Nên đặt quân nhiều Máu.</p>',
        back: '<h3>Hàng sau</h3><p>Chỉ bị đánh khi hàng trước đã gục (trừ một số kỹ năng). Nên đặt quân Công cao, ít Máu.</p>',
        foe: '<h3>Sân đối thủ</h3><p>Đội địch sẽ đứng ở đây. Rê vào tên đối thủ bên phải để xem trước đội hình.</p>',
        bench: '<h3>Hàng chờ</h3><p>Quân ở đây không đánh và không được tính hệ, tộc.</p>',
      }[kind];
    },

    button: (id) => ({
      buyxp: '<h3>Mua kinh nghiệm <small>phím F</small></h3><p>4 vàng đổi 4 kinh nghiệm. Lên cấp thì đặt thêm được 1 quân.</p>',
      reroll: '<h3>Đổi quân <small>phím D</small></h3><p>Thay cả 5 lá trong cửa hàng.</p>',
      lock: '<h3>Giữ cửa hàng <small>phím G</small></h3><p>Giữ nguyên các lá đang bán sang vòng sau, khi chưa đủ vàng mua.</p>',
      sell: '<h3>Bán quân <small>phím E</small></h3><p>Chọn một quân rồi bấm để bán. Được hoàn đủ vàng và lấy lại vật phẩm.</p>',
      fight: `<h3>Vào trận</h3><p>${online ? 'Mọi người sẵn sàng hoặc hết giờ thì bắt đầu. ' : ''}Hai đội tự đánh nhau. Trong trận, rê chuột vào quân để xem Máu, Năng lượng.</p>`,
      speed: '<h3>Tốc độ</h3><p>Đổi tốc độ xem trận: x1, x2, x4.</p>',
    }[id]),
  };

  function unitBody(u, s) {
    const h = info(u.id), k = SKILLS[h.skill];
    return `<div class="head" style="--c:${colorOf(u.id)}"><i>${photo(u.id)}</i><div><h3>${nameOf(u.id)} <span class="gold">${'★'.repeat(u.star)}</span></h3>
      <p>${tag(h.el)}${h.clan ? tag(h.clan) : '<span class="chip" style="--c:#888">🐾 Quái</span>'}</p>
      <p>⚔ Công <b>${s.atk}</b> · ♥ Máu <b>${s.hp}${s.max && s.max !== s.hp ? `/${s.max}` : ''}</b>${s.shield ? ` · 🛡️ Khiên <b>${s.shield}</b>` : ''}</p>
      ${s.energy !== undefined ? `<p>🔷 Năng lượng <b>${s.energy}/100</b>${s.stun ? ' · 💫 đang choáng' : ''}</p>` : ''}</div></div>
      <p><b>${k.icon} ${h.skillName}</b>: ${k.text}</p>
      <p class="dim">Khắc ${elName(ELEMENTS[h.el].beats)} · bị ${elName(beatenBy(h.el))} khắc</p>
      ${(u.items || []).length ? `<ul>${u.items.map(itemLine).join('')}</ul>` : ''}`;
  }

  function draw() {
    const [kind, key] = target.dataset.tip.split(':');
    const next = TIPS[kind](key, target);
    if (next !== html) box.innerHTML = html = next;
    // Đang xem hệ, tộc nào thì quân thuộc về nó trên bàn sáng lên.
    document.querySelectorAll('.piece').forEach((p) => p.classList.toggle('member', kind === 'trait' && (info(p.unit.id).el === key || info(p.unit.id).clan === key)));
  }
  function place(x, y) {
    const w = box.offsetWidth, h = box.offsetHeight, gap = 18;
    const left = x + gap + w > innerWidth ? x - gap - w : x + gap;
    const top = y + gap + h > innerHeight ? Math.min(y - gap, innerHeight - 6) - h : y + gap;
    box.style.left = `${Math.max(6, Math.min(left, innerWidth - w - 6))}px`;
    box.style.top = `${Math.max(6, top)}px`;
  }
  function hide() {
    target = null;
    html = '';
    box.hidden = true;
    document.querySelectorAll('.member').forEach((p) => p.classList.remove('member'));
  }
  // Giữ ngón tay: hiện bảng và bỏ qua cú chạm đó, để không lỡ tay mua hoặc bán.
  let hold = 0, held = false, from = null;
  addEventListener('pointerdown', (e) => {
    clearTimeout(hold);
    held = false;
    const el = e.pointerType === 'touch' && e.target.closest('[data-tip]');
    if (!el) return;
    from = e;
    hold = setTimeout(() => {
      held = true;
      target = el;
      box.hidden = false;
      draw();
      box.style.left = `${(innerWidth - box.offsetWidth) / 2}px`;
      box.style.top = `${e.clientY > innerHeight / 2 ? Math.max(6, Math.min(50, e.clientY - 60 - box.offsetHeight)) : Math.max(6, innerHeight - box.offsetHeight - 6)}px`;
    }, 350);
  });
  addEventListener('pointermove', (e) => { if (from && Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > 12) clearTimeout(hold); });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => clearTimeout(hold));
  addEventListener('click', (e) => { if (held) { held = false; e.stopPropagation(); e.preventDefault(); } }, true);
  addEventListener('contextmenu', (e) => { if (from && from.pointerType === 'touch') e.preventDefault(); });

  function track(e) {
    if (held) return;
    let next = e.target.closest ? e.target.closest('[data-tip]') : null;
    if (next && e.pointerType === 'touch' && /^(unit|hero|button|tile)/.test(next.dataset.tip)) next = null;
    if (!next) return hide();
    if (next !== target) {
      target = next;
      box.hidden = false;
      draw();
    }
    place(e.clientX, e.clientY);
  }
  addEventListener('pointerover', track);
  addEventListener('pointermove', track);
  document.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') hide(); });
  // Bàn vẽ lại thì phần tử cũ mất; trong trận thì số liệu thay đổi liên tục.
  setInterval(() => {
    if (!target) return;
    if (target.isConnected) draw();
    else hide();
  }, 250);
})();
