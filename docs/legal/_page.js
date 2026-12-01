(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* hero mask release — two frames so the browser has painted the pre-state */
  requestAnimationFrame(function () {
    requestAnimationFrame(function () { root.classList.add('loaded'); });
  });
  setTimeout(function () { root.classList.add('loaded'); }, 700);

  /* ---------- word-split section headings ---------- */
  try {
    doc.querySelectorAll('h2').forEach(function (h) {
      var words = (h.textContent || '').trim().split(/\s+/);
      if (words.length < 2) return;
      h.textContent = '';
      words.forEach(function (w, i) {
        var s = doc.createElement('span');
        s.className = 'hw';
        s.textContent = w;
        s.style.transitionDelay = (i * 34) + 'ms';
        h.appendChild(s);
        if (i < words.length - 1) h.appendChild(doc.createTextNode(' '));
      });
    });
  } catch (e) {
    root.classList.remove('js');
  }

  /* ---------- reveal sweep ---------- */
  var items = [].slice.call(doc.querySelectorAll('.rv,[data-chap]'));
  var pending = items.slice();
  var counted = [];

  function countUp(el) {
    if (el.dataset.done) return;
    el.dataset.done = '1';
    var target = parseInt(el.dataset.count, 10);
    if (isNaN(target)) return;
    var suf = el.dataset.suf || '';
    var t0 = Date.now(), dur = 1100;
    if (reduce) { el.textContent = fmt(target) + suf; return; }
    (function tick() {
      var p = Math.min(1, (Date.now() - t0) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(Math.round(target * e)) + suf;
      if (p < 1) requestAnimationFrame(tick);
      else el.textContent = fmt(target) + suf;
    })();
    setTimeout(function () { el.textContent = fmt(target) + suf; }, dur + 200);
  }
  function fmt(n) {
    var s = String(n), out = '', c = 0;
    for (var i = s.length - 1; i >= 0; i--) {
      out = s[i] + out; c++;
      if (c % 3 === 0 && i > 0) out = '.' + out;
    }
    return out;
  }

  var queued = false;
  function sweep() {
    queued = false;
    var vh = window.innerHeight;
    for (var i = pending.length - 1; i >= 0; i--) {
      var el = pending[i];
      var r = el.getBoundingClientRect();
      if (r.top < vh * 0.92) {
        el.classList.add('vis');
        if (el.classList.contains('kcell')) countUp(el.querySelector('.kv') || el);
        pending.splice(i, 1);
      }
    }
  }
  function onScroll() {
    if (!queued) { queued = true; requestAnimationFrame(function () { sweep(); chrome(); }); }
  }
  sweep();

  /* ---------- chrome: progress, label, back-to-top ---------- */
  var bar = doc.getElementById('bar');
  var cur = doc.getElementById('cur');
  var up = doc.getElementById('up');
  var chaps = [].slice.call(doc.querySelectorAll('[data-chap]'));

  function chrome() {
    var y = window.scrollY || doc.documentElement.scrollTop;
    var max = doc.documentElement.scrollHeight - window.innerHeight;
    if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
    if (cur && chaps.length) {
      var label = chaps[0].dataset.label;
      for (var i = 0; i < chaps.length; i++) {
        if (chaps[i].getBoundingClientRect().top <= 96) label = chaps[i].dataset.label;
      }
      if (cur.textContent !== label) cur.textContent = label;
    }
    if (up) up.classList.toggle('on', y > window.innerHeight * 0.9);
  }
  chrome();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { sweep(); chrome(); });
  if (up) up.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  });

  /* backstop: only what already sits above one viewport — never the whole page */
  setTimeout(function () {
    var vh = window.innerHeight;
    items.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < vh * 1.1) {
        el.classList.add('vis');
        if (el.classList.contains('kcell')) countUp(el.querySelector('.kv') || el);
      }
    });
    pending = pending.filter(function (el) {
      return !(el.getBoundingClientRect().top < vh * 1.1);
    });
  }, 2600);

  /* ---------- pointer burst ---------- */
  var cv = doc.getElementById('burst');
  if (cv && !reduce && cv.getContext) {
    var ctx = cv.getContext('2d'), parts = [], running = false, dpr = 1;
    var COLS = ['#5eead4', '#8b9dff', '#c084fc', '#fb7185', '#ffffff'];
    function size() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.floor(innerWidth * dpr);
      cv.height = Math.floor(innerHeight * dpr);
      cv.style.width = innerWidth + 'px';
      cv.style.height = innerHeight + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    size();
    addEventListener('resize', size);

    function burst(x, y, n) {
      n = n || 26;
      for (var i = 0; i < n; i++) {
        var a = Math.random() * Math.PI * 2, sp = 1.1 + Math.random() * 3.4;
        parts.push({
          x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.5,
          l: 1, r: 1.6 + Math.random() * 2.2,
          c: COLS[(Math.random() * COLS.length) | 0]
        });
      }
      if (!running) { running = true; requestAnimationFrame(loop); }
      paint();
    }
    function loop() {
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        p.x += p.vx; p.y += p.vy; p.vy += 0.075; p.vx *= 0.985; p.vy *= 0.985;
        p.l *= 0.975;
        if (p.l < 0.04) parts.splice(i, 1);
      }
      paint();
      if (parts.length) requestAnimationFrame(loop);
      else { running = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
    }
    function paint() {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        ctx.globalAlpha = p.l;
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    addEventListener('pointerdown', function (e) {
      var t = e.target;
      if (t && t.closest && t.closest('a,button,input,textarea,select')) return;
      burst(e.clientX, e.clientY, 26);
    }, { passive: true });

    window.__burst = burst;
    window.__burstPixels = function () {
      if (!cv.getContext) return -1;
      var d = ctx.getImageData(0, 0, cv.width, cv.height).data, n = 0;
      for (var i = 3; i < d.length; i += 4) if (d[i] > 8) n++;
      return n;
    };
    window.__burstState = function () { return parts.length; };
  } else {
    window.__burstPixels = function () { return -1; };
  }

  /* ---------- pull-quote detonation ---------- */
  var fig = doc.querySelector('.pull');
  var btn = doc.getElementById('boom');
  if (fig && btn) {
    var chars = [].slice.call(fig.querySelectorAll('.ch'));
    chars.forEach(function (c, i) {
      var m = i % 34;
      c.style.setProperty('--dx', ((m - 17) * 5.6).toFixed(1));
      c.style.setProperty('--dy', (-26 - (m * 3.2)).toFixed(1));
      c.style.setProperty('--rz', (((m % 7) - 3) * 11).toFixed(0));
      c.style.transitionDelay = (m * 5) + 'ms';
    });
    btn.addEventListener('click', function () {
      if (reduce) return;
      fig.classList.add('boom');
      setTimeout(function () {
        fig.classList.remove('boom');
        chars.forEach(function (c) { c.style.transitionDelay = '0ms'; });
      }, 1250);
    });
  }
})();
