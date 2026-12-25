// script.js — Cargo-style SPA

const links = document.querySelectorAll('a[data-page]');
const content = document.getElementById('content');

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
  toggleNav(false);
  lastLoadedPage = page;
  document.body.classList.toggle('page-home', page === 'home');
  try {
    const response = await fetch(`pages/${page}.html`, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    const html = await response.text();

    if (page !== lastLoadedPage) return;
    // Swap content
    content.innerHTML = html;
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

    // Animate in
    content.classList.remove('fading-out');
    content.classList.add('fading-in');
    setTimeout(() => {
      content.classList.remove('fading-in');
      initScrollReveal();
    }, 400);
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

const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago',
  hour: 'numeric',
  minute: '2-digit',
});
const tellTime = () => (document.querySelector('#local-time').textContent = clock.format(new Date()));
tellTime();
setInterval(tellTime, 15000);
const menu = document.querySelector('.menu');
function toggleNav(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.textContent = open ? 'Close' : 'Menu';
  document.querySelector('.masthead').classList.toggle('expanded', open);
}
menu.onclick = () => toggleNav(menu.getAttribute('aria-expanded') === 'false');
document.querySelector('#sections').onclick = () => toggleNav(false);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') toggleNav(false);
});
let cleanHome;
function initGallery() {
  const artwork = [
    ['Wheatstacks', 'Claude Monet', '1890', 'monet_wheatstacks_1890'],
    ['Villas at Bordighera', 'Claude Monet', '1884', 'monet_villas_bordighera_1884'],
    ['Portrait of Danqing Chen (Young)', 'Baoyuan Xia', '1976', 'xia_chen_danqing_1976'],
  ];
  const q = (selector) => content.querySelector(selector);
  const art = q('.works'),
    play = q('.play');
  let idx = 0,
    timer;
  const pictures = artwork.map(([title, artist, year, file], i) => {
    const pic = new Image();
    pic.src = 'asset/gallery/' + file + '.jpg';
    pic.alt = artist + ', ' + title + ', ' + year;
    art.appendChild(pic);
    return pic;
  });
  function show(index) {
    idx = (index + artwork.length) % artwork.length;
    pictures.forEach((pic, n) => {
      pic.hidden = idx !== n;
      pic.tabIndex = idx !== n ? -1 : 0;
    });
    const [title, artist, year] = artwork[idx];
    q('.gallery-desc').innerHTML = title + '<small>' + artist + ', ' + year + '</small>';
  }
  function autoplay(on) {
    clearInterval(timer);
    timer = null;
    if (on)
      timer = setInterval(() => {
        if (
          !document.hidden &&
          !document.querySelector('.modal.active,dialog[open]') &&
          !art.matches(':focus-within')
        )
          show(idx + 1);
      }, 11000);
    play.setAttribute('aria-label', on ? 'Pause slideshow' : 'Play slideshow');
    play.innerHTML = on
      ? '<svg viewBox="0 0 16 16"><path d="M4 2v12M11 2v12" stroke="currentColor" stroke-width="2.3"/></svg>'
      : '<svg viewBox="0 0 16 16"><path d="m3 1 11 7-11 7Z" fill="currentColor"/></svg>';
  }
  q('.previous').onclick = () => {
    autoplay(false);
    show(idx - 1);
  };
  q('.next').onclick = () => {
    autoplay(false);
    show(idx + 1);
  };
  play.onclick = () => autoplay(!timer);
  show(idx);
  autoplay(!matchMedia('(prefers-reduced-motion: reduce)').matches);
  connectPaint();
  const heart = q('#easter-egg');
  const note = document.getElementById('easter-egg-overlay');
  heart.onclick = () => note.showModal();
  note.onclick = () => note.close();
  const film = document.getElementById('film');
  const video = film.querySelector('video');
  const fallback = film.querySelector('.fallback');
  q('.launch').onclick = () => {
    film.showModal();
    if (!video.hasAttribute('src')) video.src = video.dataset.file;
    if (video.ended) video.currentTime = 0;
    video.play().catch(() => {
      if (video.error) fallback.hidden = false;
    });
  };
  video.onerror = () => {
    fallback.hidden = false;
  };
  document.getElementById('close-film').onclick = () => film.close();
  film.onclick = (event) => {
    if (event.target === film) film.close();
  };
  film.onclose = () => video.pause();
  cleanHome = () => {
    clearInterval(timer);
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

// Back to top
(function initMobileFooter() {
  document.querySelectorAll('#btn-top').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
})();

// Initial load
const initialPage = location.hash ? location.hash.slice(1) : 'home';
setActiveLink(initialPage);
loadPage(initialPage);
