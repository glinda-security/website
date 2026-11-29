/* Glinda landing page: motion, terminal, report demo and slides.
   Everything here is a demonstration. The data is made up, nothing is scanned
   and no request leaves the page. */
(() => {
  'use strict';
  document.documentElement.classList.add('js');
  window.__ready = true;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

  /* ---------- 1. titles split into words, reveals, scroll state ---------- */

  $$('.split').forEach((heading) => {
    let i = 0;
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(' ');
          const frag = document.createDocumentFragment();
          parts.forEach((p, k) => {
            if (p === '') return;
            const w = document.createElement('span');
            w.className = 'w';
            w.style.setProperty('--i', String(i++));
            w.textContent = p;
            frag.append(w);
            if (k < parts.length - 1) frag.append(' ');
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) {
          walk(n);
        }
      });
    };
    walk(heading);
  });

  $$('[data-stagger]').forEach((box) => {
    $$(':scope > [data-reveal]', box).forEach((el, i) => el.style.setProperty('--i', String(i + 1)));
  });

  const revealTargets = $$('[data-reveal], .split, .shot');
  if (reduce || !('IntersectionObserver' in window)) {
    revealTargets.forEach((el) => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });
    revealTargets.forEach((el) => io.observe(el));
  }

  /* the stack: four steps of text and one pinned panel. The step whose text reaches the
     middle of the screen picks the state of the panel, so the change happens while the
     visitor is reading that step, not before */
  const stepsRoot = $('[data-steps]');
  if (stepsRoot) {
    const steps = $$('[data-step]', stepsRoot);
    const cards = $$('[data-card]', stepsRoot);
    const bars = $$('.step__rail span', stepsRoot);
    const bodies = steps.map((s) => $('.step__body', s));
    let active = -1;
    const set = (i) => {
      if (i === active) return;
      active = i;
      steps.forEach((s, k) => s.classList.toggle('is-active', k === i));
      cards.forEach((c, k) => { c.classList.toggle('is-current', k === i); c.classList.toggle('is-past', k < i); });
      bars.forEach((b, k) => b.classList.toggle('is-on', k === i));
    };
    const distance = (k) => {
      const r = bodies[k].getBoundingClientRect();
      return Math.abs(r.top + r.height / 2 - window.innerHeight / 2);
    };
    const nearest = () => {
      let best = 0;
      bodies.forEach((_, k) => { if (distance(k) < distance(best)) best = k; });
      return best;
    };
    set(0);
    if ('IntersectionObserver' in window) {
      const near = new Set();
      const sio = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          const k = bodies.indexOf(e.target);
          if (e.isIntersecting) near.add(k); else near.delete(k);
        });
        if (near.size) set([...near].sort((p, q) => distance(p) - distance(q))[0]);
      }, { rootMargin: '-44% 0px -50% 0px' });
      bodies.forEach((b) => sio.observe(b));
    }
    // if the scrolling was fast enough to skip the band, settle on the nearest step once it stops
    let settle = 0;
    window.addEventListener('scroll', () => {
      window.clearTimeout(settle);
      settle = window.setTimeout(() => set(nearest()), 160);
    }, { passive: true });
  }

  $$('[data-decide]').forEach((box) => {
    const out = $('[data-decide-out]', box);
    const btns = $$('button', box);
    btns.forEach((b) => b.addEventListener('click', () => {
      const was = b.getAttribute('aria-pressed') === 'true';
      btns.forEach((x) => x.setAttribute('aria-pressed', 'false'));
      if (!was) b.setAttribute('aria-pressed', 'true');
      out.textContent = was ? 'Not decided yet.' : b.dataset.say;
    }));
  });

  /* ---------- 2. terminal: a simulation read from its own markup ---------- */

  $$('[data-term]').forEach((term) => {
    const out = $('[data-term-out]', term);
    const phaseEls = $$('.term__phases li', term);
    const toggle = $('[data-term-toggle]', term);
    const replay = $('[data-term-replay]', term);
    if (!out) return;

    const script = Array.from(out.children).map((s) => ({
      cls: s.className, text: s.textContent, phase: s.dataset.phase || '', cmd: s.classList.contains('t-cmd'),
    }));

    const setPhase = (name) => {
      const order = phaseEls.map((li) => li.dataset.phase);
      const at = order.indexOf(name);
      phaseEls.forEach((li, i) => {
        li.classList.toggle('is-active', name !== 'done' && i === at);
        li.classList.toggle('is-done', name === 'done' || (at > -1 && i < at));
      });
    };

    if (reduce) {
      term.classList.add('is-static');
      setPhase('done');
      return;
    }

    out.style.minHeight = out.offsetHeight + 'px';
    let run = 0;
    let paused = false;

    const wait = async (ms) => {
      let left = ms;
      while (left > 0) {
        if (paused) { await sleep(80); continue; }
        const step = Math.min(left, 40);
        await sleep(step);
        left -= step;
      }
    };

    const play = async () => {
      const id = ++run;
      out.textContent = '';
      setPhase('');
      const frames = ['-', '\\', '|', '/'];
      for (const line of script) {
        if (id !== run) return;
        setPhase(line.phase);
        const row = document.createElement('span');
        row.className = line.cls + ' t-line';
        out.append(row);
        if (line.cmd) {
          for (let i = 1; i <= line.text.length; i++) {
            row.textContent = line.text.slice(0, i);
            await wait(24);
            if (id !== run) return;
          }
          const spin = document.createElement('span');
          spin.className = 't-line t-dim';
          out.append(spin);
          for (let k = 0; k < 9; k++) {
            spin.textContent = '  working ' + frames[k % 4];
            await wait(90);
            if (id !== run) return;
          }
          spin.remove();
        } else {
          row.textContent = line.text;
          await wait(360);
        }
      }
      if (id === run) setPhase('done');
    };

    if (toggle) {
      toggle.addEventListener('click', () => {
        paused = !paused;
        toggle.textContent = paused ? 'Resume' : 'Pause';
      });
    }
    if (replay) {
      replay.addEventListener('click', () => {
        paused = false;
        if (toggle) toggle.textContent = 'Pause';
        play();
      });
    }

    if ('IntersectionObserver' in window) {
      const tio = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { tio.disconnect(); play(); }
      }, { threshold: 0.45 });
      tio.observe(term);
    }
  });

  /* ---------- 3. report demo: made-up data, real interactions ---------- */

  const SEV = ['critical', 'high', 'medium', 'low'];
  const SEV_LABEL = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' };
  const CATS = ['Secrets', 'Access', 'Configuration', 'Exposure', 'Transport'];
  const SCANS = 6;
  // t title, c category, s severity, a first scan, f scan where it was fixed, why, next
  const F = [
    { t: 'Secret key in a public script', c: 'Secrets', s: 'critical', a: 1, f: null, why: 'Anyone who opens the site can read the key and use it.', next: 'Move it to a server function, then rotate it.' },
    { t: 'Backup file exposed', c: 'Exposure', s: 'high', a: 1, f: 3, why: 'A copy of your data sits at a public address.', next: 'Remove the file and block that path.' },
    { t: 'Admin route without login', c: 'Access', s: 'high', a: 1, f: 4, why: 'Anyone who finds the address can open the admin area.', next: 'Require sign-in on every admin route.' },
    { t: 'Session cookie without Secure flag', c: 'Transport', s: 'medium', a: 1, f: null, why: 'The cookie can travel over an unencrypted connection.', next: 'Set the Secure flag on the session cookie.' },
    { t: 'Security header missing', c: 'Configuration', s: 'low', a: 1, f: null, why: 'Browsers have less help blocking some attacks.', next: 'Add the header in your server settings.' },
    { t: 'Directory listing on uploads', c: 'Exposure', s: 'medium', a: 1, f: null, why: 'Visitors can browse every uploaded file.', next: 'Turn off directory listing for that path.' },
    { t: 'Old server version shown', c: 'Configuration', s: 'low', a: 2, f: 4, why: 'It tells attackers which known flaws to try.', next: 'Hide the version in the server settings.' },
    { t: 'Weak CORS policy', c: 'Configuration', s: 'medium', a: 2, f: 5, why: 'Other sites may read data meant for yours.', next: 'Allow only your own domains.' },
    { t: 'Table open without sign-in', c: 'Access', s: 'high', a: 2, f: null, why: 'Anyone can read rows that should be private.', next: 'Turn on row-level access rules.' },
    { t: 'Debug page left on', c: 'Exposure', s: 'medium', a: 3, f: 6, why: 'It can reveal internal details to visitors.', next: 'Disable the page in production.' },
    { t: 'Cookie without HttpOnly', c: 'Transport', s: 'low', a: 4, f: 6, why: 'Scripts in the page can read the cookie.', next: 'Set the HttpOnly flag.' },
    { t: 'API key in a config file', c: 'Secrets', s: 'high', a: 5, f: null, why: 'The file is served to every visitor.', next: 'Remove it from public files, then rotate the key.' },
    { t: 'Open redirect on login', c: 'Access', s: 'medium', a: 6, f: null, why: 'Links on your domain can send people elsewhere.', next: 'Accept only paths on your own site.' },
  ];
  const statusOf = (x) => (x.f !== null ? 'fixed' : (x.a === SCANS ? 'new' : 'open'));
  const STATUS_LABEL = { open: 'Open', fixed: 'Not seen again', new: 'New' };
  const openAt = (n) => F.filter((x) => x.a <= n && (x.f === null || x.f > n));
  const newAt = (n) => F.filter((x) => x.a === n);
  const fixedAt = (n) => F.filter((x) => x.f === n);
  const history = Array.from({ length: SCANS }, (_, i) => ({
    scan: i + 1, open: openAt(i + 1).length, new: newAt(i + 1).length, fixed: fixedAt(i + 1).length,
  }));
  const openNow = openAt(SCANS);
  const fixedAll = F.filter((x) => x.f !== null);
  const sevOrder = (x) => SEV.indexOf(x.s);

  $$('[data-dash]').forEach((dash) => {
    const tabs = $$('[role="tab"]', dash);
    const panels = $$('[role="tabpanel"]', dash);

    /* tabs with arrow keys */
    const select = (tab, focus) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      panels.forEach((p) => {
        const on = p.id === tab.getAttribute('aria-controls');
        if (on && p.hidden) {
          p.hidden = false;
          if (!reduce) {
            p.classList.add('is-entering');
            p.addEventListener('animationend', () => p.classList.remove('is-entering'), { once: true });
          }
        } else if (!on) {
          p.hidden = true;
        }
      });
      if (focus) tab.focus();
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab, false));
      tab.addEventListener('keydown', (e) => {
        const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (move) { e.preventDefault(); select(tabs[(i + move + tabs.length) % tabs.length], true); }
        if (e.key === 'Home') { e.preventDefault(); select(tabs[0], true); }
        if (e.key === 'End') { e.preventDefault(); select(tabs[tabs.length - 1], true); }
      });
    });
    panels.forEach((p) => { if (p.id !== $('[aria-selected="true"]', dash).getAttribute('aria-controls')) p.hidden = true; });

    /* ----- overview ----- */
    const overview = $('[data-panel="overview"]', dash);
    if (overview) {
      const statsEl = $('[data-stats]', overview);
      const chartEl = $('[data-chart]', overview);
      const chartTitle = $('[data-chart-title]', overview);
      const splitEl = $('[data-split]', overview);
      const newEl = $('[data-new]', overview);
      const groupBtns = $$('[data-group]', overview);

      statsEl.innerHTML = [
        [openNow.length, 'Open findings'],
        [fixedAll.length, 'Not seen again since scan 1'],
        [newAt(SCANS).length, `New in scan ${SCANS}`],
        [SCANS, 'Scans compared'],
      ].map(([n, l]) => `<li><span class="stat__n">${n}</span><span class="stat__l">${l}</span></li>`).join('');

      const renderChart = (group) => {
        if (group === 'severity') {
          chartTitle.textContent = 'Open findings by severity';
          const counts = Object.fromEntries(SEV.map((k) => [k, openNow.filter((x) => x.s === k).length]));
          const total = openNow.length;
          const r = 78;
          const circ = 2 * Math.PI * r;
          let offset = 0;
          let k = 0;
          const segs = SEV.filter((s) => counts[s] > 0).map((s) => {
            const len = (counts[s] / total) * circ;
            const html = `<circle class="seg sev--${s}" style="--k:${k++}" r="${r}" cx="110" cy="110" fill="none" stroke-width="26" stroke-dasharray="${(len - 3).toFixed(2)} ${(circ - len + 3).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" tabindex="0" role="img" aria-label="${SEV_LABEL[s]}: ${counts[s]}"><title>${SEV_LABEL[s]}: ${counts[s]}</title></circle>`;
            offset += len;
            return html;
          }).join('');
          chartEl.innerHTML = `<div class="chart-wrap">
            <svg class="donut" viewBox="0 0 220 220" role="group" aria-label="Open findings by severity"><g transform="rotate(-90 110 110)">${segs}</g><text class="donut__n" x="110" y="118">${total}</text><text class="donut__l" x="110" y="140">open</text></svg>
            <ul class="legend">${SEV.map((s) => `<li><span class="sevtag sev--${s}"><span class="sevbar"></span>${SEV_LABEL[s]}</span><span class="num">${counts[s]}</span></li>`).join('')}</ul>
          </div>`;
        } else {
          chartTitle.textContent = 'Findings by category';
          const rows = CATS.map((c) => ({ c, open: openNow.filter((x) => x.c === c).length, fixed: fixedAll.filter((x) => x.c === c).length }));
          const max = Math.max(...rows.map((r) => r.open + r.fixed));
          chartEl.innerHTML = `<div class="chart-wrap chart-wrap--bars"><ul class="bars">${rows.map((r, i) => `<li><span>${r.c}</span><span class="bars__track" role="img" aria-label="${r.c}: ${r.open} open, ${r.fixed} fixed">${r.open ? `<span class="bars__seg bars__open" style="--k:${i};width:${(r.open / max) * 100}%"></span>` : ''}${r.fixed ? `<span class="bars__seg bars__fixed" style="--k:${i};width:${(r.fixed / max) * 100}%"></span>` : ''}</span><span class="bars__n">${r.open} open, ${r.fixed} fixed</span></li>`).join('')}</ul></div>`;
        }
      };
      renderChart('severity');
      groupBtns.forEach((b) => b.addEventListener('click', () => {
        groupBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        renderChart(b.dataset.group);
      }));

      const total = F.length;
      splitEl.innerHTML = `<div class="stack-bar" role="img" aria-label="${fixedAll.length} not seen again, ${openNow.length} still open"><span class="bars__seg bars__fixed" style="width:${(fixedAll.length / total) * 100}%"></span><span class="bars__seg bars__open" style="width:${(openNow.length / total) * 100}%"></span></div>
        <ul class="legend"><li><span>Not seen again</span><span class="num">${fixedAll.length}</span></li><li><span>Unresolved</span><span class="num">${openNow.length}</span></li></ul>`;

      const fresh = [...newAt(SCANS), ...newAt(SCANS - 1)].filter((x) => x.f === null);
      newEl.innerHTML = fresh.map((x) => `<li><span class="sevtag sev--${x.s}"><span class="sevbar"></span>${SEV_LABEL[x.s]}</span><span>${x.t}</span><span class="muted">Scan ${x.a}</span></li>`).join('');
    }

    /* ----- findings ----- */
    const findings = $('[data-panel="findings"]', dash);
    if (findings) {
      const body = $('[data-rows]', findings);
      const count = $('[data-count]', findings);
      const sevBtns = $$('[data-sev]', findings);
      const statusSel = $('[data-status]', findings);
      const more = $('[data-more]', findings);
      let sev = 'all';
      let status = 'all';
      let showAll = false;
      const LIMIT = 7;

      const render = () => {
        const list = F.map((x, i) => ({ ...x, i, st: statusOf(x) }))
          .filter((x) => (sev === 'all' || x.s === sev) && (status === 'all' || x.st === status))
          .sort((p, q) => sevOrder(p) - sevOrder(q) || (p.st === 'fixed') - (q.st === 'fixed') || p.t.localeCompare(q.t));
        const visible = showAll ? list : list.slice(0, LIMIT);
        body.innerHTML = visible.map((x) => `<tr class="is-row"><th scope="row"><button class="row-btn" type="button" aria-expanded="false" aria-controls="d-${x.i}">${x.t}</button></th><td data-label="">${x.c}</td><td><span class="sevtag sev--${x.s}"><span class="sevbar"></span>${SEV_LABEL[x.s]}</span></td><td>${STATUS_LABEL[x.st]}</td></tr><tr class="row-detail" id="d-${x.i}" hidden><td colspan="4"><p><b>Why it matters.</b> ${x.why}</p><p><b>Next step.</b> ${x.next}</p></td></tr>`).join('');
        count.textContent = `Showing ${visible.length} of ${list.length}`;
        if (more) {
          more.hidden = list.length <= LIMIT;
          more.textContent = showAll ? 'Show fewer' : `Show all ${list.length}`;
        }
        if (!list.length) body.innerHTML = '<tr><td colspan="4" class="muted">No findings match these filters.</td></tr>';
      };
      body.addEventListener('click', (e) => {
        const btn = e.target.closest('.row-btn');
        if (!btn) return;
        const detail = document.getElementById(btn.getAttribute('aria-controls'));
        const open = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', String(!open));
        detail.hidden = open;
      });
      sevBtns.forEach((b) => b.addEventListener('click', () => {
        sev = b.dataset.sev;
        sevBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        render();
      }));
      statusSel.addEventListener('change', () => { status = statusSel.value; render(); });
      if (more) more.addEventListener('click', () => { showAll = !showAll; render(); });
      render();
    }

    /* ----- history ----- */
    const hist = $('[data-panel="history"]', dash);
    if (hist) {
      const chart = $('[data-line]', hist);
      const readout = $('[data-readout]', hist);
      const seriesBtns = $$('[data-series]', hist);
      const table = $('[data-hist-table]', hist);
      const W = 640; const H = 240; const L = 52; const R = 20; const T = 20; const B = 32;
      const x = (i) => L + (i * (W - L - R)) / (SCANS - 1);

      const say = (i) => {
        const h = history[i];
        readout.textContent = `Scan ${h.scan}: ${h.open} open, ${h.new} new, ${h.fixed} not seen again.`;
      };
      const draw = (key) => {
        const vals = history.map((h) => h[key]);
        const max = Math.max(2, Math.ceil(Math.max(...vals) / 2) * 2);
        const y = (v) => T + (H - T - B) * (1 - v / max);
        const ticks = [0, max / 2, max];
        const path = vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
        chart.innerHTML = `<svg class="line-chart" viewBox="0 0 ${W} ${H}" role="group" aria-label="Scan history, ${key} findings per scan">
          ${ticks.map((t) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join('')}
          ${history.map((h, i) => `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">Scan ${h.scan}</text>`).join('')}
          <g class="${reduce ? '' : 'draw'}"><path class="line line--${key}" d="${path}"/>
          ${vals.map((v, i) => `<circle class="pt pt--${key}" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="5" tabindex="0" role="img" aria-label="Scan ${history[i].scan}: ${v} ${key}" data-i="${i}"><title>Scan ${history[i].scan}: ${v} ${key}</title></circle>`).join('')}</g></svg>`;
        chart.querySelectorAll('.pt').forEach((pt) => {
          const i = Number(pt.dataset.i);
          ['mouseenter', 'focus', 'click'].forEach((ev) => pt.addEventListener(ev, () => say(i)));
        });
      };
      table.innerHTML = `<table class="table"><thead><tr><th>Scan</th><th>Open</th><th>New</th><th>Not seen again</th></tr></thead><tbody>${history.map((h) => `<tr><th scope="row">Scan ${h.scan}</th><td class="num">${h.open}</td><td class="num">${h.new}</td><td class="num">${h.fixed}</td></tr>`).join('')}</tbody></table>`;
      seriesBtns.forEach((b) => b.addEventListener('click', () => {
        seriesBtns.forEach((s) => s.setAttribute('aria-pressed', String(s === b)));
        draw(b.dataset.series);
      }));
      draw('open');
      say(SCANS - 1);
    }
  });

  /* ---------- 4. slides ---------- */

  $$('[data-deck]').forEach((deck) => {
    const rail = $('.deck__rail', deck);
    const slides = $$('.slide', rail);
    const dots = $$('[data-dot]', deck);
    const prev = $('[data-prev]', deck);
    const next = $('[data-next]', deck);

    const scansEl = $('[data-scans]', deck);
    if (scansEl) {
      scansEl.innerHTML = history.slice(-3).map((h) => `<div class="scan" role="group" aria-label="Scan ${h.scan}: ${h.open} open, ${h.new} new, ${h.fixed} not seen again" title="${h.open} open, ${h.new} new, ${h.fixed} not seen again"><div class="scan__bar"><span style="height:${(h.open / 10) * 100}%"></span></div><span class="scan__n">${h.open}</span><span class="scan__meta">Scan ${h.scan}</span></div>`).join('');
    }

    let active = 0;
    const setActive = (i) => {
      active = i;
      slides.forEach((s, k) => s.classList.toggle('is-active', k === i));
      dots.forEach((d, k) => d.setAttribute('aria-current', k === i ? 'true' : 'false'));
      if (prev) prev.disabled = i === 0;
      if (next) next.disabled = i === slides.length - 1;
    };
    const go = (i) => {
      const target = slides[Math.max(0, Math.min(slides.length - 1, i))];
      const pad = parseFloat(getComputedStyle(rail).paddingLeft) || 0;
      rail.scrollTo({ left: target.offsetLeft - pad, behavior: reduce ? 'auto' : 'smooth' });
    };
    if (prev) prev.addEventListener('click', () => go(active - 1));
    if (next) next.addEventListener('click', () => go(active + 1));
    dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
    rail.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(active + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(active - 1); }
    });
    if ('IntersectionObserver' in window) {
      const sio = new IntersectionObserver((entries) => {
        entries.forEach((e) => { if (e.isIntersecting) setActive(slides.indexOf(e.target)); });
      }, { root: rail, threshold: 0.6 });
      slides.forEach((s) => sio.observe(s));
    }
    setActive(0);

    $$('[data-ba]', deck).forEach((btn) => btn.addEventListener('click', () => {
      const slide = btn.closest('.slide');
      slide.dataset.state = btn.dataset.ba;
      $$('[data-ba]', slide).forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    }));
  });
})();
