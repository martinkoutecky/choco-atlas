(function () {
  'use strict';

  /* ---------- 1. Theme Switcher (sepia / light / dark) ---------- */
  const root = document.documentElement;
  const themeBtns = Array.from(document.querySelectorAll('.theme-btn'));
  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    themeBtns.forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.themeChoice === t ? 'true' : 'false');
    });
    try { localStorage.setItem('bt-monograph-theme', t); } catch (_) {}
  }
  let savedTheme = 'sepia';
  try {
    const s = localStorage.getItem('bt-monograph-theme');
    if (s === 'sepia' || s === 'light' || s === 'dark') savedTheme = s;
  } catch (_) {}
  applyTheme(savedTheme);
  themeBtns.forEach(function (b) {
    b.addEventListener('click', function () { applyTheme(b.dataset.themeChoice); });
  });

  /* ---------- 2. Mobile TOC Drawer & Scrollspy ---------- */
  const tocRail = document.getElementById('toc-rail');
  const tocToggle = document.getElementById('toc-mobile-btn');
  const tocClose = document.getElementById('toc-close-btn');
  function closeToc() {
    if (!tocRail || !tocRail.classList.contains('open')) return;
    tocRail.classList.remove('open');
    if (tocToggle) tocToggle.setAttribute('aria-expanded', 'false');
  }
  if (tocToggle && tocRail) {
    tocToggle.addEventListener('click', function (ev) {
      ev.stopPropagation();
      const open = tocRail.classList.toggle('open');
      tocToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    if (tocClose) {
      tocClose.addEventListener('click', function () {
        closeToc();
        tocToggle.focus();
      });
    }
    tocRail.addEventListener('click', function (ev) {
      if (ev.target && ev.target.tagName === 'A') closeToc();
    });
    document.addEventListener('click', function (ev) {
      if (tocRail.classList.contains('open') && !tocRail.contains(ev.target) && ev.target !== tocToggle) {
        closeToc();
      }
    });
  }

  const tocLinks = Array.from(document.querySelectorAll('#toc-rail a[href^="#"]'));
  const tocTargets = tocLinks
    .map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); })
    .filter(Boolean);

  if (tocTargets.length && 'IntersectionObserver' in window) {
    const activeMap = new Map();
    const obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { activeMap.set(e.target.id, e.isIntersecting); });
      let picked = null;
      for (let i = 0; i < tocTargets.length; i++) {
        if (activeMap.get(tocTargets[i].id)) { picked = tocTargets[i].id; break; }
      }
      if (!picked) {
        const y = window.scrollY + 120;
        for (let i = tocTargets.length - 1; i >= 0; i--) {
          if (tocTargets[i].offsetTop <= y) { picked = tocTargets[i].id; break; }
        }
      }
      if (picked) {
        tocLinks.forEach(function (a) {
          a.classList.toggle('active', a.getAttribute('href') === '#' + picked);
        });
      }
    }, { rootMargin: '-12% 0px -70% 0px', threshold: 0 });
    tocTargets.forEach(function (el) { obs.observe(el); });
  }

  /* ---------- 3. Jump Helper (auto-opens target or enclosing <details>) ---------- */
  function openDetailsFor(el) {
    let p = el;
    while (p) {
      if (p.tagName === 'DETAILS') p.open = true;
      p = p.parentElement;
    }
  }
  function jumpToAnchor(anchorId) {
    const el = document.getElementById(anchorId);
    if (!el) return;
    openDetailsFor(el);
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('def-highlight');
    void el.offsetWidth;
    el.classList.add('def-highlight');
  }
  tocLinks.forEach(function (a) {
    a.addEventListener('click', function () {
      const target = document.getElementById(a.getAttribute('href').slice(1));
      if (target) openDetailsFor(target);
    });
  });
  window.addEventListener('hashchange', function () {
    const id = location.hash ? location.hash.slice(1) : '';
    const target = id ? document.getElementById(id) : null;
    if (target) openDetailsFor(target);
  });
  if (location.hash) {
    const initTarget = document.getElementById(location.hash.slice(1));
    if (initTarget) openDetailsFor(initTarget);
  }

  /* ---------- 4. Wikipedia-Style Hover & Click Glossary Popovers ---------- */
  const glossary = window.BT_GLOSSARY || {};
  const pop = document.getElementById('def-popover');
  const popTerm = document.getElementById('def-pop-term');
  const popWhere = document.getElementById('def-pop-where');
  const popBody = document.getElementById('def-pop-body');
  const popJump = document.getElementById('def-pop-jump');
  let hideTimer = null;
  let activeKey = null;
  let openedAt = 0;

  function positionPopover(target) {
    const rect = target.getBoundingClientRect();
    const pw = Math.min(380, window.innerWidth - 20);
    pop.style.maxWidth = pw + 'px';
    pop.classList.add('open');
    const ph = pop.offsetHeight || 120;
    let top = rect.bottom + 8;
    if (top + ph > window.innerHeight - 10) {
      top = Math.max(10, rect.top - ph - 8);
    }
    let left = rect.left;
    if (left + pw > window.innerWidth - 10) {
      left = Math.max(10, window.innerWidth - pw - 10);
    }
    pop.style.top = top + 'px';
    pop.style.left = left + 'px';
  }

  function showPopover(target, key) {
    const entry = glossary[key];
    if (!entry || !pop) return;
    clearTimeout(hideTimer);
    if (!pop.classList.contains('open') || activeKey !== key) {
      openedAt = Date.now();
    }
    activeKey = key;
    popTerm.textContent = entry.term;
    popWhere.textContent = entry.where;
    popBody.innerHTML = entry.html;
    popJump.setAttribute('href', '#' + entry.anchor);
    popJump.dataset.anchor = entry.anchor;
    positionPopover(target);
  }

  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () {
      if (pop) pop.classList.remove('open');
      activeKey = null;
    }, 180);
  }

  if (pop) {
    pop.addEventListener('mouseenter', function () { clearTimeout(hideTimer); });
    pop.addEventListener('mouseleave', scheduleHide);
    popJump.addEventListener('click', function (ev) {
      ev.preventDefault();
      const anc = popJump.dataset.anchor;
      pop.classList.remove('open');
      if (anc) jumpToAnchor(anc);
    });
  }

  document.querySelectorAll('[data-def]').forEach(function (el) {
    const key = el.getAttribute('data-def');
    el.addEventListener('mouseenter', function () { showPopover(el, key); });
    el.addEventListener('mouseleave', scheduleHide);
    el.addEventListener('focus', function () { showPopover(el, key); });
    el.addEventListener('blur', scheduleHide);
    el.addEventListener('click', function (ev) {
      const entry = glossary[key];
      if (!entry) return;
      ev.preventDefault();
      if (pop && pop.classList.contains('open') && activeKey === key && (Date.now() - openedAt > 250)) {
        pop.classList.remove('open');
        activeKey = null;
        jumpToAnchor(entry.anchor);
      } else {
        showPopover(el, key);
      }
    });
  });

  document.addEventListener('click', function (ev) {
    if (!pop || !pop.classList.contains('open')) return;
    if (!pop.contains(ev.target) && !ev.target.closest('[data-def]')) {
      pop.classList.remove('open');
      activeKey = null;
    }
  });

  /* ---------- 5. Full-Screen Figure Lightbox + Zoom ---------- */
  const lb = document.getElementById('fig-lightbox');
  const lbTitle = document.getElementById('fig-lb-title');
  const lbStage = document.getElementById('fig-lb-stage');
  const lbCap = document.getElementById('fig-lb-caption');
  const lbZoom = document.getElementById('fig-lb-zoom');
  const lbClose = document.getElementById('fig-lb-close');
  let lastTrigger = null;

  function openLightbox(plate, trigger) {
    if (!lb || !plate) return;
    const svg = plate.querySelector('.plate-canvas svg');
    const title = plate.querySelector('.plate-title');
    const cap = plate.querySelector('figcaption');
    if (!svg) return;
    lastTrigger = trigger || null;
    lbTitle.textContent = title ? title.textContent : 'Figure';
    lbStage.innerHTML = '';
    lbStage.classList.remove('zoomed');
    lbStage.appendChild(svg.cloneNode(true));
    lbCap.innerHTML = cap ? cap.innerHTML : '';
    if (lbZoom) lbZoom.textContent = 'Zoom +';
    lb.classList.add('open');
    lb.setAttribute('aria-hidden', 'false');
    if (lbClose) lbClose.focus();
  }

  function closeLightbox() {
    if (!lb || !lb.classList.contains('open')) return;
    lb.classList.remove('open');
    lb.setAttribute('aria-hidden', 'true');
    lbStage.innerHTML = '';
    if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
  }

  document.querySelectorAll('figure.plate').forEach(function (plate) {
    const btn = plate.querySelector('.plate-expand');
    const canvas = plate.querySelector('.plate-canvas');
    if (btn) btn.addEventListener('click', function () { openLightbox(plate, btn); });
    if (canvas) canvas.addEventListener('click', function () { openLightbox(plate, btn || canvas); });
  });

  if (lbZoom) {
    lbZoom.addEventListener('click', function () {
      const z = lbStage.classList.toggle('zoomed');
      lbZoom.textContent = z ? 'Reset zoom' : 'Zoom +';
    });
  }
  if (lbClose) lbClose.addEventListener('click', closeLightbox);
  if (lb) {
    lb.addEventListener('click', function (ev) {
      if (ev.target === lb) closeLightbox();
    });
  }
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      closeLightbox();
      closeToc();
      if (pop) pop.classList.remove('open');
      activeKey = null;
    }
  });

  /* ---------- 6. Filterable Interactive Theorem & Pillar Catalog ---------- */
  const searchInput = document.getElementById('catalog-search');
  const filterPills = Array.from(document.querySelectorAll('.pill[data-cat-filter]'));
  const catalogRows = Array.from(document.querySelectorAll('#catalog-body tr[data-search]'));
  const catalogCount = document.getElementById('catalog-count');
  let activeCat = 'all';

  function normQuery(q) {
    return (q || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9+\-\s]/g, ' ')
      .trim();
  }

  function applyCatalogFilter() {
    const tokens = normQuery(searchInput ? searchInput.value : '').split(/\s+/).filter(Boolean);
    let shown = 0;
    catalogRows.forEach(function (tr) {
      const cat = tr.dataset.category || '';
      const blob = tr.dataset.search || '';
      const catOk = activeCat === 'all' || cat.split(' ').indexOf(activeCat) !== -1;
      const tokOk = tokens.every(function (t) { return blob.indexOf(t) !== -1; });
      const vis = catOk && tokOk;
      tr.style.display = vis ? '' : 'none';
      if (vis) shown++;
    });
    if (catalogCount) {
      catalogCount.textContent = 'Showing ' + shown + ' of ' + catalogRows.length + ' theorems & pillars';
    }
  }

  if (searchInput) searchInput.addEventListener('input', applyCatalogFilter);
  filterPills.forEach(function (pill) {
    pill.addEventListener('click', function () {
      activeCat = pill.dataset.catFilter;
      filterPills.forEach(function (p) {
        p.setAttribute('aria-pressed', p === pill ? 'true' : 'false');
      });
      applyCatalogFilter();
    });
  });
  if (catalogRows.length) applyCatalogFilter();

  /* ---------- 7. BibTeX Copy & Download ---------- */
  const bibBox = document.getElementById('bibtex-box');
  const copyBib = document.getElementById('copy-bibtex');
  const dlBib = document.getElementById('download-bibtex');
  if (copyBib && bibBox) {
    function markCopied(ok) {
      copyBib.textContent = ok ? 'Copied!' : 'Copy failed';
      setTimeout(function () { copyBib.textContent = 'Copy BibTeX'; }, 1400);
    }
    function fallbackCopy(txt) {
      try {
        const ta = document.createElement('textarea');
        ta.value = txt;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand && document.execCommand('copy');
        document.body.removeChild(ta);
        markCopied(Boolean(ok));
      } catch (_) {
        markCopied(false);
      }
    }
    copyBib.addEventListener('click', function () {
      const txt = bibBox.textContent || '';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () {
          markCopied(true);
        }).catch(function () {
          fallbackCopy(txt);
        });
      } else {
        fallbackCopy(txt);
      }
    });
  }
  if (dlBib && bibBox) {
    dlBib.addEventListener('click', function () {
      const blob = new Blob([bibBox.textContent || ''], { type: 'application/x-bibtex;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'bribery-town-continuous-comsoc.bib';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  }
})();
