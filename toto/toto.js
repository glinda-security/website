/* Toto landing page: the field, the simulated run, the map and the switches.
   Everything here is a demonstration. The routes are made up, nothing is scanned
   and no request leaves the page. */
(() => {
  'use strict';
  document.documentElement.classList.add('js');
  window.__ready = true;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  /* ---------- 1. the field of characters and the run beside it ---------- */

  const hero = $('.band--hero');
  const canvas = $('[data-field]');
  const run = $('[data-run]');
  const srcRows = run ? $$('[data-src]', run) : [];
  const totalEl = run ? $('[data-total]', run) : null;
  const toggle = run ? $('[data-run-toggle]', run) : null;
  const replay = run ? $('[data-run-replay]', run) : null;
  const COUNTS = [4, 4, 3, 1];
  const PHASES = [[0, 0.25], [0.25, 0.55], [0.55, 0.8], [0.8, 1]];
  const DURATION = 7500;

  let progress = reduce ? 1 : 0;
  let paused = false;
  let drawField = () => {};

  if (canvas && canvas.getContext && hero) {
    const ctx = canvas.getContext('2d');
    const tree = $('[data-tree]');
    const palette = [css('--color-glyph-1'), css('--color-glyph-2'), css('--color-glyph-3'), css('--color-glyph-4'), css('--color-accent-deep')];
    const ramp = ' .:-=+*#%@';
    // the four marks take a step of the heat ramp each, cheapest source coolest
    const fills = palette.concat([css('--heat-3'), css('--heat-4'), css('--heat-5'), css('--heat-6')]);
    const SRC_OF = { 61: 0, 45: 1, 43: 2, 35: 3 };
    // each source draws its own mark, the same mark the run strip shows beside its name
    const GLYPH = ['=', '-', '+', '#'];
    // the routes in the order each source finds them; every route lights inside its source's slice of the run
    const FOUND = [['/', '/pricing', '/login', '/blog'], ['/signup', '/dashboard', '/settings', '/blog/launch'], ['/api/health', '/api/users', '/api/orders'], ['/admin/export']];
    const WIN = {};
    FOUND.forEach((list, s) => list.forEach((n, i) => {
      const [a0, b0] = PHASES[s];
      WIN[n] = { s, a: a0 + ((b0 - a0) * i) / list.length, b: a0 + ((b0 - a0) * (i + 1)) / list.length };
    }));
    // one line of the tree per row; /api and /admin are prefixes, not pages, so they ride on their first child
    const ROWS = [
      { name: '/pricing', row: 0 }, { name: '/login', row: 1 }, { name: '/signup', row: 2 },
      { name: '/blog', row: 3, kids: [{ name: '/blog/launch', row: 3 }] },
      { name: '/dashboard', row: 4 }, { name: '/settings', row: 5 },
      { name: '/api', row: 7, prefix: true, kids: [{ name: '/api/health', row: 6 }, { name: '/api/users', row: 7 }, { name: '/api/orders', row: 8 }] },
      { name: '/admin', row: 9, prefix: true, kids: [{ name: '/admin/export', row: 9 }] },
    ];
    let CW = 8, CH = 16, font = '';
    let cols = 0, rws = 0, base = new Float32Array(0), route = new Float32Array(0), order = new Float32Array(0), mark = new Uint8Array(0);
    let labels = [];

    const hash = (x, y) => {
      let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
    };
    const smooth = (t) => t * t * (3 - 2 * t);
    const noise = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), u = smooth(x - xi), v = smooth(y - yi);
      const a1 = hash(xi, yi), b1 = hash(xi + 1, yi), c1 = hash(xi, yi + 1), d1 = hash(xi + 1, yi + 1);
      return a1 + (b1 - a1) * u + (c1 - a1) * v + (a1 - b1 - c1 + d1) * u * v;
    };

    const build = () => {
      const box = canvas.getBoundingClientRect();
      const narrow = box.width < 960;
      CW = narrow ? 6 : (parseFloat(css('--cell-w')) || 8);
      CH = narrow ? 12 : (parseFloat(css('--cell-h')) || 16);
      font = `${CH - 4}px ${css('--font-outlier')}`;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(box.width * dpr));
      canvas.height = Math.max(1, Math.round(box.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(box.width / CW);
      rws = Math.ceil(box.height / CH);
      base = new Float32Array(cols * rws);
      route = new Float32Array(cols * rws);
      order = new Float32Array(cols * rws);
      mark = new Uint8Array(cols * rws);

      // where the tree lives: a slot in the page, beside the headline, or between the sentence and the buttons on a phone
      const spot = tree ? tree.getBoundingClientRect() : box;
      const X0 = Math.max(0, Math.round((spot.left - box.left) / CW));
      const W = Math.min(cols - X0, Math.floor(spot.width / CW));
      const Y0 = Math.round((spot.top - box.top) / CH);
      const H = Math.floor(spot.height / CH);
      const pitch = Math.max(2, Math.min(4, Math.floor((H - 1) / 9)));
      const top = Y0 + Math.max(0, Math.floor((H - (9 * pitch + 1)) / 2));
      const stem = Math.max(2, Math.min(12, Math.floor((W - 32) / 2)));
      const rx = X0, tx = rx + 2 + stem, l1 = tx + stem + 1, fx = l1 + 12, l2 = fx + 3;
      const Y = (r) => top + r * pitch;
      const ry = top + Math.round(4.5 * pitch);

      const segs = [];
      const add = (x1, y1, x2, y2, w, ch) => segs.push({ x1, y1, x2, y2, a: w.a, b: w.b, ch });
      const mk = (n) => GLYPH[WIN[n].s];
      labels = [{ name: '/', x: rx, y: ry, key: WIN['/'].b }];
      add(rx + 2, ry, tx, ry, WIN['/'], mk('/'));
      ROWS.forEach((r) => {
        const first = WIN[r.kids ? r.kids[0].name : r.name];
        const w = r.prefix ? { a: first.a, b: (first.a + first.b) / 2 } : WIN[r.name];
        const y = Y(r.row);
        const ch = r.prefix ? ':' : mk(r.name);
        add(tx, ry, tx, y, w, ch);
        add(tx, y, l1 - 1, y, w, ch);
        labels.push({ name: r.name, x: l1, y, key: w.b, prefix: !!r.prefix });
        const end = l1 + r.name.length + 1;
        if (r.prefix && r.kids.length > 1) {
          add(end, y, fx, y, first, ':');
          r.kids.forEach((k) => {
            const ky = Y(k.row);
            add(fx, y, fx, ky, WIN[k.name], mk(k.name));
            add(fx, ky, l2 - 1, ky, WIN[k.name], mk(k.name));
            labels.push({ name: k.name, x: l2, y: ky, key: WIN[k.name].b });
          });
        } else if (r.kids) {
          const k = r.kids[0];
          add(end, y, l2 - 1, y, WIN[k.name], mk(k.name));
          labels.push({ name: k.name, x: l2, y, key: WIN[k.name].b });
        }
      });

      const halo = pitch >= 3 ? 1.7 : 1.15;
      const fall = pitch >= 3 ? 1.1 : 0.5;
      for (let y = 0; y < rws; y++) {
        for (let x = 0; x < cols; x++) {
          const idx = y * cols + x;
          base[idx] = noise(x * 0.11, y * 0.2) * 0.34 * (0.45 + 0.55 * (x / cols));
          let best = Infinity, key = 0, sym = 0;
          for (let k = 0; k < segs.length; k++) {
            const s = segs[k];
            const dxs = s.x2 - s.x1, dys = s.y2 - s.y1;
            const t = Math.max(0, Math.min(1, ((x - s.x1) * dxs + (y - s.y1) * dys) / (dxs * dxs + dys * dys || 1)));
            const d = Math.hypot(x - (s.x1 + t * dxs), y - (s.y1 + t * dys));
            if (d < best) { best = d; key = s.a + t * (s.b - s.a); sym = s.ch.charCodeAt(0); }
          }
          if (best <= halo) { route[idx] = Math.exp(-(best * best) / fall); order[idx] = key; mark[idx] = sym; }
        }
      }
    };

    drawField = (p) => {
      const box = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, box.width, box.height);
      ctx.font = font;
      ctx.textBaseline = 'top';
      const buckets = fills.map(() => []);
      for (let y = 0; y < rws; y++) {
        for (let x = 0; x < cols; x++) {
          const idx = y * cols + x;
          const lit = route[idx] > 0 && order[idx] <= p;
          const i = lit ? Math.max(base[idx], route[idx]) : base[idx];
          if (i < 0.07) continue;
          const core = lit && route[idx] > 0.8;
          const ch = core ? String.fromCharCode(mark[idx]) : ramp[Math.min(ramp.length - 1, Math.floor(i * ramp.length))];
          let bucket = i > 0.92 ? 4 : i > 0.65 ? 3 : i > 0.45 ? 2 : i > 0.25 ? 1 : 0;
          if (core && SRC_OF[mark[idx]] !== undefined) bucket = 5 + SRC_OF[mark[idx]];
          buckets[bucket].push(ch, x * CW, y * CH);
        }
      }
      buckets.forEach((list, b) => {
        ctx.fillStyle = fills[b];
        for (let k = 0; k < list.length; k += 3) ctx.fillText(list[k], list[k + 1], list[k + 2]);
      });
      ctx.font = `500 ${Math.max(11, CH - 3)}px ${css('--font-outlier')}`;
      labels.forEach((l) => {
        if (l.key > p) return;
        const w = ctx.measureText(l.name).width;
        const lx = l.x * CW, ly = l.y * CH - 2;
        ctx.fillStyle = css('--color-paper');
        ctx.fillRect(lx - 4, ly - 2, w + 8, CH + 4);
        ctx.fillStyle = l.prefix ? css('--color-muted') : css('--color-ink');
        ctx.fillText(l.name, lx, ly);
      });
      ctx.font = font;
    };

    build();
    if ('ResizeObserver' in window) {
      let pending = 0;
      new ResizeObserver(() => { window.cancelAnimationFrame(pending); pending = window.requestAnimationFrame(() => { build(); drawField(progress); }); }).observe(hero);
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { build(); drawField(progress); });
  }

  const render = () => {
    drawField(progress);
    let sum = 0;
    srcRows.forEach((li, k) => {
      const [a, b] = PHASES[k];
      const n = progress >= b ? COUNTS[k] : progress <= a ? 0 : Math.round(COUNTS[k] * ((progress - a) / (b - a)));
      li.dataset.state = progress >= b ? 'done' : progress <= a ? 'wait' : 'read';
      const label = $('.run__n', li);
      label.textContent = progress <= a ? 'waiting' : `${n} ${n === 1 ? 'route' : 'routes'}`;
      sum += n;
    });
    if (totalEl) totalEl.textContent = String(sum);
  };

  if (run) {
    if (reduce) {
      run.classList.add('is-static');
      progress = 1;
      render();
    } else {
      let raf = 0;
      let last = 0;
      let lastDraw = 0;
      const frame = (t) => {
        raf = 0;
        if (!last) last = t;
        const dt = t - last;
        last = t;
        if (!paused) progress = Math.min(1, progress + dt / DURATION);
        if (t - lastDraw > 32 || progress >= 1) { render(); lastDraw = t; }
        if (progress < 1) raf = window.requestAnimationFrame(frame);
      };
      const start = () => { last = 0; if (!raf) raf = window.requestAnimationFrame(frame); };
      render();
      start();
      if (toggle) {
        toggle.addEventListener('click', () => {
          paused = !paused;
          toggle.textContent = paused ? 'Resume' : 'Pause';
          if (!paused) start();
        });
      }
      if (replay) {
        replay.addEventListener('click', () => {
          paused = false;
          progress = 0;
          if (toggle) toggle.textContent = 'Pause';
          render();
          start();
        });
      }
    }
  }
  if (reduce && !run) drawField(1);

  /* ---------- 2. the map: highlight what each source found ---------- */

  const map = $('[data-map]');
  if (map) {
    const nodes = $$('.node', map);
    const edges = $$('.edge', map);
    const read = $('[data-read]');
    const buttons = $$('[data-source]');
    const LABEL = { sitemap: 'a sitemap or robots.txt', links: 'links and forms', scripts: 'a JavaScript bundle', maps: 'an exposed source map', prefix: 'nothing: a path prefix, not a page' };
    const IDLE = 'Made-up routes for example.com. Point at one to see what found it.';
    let current = 'all';
    if (!reduce && 'IntersectionObserver' in window) {
      map.classList.add('map--ready');
      const seen = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { map.classList.add('is-drawn'); seen.disconnect(); }
      }, { threshold: 0.35 });
      seen.observe(map);
    }

    const say = () => {
      if (current === 'all') { read.textContent = IDLE; return; }
      const n = nodes.filter((x) => x.dataset.src === current).length;
      read.textContent = `${n} ${n === 1 ? 'route' : 'routes'} found by ${LABEL[current]}.`;
    };
    const apply = (src) => {
      current = src;
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.source === src)));
      nodes.forEach((n) => {
        const match = n.dataset.src === src;
        n.classList.toggle('is-hit', src !== 'all' && match);
        n.classList.toggle('is-dim', src !== 'all' && !match && !n.classList.contains('node--root'));
      });
      edges.forEach((e) => e.classList.toggle('is-dim', src !== 'all' && e.dataset.src !== src));
      say();
    };
    buttons.forEach((b) => b.addEventListener('click', () => apply(b.dataset.source)));
    nodes.forEach((n) => {
      ['mouseenter', 'focus'].forEach((ev) => n.addEventListener(ev, () => { read.textContent = `${n.dataset.route}: found by ${LABEL[n.dataset.src]}.`; }));
      ['mouseleave', 'blur'].forEach((ev) => n.addEventListener(ev, say));
    });
  }

  /* ---------- 3. a 200 is not a page ---------- */

  const soft = $('[data-soft]');
  if (soft) {
    const modeButtons = $$('[data-mode]').filter((b) => b.tagName === 'BUTTON');
    const found = $('[data-found]');
    const set = (mode) => {
      soft.dataset.mode = mode;
      modeButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
      found.textContent = mode === 'naive' ? String($$('tbody tr', soft).length) : String($$('tbody tr[data-kind="real"]', soft).length);
    };
    modeButtons.forEach((b) => b.addEventListener('click', () => set(b.dataset.mode)));
  }

  /* ---------- 4. the hand-off: matched lines ---------- */

  const pairs = $('[data-pairs]');
  if (pairs) {
    const svg = $('[data-wires]', pairs);
    const panes = $$('.pane', pairs);
    const left = $$('[data-l]', pairs);
    const right = $$('[data-r]', pairs);
    const partner = (i) => right.findIndex((r) => Number(r.dataset.from) === i);

    const wires = () => {
      if (getComputedStyle(svg).display === 'none' || panes.length < 2) return;
      const host = pairs.getBoundingClientRect();
      const a = panes[0].getBoundingClientRect();
      const b = panes[1].getBoundingClientRect();
      const x0 = a.right - host.left;
      const w = b.left - a.right;
      svg.style.left = `${x0}px`;
      svg.style.width = `${w}px`;
      svg.setAttribute('viewBox', `0 0 ${w} ${host.height}`);
      svg.innerHTML = left.map((l, i) => {
        const p = l.getBoundingClientRect();
        const q = right[partner(i)].getBoundingClientRect();
        const y1 = p.top + p.height / 2 - host.top;
        const y2 = q.top + q.height / 2 - host.top;
        const bend = w * (0.2 + 0.2 * i);
        return `<path data-i="${i}" d="M0 ${y1.toFixed(1)} H${bend.toFixed(1)} V${y2.toFixed(1)} H${w.toFixed(1)}"/>`;
      }).join('');
    };
    const mark = (i, on) => {
      left[i].classList.toggle('is-pair', on);
      right[partner(i)].classList.toggle('is-pair', on);
      const path = svg.querySelector(`path[data-i="${i}"]`);
      if (path) path.classList.toggle('is-pair', on);
    };
    left.forEach((l, i) => {
      ['mouseenter', 'focus'].forEach((ev) => l.addEventListener(ev, () => mark(i, true)));
      ['mouseleave', 'blur'].forEach((ev) => l.addEventListener(ev, () => mark(i, false)));
    });
    right.forEach((r) => {
      const i = Number(r.dataset.from);
      ['mouseenter', 'focus'].forEach((ev) => r.addEventListener(ev, () => mark(i, true)));
      ['mouseleave', 'blur'].forEach((ev) => r.addEventListener(ev, () => mark(i, false)));
    });
    wires();
    window.addEventListener('resize', wires);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(wires);
  }
})();
