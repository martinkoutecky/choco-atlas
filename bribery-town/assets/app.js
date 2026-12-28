(function () {
  'use strict';

  /* ---------- 1. Theme Switcher (sepia / light / dark) & Header Metrics ---------- */
  const root = document.documentElement;
  const atlasHeader = document.querySelector('.atlas-header');
  function syncHeaderHeight() {
    if (!atlasHeader) return;
    const h = Math.ceil(atlasHeader.getBoundingClientRect().height);
    if (h > 0) root.style.setProperty('--hdr-h', h + 'px');
  }
  syncHeaderHeight();
  window.addEventListener('resize', syncHeaderHeight, { passive: true });
  if (typeof ResizeObserver === 'function' && atlasHeader) {
    new ResizeObserver(syncHeaderHeight).observe(atlasHeader);
  }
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

  if (tocTargets.length) {
    function updateTocSpy(activeMap) {
      let picked = null;
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 24) {
        picked = tocTargets[tocTargets.length - 1].id;
      } else {
        if (activeMap) {
          for (let i = 0; i < tocTargets.length; i++) {
            if (activeMap.get(tocTargets[i].id)) { picked = tocTargets[i].id; break; }
          }
        }
        if (!picked) {
          const hdrH = atlasHeader ? Math.ceil(atlasHeader.getBoundingClientRect().height) : 58;
          const y = window.scrollY + hdrH + 48;
          for (let i = tocTargets.length - 1; i >= 0; i--) {
            if (tocTargets[i].offsetTop <= y) { picked = tocTargets[i].id; break; }
          }
        }
        if (!picked) picked = tocTargets[0].id;
      }
      tocLinks.forEach(function (a) {
        a.classList.toggle('active', a.getAttribute('href') === '#' + picked);
      });
    }
    const activeMap = new Map();
    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { activeMap.set(e.target.id, e.isIntersecting); });
        updateTocSpy(activeMap);
      }, { rootMargin: '-12% 0px -70% 0px', threshold: 0 });
      tocTargets.forEach(function (el) { obs.observe(el); });
    }
    window.addEventListener('scroll', function () { updateTocSpy(activeMap); }, { passive: true });
    updateTocSpy(activeMap);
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
    if (typeof closeTownLens === 'function') closeTownLens(false);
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
      if (typeof closeTownLens === 'function') closeTownLens(true);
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
      const next = pill.dataset.catFilter;
      activeCat = (next !== 'all' && activeCat === next) ? 'all' : next;
      filterPills.forEach(function (p) {
        p.setAttribute('aria-pressed', p.dataset.catFilter === activeCat ? 'true' : 'false');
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

  /* ---------- 8. Interactive Bribery Town Magnifying-Glass Grid & Lens ---------- */
  const townData = window.BT_TOWN || {};
  const btMath = window.BT_MATH || [];
  const btGrid = document.getElementById('bt-grid');
  const lens = document.getElementById('town-lens');
  const lensTitle = document.getElementById('lens-title');
  const lensMeta = document.getElementById('lens-meta');
  const lensBody = document.getElementById('lens-body');
  const lensClose = document.getElementById('lens-close');
  const tfChips = Array.from(document.querySelectorAll('.tf-chip[data-tf]'));

  const LAYER_NAMES = {
    1: 'Layer 1 · Polyhedral',
    2: 'Layer 2 · Margin Slices',
    3: 'Layer 3 · Iter. / Dist.-Min',
    4: 'Layer 4 · Hard-Winner'
  };
  const TIER_INFO = {
    audited: ['Adversarially Audited', 'lp-aud'],
    tine: ['Tine-Audited', 'lp-tine'],
    paper: ['Paper-Proved', 'lp-pap']
  };
  const DELTA_INFO = {
    drop: ['↘ Drop', 'dk-drop'],
    flat: ['→ Flat', 'dk-flat'],
    artifact: ['↗ Binary artifact', 'dk-artifact'],
    genuine: ['↗ Genuine rise', 'dk-genuine'],
    baseline: ['· Baseline caveat', 'dk-baseline'],
    open: ['? Open', 'dk-open']
  };

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function renderRich(s) {
    return escHtml(s).replace(/@@M(\d+)@@/g, function (_, idx) {
      return btMath[+idx] || '';
    });
  }

  let pinnedCellId = null;
  let pinnedEl = null;
  let lensHideTimer = null;
  let suppressFocusLens = false;
  let lastPtrX = -9999;
  let lastPtrY = -9999;
  let hoverLockUntilMove = false;
  let hoverLockX = -9999;
  let hoverLockY = -9999;

  document.addEventListener('pointermove', function (ev) {
    lastPtrX = ev.clientX;
    lastPtrY = ev.clientY;
    if (hoverLockUntilMove &&
        (Math.abs(ev.clientX - hoverLockX) > 4 || Math.abs(ev.clientY - hoverLockY) > 4)) {
      hoverLockUntilMove = false;
    }
  }, { passive: true });
  document.addEventListener('pointerdown', function (ev) {
    if (ev.clientX || ev.clientY) {
      lastPtrX = ev.clientX;
      lastPtrY = ev.clientY;
    }
  }, { passive: true });

  function closeTownLens(unpin) {
    if (!lens) return;
    clearTimeout(lensHideTimer);
    if (unpin) {
      hoverLockUntilMove = true;
      hoverLockX = lastPtrX;
      hoverLockY = lastPtrY;
      if (pinnedEl) pinnedEl.classList.remove('is-pinned');
      pinnedEl = null;
      pinnedCellId = null;
      lens.classList.remove('pinned');
    }
    if (!pinnedCellId) {
      lens.classList.remove('open');
      lens.setAttribute('aria-hidden', 'true');
    }
  }

  function positionLens(cellEl) {
    if (!lens || !cellEl) return;
    if (window.innerWidth <= 760) {
      lens.style.width = '';
      lens.style.maxHeight = '';
      lens.style.top = '';
      lens.style.left = '';
      return;
    }
    const r = cellEl.getBoundingClientRect();
    const gap = 12;
    const pad = 10;
    const rightSpace = window.innerWidth - r.right - gap - pad;
    const leftSpace = r.left - gap - pad;
    let lw = Math.min(510, window.innerWidth - 20);
    let left;
    if (rightSpace >= lw) {
      left = r.right + gap;
    } else if (leftSpace >= lw) {
      left = r.left - lw - gap;
    } else if (Math.max(rightSpace, leftSpace) >= 340) {
      if (rightSpace >= leftSpace) {
        lw = Math.min(510, Math.floor(rightSpace));
        left = r.right + gap;
      } else {
        lw = Math.min(510, Math.floor(leftSpace));
        left = r.left - lw - gap;
      }
    } else {
      left = Math.max(pad, Math.min(window.innerWidth - lw - pad, r.left - lw / 2 + r.width / 2));
    }
    lens.style.width = lw + 'px';

    const hdr = document.querySelector('.atlas-header');
    const hdrBottom = hdr ? hdr.getBoundingClientRect().bottom : 54;
    const topFloor = Math.ceil(Math.max(54, hdrBottom) + 8);
    const maxH = Math.max(200, Math.min(window.innerHeight - topFloor - 10, 680));
    lens.style.maxHeight = maxH + 'px';

    const lh = lens.offsetHeight || 220;
    let top = r.top - 16;
    if (top + lh > window.innerHeight - 10) {
      top = Math.max(topFloor, window.innerHeight - lh - 10);
    }
    if (top < topFloor) top = topFloor;
    lens.style.left = Math.round(left) + 'px';
    lens.style.top = Math.round(top) + 'px';
  }

  function renderLens(cellEl, cellId, pinMode) {
    const rec = townData[cellId];
    if (!rec || !lens) return;
    if (pop && pop.classList.contains('open')) {
      pop.classList.remove('open');
      activeKey = null;
    }
    clearTimeout(lensHideTimer);
    lensTitle.innerHTML = renderRich(rec.a) + ' × ' + renderRich(rec.r);
    const metaParts = ['<span class="lens-pill">' + escHtml(LAYER_NAMES[rec.l] || '') + '</span>'];
    if (!rec.na) {
      const ti = TIER_INFO[rec.t] || TIER_INFO.paper;
      metaParts.push('<span class="lens-pill ' + ti[1] + '">' + escHtml(ti[0]) + '</span>');
    } else {
      metaParts.push('<span class="lens-pill">Not applicable</span>');
    }
    lensMeta.innerHTML = metaParts.join('');

    if (rec.na) {
      lensBody.innerHTML = '<p class="lens-na">' + renderRich(rec.why) + '</p>';
    } else {
      let html = '<table class="lens-table"><thead><tr>' +
        '<th>Variant / Regime</th><th>Discrete</th><th>Continuous</th><th>Change</th>' +
        '</tr></thead><tbody>';
      rec.rows.forEach(function (row) {
        const dCls = row[4] || 'cb-np';
        const cCls = row[5] || 'cb-np';
        const dk = DELTA_INFO[row[3]] || DELTA_INFO.flat;
        html += '<tr>' +
          '<td class="lens-var">' + renderRich(row[0]) + '</td>' +
          '<td><span class="cb ' + escHtml(dCls) + '">' + renderRich(row[1]) + '</span></td>' +
          '<td><span class="cb ' + escHtml(cCls) + '">' + renderRich(row[2]) + '</span></td>' +
          '<td><span class="dk ' + dk[1] + '">' + escHtml(dk[0]) + '</span></td>' +
          '</tr>';
      });
      html += '</tbody></table>';
      if (rec.note) {
        html += '<div class="lens-note">' + renderRich(rec.note) + '</div>';
      }
      if (rec.tine && rec.tine.length) {
        html += '<div class="lens-dossiers lens-tine-row"><span class="lens-dos-lbl">Tine Graph:</span>' +
          rec.tine.map(function (tp) {
            return '<a class="lens-dos-link lens-tine-link" href="../bribery-town-tine/index.html#/page/' +
              encodeURIComponent(tp[0]) + '">' + escHtml(tp[1]) + ' &rarr;</a>';
          }).join('') + '</div>';
      }
      if (rec.p && rec.p.length) {
        html += '<div class="lens-dossiers"><span class="lens-dos-lbl">Dossiers:</span>' +
          rec.p.map(function (pr) {
            return '<a class="lens-dos-link" href="../provenance/' + escHtml(pr[0]) + '.html">' +
              escHtml(pr[1]) + ' &rarr;</a>';
          }).join('') + '</div>';
      }
      if (rec.cl && rec.cl.length) {
        html += '<div class="lens-cites"><div class="lens-cites-hd">Discrete literature baseline (' + rec.cl.length + ')</div><ul>' +
          rec.cl.map(function (cl) {
            const pLink = cl.p ? ' · <a href="../provenance/' + escHtml(cl.p) + '.html">dossier</a>' : '';
            const vPart = cl.v ? ' — ' + renderRich(cl.v) : '';
            const rPart = cl.r ? ' <em>(' + renderRich(cl.r) + ')</em>' : '';
            return '<li><strong>' + renderRich(cl.c) + '</strong>' + vPart + rPart + pLink + '</li>';
          }).join('') + '</ul></div>';
      }
      lensBody.innerHTML = html;
    }

    lens.classList.add('open');
    lens.setAttribute('aria-hidden', 'false');
    lens.classList.toggle('pinned', Boolean(pinMode));
    positionLens(cellEl);
  }

  function scheduleLensHide() {
    if (pinnedCellId) return;
    clearTimeout(lensHideTimer);
    lensHideTimer = setTimeout(function () {
      if (!pinnedCellId) closeTownLens(false);
    }, 100);
  }

  if (btGrid && lens) {
    tfChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        const clicked = chip.dataset.tf;
        const current = btGrid.getAttribute('data-tf') || 'all';
        const next = (clicked !== 'all' && current === clicked) ? 'all' : clicked;
        btGrid.setAttribute('data-tf', next);
        tfChips.forEach(function (c) {
          c.setAttribute('aria-pressed', c.dataset.tf === next ? 'true' : 'false');
        });
      });
    });

    function canHoverEnter(ev) {
      if (!hoverLockUntilMove) return true;
      if (ev && (Math.abs(ev.clientX - hoverLockX) > 4 || Math.abs(ev.clientY - hoverLockY) > 4)) {
        hoverLockUntilMove = false;
        return true;
      }
      return false;
    }

    btGrid.querySelectorAll('td.bt-c[data-cell]').forEach(function (td) {
      const cid = td.getAttribute('data-cell');
      let lastTouchTs = 0;
      td.addEventListener('pointerenter', function (ev) {
        if (ev.pointerType === 'touch') { lastTouchTs = Date.now(); return; }
        if (!canHoverEnter(ev) || pinnedCellId || window.innerWidth <= 760) return;
        renderLens(td, cid, false);
      });
      td.addEventListener('mouseenter', function (ev) {
        if (Date.now() - lastTouchTs < 600) return;
        if (!canHoverEnter(ev) || pinnedCellId || window.innerWidth <= 760) return;
        renderLens(td, cid, false);
      });
      td.addEventListener('mouseleave', scheduleLensHide);
      td.addEventListener('focus', function () {
        if (suppressFocusLens) { suppressFocusLens = false; return; }
        if (pinnedCellId || window.innerWidth <= 760) return;
        renderLens(td, cid, false);
      });
      td.addEventListener('blur', scheduleLensHide);
      td.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (pinnedCellId === cid) {
          closeTownLens(true);
          return;
        }
        hoverLockUntilMove = false;
        if (pinnedEl) pinnedEl.classList.remove('is-pinned');
        pinnedCellId = cid;
        pinnedEl = td;
        td.classList.add('is-pinned');
        renderLens(td, cid, true);
      });
      td.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          td.click();
        }
      });
    });

    lens.addEventListener('mouseenter', function () { clearTimeout(lensHideTimer); });
    lens.addEventListener('mouseleave', scheduleLensHide);
    if (lensClose) {
      lensClose.addEventListener('click', function () {
        const prev = pinnedEl;
        closeTownLens(true);
        if (prev) {
          suppressFocusLens = true;
          prev.focus();
          setTimeout(function () { suppressFocusLens = false; }, 100);
        }
      });
    }
    document.addEventListener('click', function (ev) {
      const onCell = ev.target && ev.target.closest && ev.target.closest('td.bt-c[data-cell]');
      if (pinnedCellId && !lens.contains(ev.target) && !onCell) {
        closeTownLens(true);
      }
    });
    window.addEventListener('resize', function () {
      if (pinnedEl && lens.classList.contains('open')) positionLens(pinnedEl);
    });
  }
})();
