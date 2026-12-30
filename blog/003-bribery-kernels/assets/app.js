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
      const t = document.getElementById(a.getAttribute('href').slice(1));
      if (t) openDetailsFor(t);
    });
  });
  if (location.hash) {
    const t = document.getElementById(location.hash.slice(1));
    if (t) openDetailsFor(t);
  }

  /* ---------- 4. Math Placeholder Helper (100% Pre-Rendered KaTeX) ---------- */
  const MATH_MAP = window.BK_MATH || {};
  function escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function renderRich(s) {
    return escHtml(s).replace(/@@M(\d+)@@/g, function (_, idx) {
      return MATH_MAP[idx] !== undefined ? MATH_MAP[idx] : '';
    });
  }

  /* ---------- 5. Wikipedia-Style Hover & Click Glossary Popovers ---------- */
  const glossary = window.BK_GLOSSARY || {};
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
    const pw = Math.min(390, window.innerWidth - 20);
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
    if (typeof closeLens === 'function') closeLens(false);
    clearTimeout(hideTimer);
    if (!pop.classList.contains('open') || activeKey !== key) openedAt = Date.now();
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
  function bindDefLinks(scope) {
    if (!scope) return;
    scope.querySelectorAll('[data-def]').forEach(function (el) {
      if (el.dataset.defBound) return;
      el.dataset.defBound = '1';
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
  }
  bindDefLinks(document);
  document.addEventListener('click', function (ev) {
    if (!pop || !pop.classList.contains('open')) return;
    if (!pop.contains(ev.target) && !ev.target.closest('[data-def]')) {
      pop.classList.remove('open');
      activeKey = null;
    }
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
    if (lastTrigger) lastTrigger.focus();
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
  if (lb) {
    lb.addEventListener('click', function (ev) { if (ev.target === lb) closeLightbox(); });
  }

  /* ---------- 7. Interactive 3-Axis Kernelization Explorer & Magnifying Lens ---------- */
  const DATA = window.BK_DATA || null;
  const gridMount = document.getElementById('bk-grid-mount');
  const spotMount = document.getElementById('bk-spotlights-mount');
  const pillsMount = document.getElementById('bk-filter-pills');
  const axisBanner = document.getElementById('bk-axis-banner');
  const searchBox = document.getElementById('bk-search');
  const lens = document.getElementById('town-lens');

  const CODE_CLASS = {
    'O(1)': 'st-O1',
    'YES(m)': 'st-YESm',
    'YES': 'st-YES',
    'COMP': 'st-COMP',
    'TK-SEP': 'st-TKSEP',
    'TK': 'st-TK',
    'NO': 'st-NO',
    'S-NO': 'st-SNO',
    'SPLIT': 'st-SPLIT',
    'DE': 'st-DE',
    'PH': 'st-PH',
    'NFPT': 'st-NFPT',
    'OPEN': 'st-OPEN',
  };

  const AXIS_DESCS = window.BK_AXIS_DESCS || {};

  const RULE_TOOLTIPS = {
    'Scoring (any natural)': 'Natural positional scoring rules (polynomially bounded score bit-length log Δ ≤ poly(m), contrasting with arbitrary binary scoring vectors)',
    'd-Approval': 'd-Approval (each voter approves top d candidates)',
    'SP-AV': 'Sincere-Strategy Preference-Based Approval Voting (Brams & Sanver, 2006)',
    'Bucklin': 'Classic Bucklin (smallest rank with majority support)',
    'Classic Bucklin': 'Classic Bucklin (smallest rank with majority support)',
    'Destructive': 'Destructive Bribery / Margin of Victory (tracks Destructive Bribery/MoV on P-solvable rules—splitting general Destructive Swap out to Bribery Town—and tracks destructive control/swap sub-variants on NP-hard rules like Maximin, Copeland, and Schulze)',
    'Copeland^α': 'Copeland^α (α ∈ [0, 1] tie weight)',
    'Any C1 rule': 'Tournament-based C1 rules (Copeland, Slater, Top Cycle, Uncovered Set, Banks)',
    'IRV / STV': 'Instant-Runoff Voting / Single Transferable Vote',
    'STV / IRV': 'Single Transferable Vote / Instant-Runoff Voting',
    'Plurality w/ runoff': 'Standard 2-finalist Plurality with Runoff (PluRO)',
    'SNTV (mw)': 'Single Non-Transferable Vote (multiwinner)',
    'k-Borda (mw)': 'k-Borda (multiwinner)',
    'Chamberlin–Courant (mw)': 'Chamberlin–Courant (multiwinner; Approval and Borda variants)',
    'Approval (mw)': 'Multiwinner Approval Voting (AVm)',
    'SAV (mw)': 'Satisfaction Approval Voting (SAV, multiwinner)',
    'GreedyAV (mw)': 'Greedy Approval Voting (GAV, multiwinner)',
    'RAV (mw)': 'Reweighted Approval Voting (RAV, multiwinner)',
    'PAV (mw)': 'Proportional Approval Voting (PAV, multiwinner)',
    'Shift (AoN)': 'All-or-Nothing Shift Bribery',
    'CCDV (priced)': 'Constructive Control by Deleting Voters (priced)',
    'CCAV (priced)': 'Constructive Control by Adding Voters (priced)',
    'Multimode / candidate control': 'Constructive/Destructive Control by Adding/Deleting Candidates (CCAC/CCDC/DCAC/DCDC) and multimode combinations',
  };

  let curDataset = 'town';   // 'town' | 'map'
  let curAxis = 'hm_mtau';   // 'e_m' | 'e_mtau' | 'hm_mtau'
  let curFilter = 'all';
  let curQuery = '';
  let pinnedCell = null;
  let lensHideTimer = null;

  function statusCls(code) {
    return CODE_CLASS[code] || 'st-OPEN';
  }
  function variantCode(s) {
    const raw = String(s || '').trim();
    const tok = raw.split(/\s+/)[0];
    if (tok.indexOf('/') !== -1) return 'SPLIT';
    if (tok === 'P' || tok === 'O(1)') return 'O(1)';
    if (tok === 'TK*' || tok === 'TK-SEP') return 'TK-SEP';
    if (tok === 'TK') return 'TK';
    if (tok === '?' || tok === 'OPEN') return 'OPEN';
    if (tok === '±' || tok === 'SPLIT') return 'SPLIT';
    if (tok === '∄FPT' || tok === 'NFPT') return 'NFPT';
    return CODE_CLASS[tok] ? tok : 'COMP';
  }
  function variantBadgeLabel(s) {
    return String(s || '')
      .replace(/TK-SEP/g, 'TK*')
      .replace(/O\(1\)/g, 'P')
      .replace(/\bOPEN\b/g, '?')
      .replace(/\bSPLIT\b/g, '±');
  }
  function badgeHtml(code, badge) {
    return '<span class="bk-badge ' + statusCls(code) + '">' + escHtml(variantBadgeLabel(badge || code)) + '</span>';
  }

  function matchesFilter(cell, axisKey, filt) {
    const c = cell[axisKey].code;
    if (filt === 'all') return true;
    if (filt === 'p') return c === 'O(1)';
    if (filt === 'yes') return c === 'YES' || c === 'YES(m)';
    if (filt === 'tksep') {
      if (c === 'TK-SEP') return true;
      if (c === 'SPLIT') {
        if (/TK-SEP|TK\*/i.test(cell[axisKey].summary || '')) return true;
        return (cell.variants || []).some(function (v) { return /TK-SEP|TK\*/i.test(v[axisKey] || ''); });
      }
      return false;
    }
    if (filt === 'tk') {
      if (c === 'TK') return true;
      if (c === 'SPLIT') {
        if ((cell.variants || []).some(function (v) { return v[axisKey] === 'TK'; })) return true;
        const cleaned = (cell[axisKey].summary || '')
          .replace(/(?:no|even)\s+[^\s;.,)]*-query\s+TK/gi, '')
          .replace(/TK\*/gi, '');
        return /\bTK\b/.test(cleaned);
      }
      return false;
    }
    if (filt === 'no') return c === 'NO' || c === 'S-NO';
    if (filt === 'comp') return c === 'COMP' || c === 'SPLIT';
    if (filt === 'de') return c === 'DE' || c === 'PH' || c === 'NFPT';
    if (filt === 'open') return c === 'OPEN';
    if (filt === 'spot') return !!cell.spotlight;
    if (filt === 'erratum') return !!cell.erratum;
    return true;
  }

  function matchesSearch(cell, q) {
    if (!q) return true;
    const hay = (cell._search || '').toLowerCase();
    return q.split(/\s+/).every(function (tok) { return !tok || hay.indexOf(tok) !== -1; });
  }

  function closeLens(clearPin) {
    if (!lens) return;
    if (clearPin && pinnedCell) {
      pinnedCell.classList.remove('pinned');
      pinnedCell = null;
    }
    if (!pinnedCell || clearPin) {
      lens.classList.remove('open', 'pinned');
      lens.setAttribute('aria-hidden', 'true');
    }
  }

  function positionLens(anchor) {
    if (!lens || !anchor) return;
    lens.classList.add('open');
    lens.setAttribute('aria-hidden', 'false');
    if (window.innerWidth <= 760) return; // mobile docked sheet handled by CSS
    const rect = anchor.getBoundingClientRect();
    const lw = Math.min(470, window.innerWidth - 24);
    lens.style.width = lw + 'px';
    const lh = Math.min(lens.offsetHeight || 320, window.innerHeight - 80);
    let left = rect.right + 12;
    if (left + lw > window.innerWidth - 12) {
      left = rect.left - lw - 12;
    }
    left = Math.max(12, Math.min(left, window.innerWidth - lw - 12));
    let top = rect.top - 10;
    top = Math.max(64, Math.min(top, window.innerHeight - lh - 12));
    lens.style.left = left + 'px';
    lens.style.top = top + 'px';
  }

  function renderLensContent(cell, isPinned) {
    const title = cell.attack_label ? (cell.attack_label + ' × ' + cell.rule_label) : cell.title;
    const isSpot = !!cell.spotlight;
    const axObj = cell[curAxis];
    const provBadge = axObj.audit === '—'
      ? '<span class="prov-pill prov-open">Open</span>'
      : (axObj.audit === 'Published'
          ? '<span class="prov-pill prov-pub">Published Baseline</span>'
          : '<span class="prov-pill prov-aud">Cross-Model Audited</span>');
    const headerBadges =
      (isSpot ? '<span class="bk-badge st-TKSEP">★ Key result</span> ' : '') +
      (cell.erratum ? '<span class="bk-badge st-NO">Audited Erratum</span> ' : '') +
      provBadge;

    const axesStrip =
      '<div class="lens-axes-strip">' +
        ['e_m', 'e_mtau', 'hm_mtau'].map(function (ak) {
          const ao = cell[ak];
          const lbl = ak === 'e_m' ? 'Model E · poly(<i>m</i>)' : (ak === 'e_mtau' ? 'Model E · poly(<i>m</i>+<i>τ</i>)' : 'Model HM · poly(<i>m</i>+<i>τ</i>)');
          return '<div class="lens-axis-card' + (ak === curAxis ? ' is-current' : '') + '">' +
            '<div class="lens-axis-lbl">' + lbl + '</div>' +
            badgeHtml(ao.code, ao.badge) +
            '<div class="lens-axis-meta">' + renderRich(ao.thm) + '</div>' +
          '</div>';
        }).join('') +
      '</div>';

    let varTbl = '';
    if (cell.variants && cell.variants.length) {
      varTbl =
        '<table class="lens-table"><thead><tr>' +
        '<th>Variant / Regime</th><th>E(<i>m</i>)</th><th>E(<i>m</i>+<i>τ</i>)</th><th>HM</th>' +
        '</tr></thead><tbody>' +
        cell.variants.map(function (v) {
          return '<tr>' +
            '<td><strong>' + renderRich(v.regime) + '</strong><div class="lens-var-note">' + renderRich(v.note) + '</div></td>' +
            '<td>' + badgeHtml(variantCode(v.e_m), v.e_m) + '</td>' +
            '<td>' + badgeHtml(variantCode(v.e_mtau), v.e_mtau) + '</td>' +
            '<td>' + badgeHtml(variantCode(v.hm_mtau), v.hm_mtau) + '</td>' +
          '</tr>';
        }).join('') +
        '</tbody></table>';
    }

    const activeNote =
      '<div class="lens-note">' + renderRich(axObj.summary) + '</div>';

    const errBox = cell.erratum
      ? '<div class="lens-erratum"><strong>Correction:</strong> ' + renderRich(cell.erratum) + '</div>'
      : '';

    let baseHtml = '';
    if (cell.discrete || cell.continuous || cell.lit_refs) {
      baseHtml = '<div class="lens-baseline">';
      if (cell.discrete) baseHtml += '<div><strong>Discrete baseline:</strong> ' + renderRich(cell.discrete) + '</div>';
      if (cell.continuous) baseHtml += '<div><strong>Continuous relaxation:</strong> ' + renderRich(cell.continuous) + '</div>';
      if (cell.lit_refs) baseHtml += '<div><strong>Primary sources:</strong> ' + renderRich(cell.lit_refs) + ' (<a href="../../index.html#papers">ChoCo Papers index →</a>)</div>';
      if (cell.citations && cell.citations.length) {
        baseHtml += '<div><strong>Atlas provenance:</strong> ' + renderRich(cell.citations.slice(0, 3).join(' · ')) + ' (<a href="../../index.html#papers">ChoCo Papers index →</a>)</div>';
      } else if (!cell.lit_refs) {
        baseHtml += '<div><a href="../../index.html#papers">ChoCo Papers index →</a></div>';
      }
      baseHtml += '</div>';
    }

    lens.innerHTML =
      '<div class="lens-head">' +
        '<div><div class="lens-title">' + renderRich(title).replace(/\^α/g, '<sup>α</sup>').replace(/\(AoN\)/g, '(All-or-Nothing)') + '</div><div class="lens-badges">' + headerBadges + '</div></div>' +
        '<div class="lens-head-act">' +
          '<span class="lens-hint">Click cell to pin</span>' +
          '<button type="button" class="lens-close" aria-label="Close detail card">Unpin ×</button>' +
        '</div>' +
      '</div>' +
      '<div class="lens-body">' +
        axesStrip +
        varTbl +
        activeNote +
        errBox +
        baseHtml +
      '</div>';

    const btn = lens.querySelector('.lens-close');
    if (btn) btn.addEventListener('click', function () { closeLens(true); });
  }

  function showLensFor(cellObj, anchor, pin) {
    if (!lens || !cellObj) return;
    if (pop && pop.classList.contains('open')) pop.classList.remove('open');
    clearTimeout(lensHideTimer);
    if (pin) {
      if (pinnedCell && pinnedCell !== anchor) pinnedCell.classList.remove('pinned');
      pinnedCell = anchor;
      if (pinnedCell) pinnedCell.classList.add('pinned');
    }
    lens.classList.toggle('pinned', !!pinnedCell);
    renderLensContent(cellObj, !!pinnedCell);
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
  }

  function renderPills(cellList) {
    if (!pillsMount) return;
    const defs = [
      ['all', 'All'],
      ['p', 'P / O(1)'],
      ['yes', 'Many-One YES'],
      ['tksep', 'Turing only (TK*)'],
      ['tk', 'Turing kernel (TK)'],
      ['no', 'No Kernel / No poly(k)-TK'],
      ['comp', 'Split / Comp'],
      ['de', 'DE / PH / ∄FPT'],
      ['open', 'Open'],
      ['spot', '★ Key results'],
      ['erratum', 'Errata'],
    ];
    pillsMount.innerHTML = '';
    defs.forEach(function (pair) {
      const fid = pair[0];
      const lbl = pair[1];
      const cnt = cellList.filter(function (c) { return matchesFilter(c, curAxis, fid); }).length;
      if (fid !== 'all' && cnt === 0) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.filter = fid;
      b.setAttribute('aria-pressed', curFilter === fid ? 'true' : 'false');
      b.className = 'town-pill' + (curFilter === fid ? ' active' : '');
      b.textContent = lbl + ' (' + cnt + ')';
      b.addEventListener('click', function () {
        // Clicking an active filter pill toggles back to the full unfiltered grid
        curFilter = (curFilter === fid && fid !== 'all') ? 'all' : fid;
        renderExplorer();
      });
      pillsMount.appendChild(b);
    });
  }

  function renderExplorer() {
    if (!DATA || !gridMount) return;
    closeLens(true);
    if (axisBanner) {
      axisBanner.innerHTML = AXIS_DESCS[curAxis] || '';
      bindDefLinks(axisBanner);
    }
    const naLeg = document.getElementById('bk-na-legend');
    if (naLeg) {
      naLeg.textContent = curDataset === 'town' ? 'not applicable (133 in Bribery Town)' : 'not applicable (0 in Bribery Map)';
    }

    const ds = curDataset === 'town' ? DATA.bribery_town : DATA.bribery_map;
    const cellList = Object.values(ds.cells);
    if (curFilter !== 'all' && !cellList.some(function (c) { return matchesFilter(c, curAxis, curFilter); })) {
      curFilter = 'all';
    }
    renderPills(cellList);

    const tbl = document.createElement('table');
    tbl.className = 'bk-grid ' + (curDataset === 'town' ? 'is-town' : 'is-map');

    const thead = document.createElement('thead');
    const htr = document.createElement('tr');
    const corner = document.createElement('th');
    corner.className = 'bk-corner';
    corner.textContent = curDataset === 'town' ? 'Attack \\ Rule' : 'Rule \\ Attack';
    htr.appendChild(corner);

    const colItems = curDataset === 'town' ? ds.rules : ds.variants;
    const rowItems = curDataset === 'town' ? ds.attacks : ds.rules;
    colItems.forEach(function (col) {
      const th = document.createElement('th');
      th.className = 'bk-col-hdr';
      th.innerHTML = escHtml(col.label).replace(/\^α/g, '<sup>α</sup>').replace(/\^a/g, '<sup>a</sup>');
      th.title = RULE_TOOLTIPS[col.label] || col.label;
      htr.appendChild(th);
    });
    thead.appendChild(htr);
    tbl.appendChild(thead);

    const tbody = document.createElement('tbody');
    rowItems.forEach(function (row) {
      const tr = document.createElement('tr');
      const rth = document.createElement('th');
      rth.className = 'bk-row-hdr';
      rth.innerHTML = escHtml(row.label).replace(/\^α/g, '<sup>α</sup>');
      rth.title = RULE_TOOLTIPS[row.label] || row.label;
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
        const axObj = cell[curAxis];
        const ok = matchesFilter(cell, curAxis, curFilter) && matchesSearch(cell, curQuery);
        td.dataset.cell = cid;
        td.className = 'bk-cell ' + statusCls(axObj.code) + (ok ? '' : ' dimmed');
        td.tabIndex = 0;
        td.textContent = axObj.badge;
        if (cell.spotlight) {
          const sp = document.createElement('span');
          sp.className = 'bk-star';
          sp.textContent = '★';
          td.appendChild(sp);
        }
        if (cell.erratum) {
          const dot = document.createElement('span');
          dot.className = 'bk-err-dot';
          td.appendChild(dot);
        }
        td.addEventListener('mouseenter', function () {
          if (!pinnedCell) showLensFor(cell, td, false);
        });
        td.addEventListener('mouseleave', scheduleLensHide);
        td.addEventListener('focus', function () {
          if (!pinnedCell) showLensFor(cell, td, false);
        });
        td.addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (pinnedCell === td) {
            closeLens(true);
          } else {
            showLensFor(cell, td, true);
          }
        });
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    gridMount.innerHTML = '';
    gridMount.appendChild(tbl);

    // Render 4 Spotlight rows when viewing Bribery Map
    if (spotMount) {
      if (curDataset === 'map' && DATA.bribery_map.spotlights) {
        let sh = '<div class="bk-spotlights"><div class="bk-spotlights-head">Four Companion Spotlight Rows (Dodgson, Young, Binary Scoring Vectors, &amp; Pure Unit-Cost Doubly-Truncated Borda)</div><table><thead><tr><th>Problem Family</th><th>Model E · poly(<i>m</i>)</th><th>Model E · poly(<i>m</i>+<i>τ</i>)</th><th>Model HM · poly(<i>m</i>+<i>τ</i>)</th><th>Structural Takeaway</th></tr></thead><tbody>';
        DATA.bribery_map.spotlights.forEach(function (sp, idx) {
          sh += '<tr class="bk-spot-row" data-spot-idx="' + idx + '">' +
            '<td><strong>' + renderRich(sp.title) + '</strong></td>' +
            '<td>' + badgeHtml(sp.e_m.code, sp.e_m.badge) + '</td>' +
            '<td>' + badgeHtml(sp.e_mtau.code, sp.e_mtau.badge) + '</td>' +
            '<td>' + badgeHtml(sp.hm_mtau.code, sp.hm_mtau.badge) + '</td>' +
            '<td>' + renderRich(sp.note) + '</td>' +
          '</tr>';
        });
        sh += '</tbody></table></div>';
        spotMount.innerHTML = sh;
        spotMount.querySelectorAll('.bk-spot-row').forEach(function (rowEl) {
          const sp = DATA.bribery_map.spotlights[Number(rowEl.dataset.spotIdx)];
          rowEl.tabIndex = 0;
          rowEl.addEventListener('mouseenter', function () {
            if (!pinnedCell) showLensFor(sp, rowEl, false);
          });
          rowEl.addEventListener('mouseleave', scheduleLensHide);
          rowEl.addEventListener('focus', function () {
            if (!pinnedCell) showLensFor(sp, rowEl, false);
          });
          rowEl.addEventListener('click', function (ev) {
            ev.stopPropagation();
            if (pinnedCell === rowEl) {
              closeLens(true);
            } else {
              showLensFor(sp, rowEl, true);
            }
          });
        });
      } else {
        spotMount.innerHTML = '';
      }
    }
  }

  document.querySelectorAll('[data-bk-dataset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      curDataset = btn.dataset.bkDataset;
      curFilter = 'all';
      document.querySelectorAll('[data-bk-dataset]').forEach(function (b) {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      renderExplorer();
    });
  });

  document.querySelectorAll('[data-bk-axis]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      curAxis = btn.dataset.bkAxis;
      document.querySelectorAll('[data-bk-axis]').forEach(function (b) {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      renderExplorer();
    });
  });

  if (searchBox) {
    searchBox.addEventListener('input', function () {
      curQuery = searchBox.value.trim().toLowerCase();
      renderExplorer();
    });
  }

  document.addEventListener('click', function (ev) {
    if (pinnedCell && lens && !lens.contains(ev.target) && !ev.target.closest('.bk-cell') && !ev.target.closest('.bk-spot-row')) {
      closeLens(true);
    }
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      closeLightbox();
      closeLens(true);
      if (pop) pop.classList.remove('open');
      closeToc();
    }
  });

  if (DATA && gridMount) renderExplorer();

  /* ---------- 8. BibTeX Copy & Download ---------- */
  const bibCopy = document.getElementById('bib-copy');
  const bibDl = document.getElementById('bib-download');
  const bibPre = document.getElementById('bib-source');
  if (bibCopy && bibPre) {
    bibCopy.addEventListener('click', function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(bibPre.textContent).then(function () {
          const old = bibCopy.textContent;
          bibCopy.textContent = 'Copied!';
          setTimeout(function () { bibCopy.textContent = old; }, 1400);
        });
      }
    });
  }
  if (bibDl && bibPre) {
    bibDl.addEventListener('click', function () {
      const blob = new Blob([bibPre.textContent], { type: 'application/x-bibtex' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'choco-bribery-kernels.bib';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
  }
})();
