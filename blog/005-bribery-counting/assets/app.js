(function () {
  'use strict';

  /* ---------- 1. Theme Switcher (sepia / light / dark) & Header Height ---------- */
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
    try { localStorage.setItem('bc-monograph-theme', t); } catch (_) {}
  }
  let savedTheme = 'sepia';
  try {
    const s = localStorage.getItem('bc-monograph-theme');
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
      tocClose.addEventListener('click', function () { closeToc(); tocToggle.focus(); });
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

  /* ---------- 3. Anchor Jump Helper (auto-opens enclosing <details>) ---------- */
  function openDetailsFor(el) {
    let p = el;
    while (p) {
      if (p.tagName === 'DETAILS') p.open = true;
      p = p.parentElement;
    }
  }
  function jumpToAnchor(anchorId) {
    const cleanId = anchorId.replace(/^#/, '');
    const el = document.getElementById(cleanId);
    if (!el) return;
    openDetailsFor(el);
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('def-highlight');
    void el.offsetWidth;
    el.classList.add('def-highlight');
  }
  tocLinks.forEach(function (a) {
    a.addEventListener('click', function () {
      const t = document.getElementById(a.getAttribute('href').slice(1));
      if (t) openDetailsFor(t);
    });
  });
  if (location.hash) {
    const t = document.getElementById(location.hash.slice(1));
    if (t) openDetailsFor(t);
  }

  /* ---------- 4. Math Placeholder Helper (100% Pre-Rendered KaTeX) ---------- */
  const MATH_MAP = window.BC_MATH || {};
  const MATH_PLAIN = window.BC_MATH_PLAIN || [];
  function escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function renderRich(s) {
    return escHtml(s)
      .replace(/\(@@M(\d+)@@\)/g, function (_, idx) {
        return '<span class="math-paren">(' + (MATH_MAP[idx] !== undefined ? MATH_MAP[idx] : '') + ')</span>';
      })
      .replace(/@@M(\d+)@@/g, function (_, idx) {
        return MATH_MAP[idx] !== undefined ? MATH_MAP[idx] : '';
      });
  }
  function toPlainText(s) {
    return String(s || '').replace(/@@M(\d+)@@/g, function (_, idx) {
      return MATH_PLAIN[Number(idx)] !== undefined ? MATH_PLAIN[Number(idx)] : '';
    }).replace(/\s+/g, ' ').trim();
  }
  function renderTownVerticalHeader(label) {
    if (/Copeland/.test(label)) return 'Copeland<sup>α</sup>';
    if (/@@M\d+@@-Approval/.test(label)) return '<i>d</i>-Approval';
    if (/@@M\d+@@-Borda/.test(label)) return '<i>k</i>-Borda (mw)';
    return renderRich(label);
  }

  function normQuery(q) {
    return String(q || '').toLowerCase()
      .replace(/²/g, '2').replace(/³/g, '3')
      .replace(/≤/g, ' <= ').replace(/≥/g, ' >= ').replace(/≠/g, ' != ')
      .replace(/[−–]/g, '-').replace(/—/g, ' ')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_.$§#?±ταℓγεθωδσ+\-*()/><=!|\s]/g, ' ')
      .trim();
  }
  function matchesQuery(blob, q) {
    if (!q) return true;
    const hay = (blob || '').toLowerCase();
    const clean = normQuery(q);
    return clean.split(/\s+/).every(function (tok) { return !tok || hay.indexOf(tok) !== -1; });
  }

  /* ---------- 5. Wikipedia-Style Hover & Click Glossary Popovers ---------- */
  const glossary = window.BC_GLOSSARY || {};
  const pop = document.getElementById('def-popover');
  const popTerm = document.getElementById('def-pop-term');
  const popWhere = document.getElementById('def-pop-where');
  const popBody = document.getElementById('def-pop-body');
  const popJump = document.getElementById('def-pop-jump');
  let hideTimer = null;
  let activeKey = null;
  let openedAt = 0;
  let lastDefTrigger = null;
  let suppressDefFocusOpen = false;

  function hidePopover(restoreFocus) {
    if (!pop) return;
    clearTimeout(hideTimer);
    if (pop.contains(document.activeElement)) {
      if (restoreFocus && lastDefTrigger && typeof lastDefTrigger.focus === 'function') {
        suppressDefFocusOpen = true;
        try { lastDefTrigger.focus(); } finally { suppressDefFocusOpen = false; }
      } else if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
    }
    pop.classList.remove('open');
    pop.setAttribute('aria-hidden', 'true');
    activeKey = null;
  }

  function positionPopover(target) {
    const rect = target.getBoundingClientRect();
    const pw = Math.min(395, window.innerWidth - 20);
    pop.style.maxWidth = pw + 'px';
    pop.classList.add('open');
    const ph = pop.offsetHeight || 130;
    let top = rect.bottom + 8;
    if (top + ph > window.innerHeight - 10) top = Math.max(10, rect.top - ph - 8);
    let left = rect.left;
    if (left + pw > window.innerWidth - 10) left = Math.max(10, window.innerWidth - pw - 10);
    pop.style.top = top + 'px';
    pop.style.left = left + 'px';
  }
  function showPopover(target, key) {
    const entry = glossary[key];
    if (!entry || !pop) return;
    if (typeof closeLens === 'function') closeLens(true, false);
    clearTimeout(hideTimer);
    if (!pop.classList.contains('open') || activeKey !== key) openedAt = Date.now();
    activeKey = key;
    lastDefTrigger = target || null;
    popTerm.textContent = entry.term;
    popWhere.textContent = entry.where;
    popBody.innerHTML = entry.html;
    popJump.setAttribute('href', '#' + entry.anchor);
    popJump.dataset.anchor = entry.anchor;
    pop.setAttribute('aria-hidden', 'false');
    positionPopover(target);
  }
  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () { hidePopover(false); }, 180);
  }
  if (pop) {
    pop.addEventListener('mouseenter', function () { clearTimeout(hideTimer); });
    pop.addEventListener('mouseleave', scheduleHide);
    pop.addEventListener('focusin', function () { clearTimeout(hideTimer); });
    pop.addEventListener('focusout', scheduleHide);
    popJump.addEventListener('click', function (ev) {
      ev.preventDefault();
      const anc = popJump.dataset.anchor;
      hidePopover(false);
      if (anc) jumpToAnchor(anc);
    });
  }
  function bindDefLinks(scope) {
    if (!scope) return;
    scope.querySelectorAll('[data-def]').forEach(function (el) {
      if (el.dataset.defBound) return;
      el.dataset.defBound = '1';
      const key = el.getAttribute('data-def');
      el.addEventListener('mouseenter', function () { showPopover(el, key); });
      el.addEventListener('mouseleave', scheduleHide);
      el.addEventListener('focus', function () { if (!suppressDefFocusOpen) showPopover(el, key); });
      el.addEventListener('blur', scheduleHide);
      el.addEventListener('click', function (ev) {
        const entry = glossary[key];
        if (!entry) return;
        ev.preventDefault();
        if (pop && pop.classList.contains('open') && activeKey === key && (Date.now() - openedAt > 250)) {
          hidePopover(false);
          jumpToAnchor(entry.anchor);
        } else {
          showPopover(el, key);
        }
      });
    });
  }
  bindDefLinks(document);
  document.addEventListener('click', function (ev) {
    if (!pop || !pop.classList.contains('open')) return;
    if (!pop.contains(ev.target) && !ev.target.closest('[data-def]')) hidePopover(false);
  });

  /* ---------- 6. Full-Screen Figure Lightbox + Zoom ---------- */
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
    if (pop && pop.classList.contains('open')) hidePopover(false);
    closeLens(true, false);
    lastTrigger = trigger || null;
    lbTitle.textContent = title ? title.textContent : 'Figure';
    lbStage.innerHTML = '';
    lbStage.classList.remove('zoomed');
    const cloned = svg.cloneNode(true);
    cloned.querySelectorAll('marker[id]').forEach(function (mk) {
      const oldId = mk.getAttribute('id');
      const newId = oldId + '-lb';
      mk.setAttribute('id', newId);
      cloned.querySelectorAll('[marker-end],[marker-start],[marker-mid]').forEach(function (el) {
        ['marker-end', 'marker-start', 'marker-mid'].forEach(function (attr) {
          const val = el.getAttribute(attr);
          if (val === 'url(#' + oldId + ')') el.setAttribute(attr, 'url(#' + newId + ')');
        });
      });
    });
    lbStage.appendChild(cloned);
    lbCap.innerHTML = cap ? cap.innerHTML : '';
    lbCap.querySelectorAll('button.def-link').forEach(function (btn) {
      const sp = document.createElement('span');
      sp.innerHTML = btn.innerHTML;
      btn.replaceWith(sp);
    });
    if (lbZoom) lbZoom.textContent = 'Zoom +';
    lb.classList.add('open');
    lb.setAttribute('aria-hidden', 'false');
    if (lbClose) lbClose.focus();
  }
  function closeLightbox() {
    if (!lb || !lb.classList.contains('open')) return;
    if (lb.contains(document.activeElement)) {
      if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
      else if (document.activeElement && typeof document.activeElement.blur === 'function') document.activeElement.blur();
    }
    lb.classList.remove('open');
    lb.setAttribute('aria-hidden', 'true');
  }
  document.querySelectorAll('.plate').forEach(function (plate) {
    const btn = plate.querySelector('.plate-expand');
    const canvas = plate.querySelector('.plate-canvas');
    if (btn) btn.addEventListener('click', function () { openLightbox(plate, btn); });
    if (canvas) {
      canvas.style.cursor = 'zoom-in';
      canvas.addEventListener('click', function () { openLightbox(plate, btn || canvas); });
    }
  });
  if (lbZoom) {
    lbZoom.addEventListener('click', function () {
      const z = lbStage.classList.toggle('zoomed');
      lbZoom.textContent = z ? 'Reset zoom' : 'Zoom +';
    });
  }
  if (lbClose) lbClose.addEventListener('click', closeLightbox);
  if (lb) lb.addEventListener('click', function (ev) { if (ev.target === lb) closeLightbox(); });

  /* ---------- 7. Interactive Magnifying-Glass Counting Atlas ---------- */
  const DATA = window.BC_DATA || null;
  const gridMount = document.getElementById('bk-grid-mount');
  const pillsMount = document.getElementById('bk-filter-pills');
  const axisBanner = document.getElementById('bk-axis-banner');
  const searchBox = document.getElementById('bk-search');
  const lens = document.getElementById('town-lens');

  const CODE_CLASS = {
    'P_UNB': 'st-PUNB',
    'FPT_1Q': 'st-FPT1Q',
    'FPT_CONGR': 'st-FPTCONGR',
    'HM_BARV': 'st-HMBARV',
    'HM_FPTAS': 'st-HMFPTAS',
    'W1_CYC': 'st-W1CYC',
    'W1_WT': 'st-W1WT',
    'NO_FPRAS': 'st-NOFPRAS',
    'NON_SEMI': 'st-NONSEMI',
    'SPLIT_ATK': 'st-SPLITATK',
    'OPEN': 'st-OPEN',
    'NA_REG': 'st-NAREG',
  };

  const FILTER_DEFS = [
    ['all', 'All'],
    ['p_unb', 'P (Unbounded m)'],
    ['fpt_1q', 'FPT(m) Exact (1/Q)'],
    ['hm_barv', 'Model HM Barvinok FPT'],
    ['hm_fptas', 'Fixed-m FPTAS (HM / SVV)'],
    ['w1_cyc', '#W[1]-hard (Cyclotomic)'],
    ['w1_wt', '#W[1]-hard (Weights)'],
    ['no_fpras', 'No FPRAS / #P-hard'],
    ['non_semi', 'Non-Semilinear Break'],
    ['open', 'Open'],
  ];

  const DATASET_DESCS = window.BC_DS_DESCS || {};

  let curDataset = 'primary';  // 'primary' | 'town'
  let curFilter = 'all';
  let curQuery = '';
  let pinnedCell = null;
  let suppressFocusOpen = false;
  let lensHideTimer = null;

  function statusCls(code) { return CODE_CLASS[code] || 'st-OPEN'; }
  function provPillHtml(audit) {
    if (audit === 'Published') return '<span class="prov-pill prov-pub">Published Baseline</span>';
    if (audit === 'Published + Audited') return '<span class="prov-pill prov-mix">Published + Audited</span>';
    if (audit === 'Open') return '<span class="prov-pill prov-open">Open Frontier</span>';
    if (audit === 'Preliminary') return '<span class="prov-pill prov-open">Preliminary (§7.3)</span>';
    return '<span class="prov-pill prov-aud">Audited Proof</span>';
  }

  function closeLens(clearPin, restoreFocus) {
    if (!lens) return;
    const prevPin = pinnedCell;
    if (clearPin && pinnedCell) {
      pinnedCell.classList.remove('pinned');
      pinnedCell = null;
    }
    if (!pinnedCell || clearPin) {
      if (restoreFocus && prevPin && typeof prevPin.focus === 'function') {
        suppressFocusOpen = true;
        try { prevPin.focus(); } finally { suppressFocusOpen = false; }
      } else if (lens.contains(document.activeElement) && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
      lens.classList.remove('open', 'pinned');
      lens.setAttribute('aria-hidden', 'true');
    }
  }

  function positionLens(anchor) {
    if (!lens || !anchor) return;
    lens.classList.add('open');
    lens.setAttribute('aria-hidden', 'false');
    if (window.innerWidth <= 760) return;
    const rect = anchor.getBoundingClientRect();
    const lw = Math.min(540, window.innerWidth - 24);
    lens.style.width = lw + 'px';
    const lh = Math.min(lens.offsetHeight || 340, window.innerHeight - 80);
    let left = rect.right + 12;
    if (left + lw > window.innerWidth - 12) left = rect.left - lw - 12;
    left = Math.max(12, Math.min(left, window.innerWidth - lw - 12));
    let top = rect.top - 10;
    top = Math.max(64, Math.min(top, window.innerHeight - lh - 12));
    lens.style.left = left + 'px';
    lens.style.top = top + 'px';
  }

  function renderLensContent(cell) {
    const title = cell.regime_label + ' × ' + cell.rule_label;
    const badgeStrip =
      '<span class="bk-badge ' + statusCls(cell.code) + '">' + escHtml(cell.badge) + '</span>' +
      '<span class="prov-pill">' + renderRich(cell.theorem) + '</span>' +
      provPillHtml(cell.audit);

    let tblHtml = '';
    if (cell.rows && cell.rows.length) {
      tblHtml =
        '<table class="lens-table"><thead><tr>' +
        '<th>Sub-regime</th><th>Decision</th><th>Counting</th><th>Change / Status</th>' +
        '</tr></thead><tbody>' +
        cell.rows.map(function (r) {
          return '<tr>' +
            '<td><strong>' + renderRich(r.sub) + '</strong></td>' +
            '<td>' + renderRich(r.dec) + '</td>' +
            '<td>' + renderRich(r.cnt) + '</td>' +
            '<td>' + renderRich(r.status) + '</td>' +
          '</tr>';
        }).join('') +
        '</tbody></table>';
    }

    const noteHtml = cell.note ? '<div class="lens-note">' + renderRich(cell.note) + '</div>' : '';
    const citeHtml =
      '<div class="lens-baseline">' +
        (cell.cites ? '<div><strong>Citations:</strong> ' + renderRich(cell.cites) + '</div>' : '') +
        (cell.anchor ? '<div><a href="' + escHtml(cell.anchor) + '" class="lens-sec-jump">Jump to ' + escHtml(cell.theorem) + ' →</a></div>' : '') +
      '</div>';

    lens.innerHTML =
      '<div class="lens-head">' +
        '<div><div class="lens-title">' + renderRich(title) + '</div><div class="lens-badges">' + badgeStrip + '</div></div>' +
        '<div class="lens-head-act">' +
          '<span class="lens-hint">Click cell to pin</span>' +
          '<button type="button" class="lens-close" aria-label="Close detail card">Unpin ×</button>' +
        '</div>' +
      '</div>' +
      '<div class="lens-body">' + tblHtml + noteHtml + citeHtml + '</div>';

    const btn = lens.querySelector('.lens-close');
    if (btn) btn.addEventListener('click', function () { closeLens(true, true); });
    const jmp = lens.querySelector('.lens-sec-jump');
    if (jmp) {
      jmp.addEventListener('click', function (ev) {
        ev.preventDefault();
        const anc = jmp.getAttribute('href');
        closeLens(true, false);
        jumpToAnchor(anc);
      });
    }
  }

  function showLensFor(cellObj, anchor, pin) {
    if (!lens || !cellObj) return;
    if (pop && pop.classList.contains('open')) hidePopover(false);
    clearTimeout(lensHideTimer);
    if (pin) {
      if (pinnedCell && pinnedCell !== anchor) pinnedCell.classList.remove('pinned');
      pinnedCell = anchor;
      if (pinnedCell) pinnedCell.classList.add('pinned');
    }
    lens.classList.toggle('pinned', !!pinnedCell);
    renderLensContent(cellObj);
    positionLens(anchor);
  }
  function scheduleLensHide() {
    if (pinnedCell) return;
    clearTimeout(lensHideTimer);
    lensHideTimer = setTimeout(function () { closeLens(false); }, 170);
  }
  if (lens) {
    lens.addEventListener('mouseenter', function () { clearTimeout(lensHideTimer); });
    lens.addEventListener('mouseleave', scheduleLensHide);
    lens.addEventListener('focusin', function () { clearTimeout(lensHideTimer); });
    lens.addEventListener('focusout', scheduleLensHide);
  }

  function matchesFilter(cell, filt) {
    if (filt === 'all') return true;
    return Array.isArray(cell.filters) && cell.filters.indexOf(filt) !== -1;
  }

  function renderPills(cellList) {
    if (!pillsMount) return;
    const hadFocus = pillsMount.contains(document.activeElement);
    pillsMount.innerHTML = '';
    FILTER_DEFS.forEach(function (pair) {
      const fid = pair[0], lbl = pair[1];
      const cnt = cellList.filter(function (c) { return matchesFilter(c, fid); }).length;
      if (fid !== 'all' && cnt === 0) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.filter = fid;
      b.setAttribute('aria-pressed', curFilter === fid ? 'true' : 'false');
      b.className = 'town-pill' + (curFilter === fid ? ' active' : '');
      b.textContent = lbl + ' (' + cnt + ')';
      b.addEventListener('click', function () {
        curFilter = (curFilter === fid && fid !== 'all') ? 'all' : fid;
        renderExplorer();
      });
      pillsMount.appendChild(b);
    });
    if (hadFocus) {
      const activeBtn = pillsMount.querySelector('button[data-filter="' + curFilter + '"]');
      if (activeBtn) activeBtn.focus();
    }
  }

  function renderExplorer() {
    if (!DATA || !gridMount) return;
    closeLens(true);
    if (axisBanner) {
      axisBanner.innerHTML = DATASET_DESCS[curDataset] || '';
      bindDefLinks(axisBanner);
    }
    const ds = curDataset === 'town' ? DATA.town_coverage : DATA.primary_atlas;
    const cellList = Object.values(ds.cells);
    if (curFilter !== 'all' && !cellList.some(function (c) { return matchesFilter(c, curFilter); })) {
      curFilter = 'all';
    }
    renderPills(cellList);

    const tbl = document.createElement('table');
    tbl.className = 'bk-grid ' + (curDataset === 'town' ? 'is-town' : 'is-primary');

    const thead = document.createElement('thead');
    const htr = document.createElement('tr');
    const corner = document.createElement('th');
    corner.className = 'bk-corner';
    corner.textContent = curDataset === 'town' ? 'Attack \\ Rule (32 + 4 + 4)' : 'Counting Regime \\ Rule Family';
    htr.appendChild(corner);

    const colItems = curDataset === 'town' ? ds.cols : ds.rules;
    const rowItems = curDataset === 'town' ? ds.rows : ds.regimes;

    colItems.forEach(function (col) {
      const th = document.createElement('th');
      th.className = 'bk-col-hdr' + (col.group === 'extension' ? ' col-ext' : (col.group === 'breakpoint' ? ' col-brk' : ''));
      th.innerHTML = curDataset === 'town' ? renderTownVerticalHeader(col.label) : renderRich(col.label);
      th.title = toPlainText(col.tip || col.label);
      htr.appendChild(th);
    });
    thead.appendChild(htr);
    tbl.appendChild(thead);

    const tbody = document.createElement('tbody');
    rowItems.forEach(function (row) {
      const tr = document.createElement('tr');
      const rth = document.createElement('th');
      rth.className = 'bk-row-hdr';
      rth.innerHTML = renderRich(row.label);
      rth.title = toPlainText(row.tip || row.label);
      tr.appendChild(rth);

      colItems.forEach(function (col) {
        const cid = row.id + '__' + col.id;
        const cell = ds.cells[cid];
        const td = document.createElement('td');
        if (!cell) {
          td.className = 'bk-na';
          td.textContent = '·';
          td.title = 'Not applicable';
          tr.appendChild(td);
          return;
        }
        const ok = matchesFilter(cell, curFilter) && matchesQuery(cell._search, curQuery);
        td.dataset.cell = cid;
        td.className = 'bk-cell ' + statusCls(cell.code) + (ok ? '' : ' dimmed');
        td.tabIndex = 0;
        td.setAttribute('role', 'button');
        td.setAttribute('aria-label', toPlainText(cell.regime_label + ' × ' + cell.rule_label) + ': ' + cell.badge);
        td.textContent = cell.badge;
        if (cell.star) {
          const sp = document.createElement('span');
          sp.className = 'bk-star';
          sp.setAttribute('aria-hidden', 'true');
          sp.textContent = '★';
          td.appendChild(sp);
        }
        td.addEventListener('mouseenter', function () { if (!pinnedCell) showLensFor(cell, td, false); });
        td.addEventListener('mouseleave', scheduleLensHide);
        td.addEventListener('focus', function () { if (!pinnedCell && !suppressFocusOpen) showLensFor(cell, td, false); });
        td.addEventListener('blur', scheduleLensHide);
        td.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            if (pinnedCell === td) closeLens(true);
            else showLensFor(cell, td, true);
          }
        });
        td.addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (pinnedCell === td) closeLens(true);
          else showLensFor(cell, td, true);
        });
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    gridMount.innerHTML = '';
    gridMount.appendChild(tbl);
  }

  document.querySelectorAll('[data-bc-dataset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      curDataset = btn.dataset.bcDataset;
      curFilter = 'all';
      document.querySelectorAll('[data-bc-dataset]').forEach(function (b) {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      renderExplorer();
    });
  });
  if (searchBox) {
    searchBox.addEventListener('input', function () {
      curQuery = searchBox.value.trim();
      renderExplorer();
    });
  }
  document.addEventListener('click', function (ev) {
    if (pinnedCell && lens && !lens.contains(ev.target) && !ev.target.closest('.bk-cell')) {
      closeLens(true);
    }
  });

  /* ---------- 8. Interactive Searchable Theorem Catalog (§8.1) ---------- */
  const catTbody = document.getElementById('cat-tbody');
  const catPills = document.getElementById('cat-pills');
  const catSearch = document.getElementById('cat-search');
  let catFilter = 'all';
  let catQuery = '';

  function renderCatalog() {
    if (!DATA || !DATA.theorem_catalog || !catTbody) return;
    const rows = DATA.theorem_catalog;
    if (catPills) {
      const catDefs = [
        ['all', 'All'],
        ['fpt_1q', '1/Q & Presburger'],
        ['p_unb', 'P Island & SVV'],
        ['w1_cyc', 'Box & Cyclotomic #W[1]'],
        ['w1_wt', 'Weights #W[1]'],
        ['hm_barv', 'Model HM Barvinok'],
        ['hm_fptas', 'Model HM FPTAS'],
        ['no_fpras', 'No FPRAS'],
        ['non_semi', 'Non-Semilinear'],
        ['open', 'Binary Scoring'],
        ['continuous', 'Continuous'],
      ];
      catPills.innerHTML = '';
      catDefs.forEach(function (pair) {
        const fid = pair[0], lbl = pair[1];
        const cnt = rows.filter(function (r) { return fid === 'all' || r.cat === fid; }).length;
        if (fid !== 'all' && cnt === 0) return;
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.catFilter = fid;
        b.className = 'town-pill' + (catFilter === fid ? ' active' : '');
        b.setAttribute('aria-pressed', catFilter === fid ? 'true' : 'false');
        b.textContent = lbl + ' (' + cnt + ')';
        b.addEventListener('click', function () {
          catFilter = (catFilter === fid && fid !== 'all') ? 'all' : fid;
          renderCatalog();
        });
        catPills.appendChild(b);
      });
    }
    const filtered = rows.filter(function (r) {
      return (catFilter === 'all' || r.cat === catFilter) && matchesQuery(r._search, catQuery);
    });
    if (!filtered.length) {
      catTbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--muted);">No matching theorems. Clear filter or search query.</td></tr>';
      return;
    }
    catTbody.innerHTML = filtered.map(function (r) {
      return '<tr>' +
        '<td><a href="' + escHtml(r.anchor) + '" class="cat-jump"><strong>' + escHtml(r.id) + '</strong></a></td>' +
        '<td>' + renderRich(r.pillar) + '</td>' +
        '<td><strong>' + renderRich(r.title) + '</strong><br>' + renderRich(r.statement) + '</td>' +
        '<td>' + provPillHtml(r.status) + '</td>' +
      '</tr>';
    }).join('');
    catTbody.querySelectorAll('.cat-jump').forEach(function (a) {
      a.addEventListener('click', function (ev) {
        ev.preventDefault();
        jumpToAnchor(a.getAttribute('href'));
      });
    });
  }
  if (catSearch) {
    catSearch.addEventListener('input', function () {
      catQuery = catSearch.value.trim();
      renderCatalog();
    });
  }

  /* ---------- 9. Global Escape Handler ---------- */
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      if (lb && lb.classList.contains('open')) { closeLightbox(); return; }
      if (pop && pop.classList.contains('open')) { hidePopover(true); return; }
      if (lens && lens.classList.contains('open')) { closeLens(true, true); return; }
      if (tocRail && tocRail.classList.contains('open')) { closeToc(); if (tocToggle) tocToggle.focus(); }
    }
  });

  if (DATA && gridMount) renderExplorer();
  if (DATA && catTbody) renderCatalog();

  /* ---------- 10. BibTeX Copy & Download ---------- */
  const bibCopy = document.getElementById('bib-copy');
  const bibDl = document.getElementById('bib-download');
  const bibPre = document.getElementById('bib-source');
  if (bibCopy && bibPre) {
    let bibTimer = null;
    function flashCopied() {
      clearTimeout(bibTimer);
      bibCopy.textContent = 'Copied!';
      bibTimer = setTimeout(function () { bibCopy.textContent = 'Copy BibTeX'; }, 1400);
    }
    function legacyCopy(txt) {
      const ta = document.createElement('textarea');
      ta.value = txt;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { if (document.execCommand('copy')) flashCopied(); } catch (_) {}
      document.body.removeChild(ta);
    }
    bibCopy.addEventListener('click', function () {
      const txt = bibPre.textContent || '';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(flashCopied).catch(function () { legacyCopy(txt); });
      } else {
        legacyCopy(txt);
      }
    });
  }
  if (bibDl && bibPre) {
    bibDl.addEventListener('click', function () {
      const blob = new Blob([bibPre.textContent], { type: 'application/x-bibtex' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'choco-bribery-counting.bib';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
  }
})();
