// Each print is set in characters sampled from the original artwork.
const connectPrint = (() => {
  const $ = (s) => document.querySelector(s);
  const names = [
    'Humanly logo and wordmark',
    'AI agents',
    'Baoyuan Xia, 1976',
    'OUR LEGACY Link Belt',
  ];
  const files = [
    'humanly-wordmark.svg',
    null,
    'gallery/xia_chen_danqing_1976.jpg',
    'wardrobe/our-legacy-link-belt.jpg',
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
    const type = print.getContext('2d');
    type.fillStyle = 'white';
    type.fillRect(0, 0, print.width, print.height);
    type.font = 'bold 22px "Courier New", monospace';
    type.textBaseline = 'middle';
    type.textAlign = 'center';
    type.lineWidth = 1.4;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 6; col++) {
        const ink = inks[(col + 4 * row) % inks.length];
        type.fillStyle = type.strokeStyle = ink;
        const left = (7 + col * 23) * cell;
        const top = (3 + row * 20) * cell;
        // Pivot on the shaft, three characters across and seven down from the tip.
        cursors.push({ x: left + 3 * cell, y: top + 7 * cell });
        pointer.forEach((line, y) => {
          for (let x = 0; x < line.length; x++) {
            if (line[x] === ' ') continue;
            const px = left + x * cell;
            const py = top + y * cell;
            type.strokeText(line[x], px + cell / 2, py + cell / 2);
            type.fillText(line[x], px + cell / 2, py + cell / 2);
          }
        });
      }
    }
    return { print, lineHeight: cell, cursors };
  }
  function followPointer(canvas, { print, cursors, lineHeight: cell }, restore) {
    const ctx = canvas.getContext('2d');
    const motion = matchMedia('(prefers-reduced-motion: no-preference)');
    const angles = cursors.map(() => 0);
    const restingAngle = Math.atan2(-7, -3);
    const events = new AbortController();
    const passive = { passive: true, signal: events.signal };
    let pointer = null;
    let idleTimer;
    let glance = 0;
    let frame = 0;
    let lastTime = 0;

    function scheduleGlance() {
      clearTimeout(idleTimer);
      if (!mobileMotion.matches || pointer) return;
      idleTimer = setTimeout(() => {
        const box = canvas.getBoundingClientRect();
        if (!homeVisible() || box.bottom < 0 || box.top > innerHeight) return;
        glance = performance.now();
        if (!frame) frame = requestAnimationFrame(draw);
      }, 2050);
    }

    function draw(time) {
      frame = 0;
      const elapsed = lastTime ? time - lastTime : 16;
      const ease = 1 - Math.exp(-elapsed / (glance ? 75 : 42));
      lastTime = time;
      if (time - glance > 1200) glance = 0;
      // The canvas uses object-fit: contain. Account for the margins on either side.
      const box = canvas.getBoundingClientRect();
      const scale = Math.min(box.width / print.width, box.height / print.height);
      const mx = pointer && (pointer.clientX - box.left - box.width / 2) / scale + print.width / 2;
      const my = pointer && (pointer.clientY - box.top - box.height / 2) / scale + print.height / 2;
      let moving = false;
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      cursors.forEach(({ x, y }, i) => {
        let target = pointer ? Math.atan2(my - y, mx - x) - restingAngle : 0;
        if (glance) {
          // The upper-right cursor looks up first. The others follow diagonally.
          const steps = 5 - (i % 6) + Math.floor(i / 6);
          const age = time - glance - (steps ? 120 + steps * 48 : 0);
          if (age >= 0 && age < 620) target = 1.04;
        }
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
        // Rotate a crop of the cached print around its own pivot.
        const w = 10 * cell, h = 15 * cell;
        const dx = -3.5 * cell, dy = -h / 2;
        ctx.drawImage(print, x + dx, y + dy, w, h, dx, dy, w, h);
        ctx.restore();
      });
      if (moving || glance) frame = requestAnimationFrame(draw);
      else {
        lastTime = 0;
        if (!pointer) restore();
      }
    }
    function aim(point) {
      if (!motion.matches) return;
      pointer = point;
      glance = 0;
      clearTimeout(idleTimer);
      if (!pointer) scheduleGlance();
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function mouse(event) {
      if (event.pointerType !== 'mouse') return;
      aim(event.type === 'pointermove' || event.type === 'pointerenter' ? event : null);
    }
    function touch(event) {
      if (event.touches.length === 1 && homeVisible()) aim(event.touches[0]);
      else if (pointer) aim(null);
    }
    function reset() {
      cancelAnimationFrame(frame);
      frame = lastTime = glance = 0;
      pointer = null;
      angles.fill(0);
      restore();
      scheduleGlance();
    }
    canvas.onpointerenter = canvas.onpointermove = mouse;
    canvas.onpointerleave = canvas.onpointercancel = mouse;
    // Native scrolling cancels pointer events. Passive touch events keep following
    // the fingertip without capturing the gesture or blocking vertical scrolling.
    for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
      window.addEventListener(type, touch, passive);
    }
    window.addEventListener('scroll', scheduleGlance, passive);
    document.addEventListener('visibilitychange', reset, passive);
    motion.addEventListener('change', reset, passive);
    mobileMotion.addEventListener('change', reset, passive);
    scheduleGlance();
    return () => {
      events.abort();
      clearTimeout(idleTimer);
      cancelAnimationFrame(frame);
      canvas.onpointerenter = canvas.onpointermove = null;
      canvas.onpointerleave = canvas.onpointercancel = null;
    };
  }
  async function renderSubject(n) {
    if (n === 1) return renderAgents();
    let im = new Image();
    im.src = 'asset/' + files[n];
    await im.decode();
    if (n === 3) {
      // Exclude the white margins of the portrait-format wardrobe photo.
      const belt = make(424, 306);
      belt.getContext('2d').drawImage(im, -44, -208);
      im = belt;
    }
    const cols = [288, null, 85, 144][n];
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
    return { print, lineHeight };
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
      // Keep the fine pencil outline visible when the wordmark is scaled down.
      if (n === 0) d = Math.min(1, d * 1.35);
      // Invert the ivory belt's narrow tonal range, leaving the white background blank.
      if (n === 3) d = Math.max(0, Math.min(1, (lum - 0.64) * 3.4));
      if (n === 2) d = Math.min(1, 1.28 * Math.pow(d, 0.83));
      let letter = ' .:-=+*0#%M@'[Math.min(11, Math.round(d * 11))];
      if (n === 0 && d > 0.48) letter = 'humanly*'[(x + 3 * y) % 8];
      g.fillStyle = 'rgba(8,8,8,' + Math.min(1, 0.25 + d * 0.9) + ')';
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
  return function (onHold) {
    let cur = -1;
    const display = $('.print');
    const art = display.querySelector('canvas');
    const order = [1, 0, 2, 3];
    const events = new AbortController();
    const options = { passive: true, signal: events.signal };
    let inView = false;
    let touching = false;
    let start;
    let timer;
    let request = 0;
    let stopFollowing;
    let currentPrint;
    let pencil;

    function step(direction) {
      preview(order[(order.indexOf(cur) + direction + order.length) % order.length]);
    }
    function schedule() {
      clearTimeout(timer);
      if (!mobileMotion.matches || !inView || touching || !homeVisible()) return;
      timer = setTimeout(() => step(1), 4000);
    }
    const visibility = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      schedule();
    });
    visibility.observe(display);
    const overlays = new MutationObserver(schedule);
    for (const modal of document.querySelectorAll('dialog, .modal')) {
      overlays.observe(modal, { attributeFilter: ['open', 'class'] });
    }
    document.addEventListener('visibilitychange', schedule, options);
    mobileMotion.addEventListener('change', schedule, options);

    // A finger anywhere steers the cursors. Only swipes starting on the print
    // change subjects, leaving ordinary page scrolling and pinch zoom alone.
    window.addEventListener('touchstart', (event) => {
      touching = true;
      clearTimeout(timer);
      start = event.touches.length === 1 && display.contains(event.target) ? event.touches[0] : null;
    }, options);
    function finishTouch(event) {
      touching = event.touches.length > 0;
      if (start && event.type === 'touchend') {
        const end = event.changedTouches[0];
        const dx = end.clientX - start.clientX;
        const dy = end.clientY - start.clientY;
        if (Math.abs(dx) > Math.max(24, Math.abs(dy) * 1.5)) step(dx < 0 ? 1 : -1);
      }
      start = null;
      schedule();
    }
    window.addEventListener('touchend', finishTouch, options);
    window.addEventListener('touchcancel', finishTouch, options);

    function displayPrint() {
      if (!currentPrint || !art.clientWidth) return;
      const target = Math.round(art.clientWidth * window.devicePixelRatio * 2);
      const width = display.dataset.print === '2' ? currentPrint.width : Math.min(currentPrint.width, target);
      fitPrint(art, currentPrint, width);
      pencil?.resize(width);
    }
    const observer = new ResizeObserver(displayPrint);
    observer.observe(display);
    async function preview(n) {
      if (n === cur) return;
      cur = n;
      const id = ++request;
      // Keep the current artwork visible while a new source decodes.
      cache[n] ??= renderSubject(n).catch(() => {
        delete cache[n];
        return null;
      });
      const subject = await cache[n];
      if (id !== request || !art.isConnected) return;
      schedule();
      if (!subject) return;
      stopFollowing?.();
      stopFollowing = null;
      pencil?.track.remove();
      pencil = null;
      if (currentPrint && mobileMotion.matches) display.animate({ opacity: [0.35, 1] }, 180);
      currentPrint = subject.print;
      display.dataset.print = n;
      displayPrint();
      if (subject.cursors) stopFollowing = followPointer(art, subject, displayPrint);
      display.setAttribute('aria-label', names[n]);
      if (n === 0) {
        // The static print remains usable if the second pencil cannot load.
        subject.cycle ??= pencilCycle(subject).catch(() => null);
        const cycle = await subject.cycle;
        if (cycle && id === request && art.isConnected) {
          pencil = cycle;
          pencil.resize(art.width);
          display.append(pencil.track);
        }
      }
    }
    for (const a of document.querySelectorAll('[data-subject]')) {
      a.onpointerenter = (e) => {
        if (e.pointerType === 'mouse') preview(Number(a.dataset.subject));
      };
      a.onfocus = () => {
        if (a.matches(':focus-visible')) preview(Number(a.dataset.subject));
      };
      let previous;
      onHold(a, () => {
        previous = cur;
        preview(Number(a.dataset.subject));
      }, () => preview(previous));
    }
    preview(Number(display.dataset.print));
    return () => {
      request++;
      events.abort();
      clearTimeout(timer);
      visibility.disconnect();
      overlays.disconnect();
      stopFollowing?.();
      observer.disconnect();
    };
  };
})();
