// script.js — Cargo-style SPA

const links = document.querySelectorAll('a[data-page]');
const content = document.getElementById('content');
const mobileMotion = matchMedia(
  '(pointer: coarse) and (prefers-reduced-motion: no-preference), ' +
  '(max-width: 768px) and (prefers-reduced-motion: no-preference)',
);

// Mobile WebKit can synthesize mouse events after tapping and scrolling.
const canHover = matchMedia('(any-hover: hover)');
function mouseHover(event) {
  return canHover.matches && event.pointerType === 'mouse';
}

function homeVisible() {
  return !document.hidden && !document.querySelector('dialog[open], .modal.active');
}

function watchHomeVisibility(update, options) {
  const overlays = new MutationObserver(update);
  for (const modal of document.querySelectorAll('dialog, .modal')) {
    overlays.observe(modal, { attributeFilter: ['open', 'class'] });
  }
  options.signal.addEventListener('abort', () => overlays.disconnect());
  document.addEventListener('visibilitychange', update, options);
  window.addEventListener('pageshow', update, options);
  mobileMotion.addEventListener('change', update, options);
}

function initVideoVolume(root) {
  for (const video of root.querySelectorAll('video')) video.volume = 0.25;
}

function setActiveLink(page) {
  links.forEach((link) => {
    const isActive = link.dataset.page === page;
    link.classList.toggle('active', isActive);
    if (isActive) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

async function loadPage(page) {
  if (page === 'wardrobe') {
    location.replace('wardrobe.html');
    return;
  }

  if (!['home', 'blog', 'about', 'misc', 'publications'].includes(page)) page = 'home';
  cleanHome?.();
  cleanHome = null;
  lastLoadedPage = page;
  try {
    const response = await fetch(`pages/${page}.html`, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    const html = await response.text();

    if (page !== lastLoadedPage) return;
    document.body.classList.toggle('page-home', page === 'home');
    content.innerHTML = html;
    initVideoVolume(content);
    window.scrollTo(0, 0);

    // Publications year grouping
    if (page === 'publications') {
      groupPublicationsByYear();
      initPubTabs();
    }

    if (page === 'home') initGallery();
    if (page === 'blog') initBlogFilters();

    // Make pub-images keyboard accessible
    content.querySelectorAll('.pub-image').forEach((img) => {
      img.setAttribute('tabindex', '0');
      img.setAttribute('role', 'button');
    });

    // Make home gallery images keyboard accessible
    content.querySelectorAll('.gallery-slide img').forEach((img) => {
      img.setAttribute('role', 'button');
      img.setAttribute('aria-label', 'Enlarge ' + img.alt);
    });

    // Update page title
    const pageTitles = {
      about: 'About',
      publications: 'Publications',
      blog: 'Blogs',
      misc: 'Miscellaneous',
      home: 'Home',
    };
    document.title = pageTitles[page] ? `${pageTitles[page]} — Shenzhe Zhu` : 'Shenzhe Zhu';

    initScrollReveal();
  } catch (error) {
    console.error('Error loading page:', error);
    content.innerHTML = '<p>Error loading page. Please try again.</p>';
  }
}

function groupPublicationsByYear() {
  const pubs = Array.from(content.querySelectorAll('.publication'));
  if (!pubs.length) return;

  const container = pubs[0].parentNode;
  const placeholder = document.createElement('div');
  container.insertBefore(placeholder, pubs[0]);

  let currentSection = null;
  let currentContent = null;
  let lastYear = null;

  pubs.forEach((pub) => {
    let year = pub.dataset.year || pub.getAttribute('data-year');
    if (!year) {
      const text = pub.textContent || '';
      const match = text.match(/(19|20)\d{2}/);
      if (match) year = match[0];
    }
    if (!year) year = lastYear;
    if (!year) year = '';

    if (year !== lastYear || !currentSection) {
      currentSection = document.createElement('div');
      currentSection.className = 'year-section';

      const label = document.createElement('div');
      label.className = 'year-label';
      label.textContent = year;

      currentContent = document.createElement('div');
      currentContent.className = 'year-content';

      currentSection.appendChild(label);
      currentSection.appendChild(currentContent);
      container.insertBefore(currentSection, placeholder);

      lastYear = year;
    }

    currentContent.appendChild(pub);
  });

  container.removeChild(placeholder);
}

// A touch can preview a work without following its link on release.
function onHold(element, start, stop) {
  let timer;
  let held = false;
  element.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary) return;
    held = false;
    if (event.pointerType === 'mouse') return;
    timer = setTimeout(() => {
      if (!element.isConnected) return;
      held = true;
      element.classList.add('is-held');
      start?.();
    }, 260);
  });
  function finish(event) {
    if (!event.isPrimary) return;
    clearTimeout(timer);
    if (!held) return;
    element.classList.remove('is-held');
    stop?.();
  }
  element.addEventListener('pointerup', finish);
  element.addEventListener('pointercancel', finish);
  element.addEventListener('contextmenu', (event) => {
    if (held) event.preventDefault();
  });
  element.addEventListener('click', (event) => {
    if (held && event.detail) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    held = false;
  }, true);
}

let cleanHome;
function initGallery() {
  const q = (selector) => content.querySelector(selector);
  const disconnectPrint = connectPrint(onHold);
  const events = new AbortController();
  const options = { signal: events.signal, passive: true };
  const sheet = q('#pose-sheet');
  const mascot = q('.mascot');
  mascot.onclick = () => sheet.showModal();
  mascot.onpointerenter = (event) => {
    if (mouseHover(event)) mascot.classList.add('is-jumping');
  };
  mascot.onanimationend = () => mascot.classList.remove('is-jumping');
  sheet.onclick = () => sheet.close();
  const note = document.getElementById('easter-egg-overlay');
  const mug = q('#easter-egg');
  onHold(mug);
  mug.onclick = () => note.showModal();
  note.onclick = () => note.close();
  const film = document.getElementById('film');
  const video = film.querySelector('video');
  const fallback = film.querySelector('.fallback');
  const tiles = content.querySelectorAll('[data-film]');
  let playing = null;
  let settleTimer;
  let posterTimer;
  let filmTimer;
  let greeted = false;

  // A short animated poster keeps the preview visible in browsers that block
  // inline autoplay. The full film still opens only on a deliberate tap.
  function motionPoster(tile) {
    if (tile !== playing || !mobileMotion.matches || navigator.connection?.saveData) return;
    if (tile.querySelector('.motion-poster') || tile.classList.contains('is-playing')) return;
    const source = tile.querySelector('video').dataset.mobile;
    if (!source) return;
    const poster = new Image();
    poster.alt = '';
    poster.className = 'motion-poster';
    poster.src = source + '.webp';
    tile.append(poster);
  }
  function stopPreview(tile = playing) {
    if (!tile || tile !== playing) return;
    playing = null;
    clearTimeout(posterTimer);
    tile.querySelector('.motion-poster')?.remove();
    const preview = tile.querySelector('video');
    tile.classList.remove('is-playing');
    preview.pause();
    if (preview.currentTime) preview.currentTime = 0;
  }
  function playPreview(tile) {
    if (!homeVisible()) return;
    clearTimeout(settleTimer);
    if (tile === playing) return;
    stopPreview();
    playing = tile;
    const preview = tile.querySelector('video');
    preview.muted = true;
    if (mobileMotion.matches) posterTimer = setTimeout(() => motionPoster(tile), 2500);
    preview.play().catch((error) => {
      if (error.name !== 'AbortError') motionPoster(tile);
    });
  }

  // On short pages the last film can never reach the center of the viewport.
  function previewInView() {
    if (!homeVisible() || !mobileMotion.matches || playing?.classList.contains('is-held')) return;
    const height = innerHeight;
    const atEnd = scrollY > 0 && scrollY + height >= document.documentElement.scrollHeight - 12;
    const eyes = mascot.querySelector('img').getBoundingClientRect();
    if (!greeted && eyes.top >= 0 && eyes.bottom <= height && (atEnd || eyes.top < height * 0.7)) {
      mascot.classList.add('is-jumping');
      greeted = true;
      // Give the jump its own beat before the film starts.
      settleTimer = setTimeout(previewInView, 560);
      return;
    }
    if (navigator.connection?.saveData) return;
    let nearest;
    let distance = Infinity;
    for (const tile of tiles) {
      const box = tile.querySelector('img').getBoundingClientRect();
      const visible = Math.min(height, box.bottom) - Math.max(0, box.top);
      if (visible < box.height / 2) continue;
      const offset = Math.abs((box.top + box.bottom - height) / 2);
      if (offset < distance || (atEnd && tile === tiles[tiles.length - 1])) {
        nearest = tile;
        distance = offset;
      }
    }
    if (nearest) playPreview(nearest);
    else stopPreview();
  }
  function pauseGallery() {
    clearTimeout(settleTimer);
    stopPreview();
  }
  function schedulePreview() {
    if (!mobileMotion.matches || !homeVisible()) return pauseGallery();
    clearTimeout(settleTimer);
    if (playing) {
      const box = playing.getBoundingClientRect();
      if (box.bottom <= 0 || box.top >= innerHeight) stopPreview();
    }
    settleTimer = setTimeout(previewInView, 380);
  }
  window.addEventListener('scroll', () => {
    if (mobileMotion.matches) schedulePreview();
  }, options);
  window.addEventListener('resize', schedulePreview, options);
  window.addEventListener('pagehide', pauseGallery, options);

  for (const tile of tiles) {
    const preview = tile.querySelector('video');
    const desktop = preview.getAttribute('src');
    const mobile = preview.dataset.mobile;
    function selectClip() {
      const source = mobileMotion.matches && mobile ? mobile + '.mp4' : desktop;
      if (source === preview.getAttribute('src')) return;
      stopPreview(tile);
      preview.src = source;
    }
    selectClip();
    mobileMotion.addEventListener('change', selectClip, options);
    onHold(tile, () => playPreview(tile), () => {
      stopPreview(tile);
      schedulePreview();
    });
    tile.onpointerenter = (event) => {
      if (mouseHover(event)) playPreview(tile);
    };
    preview.onplaying = () => {
      if (preview.paused || tile !== playing) return;
      clearTimeout(posterTimer);
      tile.querySelector('.motion-poster')?.remove();
      tile.classList.add('is-playing');
    };
    preview.onpause = preview.onerror = () => {
      if (tile !== playing || !preview.paused) return;
      tile.classList.remove('is-playing');
      motionPoster(tile);
    };
    tile.onpointerleave = (event) => {
      if (!mouseHover(event)) return;
      stopPreview(tile);
      if (mobileMotion.matches) schedulePreview();
    };
    tile.onclick = () => {
      pauseGallery();
      const file = tile.dataset.film;
      film.querySelector('#film-title').textContent = tile.querySelector('.caption').textContent;
      fallback.hidden = true;
      fallback.querySelector('a').href = file;
      if (video.getAttribute('src') !== file || video.error) {
        video.poster = tile.dataset.poster || tile.querySelector('img').src;
        video.src = file;
      } else if (video.ended) video.currentTime = 0;
      film.showModal();
      filmTimer = setTimeout(() => {
        if (film.open && !video.currentTime) fallback.hidden = false;
      }, 5000);
      video.play().catch(() => {
        if (film.open && video.paused) fallback.hidden = false;
      });
    };
  }
  watchHomeVisibility(schedulePreview, options);
  schedulePreview();
  video.onerror = () => { fallback.hidden = false; };
  video.onplaying = () => {
    clearTimeout(filmTimer);
    fallback.hidden = true;
  };
  document.getElementById('close-film').onclick = () => film.close();
  film.onclick = (event) => {
    if (event.target === film) film.close();
  };
  film.onclose = () => {
    clearTimeout(filmTimer);
    video.pause();
  };
  cleanHome = () => {
    events.abort();
    clearTimeout(filmTimer);
    pauseGallery();
    disconnectPrint();
    if (film.open) film.close();
    if (note.open) note.close();
  };
}

function initPubTabs() {
  const tabs = content.querySelectorAll('.pub-tab');
  if (!tabs.length) return;

  function applyFilter(filter) {
    const pubs = content.querySelectorAll('.publication');
    pubs.forEach((pub) => {
      const isSelected = pub.dataset.selected === 'true';
      pub.style.display = filter === 'all' || isSelected ? '' : 'none';
      pub.classList.remove('pub-last-visible');
    });

    let firstVisibleSection = null;
    content.querySelectorAll('.year-section').forEach((section) => {
      section.classList.remove('year-first-visible');
      const visiblePubs = Array.from(section.querySelectorAll('.publication')).filter(
        (p) => p.style.display !== 'none',
      );
      if (visiblePubs.length) {
        section.style.display = '';
        visiblePubs[visiblePubs.length - 1].classList.add('pub-last-visible');
        if (!firstVisibleSection) firstVisibleSection = section;
      } else {
        section.style.display = 'none';
      }
    });
    if (firstVisibleSection) firstVisibleSection.classList.add('year-first-visible');
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', t === tab);
      });
      applyFilter(tab.dataset.filter);
    });
  });

  const activeTab = content.querySelector('.pub-tab.active');
  applyFilter(activeTab ? activeTab.dataset.filter : 'selected');
}

