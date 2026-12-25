// Each print is set in characters sampled from the original artwork.
const connectPaint = (() => {
  const $ = (s) => document.querySelector(s);
  const names = [
    'Humanly pencil',
    'AI agents',
    'Baoyuan Xia, 1976',
    'Issey Miyake × ASICS',
    'Claude Monet, 1890',
    'Blank paper',
  ];
  const files = [
    'pencil-angled.png',
    null,
    'gallery/xia_chen_danqing_1976.jpg',
    'wardrobe/issey-miyake-asics-hyper-taping.jpg',
    'gallery/monet_wheatstacks_1890.jpg',
    null,
  ];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const make = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  const cache = {};
  async function renderSubject(n, mini) {
    let im;
    if (files[n]) {
      im = new Image();
      im.src = 'asset/' + files[n];
      await im.decode();
    } else {
      im = make(920, n === 1 ? 740 : 610);
      const g = im.getContext('2d');
      if (n === 1) {
        for (const [x, y, dir] of [
          [40, 38, 1],
          [455, 380, -1],
        ]) {
          g.save();
          g.translate(x, y);
          if (dir < 0) {
            g.translate(420, 0);
            g.scale(-1, 1);
          }
          g.fillStyle = '#131313';
          g.beginPath();
          g.roundRect(0, 0, 420, 252, 70);
          g.fill();
          g.beginPath();
          g.moveTo(235, 200);
          g.lineTo(360, 324);
          g.lineTo(344, 210);
          g.fill();
          g.fillStyle = 'white';
          for (const offset of [150, 270]) {
            g.beginPath();
            g.ellipse(offset, 114, 19, 38, 0, 0, Math.PI * 2);
            g.fill();
          }
          g.restore();
        }
      }
    }
    const cols = mini ? [78, 91, 85, 111][n] : [119, 135, 114, 157, 159, 154][n];
    const rows = Math.round((((cols * im.height) / im.width) * 12) / 19);
    const w = cols * 12,
      h = rows * 19;
    const orig = make(w, h),
      gc = orig.getContext('2d');
    gc.fillStyle = '#fff';
    gc.fillRect(0, 0, w, h);
    gc.drawImage(im, 0, 0, w, h);
    const pixels = make(cols, rows).getContext('2d');
    pixels.imageSmoothingQuality = 'high';
    pixels.drawImage(orig, 0, 0, cols, rows);
    const data = pixels.getImageData(0, 0, cols, rows).data;
    const print = make(w, h),
      g = print.getContext('2d');
    g.fillStyle = 'white';
    g.fillRect(0, 0, w, h);
    g.font = 'bold 20px "Courier New",monospace';
    g.textBaseline = 'middle';
    for (let i = 0; i < cols * rows; i++) {
      const x = i % cols,
        y = Math.floor(i / cols),
        j = i * 4;
      const lum = (data[j] * 0.28 + data[j + 1] * 0.62 + data[j + 2] * 0.1) / 255;
      let d = 1 - lum;
      if (d < 0.045) continue;
      const r = (x * 17 + y * 23 + x * y * 7) % 101;
      if (n === 3) d = Math.pow(d, 2.1);
      if (n === 2) d = Math.min(1, 1.28 * Math.pow(d, 0.83));
      let letter = ' .:-=+*0#%M@'[Math.min(11, Math.round(d * 11))];
      if (n === 0 && d > 0.48) letter = 'humanly*'[(x + 3 * y) % 8];
      if (n === 1 && d > 0.5) letter = '01+$@#X'[(x + y + r) % 7];
      if (n === 4) {
        letter = '.,·+=*#@'[Math.min(7, Math.round(1 + d * 7 + r * 0.013))];
        g.fillStyle =
          'rgb(' +
          [0, 1, 2].map((k) => Math.max(0, Math.round(data[j + k] * 1.35 - 113))).join(',') +
          ')';
      } else g.fillStyle = 'rgba(8,8,8,' + Math.min(1, 0.25 + d * 0.9) + ')';
      g.fillText(letter, x * 12, y * 19 + 10);
    }
    return { orig, print };
  }
  function get(n, mini = false) {
    const key = n + ':' + mini;
    if (!cache[key]) cache[key] = renderSubject(n, mini);
    return cache[key];
  }
  const dialog = $('#paint'),
    paper = $('#paper'),
    surface = $('.workspace'),
    cursor = $('#brush');
  const ctx = paper.getContext('2d'),
    size = $('#brush-size');
  let state,
    mode,
    active = -1,
    drag = false,
    prev = null,
    trail = [],
    undo = [],
    dirty = false;
  function fit() {
    if (!dialog.open) return;
    const scale = Math.min(surface.clientWidth / paper.width, surface.clientHeight / paper.height);
    paper.style.width = paper.width * scale + 'px';
    paper.style.height = paper.height * scale + 'px';
    cursor.hidden = true;
  }
  new ResizeObserver(fit).observe(surface);
  function selectMode(m) {
    mode = m;
    for (let b of dialog.querySelectorAll('[data-mode]'))
      b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
    $('#hint').textContent =
      mode === 'photo'
        ? 'Drag to reveal the original.'
        : mode === 'type'
          ? 'Drag to draw with type.'
          : 'Drag to erase.';
  }
  const drafts = new Map();
  function remember() {
    if (dirty && active >= 0 && state) {
      const c = make(paper.width, paper.height);
      c.getContext('2d').drawImage(paper, 0, 0);
      drafts.set(active, c);
    }
  }
  async function load(n) {
    if (n === active && state) return;
    remember();
    active = n;
    state = null;
    drag = false;
    dirty = false;
    const result = await get(n);
    if (active !== n) return;
    state = result;
    paper.width = state.print.width;
    paper.height = state.print.height;
    ctx.drawImage(drafts.get(n) || state.print, 0, 0);
    dirty = drafts.has(n);
    $('#print-name').textContent = names[n];
    for (let b of dialog.querySelectorAll('[data-source]'))
      b.setAttribute('aria-pressed', String(Number(b.dataset.source) === n));
    $('[data-mode=photo]').hidden = n === 5;
    selectMode(n === 5 ? 'type' : 'photo');
    undo = [];
    $('#undo').disabled = true;
    fit();
  }
  function open(n) {
    if (!dialog.open) dialog.showModal();
    load(n);
    fit();
  }
  function stash() {
    if (undo.length >= 8) undo.shift();
    const c = make(paper.width, paper.height);
    c.getContext('2d').drawImage(paper, 0, 0);
    undo.push(c);
    dirty = true;
    $('#undo').disabled = false;
  }
  $('#exit-art').onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    drag = false;
    cursor.hidden = true;
  });
  window.addEventListener('hashchange', () => {
    if (dialog.open) dialog.close();
  });
  for (const b of dialog.querySelectorAll('[data-source]'))
    b.onclick = () => load(Number(b.dataset.source));
  for (const b of dialog.querySelectorAll('[data-mode]')) b.onclick = () => selectMode(b.dataset.mode);
  $('#undo').onclick = () => {
    if (!state || !undo.length) return;
    ctx.drawImage(undo.pop(), 0, 0);
    $('#undo').disabled = !undo.length;
  };
  $('#reset-art').onclick = () => {
    if (!state) return;
    stash();
    ctx.drawImage(state.print, 0, 0);
  };
  $('#save-art').onclick = () => {
    if (!state) return;
    const a = document.createElement('a');
    a.download =
      'shenzhe-' + ['pencil', 'agents', 'portrait', 'asics', 'monet', 'drawing'][active] + '.png';
    a.href = paper.toDataURL();
    a.click();
  };
  const draw = (e) => {
    if (!state) return;
    const rect = paper.getBoundingClientRect(),
      box = surface.getBoundingClientRect();
    const scale = paper.width / rect.width;
    const x = (e.clientX - rect.left) * scale,
      y = (e.clientY - rect.top) * scale;
    const radius = +size.value * 12;
    cursor.style.width = cursor.style.height = (radius * 2) / scale + 'px';
    cursor.style.top = e.clientY - box.top + 'px';
    cursor.style.left = e.clientX - box.left + 'px';
    cursor.hidden = e.pointerType === 'touch';
    if (!drag) return;
    if (!prev) prev = { x, y };
    const steps = Math.max(1, Math.ceil(Math.hypot(x - prev.x, y - prev.y) / (radius * 0.42)));
    ctx.save();
    ctx.beginPath();
    for (let i = 1; i <= steps; i++) {
      const cx = prev.x + ((x - prev.x) * i) / steps,
        cy = prev.y + ((y - prev.y) * i) / steps;
      if (mode === 'type') {
        ctx.font = 'bold 20px "Courier New",monospace';
        ctx.textBaseline = 'middle';
        for (let dx = -radius; dx <= radius; dx += 12) {
          for (let dy = -radius; dy <= radius; dy += 19) {
            const a = Math.floor((cx + dx) / 12),
              b = Math.floor((cy + dy) / 19);
            const dist = Math.hypot(a * 12 + 6 - cx, b * 19 + 9 - cy);
            if (dist > radius) continue;
            const key = a + ' ' + b;
            if (trail.has(key)) continue;
            trail.add(key);
            ctx.fillStyle = 'white';
            ctx.fillRect(a * 12, b * 19, 12, 19);
            ctx.fillStyle = '#151515';
            ctx.fillText(
              ' .:+*#@'[Math.min(6, Math.round(1 + 5 * (1 - dist / radius)))],
              a * 12,
              b * 19 + 10,
            );
          }
        }
      } else {
        ctx.moveTo(cx + radius, cy);
        ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
      }
    }
    if (mode !== 'type') {
      ctx.clip();
      if (mode === 'photo') ctx.drawImage(state.orig, 0, 0);
      else {
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, paper.width, paper.height);
      }
    }
    ctx.restore();
    prev = { x, y };
  };
  paper.onpointerdown = (e) => {
    if (!state || e.button !== 0 || !e.isPrimary) return;
    paper.setPointerCapture(e.pointerId);
    stash();
    prev = null;
    trail = new Set();
    drag = true;
    draw(e);
  };
  paper.onpointermove = (e) => {
    if (e.isPrimary) draw(e);
  };
  paper.onlostpointercapture = () => {
    drag = false;
    cursor.hidden = true;
  };
  paper.onpointerleave = () => (cursor.hidden = true);
  let first = true;
  return function () {
    let cur = -1;
    const figure = $('.character');
    if (figure) {
      const art = figure.querySelector('canvas');
      let drawing, anim;
      async function preview(n) {
        if (n === cur) return;
        cur = n;
        const pair = await get(cur, true);
        if (cur !== n || !art.isConnected) return;
        drawing = pair;
        cancelAnimationFrame(anim);
        art.width = pair.print.width;
        art.height = pair.print.height;
        const context = art.getContext('2d');
        context.drawImage(drawing.print, 0, 0);
        figure.querySelector('.count').textContent = '0' + (n + 1) + ' / 04';
        figure.querySelector('.print').setAttribute('aria-label', 'Open ASCII Paint with ' + names[n]);
      }
      for (const a of document.querySelectorAll('[data-subject]')) {
        a.onpointerenter = (e) => {
          if (e.pointerType === 'mouse') preview(Number(a.dataset.subject));
        };
        a.onfocus = () => preview(Number(a.dataset.subject));
      }
      figure.querySelector('.prev-print').onclick = () => preview((cur + 3) % 4);
      figure.querySelector('.next-print').onclick = () => preview((cur + 1) % 4);
      art.onpointermove = (e) => {
        if (!drawing || e.pointerType !== 'mouse' || reduced.matches) return;
        const rect = art.getBoundingClientRect();
        const scale = Math.min(rect.width / art.width, rect.height / art.height);
        const x = (e.clientX - rect.left - rect.width / 2) / scale + art.width / 2;
        const y = (e.clientY - rect.top - rect.height / 2) / scale + art.height / 2;
        const context = art.getContext('2d');
        cancelAnimationFrame(anim);
        const start = performance.now();
        function stroke(t) {
          if (!art.isConnected) return;
          context.drawImage(drawing.print, 0, 0);
          context.save();
          context.beginPath();
          context.arc(x, y, (Math.max(0, 1 - (t - start) / 900) * 80) / scale, 0, Math.PI * 2);
          context.clip();
          context.drawImage(drawing.orig, 0, 0);
          context.restore();
          if (t - start < 900) anim = requestAnimationFrame(stroke);
        }
        anim = requestAnimationFrame(stroke);
      };
      preview(0);
    }
    for (const button of document.querySelectorAll('[data-paint]')) {
      button.onclick = () => open(Math.max(0, cur));
    }
    if (first && new URLSearchParams(location.search).has('paint')) open(0);
    first = false;
  };
})();
