/* =========================================================
   Presentation engine — keyboard only, no clicks needed.
   →  Space  PgDn : next step / slide      ←  PgUp : back
   Home / End : first / last   F : fullscreen   B : black   O : overview

   Authoring attributes (all driven by the current step "at"):
   data-step="n"        element appears at step n (and stays)
   data-on="1,3-5"      element has class "on" only at those steps
   data-k="0:x,y,s,o; 2:x,y,s,o"   actor position/scale/opacity per step (morph)
   data-c="1:on;2:done" class applied from that step onward (latest wins)
   class="flow" data-d="SVG path" data-on="…" data-g="$"   moving tokens on a path
   ========================================================= */
(function () {
  'use strict';
  const W = 1920, H = 1080;
  const stage = document.getElementById('stage');
  const slides = Array.from(document.querySelectorAll('.slide'));
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  let cur = -1, step = 0;

  function fit() {
    const s = Math.min(innerWidth / W, innerHeight / H);
    stage.style.setProperty('--s', s);
    /* timer sits just under the section track (stage y 66) and above the kicker (stage y ~98) */
    const tm = document.getElementById('timer');
    if (tm) {
      const x0 = (innerWidth - W * s) / 2, y0 = (innerHeight - H * s) / 2;
      tm.style.left = (x0 + 120 * s) + 'px';
      tm.style.top = (y0 + 68 * s) + 'px';
      tm.style.transform = 'scale(' + Math.min(1, s) + ')';
    }
  }
  addEventListener('resize', fit); fit();

  /* ---------- parse helpers ---------- */
  function parseList(str) {
    const set = new Set();
    str.split(',').forEach(p => {
      p = p.trim(); if (!p) return;
      if (p.includes('-')) { const [a, b] = p.split('-').map(Number); for (let i = a; i <= b; i++) set.add(i); }
      else set.add(+p);
    });
    return set;
  }
  function parseMap(str, num) {
    return str.split(';').map(x => x.trim()).filter(Boolean).map(x => {
      const i = x.indexOf(':'); const k = +x.slice(0, i), v = x.slice(i + 1).trim();
      return [k, num ? v.split(',').map(Number) : v];
    }).sort((a, b) => a[0] - b[0]);
  }
  function latest(map, n) { let v = map[0][1]; for (const [k, val] of map) if (k <= n) v = val; return v; }

  /* ---------- build flows & cache attributes ---------- */
  $$('.flow').forEach(f => {
    const d = f.dataset.d, g = f.dataset.g || '$', n = +(f.dataset.n || 4), dur = +(f.dataset.dur || 2.4);
    f.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><path d="${d}"/></svg>`;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span');
      p.className = 'pt'; p.textContent = g;
      p.style.offsetPath = `path('${d}')`;
      p.style.setProperty('--dur', dur + 's');
      p.style.animationDelay = (-i * dur / n) + 's';
      f.appendChild(p);
    }
  });
  $$('[data-on]').forEach(e => e._on = parseList(e.dataset.on));
  $$('[data-k]').forEach(e => { e._k = parseMap(e.dataset.k, true); e.classList.add('actor'); });
  $$('[data-c]').forEach(e => { e._c = parseMap(e.dataset.c, false); e._call = [...new Set(e._c.flatMap(([, v]) => v.split(' ')).filter(Boolean))]; });

  function maxStep(s) {
    if (s.dataset.steps) return +s.dataset.steps;
    return $$('[data-step]', s).reduce((m, e) => Math.max(m, +e.dataset.step), 0);
  }

  /* ---------- count-up numbers ---------- */
  function fmt(v, dec) { return v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }); }
  function runCount(el) {
    const to = +el.dataset.to, from = +(el.dataset.from || 0), dec = +(el.dataset.dec || 0);
    const pre = el.dataset.prefix || '', suf = el.dataset.suffix || '', dur = +(el.dataset.dur || 1400);
    const t0 = performance.now();
    (function tick(now) {
      const t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 3);
      el.textContent = pre + fmt(from + (to - from) * e, dec) + suf;
      if (t < 1) requestAnimationFrame(tick);
    })(t0);
  }
  function countsIn(root) {
    const list = root.classList && root.classList.contains('count') ? [root] : [];
    return list.concat($$('.count', root));
  }

  /* ---------- apply a step ---------- */
  function apply(s, n, entering) {
    s.dataset.at = n;
    $$('[data-step]', s).forEach(e => {
      const show = +e.dataset.step <= n, was = e.classList.contains('shown');
      e.classList.toggle('shown', show);
      if (show && !was) countsIn(e).forEach(runCount);
    });
    $$('[data-on]', s).forEach(e => {
      const was = e.classList.contains('on'), on = e._on.has(n);
      e.classList.toggle('on', on);
    });
    $$('[data-k]', s).forEach(e => {
      const [x, y, sc = 1, op = 1] = latest(e._k, n);
      if (entering) e.style.transition = 'none';
      e.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${sc})`;
      e.style.opacity = op;
      if (entering) { void e.offsetWidth; e.style.transition = ''; }
    });
    $$('[data-c]', s).forEach(e => {
      e.classList.remove(...e._call);
      let v = ''; for (const [k, val] of e._c) if (k <= n) v = val;
      if (v) e.classList.add(...v.split(' '));
    });
  }

  /* ---------- section track (shown on every slide) ---------- */
  const SECS = [['Opening', 'Khánh'], ['AI bubble', 'Hà'], ['OpenAI', 'Linh'], ['Stakeholders', 'Raine'],
    ['Virtue ethics', 'Hà'], ['CSR', 'Linh'], ['Verdict', 'Linh · Raine · Ngọc']];
  const track = document.getElementById('track');
  track.innerHTML = SECS.map((s, k) => `<div class="tk" data-i="${k}"><i class="tf"></i><b>${s[0]}</b><span>${s[1]}</span></div>`).join('');
  function updTrack() {
    const sec = +(slides[cur].dataset.sec || 0);
    const inSec = slides.filter(s => +(s.dataset.sec || 0) === sec), pos = inSec.indexOf(slides[cur]);
    track.querySelectorAll('.tk').forEach((el, k) => {
      el.classList.toggle('done', k < sec); el.classList.toggle('cur', k === sec);
      el.querySelector('.tf').style.width = k < sec ? '100%' : k === sec ? ((pos + 1) / inSec.length * 100) + '%' : '0%';
    });
  }

  function go(i, atEnd) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    if (i === cur) return;
    if (cur >= 0) slides[cur].classList.remove('active');
    cur = i;
    const s = slides[cur];
    step = atEnd ? maxStep(s) : 0;
    $$('[data-step]', s).forEach(e => e.classList.remove('shown'));
    apply(s, step, true);
    s.classList.add('active');
    // numbers that are not tied to a step count up on entry
    $$('.count', s).forEach(c => { if (!c.closest('[data-step]')) runCount(c); });
    document.getElementById('num').textContent = String(cur + 1).padStart(2, '0') + ' / ' + slides.length;
    document.getElementById('progress').style.width = ((cur + 1) / slides.length * 100) + '%';
    history.replaceState(null, '', '#' + (cur + 1));
    updTrack();
    document.querySelectorAll('video').forEach(v => { if (s.contains(v)) { v.muted = true; v.currentTime = 0; v.play().catch(() => {}); } else v.pause(); });
  }
  function next() {
    const s = slides[cur];
    if (step < maxStep(s)) { step++; apply(s, step); }
    else go(cur + 1);
  }
  function prev() {
    const s = slides[cur];
    if (step > 0) { step--; apply(s, step); }
    else go(cur - 1, true);
  }

  /* ---------- keyboard ---------- */
  const ov = document.getElementById('overview'), black = document.getElementById('black');
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (ov.classList.contains('on') && k !== 'o' && k !== 'O' && k !== 'Escape') return;
    if (['ArrowRight', 'ArrowDown', ' ', 'PageDown', 'Enter'].includes(k)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); prev(); }
    else if (k === 'Home') go(0);
    else if (k === 'End') go(slides.length - 1);
    else if (k === 'f' || k === 'F') {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
      else document.exitFullscreen();
    }
    else if (k === 'b' || k === 'B' || k === '.') black.classList.toggle('on');
    else if (k === 'o' || k === 'O') toggleOverview();
    else if (k === 'Escape') { ov.classList.remove('on'); black.classList.remove('on'); }
    else if (k === 't' || k === 'T') timer.toggle();
    else if (k === 'r' || k === 'R') timer.reset();
    else if (k === 'h' || k === 'H') timer.el.classList.toggle('hide');
  });

  /* ---------- presenter timer (top-left) ----------
     Counts up by default. −/+ set a countdown in whole minutes; past zero it keeps going in red as overtime. */
  const timer = (() => {
    const el = document.getElementById('timer'), out = el.querySelector('.tm-time'), play = el.querySelector('.tm-play');
    let target = 0, acc = 0, t0 = null, tick = null;           // target: countdown length in ms (0 = count up)
    const elapsed = () => acc + (t0 === null ? 0 : Date.now() - t0);
    const fmt = ms => { const s = Math.floor(Math.abs(ms) / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
    function draw() {
      const e = elapsed(), left = target - e;
      out.textContent = target ? (left < 0 ? '+' : '') + fmt(left < 0 ? left : left + 999) : fmt(e);
      el.classList.toggle('cd', target > 0);
      el.classList.toggle('warn', target > 0 && left >= 0 && left < 60000);
      el.classList.toggle('over', target > 0 && left < 0);
      el.classList.toggle('run', t0 !== null);
      play.innerHTML = t0 === null ? '&#9654;' : '&#10074;&#10074;';
    }
    const api = {
      el,
      toggle() {
        if (t0 === null) { t0 = Date.now(); tick = setInterval(draw, 250); }
        else { acc = elapsed(); t0 = null; clearInterval(tick); }
        draw();
      },
      reset() { acc = 0; if (t0 !== null) t0 = Date.now(); draw(); },
      adjust(min) { target = Math.max(0, target + min * 60000); draw(); }
    };
    const btn = (sel, fn) => el.querySelector(sel).addEventListener('click', e => { fn(); e.currentTarget.blur(); });
    btn('.tm-home', () => go(0));
    btn('.tm-play', api.toggle); btn('.tm-reset', api.reset);
    btn('.tm-dn', () => api.adjust(-1)); btn('.tm-up', () => api.adjust(1));
    if (/[?&]end(&|$)/.test(location.search)) el.classList.add('hide');   // keep it out of PDF export
    draw();
    return api;
  })();

  /* touch swipe (phones/tablets) */
  let tx = null;
  addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  addEventListener('touchend', e => {
    if (tx === null) return;
    const dx = e.changedTouches[0].clientX - tx; tx = null;
    if (Math.abs(dx) > 50) (dx < 0 ? next : prev)();
  });

  function toggleOverview() {
    if (ov.classList.toggle('on')) {
      const g = ov.querySelector('.grid');
      g.innerHTML = slides.map((s, i) =>
        `<button data-i="${i}" class="${i === cur ? 'cur' : ''}"><b>${i + 1}</b>${s.dataset.title || ''}</button>`).join('');
      g.querySelectorAll('button').forEach(b => b.onclick = () => { ov.classList.remove('on'); go(+b.dataset.i); });
    }
  }

  const h = parseInt(location.hash.slice(1), 10);
  go(isNaN(h) ? 0 : h - 1, /[?&]end(&|$)/.test(location.search));   // ?end opens a slide fully revealed (used for PDF export)
})();