function initBlogFilters() {
  const filters = content.querySelectorAll('.blog-filter-tag');
  const cards = content.querySelectorAll('.blog-card');
  const emptyState = content.querySelector('.blog-empty');
  if (!filters.length || !cards.length) return;

  function applyFilter(filter) {
    let visibleCount = 0;
    cards.forEach((card) => {
      const tags = (card.dataset.tags || '').split(/\s+/);
      const isVisible = filter === 'all' || tags.includes(filter);
      card.style.display = isVisible ? '' : 'none';
      if (isVisible) visibleCount += 1;
    });
    if (emptyState) emptyState.hidden = visibleCount > 0;
  }

  filters.forEach((filterButton) => {
    filterButton.addEventListener('click', () => {
      filters.forEach((button) => {
        const isActive = button === filterButton;
        button.classList.toggle('active', isActive);
        button.setAttribute('aria-pressed', isActive);
      });
      applyFilter(filterButton.dataset.filter || 'all');
    });
  });

  applyFilter('all');
}

// Scroll reveal — Cargo-style scale-in
function initScrollReveal() {
  const targets = content.querySelectorAll('.year-section, .publication, .news-section');
  if (!targets.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.05, rootMargin: '0px 0px -40px 0px' },
  );

  targets.forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight) return;
    el.classList.add('scroll-reveal');
    observer.observe(el);
  });
}

