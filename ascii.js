// Each print is set in characters sampled from the original artwork.
const connectPaint = (() => {
  const $ = (s) => document.querySelector(s);
  const names = [
    'Humanly logo and wordmark',
    'AI agents',
    'Baoyuan Xia, 1976',
    'OUR LEGACY Link Belt',
    'Claude Monet, 1890',
    'Blank paper',
  ];
  const files = [
    'humanly-wordmark.svg',
    null,
    'gallery/xia_chen_danqing_1976.jpg',
    'wardrobe/our-legacy-link-belt.jpg',
    'gallery/monet_wheatstacks_1890.jpg',
    null,
  ];
  const make = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  const cache = {};
  const penWidth = 78 * 12;
  function renderAgents() {
    const pointer = [
      'x',
      'xx',
      'xxx',
      'xxxx',
      'xxxxx',
      'xxxxxx',
      'xxxxxxx',
      'xxxxxxxx',
      'xxxxxxxxx',
      'xxxxx',
      'xx xxx',
      'x  xxx',
      '    xxx',
      '     xx',
    ];
    const inks = [
      '#ff3607', '#101010', '#0645fc', '#9543ff', '#009e55',
      '#02b4cf', '#ffac00', '#bbce05', '#ff4f9d',
    ];
    const cell = 12;
    const cursors = [];
    const print = make(138 * cell, 80 * cell);
    const orig = make(print.width, print.height);
    const type = print.getContext('2d');
    const solid = orig.getContext('2d');
    for (const ctx of [type, solid]) {
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, print.width, print.height);
    }
    type.font = 'bold 22px "Courier New", monospace';
    type.textBaseline = 'middle';
    type.textAlign = 'center';
    type.lineWidth = 1.4;
    // Use the same character grid for the print and the solid pixels under Reveal.
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 6; col++) {
        const ink = inks[(col + 4 * row) % inks.length];
        type.fillStyle = type.strokeStyle = solid.fillStyle = ink;
        const left = (7 + col * 23) * cell;
        const top = (3 + row * 20) * cell;
        // Pivot on the shaft, three characters across and seven down from the tip.
        cursors.push({ x: left + 3 * cell, y: top + 7 * cell });
        pointer.forEach((line, y) => {
          for (let x = 0; x < line.length; x++) {
            if (line[x] === ' ') continue;
            const px = left + x * cell;
            const py = top + y * cell;
            solid.fillRect(px, py, cell, cell);
            type.strokeText(line[x], px + cell / 2, py + cell / 2);
            type.fillText(line[x], px + cell / 2, py + cell / 2);
          }
        });
      }
    }
    return { orig, print, lineHeight: cell, cursors };
  }
  function followPointer(canvas, { print, cursors, lineHeight: cell }, restore) {
    const ctx = canvas.getContext('2d');
    const motion = matchMedia('(prefers-reduced-motion: no-preference)');
    const angles = cursors.map(() => 0);
    const restingAngle = Math.atan2(-7, -3);
    let mouse = null;
    let frame = 0;
    let lastTime = 0;

    function draw(time) {
      frame = 0;
      const elapsed = lastTime ? time - lastTime : 16;
      const ease = 1 - Math.exp(-elapsed / 42);
      lastTime = time;
      // The canvas uses object-fit: contain. Account for the margins on either side.
      const box = canvas.getBoundingClientRect();
      const scale = Math.min(box.width / print.width, box.height / print.height);
      const mx = mouse && (mouse.clientX - box.left - box.width / 2) / scale + print.width / 2;
      const my = mouse && (mouse.clientY - box.top - box.height / 2) / scale + print.height / 2;
      let moving = false;
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      cursors.forEach(({ x, y }, i) => {
        const target = mouse ? Math.atan2(my - y, mx - x) - restingAngle : 0;
        const delta = target - angles[i];
        // Take the short way around, including when crossing the negative X axis.
        const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
        if (Math.abs(turn) > 0.004) {
          moving = true;
          angles[i] += turn * ease;
        } else angles[i] = target;
        ctx.save();
        ctx.scale(canvas.width / print.width, canvas.height / print.height);
        ctx.translate(x, y);
        ctx.rotate(angles[i]);
        // Rotate a crop of the cached print without touching the editor's original.
        const w = 10 * cell, h = 15 * cell;
        const dx = -3.5 * cell, dy = -h / 2;
        ctx.drawImage(print, x + dx, y + dy, w, h, dx, dy, w, h);
        ctx.restore();
      });
      if (moving) frame = requestAnimationFrame(draw);
      else {
        lastTime = 0;
        if (!mouse) restore();
      }
    }
    function aim(event) {
      if (!motion.matches || event.pointerType !== 'mouse') return;
      mouse = event.type === 'pointermove' || event.type === 'pointerenter' ? event : null;
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      mouse = null;
      angles.fill(0);
      restore();
    }
    canvas.onpointerenter = canvas.onpointermove = aim;
    canvas.onpointerleave = canvas.onpointercancel = aim;
    motion.addEventListener('change', reset);
    return () => {
      cancelAnimationFrame(frame);
      canvas.onpointerenter = canvas.onpointermove = null;
      canvas.onpointerleave = canvas.onpointercancel = null;
      motion.removeEventListener('change', reset);
    };
  }
  async function renderSubject(n, mini) {
    if (n === 1) return renderAgents();
    let im;
    if (files[n]) {
      im = new Image();
      im.src = 'asset/' + files[n];
      await im.decode();
      if (n === 3) {
        // Exclude the white margins of the portrait-format wardrobe photo.
        const belt = make(424, 306);
        belt.getContext('2d').drawImage(im, -44, -208);
        im = belt;
      }
    } else {
      im = make(920, 610);
    }
    const cols = mini ? [288, null, 85, 144][n] : [288, null, 114, 192, 159, 154][n];
    const lineHeight = n === 0 ? 16 : 19;
    const rows = n === 0 ? 64 : Math.round((cols * im.height * 12) / (im.width * lineHeight));
    const w = cols * 12,
      h = rows * lineHeight;
    const orig = make(w, h),
      gc = orig.getContext('2d');
    gc.fillStyle = '#fff';
    gc.fillRect(0, 0, w, h);
    if (n === 0) {
      // Keep the original 78-column pencil. Sample the letters separately from the brand SVG.
      const pencil = new Image();
      pencil.src = 'asset/pencil-angled.png';
      await pencil.decode();
      gc.drawImage(pencil, 0, 0, penWidth, h);
      const left = penWidth + 4 * 12;
      const textHeight = ((w - left) * 235) / 725;
      gc.drawImage(im, 225, 0, 725, 235, left, (h - textHeight) / 2, w - left, textHeight);
    } else {
      gc.drawImage(im, 0, 0, w, h);
    }
    const print = typeset(orig, n, lineHeight);
    return mini ? { print } : { orig, print, lineHeight };
  }
  function typeset(orig, n, lineHeight) {
    const { width: w, height: h } = orig;
    const cols = w / 12, rows = h / lineHeight;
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
      // Keep the fine pencil outline visible when the wordmark is scaled down.
      if (n === 0) d = Math.min(1, d * 1.35);
      // Invert the ivory belt's narrow tonal range, leaving the white background blank.
      if (n === 3) d = Math.max(0, Math.min(1, (lum - 0.64) * 3.4));
      if (n === 2) d = Math.min(1, 1.28 * Math.pow(d, 0.83));
      let letter = ' .:-=+*0#%M@'[Math.min(11, Math.round(d * 11))];
      if (n === 0 && d > 0.48) letter = 'humanly*'[(x + 3 * y) % 8];
      if (n === 4) {
        letter = '.,·+=*#@'[Math.min(7, Math.round(1 + d * 7 + r * 0.013))];
        g.fillStyle =
          'rgb(' +
          [0, 1, 2].map((k) => Math.max(0, Math.round(data[j + k] * 1.35 - 113))).join(',') +
          ')';
      } else g.fillStyle = 'rgba(8,8,8,' + Math.min(1, 0.25 + d * 0.9) + ')';
      const baseline = y * lineHeight + Math.ceil(lineHeight / 2);
      if (n === 0 && d > 0.42) {
        g.strokeStyle = g.fillStyle;
        g.lineWidth = 1.1;
        g.strokeText(letter, x * 12, baseline);
      }
      g.fillText(letter, x * 12, baseline);
    }
    return print;
  }
  // Downsample dense prints before they reach a small phone screen.
  function fitPrint(canvas, print, width, sourceWidth = print.width) {
    canvas.width = width;
    canvas.height = Math.round((width * print.height) / sourceWidth);
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(print, 0, 0, sourceWidth, print.height, 0, 0, width, canvas.height);
  }
  async function pencilCycle({ print, lineHeight }) {
    const eyes = new Image();
    eyes.src = 'asset/pencil-eyes-light.webp';
    await eyes.decode();
    const track = document.createElement('span');
    track.className = 'pencil-cycle';
    track.setAttribute('aria-hidden', 'true');
    const outline = make(0, 0);
    const filled = make(0, 0);

    // Align the square mark to the original pencil. The two eye cutouts
    // are animated separately so closing them reveals the same printed ink.
    const source = make(penWidth, print.height);
    const ink = source.getContext('2d');
    ink.fillStyle = 'white';
    ink.fillRect(0, 0, penWidth, print.height);
    ink.translate((penWidth - print.height) / 2, 0);
    ink.scale(print.height / eyes.width, print.height / eyes.height);
    ink.fillStyle = '#28221d';
    ink.fillRect(59, 41, 30, 17);
    ink.drawImage(eyes, 0, 0);
    const inkPrint = typeset(source, 0, lineHeight);
    const face = document.createElement('span');
    face.className = 'pencil-eyes';
    face.append(filled);
    track.append(outline, face);
    return {
      track,
      resize(width) {
        const w = Math.round(width * penWidth / print.width);
        if (w === outline.width) return;
        fitPrint(outline, print, w, penWidth);
        fitPrint(filled, inkPrint, w);
      },
    };
  }
  function get(n, mini = false) {
    if (n === 0 || n === 1) mini = false;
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
      'shenzhe-' + ['humanly', 'agents', 'portrait', 'link-belt', 'monet', 'drawing'][active] + '.png';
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
    const rowHeight = state.lineHeight;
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
          for (let dy = -radius; dy <= radius; dy += rowHeight) {
            const a = Math.floor((cx + dx) / 12),
              b = Math.floor((cy + dy) / rowHeight);
            const dist = Math.hypot(a * 12 + 6 - cx, b * rowHeight + rowHeight / 2 - cy);
            if (dist > radius) continue;
            const key = a + ' ' + b;
            if (trail.has(key)) continue;
            trail.add(key);
            ctx.fillStyle = 'white';
            ctx.fillRect(a * 12, b * rowHeight, 12, rowHeight);
            ctx.fillStyle = '#151515';
            ctx.fillText(
              ' .:+*#@'[Math.min(6, Math.round(1 + 5 * (1 - dist / radius)))],
              a * 12,
              b * rowHeight + Math.ceil(rowHeight / 2),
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
    let observer;
    let stopFollowing;
    if (figure) {
      const art = figure.querySelector('canvas');
      const button = figure.querySelector('.print');
      let currentPrint;
      let pencil;
      function displayPrint() {
        if (!currentPrint || !art.clientWidth) return;
        const target = Math.round(art.clientWidth * window.devicePixelRatio * 2);
        const width = cur === 2 ? currentPrint.width : Math.min(currentPrint.width, target);
        fitPrint(art, currentPrint, width);
        pencil?.resize(width);
      }
      observer = new ResizeObserver(displayPrint);
      observer.observe(button);
      async function preview(n) {
        if (n === cur) return;
        stopFollowing?.();
        stopFollowing = null;
        pencil?.track.remove();
        pencil = null;
        cur = n;
        const subject = await get(n, true);
        if (cur !== n || !art.isConnected) return;
        currentPrint = subject.print;
        button.dataset.paint = n;
        displayPrint();
        if (subject.cursors) stopFollowing = followPointer(art, subject, displayPrint);
        button.setAttribute('aria-label', 'Open ASCII Paint with ' + names[n]);
        if (n === 0) {
          // The static print remains usable if the second pencil cannot load.
          subject.cycle ??= pencilCycle(subject).catch(() => null);
          const cycle = await subject.cycle;
          if (cycle && cur === n && art.isConnected) {
            pencil = cycle;
            pencil.resize(art.width);
            button.append(pencil.track);
          }
        }
      }
      for (const a of document.querySelectorAll('[data-subject]')) {
        a.onpointerenter = (e) => {
          if (e.pointerType === 'mouse') preview(Number(a.dataset.subject));
        };
        a.onfocus = () => preview(Number(a.dataset.subject));
      }
      preview(Number(button.dataset.paint));
    }
    for (const button of document.querySelectorAll('[data-paint]')) {
      button.onclick = () => open(Math.max(0, cur));
    }
    if (first && new URLSearchParams(location.search).has('paint')) open(0);
    first = false;
    return () => {
      stopFollowing?.();
      observer?.disconnect();
    };
  };
})();
