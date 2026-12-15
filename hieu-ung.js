// Hiệu ứng đánh của từng hệ, vẽ trên một canvas phủ màn hình.
// FX.cast(hệ, từ, tới) vẽ chiêu bay đi và trả về số mili giây tới lúc chạm.
// FX.hit(hệ, tại, mạnh) vẽ lúc trúng đòn.
const FX = (() => {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:20;pointer-events:none';
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  let parts = [], shapes = [], last = 0, running = false, speed = 1, unit = 80;

  const rand = (a, b) => a + Math.random() * (b - a);
  const lerp = (a, b, k) => a + (b - a) * k;
  const out = (k) => 1 - (1 - k) ** 3;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  addEventListener('resize', resize);
  resize();

  // Đốm sáng vẽ sẵn cho mỗi màu để không phải tạo gradient từng hạt.
  const sprites = {};
  function glow(color, x, y, r, alpha = 1) {
    if (r <= 0) return;
    if (!sprites[color]) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      const fill = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      fill.addColorStop(0, '#fff');
      fill.addColorStop(.25, color);
      fill.addColorStop(1, 'transparent');
      g.fillStyle = fill;
      g.fillRect(0, 0, 64, 64);
      sprites[color] = c;
    }
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprites[color], x - r, y - r, r * 2, r * 2);
  }

  const PAINT = {
    glow: (p, k) => glow(p.color, p.x, p.y, p.size * (1 - k * .6), 1 - k),
    spark: (p, k) => {
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size * (1 - k);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * .05, p.y - p.vy * .05);
      ctx.stroke();
    },
    leaf: (p, k) => {
      ctx.globalAlpha = 1 - k * k;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, Math.cos(p.rot * 2) * .5 + .6);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-p.size, 0);
      ctx.quadraticCurveTo(0, -p.size * .8, p.size, 0);
      ctx.quadraticCurveTo(0, p.size * .8, -p.size, 0);
      ctx.fill();
    },
    rock: (p, k) => {
      ctx.globalAlpha = k > .7 ? (1 - k) / .3 : 1;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      rock(p.size, p.color);
    },
    drop: (p, k) => {
      ctx.globalAlpha = 1 - k * k;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size * .6, p.size, Math.atan2(p.vy, p.vx) + Math.PI / 2, 0, 7);
      ctx.fill();
    },
    smoke: (p, k) => {
      ctx.globalAlpha = (1 - k) * .35;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (.6 + k), 0, 7);
      ctx.fill();
    },
  };
  const SOLID = new Set(['leaf', 'rock', 'drop', 'smoke']);

  function rock(r, color = '#8a6a44') {
    const pts = [[-1, -.2], [-.5, -.9], [.3, -1], [1, -.3], [.8, .6], [.1, 1], [-.8, .7]];
    ctx.fillStyle = color;
    ctx.beginPath();
    pts.forEach(([x, y]) => ctx.lineTo(x * r, y * r));
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe3b355';
    ctx.beginPath();
    [[-.5, -.9], [.3, -1], [.1, -.2], [-.6, -.1]].forEach(([x, y]) => ctx.lineTo(x * r, y * r));
    ctx.fill();
  }

  function emit(kind, count, make) {
    for (let i = 0; i < count; i++) {
      parts.push({ kind, t: 0, life: .5, vx: 0, vy: 0, g: 0, drag: 0, rot: rand(0, 6), vr: 0, size: 5, color: '#fff', ...make(i) });
    }
    wake();
  }
  // draw(k) với k chạy 0..1. solid = vẽ đè bình thường, không thì cộng sáng.
  function shape(ms, draw, { delay = 0, solid = false } = {}) {
    shapes.push({ t: -delay / 1000, life: ms / 1000, draw, solid });
    wake();
  }
  const radial = (power, low = .3) => {
    const a = rand(0, Math.PI * 2), v = rand(power * low, power);
    return { vx: Math.cos(a) * v, vy: Math.sin(a) * v };
  };

  function step(dt) {
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      p.t += dt;
      const slow = Math.exp(-p.drag * dt);
      p.vx *= slow;
      p.vy = p.vy * slow + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    parts = parts.filter((p) => p.t < p.life);
    for (const s of [...shapes]) s.t += dt;
    shapes = shapes.filter((s) => s.t < s.life);
    for (const solid of [true, false]) {
      ctx.globalCompositeOperation = solid ? 'source-over' : 'lighter';
      for (const s of shapes) if (s.solid === solid && s.t >= 0) { ctx.save(); s.draw(s.t / s.life); ctx.restore(); }
      for (const p of parts) if (SOLID.has(p.kind) === solid) { ctx.save(); PAINT[p.kind](p, p.t / p.life); ctx.restore(); }
    }
  }
  function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000) * speed;
    last = now;
    step(dt);
    running = parts.length > 0 || shapes.length > 0;
    if (running) requestAnimationFrame(loop);
  }
  function wake() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(loop);
  }

  // Sóng tròn dẹt nằm trên mặt sân.
  const ripple = (at, color, r, ms = 450, delay = 0) => shape(ms, (k) => {
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = color;
    ctx.lineWidth = 5 * (1 - k) + 1;
    ctx.beginPath();
    ctx.ellipse(at.x, at.y + unit * .3, r * out(k), r * out(k) * .5, 0, 0, 7);
    ctx.stroke();
  }, { delay });
  const flash = (at, color, r, ms = 260) => shape(ms, (k) => glow(color, at.x, at.y, r * (.6 + k * .5), 1 - k));

  const CAST = {
    // Kim: ba thanh kiếm ánh sáng hiện ra rồi phóng tới.
    kim(a, b) {
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      [-1, 0, 1].forEach((n, i) => shape(230, (k) => {
        const go = k * k;
        const side = n * unit * .34 * (1 - go);
        const x = lerp(a.x, b.x, go) - Math.sin(angle) * side, y = lerp(a.y, b.y, go) + Math.cos(angle) * side;
        glow('#9fc4ff', x, y, unit * .35, .7);
        ctx.globalAlpha = 1;
        ctx.translate(x, y);
        ctx.rotate(angle);
        const L = unit * .42;
        ctx.fillStyle = '#f4f8ff';
        ctx.beginPath();
        [[L, 0], [L * .6, -5], [-L * .5, -4], [-L * .5, 4], [L * .6, 5]].forEach(([px, py]) => ctx.lineTo(px, py));
        ctx.fill();
        ctx.fillStyle = '#ffcf5a';
        ctx.fillRect(-L * .56, -10, 5, 20);
        ctx.fillRect(-L * .85, -2.5, L * .3, 5);
      }, { delay: i * 45 }));
      return 260;
    },
    // Mộc: dây leo mọc tới mục tiêu, lá xoáy quanh.
    moc(a, b) {
      const bend = (a.x < b.x ? -1 : 1) * unit * .7;
      const c = { x: (a.x + b.x) / 2 + bend, y: (a.y + b.y) / 2 };
      const at = (k) => ({ x: (1 - k) ** 2 * a.x + 2 * k * (1 - k) * c.x + k * k * b.x, y: (1 - k) ** 2 * a.y + 2 * k * (1 - k) * c.y + k * k * b.y });
      shape(620, (k) => {
        const tip = Math.min(1, k / .55);
        ctx.globalAlpha = k > .7 ? (1 - k) / .3 : 1;
        for (const [color, width] of [['#1f6b2d', 9], ['#7be07f', 3]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (let i = 0; i <= 20; i++) {
            const t = (i / 20) * tip, p = at(t);
            ctx.lineTo(p.x + Math.sin(t * 18) * 6, p.y + Math.cos(t * 18) * 4);
          }
          ctx.stroke();
        }
      }, { solid: true });
      for (let i = 0; i < 9; i++) {
        const p = at(i / 9);
        setTimeout(() => emit('leaf', 2, () => ({ ...p, ...radial(70), vr: rand(-8, 8), size: rand(6, 11), life: .7, color: Math.random() < .5 ? '#6fe07a' : '#b8f06a' })), (i * 36) / speed);
      }
      return 350;
    },
    // Thủy: đầu sóng lưỡi liềm lao tới, kéo theo bọt nước.
    thuy(a, b) {
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      shape(340, (k) => {
        const x = lerp(a.x, b.x, k), y = lerp(a.y, b.y, k), r = unit * (.25 + k * .3);
        glow('#2f9bff', x, y, r * 1.8, .6);
        ctx.globalAlpha = .95;
        ctx.translate(x, y);
        ctx.rotate(angle);
        for (const [color, size] of [['#1e78d6', 1], ['#7fd4ff', .78], ['#fff', .55]]) {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(0, 0, r * size, -1.35, 1.35);
          ctx.quadraticCurveTo(r * .35 * size, 0, r * .22 * size, -r * .97 * size);
          ctx.fill();
        }
        if (Math.random() < .8) emit('drop', 2, () => ({ x: x + rand(-r, r) * .6, y: y + rand(-r, r) * .6, vx: rand(-40, 40), vy: rand(-90, 10), g: 420, size: rand(2, 5), life: .45, color: '#a6e2ff' }));
      }, { solid: true });
      return 330;
    },
    // Hỏa: quả cầu lửa bay vòng cung.
    hoa(a, b) {
      const peak = unit * .8;
      shape(350, (k) => {
        const x = lerp(a.x, b.x, k), y = lerp(a.y, b.y, k) - Math.sin(k * Math.PI) * peak;
        glow('#ff3d00', x, y, unit * .62);
        glow('#ffb000', x, y, unit * .4);
        emit('glow', 3, () => ({ x: x + rand(-7, 7), y: y + rand(-7, 7), vx: rand(-30, 30), vy: rand(-60, 10), size: rand(9, 20), life: .38, color: Math.random() < .5 ? '#ff5a00' : '#ffa21f' }));
      });
      return 340;
    },
    // Thổ: tảng đá rơi từ trên cao xuống đầu đối thủ.
    tho(a, b) {
      ripple(a, '#e0a94f', unit * .6);
      [[0, 1, 0], [-.42, .55, 70], [.4, .6, 110]].forEach(([dx, size, delay]) => shape(330, (k) => {
        const fall = k * k;
        ctx.globalAlpha = .4 * k;
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.ellipse(b.x + dx * unit, b.y + unit * .3, unit * .4 * size * k, unit * .16 * size * k, 0, 0, 7);
        ctx.fill();
        ctx.globalAlpha = Math.min(1, k * 5);
        ctx.translate(b.x + dx * unit, b.y - (1 - fall) * unit * 3.2);
        ctx.rotate(k * 3 + dx);
        rock(unit * .36 * size);
      }, { delay, solid: true }));
      return 330;
    },
  };

  const HIT = {
    kim(p, s) {
      flash(p, '#bcd4ff', unit * s);
      [-.7, .7, 0].slice(0, s > 1 ? 3 : 2).forEach((angle, i) => shape(260, (k) => {
        ctx.translate(p.x, p.y);
        ctx.rotate(angle);
        const L = unit * .95 * s * out(Math.min(1, k * 2.2)), w = 9 * (1 - k);
        ctx.shadowColor = '#8db8ff';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.moveTo(-L, 0);
        ctx.quadraticCurveTo(0, -w, L, 0);
        ctx.quadraticCurveTo(0, w, -L, 0);
        ctx.fill();
      }, { delay: i * 60 }));
      emit('spark', 22 * s, () => ({ ...p, ...radial(430), drag: 3, g: 200, size: rand(1.5, 3.5), life: rand(.25, .5), color: Math.random() < .6 ? '#ffe9a8' : '#dce9ff' }));
    },
    moc(p, s) {
      flash(p, '#46d95a', unit * .8 * s);
      // Gai nhọn đâm lên từ mặt đất
      shape(520, (k) => {
        const up = k < .25 ? out(k / .25) : k > .7 ? (1 - k) / .3 : 1;
        for (let i = 0; i < 7; i++) {
          const x = p.x + (i - 3) * unit * .15 * s, lean = (i - 3) * 5;
          const h = unit * (.75 - Math.abs(i - 3) * .12) * s * up, y = p.y + unit * .42;
          ctx.fillStyle = i % 2 ? '#2f8f3d' : '#54c45f';
          ctx.beginPath();
          ctx.moveTo(x - 7, y);
          ctx.lineTo(x + lean, y - h);
          ctx.lineTo(x + 7, y);
          ctx.fill();
        }
      }, { solid: true });
      emit('leaf', 18 * s, () => ({ ...p, ...radial(230), drag: 2, g: 120, vr: rand(-9, 9), size: rand(6, 12), life: rand(.5, .9), color: ['#6fe07a', '#b8f06a', '#2fa544'][Math.floor(rand(0, 3))] }));
    },
    thuy(p, s) {
      flash(p, '#3aa8ff', unit * .9 * s);
      // Cột nước bắn lên
      shape(420, (k) => {
        const h = unit * 1.1 * s * Math.sin(k * Math.PI), y = p.y + unit * .35;
        for (const [color, w] of [['#1e78d6aa', .34], ['#8fdcffcc', .2], ['#ffffffcc', .08]]) {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(p.x - unit * w, y);
          ctx.quadraticCurveTo(p.x - unit * w * .4, y - h * .6, p.x, y - h);
          ctx.quadraticCurveTo(p.x + unit * w * .4, y - h * .6, p.x + unit * w, y);
          ctx.fill();
        }
      }, { solid: true });
      [0, 110, 220].forEach((d) => ripple(p, '#8fdcff', unit * .9 * s, 500, d));
      emit('drop', 24 * s, () => ({ x: p.x, y: p.y + unit * .15, vx: rand(-170, 170), vy: rand(-380, -120), g: 900, size: rand(2.5, 6), life: rand(.45, .8), color: Math.random() < .5 ? '#6fc6ff' : '#d6f3ff' }));
    },
    hoa(p, s) {
      flash(p, '#ff6a00', unit * 1.3 * s, 340);
      ripple(p, '#ff8a2f', unit * s);
      emit('smoke', 6, () => ({ x: p.x + rand(-20, 20), y: p.y, vx: rand(-25, 25), vy: rand(-90, -40), size: rand(12, 22), life: .8, color: '#2a1a12' }));
      // Lửa bốc lên
      emit('glow', 26 * s, () => ({ x: p.x + rand(-.36, .36) * unit, y: p.y + rand(0, .4) * unit, vx: rand(-25, 25), vy: rand(-230, -70), size: rand(12, 26), life: rand(.35, .75), color: ['#ff3d00', '#ff8a00', '#ffc23d'][Math.floor(rand(0, 3))] }));
      emit('spark', 14 * s, () => ({ ...p, ...radial(330), drag: 2, g: -60, size: 2.5, life: .55, color: '#ffd27a' }));
    },
    tho(p, s) {
      flash(p, '#d9953a', unit * .8 * s);
      // Mặt đất nứt
      const cracks = Array.from({ length: 7 }, (_, i) => {
        let a = (i / 7) * Math.PI * 2 + rand(-.3, .3), x = 0, y = 0;
        return [[0, 0], ...[1, 2, 3].map(() => { a += rand(-.5, .5); x += Math.cos(a) * unit * .24 * s; y += Math.sin(a) * unit * .13 * s; return [x, y]; })];
      });
      shape(700, (k) => {
        ctx.globalAlpha = 1 - k * k;
        ctx.translate(p.x, p.y + unit * .32);
        for (const [color, w] of [['#1a0f06', 6], ['#ffb84a', 2]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = w;
          for (const line of cracks) { ctx.beginPath(); line.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.stroke(); }
        }
      }, { solid: true });
      emit('smoke', 12 * s, () => ({ x: p.x, y: p.y + unit * .3, vx: rand(-190, 190), vy: rand(-45, 5), drag: 3, size: rand(10, 20), life: rand(.5, .9), color: '#b08a58' }));
      emit('rock', 13 * s, () => ({ x: p.x, y: p.y + unit * .1, vx: rand(-200, 200), vy: rand(-360, -120), g: 950, vr: rand(-10, 10), size: rand(4, 10), life: rand(.5, .8), color: Math.random() < .5 ? '#8a6a44' : '#6b4f30' }));
    },
  };

  return {
    set speed(v) { speed = v; },
    // Cỡ một ô trên màn hình, để hiệu ứng to nhỏ theo bàn cờ.
    set unit(v) { unit = v; },
    cast: (el, a, b) => CAST[el](a, b),
    hit: (el, p, strong) => HIT[el](p, strong ? 1.4 : 1),
    // Lá bài đáp xuống: sóng loang, bụi và tia sáng màu hệ. strong = đáp ra sân đấu.
    land: (p, color, strong) => {
      const s = strong ? 1 : .6;
      ripple(p, color, unit * 1.1 * s, 520);
      if (strong) {
        ripple(p, '#fff', unit * .7, 380, 60);
        shape(420, (k) => { ctx.globalAlpha = (1 - k) * .55; ctx.fillStyle = color; const w = unit * .42 * (1 - k * .6); ctx.fillRect(p.x - w, p.y - unit * 2, w * 2, unit * 2.35); });
      }
      emit('smoke', 12 * s, () => ({ x: p.x, y: p.y + unit * .4, vx: rand(-170, 170) * s, vy: rand(-35, 5), drag: 3, size: rand(7, 15) * s, life: rand(.4, .7), color: '#cdbb94' }));
      emit('glow', 18 * s, () => ({ x: p.x + rand(-.4, .4) * unit, y: p.y + unit * .4, vx: rand(-60, 60), vy: rand(-190, -50), size: rand(4, 10), life: rand(.4, .8), color }));
    },
    trail: (p, color) => emit('glow', 2, () => ({ x: p.x + rand(-12, 12), y: p.y + rand(-12, 12), vy: rand(-20, 30), size: rand(7, 16), life: .45, color })),
    star: (p) => {
      flash(p, '#ffcf3d', unit * 1.7, 520);
      [0, 120, 240].forEach((d) => ripple(p, '#ffd23f', unit * 1.4, 600, d));
      emit('glow', 46, () => ({ ...p, ...radial(330), drag: 2, g: -90, size: rand(5, 13), life: rand(.6, 1.1), color: '#ffd23f' }));
    },
    heal: (p) => emit('glow', 12, () => ({ x: p.x + rand(-.35, .35) * unit, y: p.y + unit * .35, vy: rand(-130, -60), size: rand(6, 12), life: .8, color: '#6fe07a' })),
    // Gom năng lượng trước khi tung kỹ năng: hạt sáng hút vào người.
    charge: (p, color) => {
      flash(p, color, unit * 1.2, 380);
      emit('glow', 26, () => { const a = rand(0, 6.28), r = unit * rand(.8, 1.3); return { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, vx: -Math.cos(a) * r * 3, vy: -Math.sin(a) * r * 3, size: rand(5, 11), life: .33, color }; });
      [0, 90].forEach((d) => shape(300, (k) => { ctx.globalAlpha = k; ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, unit * 1.1 * (1 - k) + 6, 0, 7); ctx.stroke(); }, { delay: d }));
    },
    // Kích hoạt hệ, tộc: cột sáng và vòng phép dưới chân.
    aura: (p, color) => {
      shape(900, (k) => {
        const w = unit * .4, up = out(Math.min(1, k * 2)), y = p.y + unit * .4;
        ctx.globalAlpha = (1 - k) * .6;
        const g = ctx.createLinearGradient(0, y, 0, y - unit * 2.2 * up);
        g.addColorStop(0, color);
        g.addColorStop(1, 'transparent');
        ctx.fillStyle = g;
        ctx.fillRect(p.x - w, y - unit * 2.2 * up, w * 2, unit * 2.2 * up);
      });
      [0, 160, 320].forEach((d) => ripple(p, color, unit * 1.2, 600, d));
      emit('glow', 22, () => ({ x: p.x + rand(-.4, .4) * unit, y: p.y + unit * .4, vy: rand(-230, -80), size: rand(5, 11), life: rand(.6, 1.1), color }));
    },
    shield: (p) => shape(520, (k) => {
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = '#9fe0ff';
      ctx.fillStyle = '#5fb8ff33';
      ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + .523, r = unit * (.5 + out(k) * .22); ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }),
    stun: (p) => {
      shape(700, (k) => { for (let i = 0; i < 4; i++) { const a = k * 9 + i * 1.57; glow('#ffe45a', p.x + Math.cos(a) * unit * .36, p.y - unit * .5 + Math.sin(a) * unit * .12, 9, 1 - k * .6); } });
    },
    burst: (p, color) => {
      flash(p, color, unit, 320);
      ripple(p, color, unit, 420);
      emit('spark', 20, () => ({ ...p, ...radial(300), drag: 3, size: 3, life: .45, color }));
    },
    death: (p, color) => {
      shape(500, (k) => { ctx.globalAlpha = 1 - k; const w = unit * .3 * (1 - k); ctx.fillStyle = color; ctx.fillRect(p.x - w, p.y - unit * 2.2, w * 2, unit * 2.6); });
      emit('glow', 26, () => ({ ...p, ...radial(210), drag: 2, g: -160, size: rand(5, 13), life: rand(.5, 1), color }));
    },
  };
})();
