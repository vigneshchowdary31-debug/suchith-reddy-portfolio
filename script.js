(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Pixel sprites, 8 rows: 16 hex digits = 8 wide, 32 = 16 wide ---------- */
  const sprite = hex => {
    const w = hex.length / 2, n = w / 4;
    let d = '';
    for (let y = 0; y < 8; y++) {
      const row = parseInt(hex.slice(y * n, y * n + n), 16);
      for (let x = 0; x < w; x++) if (row & (1 << (w - 1 - x))) d += `M${x} ${y}h1v1h-1z`;
    }
    return `<svg viewBox="0 0 ${w} 8" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
  };
  $$('i[data-px]').forEach(el => { el.innerHTML = sprite(el.dataset.px); });

  /* ---------- Toast ---------- */
  const toastEl = $('#toast');
  let toastTimer;
  const toast = (title, text) => {
    toastEl.replaceChildren(Object.assign(document.createElement('b'), { textContent: title }), text);
    toastEl.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('on'), 2200);
  };

  /* ---------- Hero typing (full text stays in the layout, so nothing shifts) ---------- */
  const typeLine = (el, speed) => new Promise(done => {
    const text = el.textContent;
    const on = Object.assign(document.createElement('span'), { className: 'on' });
    const rest = Object.assign(document.createElement('span'), { className: 'rest', textContent: text });
    el.replaceChildren(on, rest);
    let i = 0;
    const tick = () => {
      i++;
      on.textContent = text.slice(0, i);
      rest.textContent = text.slice(i);
      if (i < text.length) setTimeout(tick, speed);
      else { on.classList.remove('on'); done(); }
    };
    el._start = tick;
  });
  if (calm) $('#load-t').textContent = 'READY';
  else {
    const [name, cls] = $$('[data-type]');
    const a = typeLine(name, 55), b = typeLine(cls, 26);
    name._start();
    a.then(() => cls._start());
    b.then(() => { $('#load-t').textContent = 'READY'; });
  }

  /* ---------- HUD: XP bar, level badge, active nav, hero parallax ---------- */
  const sections = $$('main > section:not(#secret)');
  const secret = $('#secret');
  const links = $$('#nav a');
  const xp = $('#xp'), lvl = $('#lvl'), lvlN = $('#lvl-n');
  const layers = calm ? [] : $$('[data-depth]');
  let level = 0, best = 1, queued = false;

  const onScroll = () => {
    queued = false;
    const y = scrollY, max = root.scrollHeight - innerHeight;
    xp.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
    if (y < innerHeight) layers.forEach(l => { l.style.translate = `0 ${y * l.dataset.depth}px`; });

    const line = innerHeight * 0.45;
    let now = 1;
    sections.forEach((s, i) => { if (s.getBoundingClientRect().top <= line) now = i + 1; });
    if (y >= max - 4 && max > 0) now = sections.length;
    if (now === level) return;
    const first = level === 0;
    level = now;
    lvlN.textContent = now;
    lvl.setAttribute('aria-label', `Level ${now}. Back to start`);
    links.forEach((a, i) => i === now - 1 ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    if (now > best) {
      best = now;
      if (!first) {
        toast('LEVEL UP!', `LVL ${now}: ${sections[now - 1].dataset.name}`);
        lvl.classList.remove('up'); void lvl.offsetWidth; lvl.classList.add('up');
      }
    }
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  onScroll();

  /* Section snap for mouse and trackpad. CSS scroll-snap drags wheel users back to
     the section they are leaving, so this only finishes a move already under way. */
  if (!calm && matchMedia('(min-width: 1100px) and (pointer: fine)').matches) {
    const hud = $('.hud').offsetHeight;
    let idle;
    addEventListener('wheel', e => {
      if (!e.deltaY || e.ctrlKey) return;
      const down = e.deltaY > 0;
      clearTimeout(idle);
      idle = setTimeout(() => {
        const near = sections.map(s => s.getBoundingClientRect().top - hud)
          .find(gap => (down ? gap > 2 : gap < -2) && Math.abs(gap) < innerHeight * 0.22);
        if (near) scrollBy({ top: near, behavior: 'smooth' });
      }, 220);
    }, { passive: true });
  }

  /* ---------- Mobile menu ---------- */
  const menu = $('#menu'), nav = $('#nav');
  const setMenu = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); menu.textContent = open ? 'CLOSE' : 'MENU'; };
  menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); } });

  /* ---------- Scroll reveals ---------- */
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
  }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

  /* ---------- Skill slots: icons, unlock order, arrow-key movement ---------- */
  $$('.slots').forEach(list => {
    const items = $$('li', list);
    items.forEach((li, i) => {
      const label = li.textContent;
      li.style.setProperty('--i', i);
      li.innerHTML = `<span class="ico">${sprite(li.dataset.px)}</span><span></span><span class="sr"></span>`;
      li.children[1].textContent = label;
      li.children[2].textContent = `: ${li.dataset.tip}`;
      li.tabIndex = i ? -1 : 0;
    });
    list.addEventListener('keydown', e => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      const at = items.indexOf(document.activeElement);
      if (!step || at < 0) return;
      e.preventDefault();
      const next = items[(at + step + items.length) % items.length];
      items[at].tabIndex = -1; next.tabIndex = 0; next.focus();
    });
  });
  $$('.rv, .stats, .slots, .trophy').forEach(el => seen.observe(el));

  /* ---------- Tooltip (one element, kept inside the viewport) ---------- */
  const tip = $('#tip');
  const showTip = el => {
    tip.textContent = el.dataset.tip;
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    const x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    const y = r.top - h - 10 < 70 ? r.bottom + 10 : r.top - h - 10;
    tip.style.transform = `translate(${x}px, ${y}px)`;
    tip.classList.add('on');
  };
  const hideTip = () => tip.classList.remove('on');
  $$('[data-tip]').forEach(el => {
    el.addEventListener('pointerenter', () => showTip(el));
    el.addEventListener('pointerleave', hideTip);
    el.addEventListener('focus', () => showTip(el));
    el.addEventListener('blur', hideTip);
  });
  addEventListener('scroll', hideTip, { passive: true });

  /* ---------- Multi-spectral flashlight ---------- */
  const modes = [
    { id: 'white', label: 'NORMAL', say: 'Full floodlight.' },
    { id: 'uv', label: 'UV', say: 'Hidden glyphs glow in the beam. Can you read them?' },
    { id: 'laser', label: 'LASER', say: 'Move to aim. It bounces off the walls.' }
  ];
  let mode = 0;
  const torch = $('#torch'), beam = $('#laser'), glow = $('#laser-glow'), hits = $('#laser-hits');
  const aim = { x: innerWidth * 0.4, y: innerHeight * 0.6 };

  const drawBeam = () => {
    if (mode === 1) {
      root.style.setProperty('--mx', aim.x + 'px');
      root.style.setProperty('--my', aim.y + 'px');
    } else if (mode === 2) {
      const t = torch.getBoundingClientRect();
      let x = t.left + t.width / 2, y = t.bottom;
      let dx = aim.x - x, dy = aim.y - y;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      if (Math.abs(dx) < 1e-4) dx = 1e-4;
      if (Math.abs(dy) < 1e-4) dy = 1e-4;
      const pts = [[x, y]];
      for (let i = 0; i < 4; i++) {
        const tx = (dx > 0 ? innerWidth - x : -x) / dx;
        const ty = (dy > 0 ? innerHeight - y : -y) / dy;
        const d = Math.min(tx, ty);
        x += dx * d; y += dy * d;
        if (tx < ty) dx = -dx; else dy = -dy;
        pts.push([x, y]);
      }
      const s = pts.map(p => p.map(n => n.toFixed(1)).join()).join(' ');
      beam.setAttribute('points', s); glow.setAttribute('points', s);
      hits.innerHTML = pts.slice(1).map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="7"/>`).join('');
    }
  };
  let beamQueued = false;
  addEventListener('pointermove', e => {
    aim.x = e.clientX; aim.y = e.clientY;
    if (mode && !beamQueued) { beamQueued = true; requestAnimationFrame(() => { beamQueued = false; drawBeam(); }); }
  }, { passive: true });
  addEventListener('resize', drawBeam);
  torch.addEventListener('click', () => {
    mode = (mode + 1) % 3;
    const m = modes[mode];
    root.dataset.light = m.id;
    $('#torch-t').textContent = m.label;
    torch.setAttribute('aria-label', `Flashlight: ${m.label.toLowerCase()} mode. Press to switch to ${modes[(mode + 1) % 3].label}`);
    toast(`${m.label} MODE`, m.say);
    readColors();
    drawBeam();
  });

  /* ---------- Avatar power-up ---------- */
  const avatar = $('#avatar');
  avatar.addEventListener('click', () => {
    avatar.classList.remove('power'); void avatar.offsetWidth; avatar.classList.add('power');
    toast('POWER UP!', '+10 creativity');
    if (calm) return;
    const r = avatar.getBoundingClientRect();
    const colors = ['--cyan', '--magenta', '--green', '--comic'];
    for (let i = 0; i < 32; i++) {
      const s = document.createElement('i');
      s.className = 'spark';
      s.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;background:var(${colors[i % 4]})`;
      document.body.append(s);
      const a = i / 32 * Math.PI * 2, d = 110 + Math.random() * 130;
      s.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) scale(.3)`, opacity: 0 }],
        { duration: 500 + Math.random() * 350, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = () => s.remove();
    }
  });

  /* ---------- Terminal links: short "executing..." then open ---------- */
  const out = $('#term-out');
  $$('#cmds a').forEach(a => a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (a.classList.contains('run')) return;
    a.classList.add('run');
    out.textContent = `> ${$('.cmd', a).textContent} `;
    setTimeout(() => {
      a.classList.remove('run');
      if (a.target !== '_blank') { location.href = a.href; return; }
      const w = window.open(a.href, '_blank');
      if (w) w.opener = null; else location.href = a.href;   // popup blocked: open here instead
    }, calm ? 0 : 600);
  }));

  /* ---------- Konami code ---------- */
  const code = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let keys = [];
  const kon = $('#konami');
  addEventListener('keydown', e => {
    keys = [...keys, e.key.length === 1 ? e.key.toLowerCase() : e.key].slice(-code.length);
    if (keys.join() !== code.join()) return;
    keys = [];
    const reveal = () => { secret.hidden = false; secret.scrollIntoView(); secret.focus({ preventScroll: true }); };
    if (calm) { reveal(); return; }
    if (kon.classList.contains('on')) return;
    for (let i = 0; i < 26; i++) {
      const s = document.createElement('i');
      s.className = 'rain';
      s.style.cssText = `left:${Math.random() * 96}%;animation-delay:${Math.random() * .8}s;color:var(${['--cyan', '--magenta', '--green'][i % 3]})`;
      s.innerHTML = sprite(['3c3c7ffeeff7c7ebeff7fffff81f700e', '1818183c7e3c1800', '60f0ff0f0a000000'][i % 3]);
      kon.append(s);
    }
    kon.classList.add('on');
    setTimeout(reveal, 1200);
    setTimeout(() => { kon.classList.remove('on'); $$('.rain', kon).forEach(n => n.remove()); }, 2400);
  });

  /* Singing bowl: a few inharmonic partials, no audio files */
  let ac;
  $('#bowl').addEventListener('click', () => {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    ac.resume();
    const t = ac.currentTime;
    [[1, .2, 5], [1.004, .16, 5], [2.71, .09, 3.4], [5.1, .04, 2], [8.2, .015, 1.1]].forEach(([ratio, vol, len]) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = 196 * ratio;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + .02);
      g.gain.exponentialRampToValueAtTime(.0001, t + len);
      o.connect(g).connect(ac.destination);
      o.start(t); o.stop(t + len);
    });
  });

  /* ---------- Background: drifting pixels and wireframe shapes ---------- */
  const cv = $('#particles'), cx = cv.getContext('2d');
  let W, H, bits = [], colors = [], raf = 0;
  function readColors() {
    const s = getComputedStyle(root);
    colors = ['--cyan', '--magenta', '--green'].map(v => s.getPropertyValue(v).trim());
    if (calm) draw(false);
  }
  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.min(60, Math.round(W * H / 22000));
    bits = Array.from({ length: n }, (_, i) => {
      const big = i % 6 === 0;
      return { x: Math.random() * W, y: Math.random() * H, r: big ? 12 + Math.random() * 14 : 1 + Math.random() * 2,
        v: .08 + Math.random() * .22, a: Math.random() * 6, s: (Math.random() - .5) * .006, k: big ? 3 + i / 6 % 3 : 0, c: i % 3 };
    });
    if (calm && colors.length) draw(false);
  }
  function draw(loop = true) {
    cx.clearRect(0, 0, W, H);
    for (const b of bits) {
      if (loop) { b.y -= b.v; b.a += b.s; if (b.y < -30) { b.y = H + 30; b.x = Math.random() * W; } }
      cx.globalAlpha = b.k ? .22 : .55;
      if (!b.k) { cx.fillStyle = colors[b.c]; cx.fillRect(b.x, b.y, b.r, b.r); continue; }
      cx.strokeStyle = colors[b.c];
      cx.beginPath();
      for (let j = 0; j < b.k; j++) {
        const t = b.a + j / b.k * Math.PI * 2;
        cx.lineTo(b.x + Math.cos(t) * b.r, b.y + Math.sin(t) * b.r);
      }
      cx.closePath(); cx.stroke();
    }
    if (loop) raf = requestAnimationFrame(() => draw());
  }
  size(); readColors();
  let lastW = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== lastW || innerHeight > H) { lastW = innerWidth; size(); } });
  if (!calm) {
    draw();
    document.addEventListener('visibilitychange', () => { cancelAnimationFrame(raf); if (!document.hidden) draw(); });
  }
})();
