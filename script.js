/* =========================================================
   The AI Bubble & OpenAI — presentation engine
   Vanilla JS, no dependencies. Works on GitHub Pages.
   ========================================================= */
(function () {
  'use strict';

  const W = 1280, H = 720, TAU = Math.PI * 2;
  const stage = document.getElementById('stage');
  const slides = Array.from(document.querySelectorAll('.slide'));
  const N = slides.length;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cur = -1, step = 0, scale = 1;

  const SECTIONS = [
    ['intro', 'Intro'], ['bubble', 'The Bubble'], ['openai', 'OpenAI'],
    ['stake', 'Stakeholders'], ['ethics', 'Ethics'], ['verdict', 'Verdict']
  ];

  /* ---------- helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const pad = n => String(n).padStart(2, '0');
  const ease = t => 1 - Math.pow(1 - t, 3);
  const rand = (a, b) => a + Math.random() * (b - a);
  const svgNS = 'http://www.w3.org/2000/svg', xlinkNS = 'http://www.w3.org/1999/xlink';
  function icon(id, cls = 'ic') { return `<svg class="${cls}"><use href="#${id}"/></svg>`; }

  /* ---------- scale stage to window ---------- */
  function fit() {
    scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    stage.style.setProperty('--s', scale);
    sizeCanvas(bubbleCv, bctx);
    sizeCanvas(fxCv, fctx);
  }
  function sizeCanvas(cv, ctx) {
    const k = Math.min(2.5, scale * (window.devicePixelRatio || 1));
    cv.width = Math.round(W * k); cv.height = Math.round(H * k);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(k, 0, 0, k, 0, 0);
  }

  /* ---------- nav tabs ---------- */
  const tabs = document.getElementById('tabs');
  SECTIONS.forEach(([id, label]) => {
    const t = document.createElement('div');
    t.className = 'tab'; t.dataset.sec = id; t.textContent = label;
    t.addEventListener('click', e => {
      e.stopPropagation();
      const i = slides.findIndex(s => s.dataset.section === id && s.dataset.chrome !== 'none');
      if (i >= 0) go(i);
    });
    tabs.appendChild(t);
  });

  /* ---------- steps ---------- */
  function maxStep(s) {
    return $$('[data-step]', s).reduce((m, el) => Math.max(m, +el.dataset.step), 0);
  }
  function applySteps(s, n, forward) {
    $$('[data-step]', s).forEach(el => {
      const k = +el.dataset.step, show = k <= n, was = el.classList.contains('shown');
      el.classList.toggle('shown', show);
      if (show && !was) {
        $$('.count', el).forEach(c => runCount(c));
        if (forward && el.dataset.fn && fns[el.dataset.fn]) fns[el.dataset.fn](el);
      }
      if (!show && was && el.dataset.fn && undo[el.dataset.fn]) undo[el.dataset.fn](el);
    });
  }

  /* ---------- navigation ---------- */
  function go(i, atEnd) {
    i = Math.max(0, Math.min(N - 1, i));
    const prev = slides[cur];
    if (i === cur) return;
    if (prev) {
      prev.classList.remove('active');
      prev.classList.toggle('before', i > cur);
      const p = prev;
      setTimeout(() => { if (!p.classList.contains('active')) p.classList.remove('play'); }, 700);
      closeModal();
    }
    cur = i;
    const s = slides[i];
    s.classList.remove('before');
    s.classList.remove('play'); void s.offsetWidth; s.classList.add('play');
    s.classList.add('active');
    // reset slide-specific state
    if (resetFns[i]) resetFns[i](s);
    step = atEnd ? maxStep(s) : 0;
    $$('[data-step]', s).forEach(el => el.classList.remove('shown'));
    applySteps(s, step, !!atEnd);
    // chrome
    const dark = s.classList.contains('dark');
    stage.classList.toggle('dark', dark);
    stage.classList.toggle('no-chrome', s.dataset.chrome === 'none');
    stage.classList.toggle('no-foot', i === 0 || s.classList.contains('s-thanks'));
    $$('.tab').forEach(t => t.classList.toggle('on', t.dataset.sec === s.dataset.section));
    document.getElementById('num').textContent = pad(i + 1) + ' / ' + pad(N);
    document.getElementById('progress').style.width = (N > 1 ? (i / (N - 1)) * 100 : 100) + '%';
    if (history.replaceState) history.replaceState(null, '', '#' + (i + 1));
    // entry effects
    $$('.count', s).forEach(c => { if (!c.closest('[data-step]')) runCount(c); });
    $$('.scramble', s).forEach(scramble);
    bubbles.retarget(s);
  }
  function next() {
    const s = slides[cur];
    if (step < maxStep(s)) { step++; applySteps(s, step, true); }
    else go(cur + 1);
  }
  function prev() {
    const s = slides[cur];
    if (step > 0) { step--; applySteps(s, step, false); }
    else go(cur - 1, true);
  }

  /* ---------- counters ---------- */
  function fmt(v, dec) {
    return v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }
  function runCount(el) {
    const to = parseFloat(el.dataset.to), from = parseFloat(el.dataset.from || 0);
    const dec = +(el.dataset.dec || 0), pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    const dur = +(el.dataset.dur || 1400), delay = +(el.dataset.delay || 0);
    const final = pre + fmt(to, dec) + suf;
    if (reduce) { el.textContent = final; return; }
    el.textContent = pre + fmt(from, dec) + suf;
    const token = (el._tok = (el._tok || 0) + 1);
    setTimeout(() => {
      const t0 = performance.now();
      (function tick(now) {
        if (el._tok !== token) return;
        const t = Math.min(1, (now - t0) / dur);
        el.textContent = pre + fmt(from + (to - from) * ease(t), dec) + suf;
        if (t < 1) requestAnimationFrame(tick); else el.textContent = final;
      })(t0);
    }, delay);
  }

  /* ---------- scramble text (AI-style decode) ---------- */
  function scramble(el) {
    const text = el.dataset.text || el.textContent;
    if (reduce) { el.textContent = text; return; }
    const glyphs = '█▓▒░<>/\\=+*#01$%&';
    const token = (el._tok = (el._tok || 0) + 1);
    const t0 = performance.now(), dur = 1300, start = 500;
    (function tick(now) {
      if (el._tok !== token) return;
      const t = Math.max(0, (now - t0 - start) / dur);
      let out = '';
      for (let i = 0; i < text.length; i++) {
        const reveal = t * text.length * 1.15 - i;
        if (text[i] === ' ' || reveal >= 1) out += text[i];
        else if (reveal > -6) out += glyphs[(Math.random() * glyphs.length) | 0];
        else out += ' ';
      }
      el.textContent = out;
      if (t < 1.05) requestAnimationFrame(tick); else el.textContent = text;
    })(t0);
  }

  /* =========================================================
     BUBBLES (background) + FX (pops)
     ========================================================= */
  const bubbleCv = document.getElementById('bubbles'), bctx = bubbleCv.getContext('2d');
  const fxCv = document.getElementById('fx'), fctx = fxCv.getContext('2d');
  const bubbles = {
    list: [], target: 18, dark: true, alpha: 1, maxR: 54,
    spawn(atBottom) {
      const r = Math.random() < 0.18 ? rand(24, this.maxR) : rand(7, 22);
      this.list.push({
        x: rand(20, W - 20), y: atBottom ? H + r + rand(0, 200) : rand(0, H),
        r, vy: rand(0.18, 0.55) * (1.2 - r / 80), ph: rand(0, TAU), amp: rand(4, 16),
        hue: rand(170, 230), a: 0, x0: 0
      });
      const b = this.list[this.list.length - 1]; b.x0 = b.x;
    },
    retarget(s) {
      this.dark = s.classList.contains('dark');
      const hero = s.classList.contains('s-title') || s.classList.contains('s-thanks');
      this.target = hero ? 32 : s.querySelector('.refs') ? 4 : this.dark ? 15 : 11;
      this.alpha = hero ? 1 : 0.6;
      this.maxR = hero ? 54 : 30;
    }
  };
  for (let i = 0; i < 22; i++) bubbles.spawn(false);

  function drawBubble(ctx, b, dark) {
    const { x, y, r } = b, a = b.a * bubbles.alpha, h = b.hue;
    const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
    if (dark) {
      g.addColorStop(0, `hsla(${h},90%,80%,${0.02 * a})`);
      g.addColorStop(0.72, `hsla(${h + 30},90%,70%,${0.07 * a})`);
      g.addColorStop(0.92, `hsla(${h + 70},95%,72%,${0.3 * a})`);
      g.addColorStop(1, `hsla(${h + 110},95%,78%,${0.55 * a})`);
    } else {
      g.addColorStop(0, `hsla(${h},80%,60%,${0.015 * a})`);
      g.addColorStop(0.72, `hsla(${h + 20},80%,58%,${0.05 * a})`);
      g.addColorStop(0.92, `hsla(${h + 50},85%,55%,${0.17 * a})`);
      g.addColorStop(1, `hsla(${h + 90},85%,50%,${0.3 * a})`);
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = dark ? `rgba(255,255,255,${0.55 * a})` : `rgba(255,255,255,${0.95 * a})`;
    ctx.beginPath(); ctx.ellipse(x - r * 0.38, y - r * 0.42, r * 0.22, r * 0.1, -0.7, 0, TAU); ctx.fill();
  }

  const parts = [], rings = [];
  let muted = false, actx = null;
  function popSound(big) {
    if (muted) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.type = 'sine';
      o.frequency.setValueAtTime(big ? 420 : rand(700, 1000), t);
      o.frequency.exponentialRampToValueAtTime(big ? 60 : 140, t + (big ? 0.25 : 0.09));
      g.gain.setValueAtTime(big ? 0.18 : 0.07, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (big ? 0.3 : 0.11));
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.32);
    } catch (e) { /* audio not available */ }
  }
  function burst(x, y, r, n, big) {
    for (let i = 0; i < n; i++) {
      const ang = rand(0, TAU), sp = rand(1.2, big ? 7 : 3.6);
      parts.push({ x: x + Math.cos(ang) * r * 0.8, y: y + Math.sin(ang) * r * 0.8, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 0.6,
        life: 0, max: rand(28, big ? 70 : 46), s: rand(1.4, big ? 4.2 : 2.8), hue: rand(160, 300) });
    }
    rings.push({ x, y, r: r * 0.9, life: 0, max: big ? 40 : 24, grow: big ? 7 : 2.4 });
    popSound(big);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(3, (now - last) / 16.67); last = now;
    // background bubbles
    bctx.clearRect(0, 0, W, H);
    const L = bubbles.list;
    while (L.length < bubbles.target) bubbles.spawn(true);
    for (let i = L.length - 1; i >= 0; i--) {
      const b = L[i];
      b.y -= b.vy * dt; b.ph += 0.012 * dt;
      b.x = b.x0 + Math.sin(b.ph) * b.amp;
      b.a = Math.min(1, b.a + 0.02 * dt);
      if (b.y < -b.r - 10) { L.splice(i, 1); continue; }
      drawBubble(bctx, b, bubbles.dark);
    }
    if (L.length > bubbles.target + 6) L.splice(0, 1);
    // fx
    fctx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.08 * dt; p.vx *= 0.985; p.life += dt;
      const k = 1 - p.life / p.max;
      if (k <= 0) { parts.splice(i, 1); continue; }
      fctx.fillStyle = `hsla(${p.hue},95%,75%,${k})`;
      fctx.beginPath(); fctx.arc(p.x, p.y, p.s * k + 0.4, 0, TAU); fctx.fill();
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]; r.life += dt; r.r += r.grow * dt;
      const k = 1 - r.life / r.max;
      if (k <= 0) { rings.splice(i, 1); continue; }
      fctx.strokeStyle = `rgba(160,230,255,${0.7 * k})`; fctx.lineWidth = 2 * k + 0.5;
      fctx.beginPath(); fctx.arc(r.x, r.y, r.r, 0, TAU); fctx.stroke();
    }
    requestAnimationFrame(frame);
  }

  function toStage(e) {
    const r = stage.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  }
  const INTERACTIVE = 'button, a, .tab, .node, .flip, .act, .modal, .sphere, .deal, .refs, .btn, #qaBubble';
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest(INTERACTIVE)) return;
    const p = toStage(e), L = bubbles.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const b = L[i];
      if ((p.x - b.x) ** 2 + (p.y - b.y) ** 2 <= (b.r + 6) ** 2) {
        burst(b.x, b.y, b.r, Math.round(10 + b.r / 2), false);
        L.splice(i, 1);
        return;
      }
    }
  });

  /* =========================================================
     SLIDE BUILDERS
     ========================================================= */

  // --- title: neural net inside the hero bubble ---
  (function heroNet() {
    const svg = document.getElementById('heroNet');
    if (!svg) return;
    let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const pts = [];
    for (let i = 0; i < 26; i++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * 46;
      pts.push([50 + Math.cos(a) * d, 50 + Math.sin(a) * d]);
    }
    let html = '';
    pts.forEach((p, i) => pts.forEach((q, j) => {
      if (j > i && Math.hypot(p[0] - q[0], p[1] - q[1]) < 22) html += `<line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}"/>`;
    }));
    pts.forEach((p, i) => html += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${(0.8 + (i % 3) * 0.4).toFixed(1)}" class="${i % 4 === 0 ? 'pulse' : ''}" style="animation-delay:${(i % 7) * 0.3}s"/>`);
    svg.innerHTML = html;
    const sp = document.getElementById('heroSphere');
    sp.addEventListener('click', () => {
      sp.classList.remove('jelly'); void sp.offsetWidth; sp.classList.add('jelly');
      for (let k = 0; k < 4; k++) {
        bubbles.list.push({ x: 967 + rand(-120, 120), y: 333 + rand(-40, 120), r: rand(8, 18), vy: rand(0.8, 1.6), ph: rand(0, TAU), amp: rand(4, 10), hue: rand(170, 230), a: 0.2, x0: 967 + rand(-120, 120) });
      }
      popSound(false);
    });
  })();

  // --- circular deals network ---
  const DEALS = [
    { id: 'nv', name: 'Nvidia', ang: -90, badge: 'up to $100B',
      text: 'Plans to invest <b>up to $100B</b>, paid in stages as OpenAI installs each gigawatt of Nvidia systems.' },
    { id: 'amd', name: 'AMD', ang: -18, badge: '160M shares',
      text: 'Gave OpenAI the right to buy up to <b>160M AMD shares (~10%)</b>; OpenAI agreed to buy AMD chips.' },
    { id: 'or', name: 'Oracle', ang: 54, badge: '$300B+ contracts',
      text: '<b>&gt;$300B</b> of its $553B signed future contracts come from OpenAI; the cost of insuring its debt is rising.' },
    { id: 'am', name: 'Amazon', ang: 126, badge: '$50B',
      text: 'Invested <b>$50B</b>; OpenAI uses Amazon\'s chips.' },
    { id: 'ms', name: 'Microsoft', ang: 198, badge: '≈24% stake',
      text: 'Owns <b>≈24%</b> of OpenAI and earned <b>$10.0B</b> of revenue from it in the quarter to 30 Sep 2026.' }
  ];
  (function buildNetwork() {
    const wrap = document.getElementById('netWrap'), list = document.getElementById('dealList');
    if (!wrap) return;
    const C = { x: 330, y: 228 }, RX = 245, RY = 168;
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 660 480');
    wrap.prepend(svg);
    const core = document.createElement('div');
    core.className = 'node core'; core.style.left = C.x + 'px'; core.style.top = C.y + 'px';
    core.innerHTML = '<div class="disc">OpenAI</div>';
    wrap.appendChild(core);
    DEALS.forEach((d, k) => {
      const a = d.ang * Math.PI / 180, P = { x: C.x + Math.cos(a) * RX, y: C.y + Math.sin(a) * RY };
      const mx = (P.x + C.x) / 2, my = (P.y + C.y) / 2, dx = C.x - P.x, dy = C.y - P.y, len = Math.hypot(dx, dy);
      const nx = -dy / len, ny = dx / len, off = 34;
      const pin = `M${P.x.toFixed(1)} ${P.y.toFixed(1)} Q${(mx + nx * off).toFixed(1)} ${(my + ny * off).toFixed(1)} ${C.x} ${C.y}`;
      const pout = `M${C.x} ${C.y} Q${(mx - nx * off).toFixed(1)} ${(my - ny * off).toFixed(1)} ${P.x.toFixed(1)} ${P.y.toFixed(1)}`;
      [['in', pin], ['out', pout]].forEach(([kind, dpath]) => {
        const p = document.createElementNS(svgNS, 'path');
        p.setAttribute('d', dpath); p.setAttribute('id', `lk-${d.id}-${kind}`);
        p.setAttribute('class', `lk ${kind} lk-${d.id}`);
        svg.appendChild(p);
        for (let j = 0; j < 3; j++) {
          const c = document.createElementNS(svgNS, 'circle');
          c.setAttribute('r', kind === 'in' ? 4.2 : 3.4);
          c.setAttribute('class', kind === 'in' ? 'dot-in' : 'dot-out');
          const am = document.createElementNS(svgNS, 'animateMotion');
          am.setAttribute('dur', kind === 'in' ? '2.8s' : '3.4s');
          am.setAttribute('repeatCount', 'indefinite');
          am.setAttribute('begin', `${-(j * (kind === 'in' ? 0.93 : 1.13) + k * 0.37).toFixed(2)}s`);
          const mp = document.createElementNS(svgNS, 'mpath');
          mp.setAttribute('href', `#lk-${d.id}-${kind}`);
          mp.setAttributeNS(xlinkNS, 'xlink:href', `#lk-${d.id}-${kind}`);
          am.appendChild(mp); c.appendChild(am); svg.appendChild(c);
        }
      });
      // badge on inflow curve
      const qx = mx + nx * off, qy = my + ny * off, t = 0.4;
      const bx = (1 - t) * (1 - t) * P.x + 2 * (1 - t) * t * qx + t * t * C.x;
      const by = (1 - t) * (1 - t) * P.y + 2 * (1 - t) * t * qy + t * t * C.y;
      const badge = document.createElement('div');
      badge.className = 'nbadge'; badge.textContent = d.badge;
      badge.style.left = bx + 'px'; badge.style.top = by + 'px';
      wrap.appendChild(badge);
      const node = document.createElement('div');
      node.className = 'node'; node.dataset.id = d.id;
      node.style.left = P.x + 'px'; node.style.top = P.y + 'px';
      node.innerHTML = `<div class="disc">${d.name}</div>`;
      wrap.appendChild(node);
      const row = document.createElement('div');
      row.className = 'deal'; row.dataset.id = d.id;
      row.innerHTML = `<b>${d.name}</b><span>${d.text}</span>`;
      list.appendChild(row);
      const hl = () => {
        const on = !node.classList.contains('on');
        $$('.node.on, .deal.on', wrap.parentNode.parentNode).forEach(n => n.classList.remove('on'));
        $$('.lk', svg).forEach(l => l.classList.remove('hl'));
        if (on) { node.classList.add('on'); row.classList.add('on'); $$('.lk-' + d.id, svg).forEach(l => l.classList.add('hl')); }
      };
      node.addEventListener('click', hl); row.addEventListener('click', hl);
    });
  })();

  // --- stakeholder flip cards ---
  const SH = [
    { n: 'OpenAI & its leadership', s: 'Decides the deals', i: 'i-chip', lv: 0,
      w: 'Market lead, access to compute, a high valuation and control over the timing of the IPO.',
      p: 'Decides which deals to sign; controls trade secrets and what is disclosed.',
      h: 'Heavy losses, lost trust and legal or political scrutiny if commitments cannot be met.' },
    { n: 'Partners & suppliers', s: 'Nvidia, AMD, Oracle, Microsoft, Amazon, neoclouds', i: 'i-handshake', lv: 0,
      w: 'A healthy customer that keeps buying chips and cloud capacity.',
      p: 'Supply scarce chips and capacity; several also hold equity in OpenAI.',
      h: 'Heavy dependence on one customer; indebted neoclouds are the most likely to fail.' },
    { n: 'Investors & lenders', s: 'Banks, pension funds, retail buyers', i: 'i-bank', lv: 0,
      w: 'Accurate information and long-term returns.',
      p: 'Decide where capital goes; disclosure and fiduciary protections once a firm is listed.',
      h: 'Valuation losses; large US banks have close to $1T of related exposure.' },
    { n: 'Employees', s: 'At OpenAI, suppliers and firms adopting AI', i: 'i-brief', lv: 1,
      w: 'Job security, fair conditions and career growth.',
      p: 'Skills and output — but little say over financing decisions.',
      h: 'Job losses if the boom reverses; burnout. Executives say 76% of staff welcome AI; only 31% of individual contributors agree.' },
    { n: 'Consumers & households', s: 'Users, savers, electricity customers', i: 'i-home', lv: 1,
      w: 'Useful, affordable AI with privacy and fair treatment.',
      p: 'Choice between platforms; their demand and votes shape regulation.',
      h: 'Higher power bills from data centres (disputed), lower savings in a correction, privacy and misinformation risks.' },
    { n: 'Governments & taxpayers', s: 'Regulators and the public purse', i: 'i-gov', lv: 1,
      w: 'Growth, tax revenue, national competitiveness and financial stability.',
      p: 'Regulate, set disclosure rules and decide whether to rescue firms.',
      h: 'Pressure to bail out firms with public money; lower tax revenue in a recession.' }
  ];
  (function buildStake() {
    const g = document.getElementById('shGrid');
    if (!g) return;
    const head = (cls, txt, ic) => `<div class="rowh ${cls}">${icon(ic)}${txt}</div>`;
    let html = head('dec', 'Make the financial decisions', 'i-target');
    SH.forEach((c, k) => {
      if (k === 3) html += head('liv', 'Live with the results — little or no say', 'i-alert');
      html += `<div class="flip${c.lv ? ' lv' : ''}"><div class="flip-in">
        <div class="face front"><div class="hd"><div class="av">${icon(c.i)}</div><h4>${c.n}<small>${c.s}</small></h4></div>
          <div class="w"><b>Wants:</b> ${c.w}</div><div class="w hm"><b>At risk:</b> ${c.h}</div><span class="hint">flip for power ↻</span></div>
        <div class="face back"><div class="bn">${c.n}</div><div class="row"><b>Power &amp; rights</b><br>${c.p}</div><div class="row h"><b>Potential harms</b><br>${c.h}</div></div>
      </div></div>`;
    });
    g.innerHTML = html;
    $$('.flip', g).forEach(f => f.addEventListener('click', () => f.classList.toggle('flipped')));
    const btn = document.getElementById('flipAll');
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const fl = $$('.flip', g), any = fl.some(f => !f.classList.contains('flipped'));
      fl.forEach((f, k) => setTimeout(() => f.classList.toggle('flipped', any), k * 90));
      btn.textContent = any ? 'Show front' : 'Flip all cards';
    });
  })();

  // --- six actions ---
  const ACTS = [
    { t: 'Publish key financial figures before any IPO', s: 'Audited annual and quarterly results, total commitments and cash runway.',
      what: 'Audited annual and quarterly results, total commitments and cash runway; an S-1 is already drafted (OpenAI, 2026).',
      why: 'Kant: investors can give informed consent. Utilitarian: markets price the risk early, so a sudden repricing is less likely.',
      prot: ['Investors', 'Lenders', 'The public'], f: 'High', fl: 3, fd: 'High: an S-1 is already drafted.',
      imp: 'More trust; the valuation faces market scrutiny.', lim: 'The S-1\'s content is not public yet.' },
    { t: 'Disclose circular deals in plain terms', s: 'Terms, amounts and conditions of the Nvidia, AMD, Oracle, Microsoft and Amazon deals.',
      what: 'Terms, amounts and conditions of the Nvidia, AMD, Oracle, Microsoft and Amazon deals, and how much revenue comes from investors.',
      why: 'Universal law: a market where every firm hid these terms would lose trust. It also shows how much demand is independent.',
      prot: ['Investors', 'Partners\' shareholders', 'Regulators'], f: 'Medium', fl: 2, fd: 'Medium: partners must agree to release terms.',
      imp: 'Fewer misreadings of growth; partners\' share prices may fall.', lim: 'Some terms are commercially sensitive.' },
    { t: 'Choose the IPO date by readiness, not a valuation target', s: 'List when disclosure and controls are ready — even below the reported $1T target.',
      what: 'List when disclosure and controls are ready, even below the reported $1 trillion target (Business Standard, 2026).',
      why: 'Kant: public buyers are not used merely as a means to lock in a price insiders want.',
      prot: ['Retail investors', 'Pension funds'], f: 'Medium', fl: 2, fd: 'Medium: depends on investors and advisers.',
      imp: 'Lower risk of a high listing followed by a sharp fall.', lim: 'Based on a report that cites unnamed sources.' },
    { t: 'Stress-test commitments; tie new ones to contracted revenue', s: 'A published downside scenario; new compute deals only against contracted revenue.',
      what: 'A published downside scenario; new compute deals only against contracted revenue; open renegotiation where needed.',
      why: 'Kant: make only promises it can keep. Utilitarian: limits the losses passed to partners.',
      prot: ['Partners', 'Lenders', 'Employees'], f: 'High', fl: 3, fd: 'High: can be done inside the company.',
      imp: 'More stability if revenue or markets disappoint.', lim: 'Estimates of total commitments range from $1.0 trillion (The Decoder, 2025) to $1.4 trillion (Bort, 2025).' },
    { t: 'Independent risk committee + conflict register', s: 'Independent directors approve related deals; a public register of executives\' stakes.',
      what: 'Independent directors approve related deals; a public register of executives\' stakes; review of public claims about AI against SEC standards (SEC, 2024).',
      why: 'Removes the mixed roles that blur whose interest is served, and restores accountability.',
      prot: ['Investors', 'Regulators', 'The public'], f: 'High', fl: 3, fd: 'High: common practice at listed companies.',
      imp: 'More accountability; higher compliance cost.', lim: 'Depends on how independent the board is in practice.' },
    { t: 'Written no-bailout pledge', s: 'A public commitment, repeated in financing documents, not to seek government guarantees for its debt.',
      what: 'A public commitment, repeated in financing documents, not to seek government guarantees for its debt.',
      why: 'Stops risk drifting to taxpayers who never consented, and reduces moral hazard (Farhi & Tirole, 2012).',
      prot: ['Taxpayers', 'Governments'], f: 'High to announce*', fl: 3, fd: 'High to announce; credibility depends on government.',
      imp: 'Less moral hazard.', lim: 'Governments may still rescue firms in a crisis.' }
  ];
  const modal = document.getElementById('actModal');
  function closeModal() { if (modal) modal.classList.remove('open'); }
  (function buildActs() {
    const g = document.getElementById('acts');
    if (!g) return;
    g.innerHTML = ACTS.map((a, k) => `<div class="act rise" style="--d:${150 + k * 120}" data-k="${k}">
      <div class="top"><div class="no">${k + 1}</div><h4>${a.t}</h4></div>
      <p>${a.s}</p>
      <div class="prot">${a.prot.map(p => `<span>${p}</span>`).join('')}</div>
      <div class="feas">Feasibility <span class="m${a.fl === 2 ? ' med' : ''}">${[1, 2, 3].map(n => `<i class="${n <= a.fl ? 'on' : ''}"></i>`).join('')}</span> ${a.f}<span class="more">details ↗</span></div>
    </div>`).join('');
    $$('.act', g).forEach(el => el.addEventListener('click', () => {
      const a = ACTS[+el.dataset.k];
      $('h3', modal).textContent = (+el.dataset.k + 1) + '. ' + a.t;
      $('.grid', modal).innerHTML =
        `<div><b>What it means</b>${a.what}</div><div><b>Ethical justification</b>${a.why}</div>
         <div><b>Stakeholders protected</b>${a.prot.join(', ')}</div><div><b>Feasibility</b>${a.fd}</div>
         <div><b>Likely impact</b>${a.imp}</div><div><b>Limit or open point</b>${a.lim}</div>`;
      modal.classList.add('open');
    }));
    modal.addEventListener('click', e => { if (e.target === modal || e.target.classList.contains('x')) closeModal(); });
  })();

  /* ---------- step functions ---------- */
  const fns = {
    typeMaxim(el) {
      const m = $('#maxim', el); if (!m) return;
      const text = m.dataset.text;
      if (reduce) { m.textContent = text; return; }
      const token = (m._tok = (m._tok || 0) + 1);
      let i = 0;
      m.innerHTML = '<span class="cur"></span>';
      (function tick() {
        if (m._tok !== token) return;
        i = Math.min(text.length, i + 2);
        m.innerHTML = text.slice(0, i) + '<span class="cur"></span>';
        if (i < text.length) setTimeout(tick, 22); else setTimeout(() => { if (m._tok === token) m.textContent = text; }, 900);
      })();
    },
    popQA(el) {
      const s = el.closest('.slide');
      if (el.classList.contains('popped')) return;
      el.classList.add('popped');
      burst(640, 374, 170, 90, true);
      setTimeout(() => burst(640, 374, 90, 40, true), 120);
      for (let k = 0; k < 16; k++) bubbles.list.push({ x: 640 + rand(-200, 200), y: 374 + rand(-60, 160), r: rand(6, 22), vy: rand(0.9, 2.2), ph: rand(0, TAU), amp: rand(6, 18), hue: rand(150, 300), a: 0.4, x0: 640 + rand(-260, 260) });
      setTimeout(() => s.classList.add('done'), 220);
    }
  };
  const undo = {
    typeMaxim(el) { const m = $('#maxim', el); if (m) { m._tok = (m._tok || 0) + 1; m.textContent = m.dataset.text; } },
    popQA(el) { el.classList.remove('popped'); el.closest('.slide').classList.remove('done'); }
  };
  const resetFns = {};
  slides.forEach((s, i) => {
    if (s.classList.contains('s-thanks')) resetFns[i] = sl => { const q = $('#qaBubble', sl); q.classList.remove('popped'); sl.classList.remove('done'); };
  });
  const qa = document.getElementById('qaBubble');
  if (qa) qa.addEventListener('click', e => {
    e.stopPropagation();
    if (!qa.classList.contains('popped')) { step = Math.max(step, 1); qa.classList.add('shown'); fns.popQA(qa); }
  });

  /* =========================================================
     OVERLAYS & INPUT
     ========================================================= */
  const body = document.body;
  function toggleFs() {
    if (!document.fullscreenElement) (document.documentElement.requestFullscreen || function () {}).call(document.documentElement);
    else document.exitFullscreen && document.exitFullscreen();
  }
  function openOverview() {
    const grid = $('#overview .grid');
    grid.innerHTML = '';
    slides.forEach((s, i) => {
      const item = document.createElement('div');
      item.className = 'ov-item' + (i === cur ? ' cur' : '');
      const wrap = document.createElement('div'); wrap.className = 'wrap';
      const c = s.cloneNode(true);
      c.classList.add('ov-slide', 'active', 'play', s.classList.contains('dark') ? 'dark-bg' : 'light-bg');
      c.classList.remove('before');
      c.removeAttribute('id'); $$('[id]', c).forEach(n => n.removeAttribute('id'));
      $$('.modal', c).forEach(n => n.remove());
      wrap.appendChild(c); item.appendChild(wrap);
      const n = document.createElement('span'); n.className = 'n'; n.textContent = pad(i + 1) + ' · ' + (s.dataset.title || '');
      item.appendChild(n);
      item.addEventListener('click', () => { body.classList.remove('ov'); go(i); });
      grid.appendChild(item);
    });
    body.classList.add('ov');
    requestAnimationFrame(() => $$('.ov-item', grid).forEach(it => { $('.wrap', it).style.transform = `scale(${it.clientWidth / W})`; }));
  }
  let timerOn = false, t0 = 0, tInt = null;
  function toggleTimer() {
    body.classList.toggle('timer-on');
    if (!timerOn) {
      timerOn = true; t0 = Date.now();
      tInt = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); document.getElementById('timer').textContent = pad(Math.floor(s / 60)) + ':' + pad(s % 60); }, 500);
    }
  }

  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'Escape') { body.classList.remove('ov', 'help', 'black'); closeModal(); return; }
    if (body.classList.contains('ov')) { if (k.toLowerCase() === 'o') body.classList.remove('ov'); return; }
    if (body.classList.contains('help') && k !== '?' && k.toLowerCase() !== 'h') { body.classList.remove('help'); }
    switch (k) {
      case 'ArrowRight': case 'ArrowDown': case 'PageDown': case ' ': case 'Enter':
        e.preventDefault(); if (modal && modal.classList.contains('open')) { closeModal(); break; } next(); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp': case 'Backspace':
        e.preventDefault(); prev(); break;
      case 'Home': go(0); break;
      case 'End': go(N - 1); break;
      case 'f': case 'F': toggleFs(); break;
      case 'o': case 'O': openOverview(); break;
      case 'b': case 'B': case '.': body.classList.toggle('black'); break;
      case 'l': case 'L': body.classList.toggle('laser-on'); break;
      case 't': case 'T': toggleTimer(); break;
      case 'm': case 'M': muted = !muted; break;
      case '?': case 'h': case 'H': body.classList.toggle('help'); break;
    }
  });
  document.getElementById('bPrev').addEventListener('click', prev);
  document.getElementById('bNext').addEventListener('click', next);
  document.getElementById('bOv').addEventListener('click', openOverview);
  document.getElementById('bFs').addEventListener('click', toggleFs);
  document.getElementById('bHelp').addEventListener('click', () => body.classList.toggle('help'));
  document.getElementById('help').addEventListener('click', () => body.classList.remove('help'));
  document.getElementById('black').addEventListener('click', () => body.classList.remove('black'));

  const laser = document.getElementById('laser');
  let hideT = null;
  document.addEventListener('mousemove', e => {
    laser.style.left = e.clientX + 'px'; laser.style.top = e.clientY + 'px';
    body.classList.add('mouse'); clearTimeout(hideT);
    hideT = setTimeout(() => body.classList.remove('mouse'), 2500);
  });
  // touch swipe
  let tx = null, ty = null;
  stage.addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (tx === null) return;
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) (dx < 0 ? next : prev)();
    tx = null;
  });
  window.addEventListener('resize', fit);
  window.addEventListener('hashchange', () => { const n = parseInt(location.hash.replace(/\D/g, ''), 10); if (n && n - 1 !== cur) go(n - 1); });

  /* ---------- start ---------- */
  fit();
  const startAt = parseInt((location.hash || '').replace(/\D/g, ''), 10);
  go(startAt ? startAt - 1 : 0);
  requestAnimationFrame(frame);
  // debug/export helper: ?all reveals every step (useful for screenshots)
  if (/[?&]all\b/.test(location.search)) {
    window.__showAll = () => { const s = slides[cur]; step = maxStep(s); applySteps(s, step, true); };
  }
  window.__deck = { go, next, prev, get cur() { return cur; }, N };
})();