// Navigation clicks
links.forEach((link) => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    const page = link.dataset.page;
    if (!page) return;
    const newHash = page === 'home' ? '' : page;
    if (location.hash.slice(1) !== newHash) {
      location.hash = newHash || '#';
    }
    setActiveLink(page);
    loadPage(page);
  });
});

// Hash navigation (back/forward only — skip if triggered by click)
let lastLoadedPage = null;
window.addEventListener('hashchange', () => {
  const page = location.hash ? location.hash.slice(1) : 'home';
  if (page === lastLoadedPage) return;
  setActiveLink(page);
  loadPage(page);
});

// Lightbox Modal
(function initLightbox() {
  const modal = document.getElementById('image-modal');
  const modalImg = document.getElementById('modal-img');
  const closeBtn = document.getElementById('modal-close');
  if (!modal || !modalImg || !closeBtn) return;

  let lastFocused = null;

  function openModal(img) {
    lastFocused = document.activeElement;
    modal.classList.add('active');
    modalImg.src = img.src;
    modalImg.alt = img.alt || 'Publication figure';
    document.body.style.overflow = 'hidden';
    modal.focus();
  }

  function closeModal() {
    modal.classList.remove('active');
    document.body.style.overflow = '';
    if (lastFocused) lastFocused.focus();
  }

  document.addEventListener('click', (e) => {
    if (e.target.matches('.pub-image, .gallery-slide img')) openModal(e.target);
  });

  document.addEventListener('keydown', (e) => {
    if (e.target.matches('.pub-image, .gallery-slide img') && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      openModal(e.target);
    }
  });

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  closeBtn.addEventListener('click', closeModal);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('active')) closeModal();
  });
})();

// Initial load
initVideoVolume(document);
const initialPage = location.hash ? location.hash.slice(1) : 'home';
setActiveLink(initialPage);
loadPage(initialPage);
