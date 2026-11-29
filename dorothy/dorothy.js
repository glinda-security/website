/* Dorothy landing page: the simulated run in the hero and the pinned stages.
   Everything here is a demonstration. The output is made up, nothing is scanned
   and no request leaves the page. */
(() => {
  'use strict';
  document.documentElement.classList.add('js');
  window.__ready = true;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. the run: lines appear in order, as a terminal prints them ---------- */

  const term = $('[data-term]');
  if (term) {
    const lines = $$('.t-line', term);
    const toggle = $('[data-term-toggle]', term);
    const replay = $('[data-term-replay]', term);
    const INTERVAL = 420;
    let shown = reduce ? lines.length : 0;
    let paused = false;
    let timer = 0;

    const render = () => lines.forEach((l, i) => { l.classList.toggle('is-on', i < shown); l.classList.toggle('is-live', i === shown - 1); });
    const stop = () => { window.clearInterval(timer); timer = 0; };
    const start = () => {
      stop();
      timer = window.setInterval(() => {
        if (paused) return;
        if (shown < lines.length) { shown += 1; render(); } else stop();
      }, INTERVAL);
    };

    if (reduce) {
      term.classList.add('is-static');
      render();
    } else {
      render();
      window.setTimeout(start, 500);
      if (toggle) {
        toggle.addEventListener('click', () => {
          paused = !paused;
          toggle.textContent = paused ? 'Resume' : 'Pause';
          if (!paused && !timer && shown < lines.length) start();
        });
      }
      if (replay) {
        replay.addEventListener('click', () => {
          paused = false;
          shown = 0;
          if (toggle) toggle.textContent = 'Pause';
          render();
          start();
        });
      }
    }
  }

  /* ---------- 2. the stages: three steps of text and one pinned panel ---------- */
  /* The step whose text reaches the middle of the screen picks the object in the panel,
     so the change happens while the visitor is reading that step, not before. */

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
    // if the scrolling was fast enough to skip a step, settle on the nearest one once it stops
    let settle = 0;
    window.addEventListener('scroll', () => {
      window.clearTimeout(settle);
      settle = window.setTimeout(() => set(nearest()), 160);
    }, { passive: true });
  }
})();
