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
  const MATH_MAP = window.BA_MATH || {};
  const MATH_PLAIN = window.BA_MATH_PLAIN || [];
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

  /* ---------- 5. Wikipedia-Style Hover & Click Glossary Popovers ---------- */
  const glossary = window.BA_GLOSSARY || {};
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
    hideTimer = setTimeout(function () {
      hidePopover(false);
    }, 180);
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
      el.addEventListener('focus', function () {
        if (!suppressDefFocusOpen) showPopover(el, key);
      });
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
    if (!pop.contains(ev.target) && !ev.target.closest('[data-def]')) {
      hidePopover(false);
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
  if (lb) {
    lb.addEventListener('click', function (ev) { if (ev.target === lb) closeLightbox(); });
    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Tab' || !lb.classList.contains('open')) return;
      const focusables = Array.from(lb.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'));
      if (!focusables.length) return;
      if (!lb.contains(document.activeElement)) {
        ev.preventDefault();
        focusables[ev.shiftKey ? focusables.length - 1 : 0].focus();
      } else if (ev.shiftKey && document.activeElement === focusables[0]) {
        ev.preventDefault();
        focusables[focusables.length - 1].focus();
      } else if (!ev.shiftKey && document.activeElement === focusables[focusables.length - 1]) {
        ev.preventDefault();
        focusables[0].focus();
      }
    });
  }

  /* ---------- 7. Interactive 2-Dataset × 3-Axis Approximation Explorer ---------- */
  const DATA = window.BA_DATA || null;
  const gridMount = document.getElementById('bk-grid-mount');
  const spotMount = document.getElementById('bk-spotlights-mount');
  const pillsMount = document.getElementById('bk-filter-pills');
  const axisBanner = document.getElementById('bk-axis-banner');
  const searchBox = document.getElementById('bk-search');
  const lens = document.getElementById('town-lens');

  const CODE_CLASS = {
    'P': 'st-P',
    'ADD_WINS': 'st-ADD',
    'BOTH_POS': 'st-BOTHPOS',
    'CLS_WINS': 'st-CLS',
    'SPLIT': 'st-SPLIT',
    'BOTH_NEG': 'st-NO',
    'NO': 'st-NO',
    'POLY': 'st-POLY',
    'DEC': 'st-DEC',
    'PTAS': 'st-PTAS',
    'CONST': 'st-CONST',
    'LOG': 'st-LOG',
    'SAMPLE': 'st-SAMPLE',
    'HARD': 'st-HARD',
    'OPEN': 'st-OPEN',
  };

  const AXIS_DESCS = window.BA_AXIS_DESCS || {};
  const AXIS_LEGENDS = window.BA_LEGENDS || {};
  const legendMount = document.getElementById('bk-legend');

  const HEADER_TOOLTIPS = {
    /* 10×10 Map rules & variants */
    'plurality': 'Plurality voting',
    'veto': 'Veto (anti-plurality) voting',
    'approval': 'd-Approval (each voter approves top d candidates)',
    'borda': 'Borda count',
    'bucklin': 'Classic Bucklin (smallest rank reaching strict majority; hover lenses note Simplified Bucklin splits)',
    'copeland': 'Copeland^α (α ∈ [0, 1] tie weight)',
    'maximin': 'Maximin (Simpson–Kramer) voting',
    'kemeny': 'Kemeny voting',
    'schulze': 'Schulze (beatpath) voting (Margin and Winning-Votes coincide on strict orders)',
    'stv': 'Single Transferable Vote / Instant-Runoff Voting (fixed-priority, Parallel-Universes Tie-breaking [PUT], and simultaneous elimination)',
    'bribery': 'Unit-cost unweighted whole-ballot bribery',
    'pbribery': 'Priced unweighted whole-ballot bribery ($Bribery, binary prices)',
    'wbribery': 'Unit-cost binary-weighted whole-ballot bribery',
    'wpbribery': 'Binary-weighted priced whole-ballot bribery (Weighted $Bribery)',
    'swap-unit': 'Adjacent-swap bribery with unit swap costs (= 1)',
    'swap-uniform': 'Uniform Swap Bribery (tracks both per-voter scalar q_v and symmetric pair-uniform δ(a,b))',
    'swap-arbitrary': 'General Swap Bribery (arbitrary nonnegative pair prices δ_v(a,b))',
    'shift-unit': 'Shift Bribery with unit per-position shift cost',
    'shift-aon': 'All-or-Nothing Shift Bribery (fixed price per shifted voter)',
    'destructive': 'Unit-cost Destructive Bribery / Margin of Victory (MoV)',
    /* 19×32 Bribery Town rules */
    'Plu': 'Plurality voting',
    'dAp': 'd-Approval (each voter approves top d candidates)',
    'Bor': 'Borda count',
    'Sco': 'Positional scoring rules (both natural and arbitrary binary scoring vectors)',
    'App': 'Approval voting (variable-size approval sets)',
    'SPA': 'Sincere-Strategy Preference-Based Approval Voting (SP-AV)',
    'Fal': 'Fallback voting (Classic CFal and Simplified SFal)',
    'Buc': 'Bucklin voting (Classic CBuc and Simplified SBuc)',
    'Cnd': 'Condorcet winner condition',
    'Cop': 'Copeland^α (α ∈ [0, 1] tie weight)',
    'C1': 'Tournament-based C1 rules (Copeland, Slater, Top Cycle, Uncovered Set, Banks)',
    'Mxm': 'Maximin (Simpson–Kramer) voting',
    'Kem': 'Kemeny voting',
    'Sla': 'Slater voting',
    'Dod': 'Dodgson voting (and Dodgson Score)',
    'You': 'Young voting (and Young Score)',
    'Bal': 'Baldwin iterative elimination voting',
    'Nan': 'Nanson iterative elimination voting',
    'IRV': 'Instant-Runoff Voting / Single Transferable Vote (IRV/STV)',
    'Coo': 'Coombs iterative elimination voting',
    'PluRO': '2-Finalist Plurality with Runoff (PluRO)',
    'rp': 'Ranked Pairs',
    'SNTV': 'Single Non-Transferable Vote (multiwinner)',
    'kBor': 'k-Borda (multiwinner)',
    'AVm': 'Multiwinner Approval Voting (AVm)',
    'SAV': 'Satisfaction Approval Voting (multiwinner)',
    'GAV': 'Greedy Approval Voting (multiwinner)',
    'RAV': 'Reweighted Approval Voting (multiwinner)',
    'PAV': 'Proportional Approval Voting (multiwinner)',
    'CCr': 'Chamberlin–Courant (multiwinner)',
    'referenda': 'Multiple referenda (m binary issues)',
    /* 19×32 Bribery Town attack rows */
    'winner': 'Winner determination (pure decision row except Dodgson Score and Young Score)',
    'control': 'Candidate and multimode election control (constructive/destructive adding/deleting candidates)',
    'manipulation': 'Unweighted Coalitional Manipulation (UCM, minimizing manipulators)',
    'ccdv': 'Constructive Control by Deleting Voters (unit and priced)',
    'ccav': 'Constructive Control by Adding Voters (unit and priced)',
    'micro': 'Microbribery (flipping individual pairwise comparisons)',
    'dollar': 'Priced whole-ballot bribery ($Bribery)',
    'swap': 'Swap Bribery across cost tiers (unit, uniform, additively separable, general)',
    'shift': 'Shift Bribery (unit, All-or-Nothing, and general shift prices)',
    'pw': 'Possible Winner from partial rankings (pure decision row)',
    'mixed': 'Mixed Bribery (combining swaps and threshold shifts)',
    'extension': 'Extension Bribery (completing partial ballots)',
    'support': 'Support Bribery (editing approval thresholds or approval sets)',
    'commshift': 'Committee Shift Bribery (multiwinner shift and approval-edit attacks)',
    'frugal': 'Frugal Bribery (restricting bribes to voters preferring c* to the incumbent winner)',
    'persuasion': 'k-Persuasion and Safe-Persuasion (pure decision/threshold row)',
    'combshift': 'Combinatorial Shift Bribery (divisible-bundle CS1 and atomic-bundle CS2)',
    'mov': 'Margin of Victory / Destructive Bribery',
    'lobbying': 'Lobbying in multiple referenda (whole-voter and per-issue)',
  };

  let curDataset = 'map';        // 'map' | 'town'
  let curAxis = 'contrast';      // 'contrast' | 'additive' | 'classical'
  let curFilter = 'all';
  let curQuery = '';
  let pinnedCell = null;
  let suppressFocusOpen = false;
  let lensHideTimer = null;

  function statusCls(code) {
    return CODE_CLASS[code] || 'st-SPLIT';
  }
  function badgeHtml(code, badge) {
    return '<span class="bk-badge ' + statusCls(code) + '">' + escHtml(badge || code) + '</span>';
  }
  function provPillHtml(auditVal) {
    if (auditVal === 'Published') return '<span class="prov-pill prov-pub">Published Baseline</span>';
    if (auditVal === 'New') return '<span class="prov-pill prov-new">New (Audited)</span>';
    if (auditVal === 'Open') return '<span class="prov-pill prov-open">Classical Open (§7.2)</span>';
    return '<span class="prov-pill prov-mix">Published + New (Audited)</span>';
  }

  function matchesFilter(cell, axisKey, filt) {
    const c = cell[axisKey].code;
    if (filt === 'all') return true;
    if (filt === 'p') return c === 'P';
    if (filt === 'add_wins') return cell.contrast.code === 'ADD_WINS';
    if (filt === 'both_pos') return cell.contrast.code === 'BOTH_POS';
    if (filt === 'con_poly') return cell.contrast.code === 'POLY';
    if (filt === 'cls_wins') return cell.contrast.code === 'CLS_WINS';
    if (filt === 'split') return c === 'SPLIT';
    if (filt === 'both_neg') return cell.contrast.code === 'BOTH_NEG';
    if (filt === 'con_no') return cell.contrast.code === 'NO';
    if (filt === 'poly') return cell.additive.code === 'POLY';
    if (filt === 'add_no') return cell.additive.code === 'NO';
    if (filt === 'cls_ptas') return cell.classical.code === 'PTAS';
    if (filt === 'cls_const') return cell.classical.code === 'CONST';
    if (filt === 'cls_sample') return cell.classical.code === 'SAMPLE';
    if (filt === 'cls_log') return cell.classical.code === 'LOG';
    if (filt === 'cls_hard') return cell.classical.code === 'HARD';
    if (filt === 'cls_open') return cell.classical.code === 'OPEN';
    if (filt === 'open_sub') return !!cell.open_subcase;
    if (filt === 'dec') return c === 'DEC';
    if (filt === 'pub') return cell[axisKey].audit === 'Published';
    if (filt === 'new') return cell[axisKey].audit === 'New';
    if (filt === 'mix') return cell[axisKey].audit === 'Published + New';
    if (filt === 'gamma') return !!cell.gamma_sep;
    if (filt === 'spot') return !!cell.spotlight;
    return true;
  }

  function matchesSearch(cell, q) {
    if (!q) return true;
    const hay = (cell._search || '').toLowerCase();
    const cleanQ = q.toLowerCase()
      .replace(/\{\s*1\s*,\s*m\s*\}/g, ' @@set1m@@ ')
      .replace(/\{\s*0\s*,\s*1\s*\}/g, ' @@set01@@ ')
      .replace(/c_?max\^\{?(lp|dom|pair|sing)\}?/g, 'cmax$1')
      .replace(/²/g, '2').replace(/³/g, '3').replace(/⁴/g, '4')
      .replace(/≤/g, ' <= ').replace(/≥/g, ' >= ').replace(/≠/g, ' != ').replace(/([<>!]=)/g, ' $1 ').replace(/(^|[^<>!=])([=<>])(?![=<>])/g, '$1 $2 ')
      .replace(/∈/g, ' in ').replace(/∃/g, ' exists ').replace(/∀/g, ' forall ').replace(/∞/g, ' inf ').replace(/√/g, ' sqrt ').replace(/‖/g, '|')
      .replace(/[{}_^]/g, '')
      .replace(/([)0-9])(ln|log)\b/g, '$1 $2')
      .replace(/@@set1m@@/g, 'set_1_m')
      .replace(/@@set01@@/g, 'set_0_1')
      .replace(/[·×,;:[\]⌊⌋⌈⌉≡⊆⊈∋…]/g, ' ')
      .replace(/[−–]/g, '-').replace(/—/g, ' ').replace(/≫/g, '>>').replace(/≪/g, '<<')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_.$§%?±ταℓγεθωδσ+\-*()/><=!|\s]/g, ' ')
      .trim();
    return cleanQ.split(/\s+/).every(function (tok) { return !tok || hay.indexOf(tok) !== -1; });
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
    const lw = Math.min(490, window.innerWidth - 24);
    lens.style.width = lw + 'px';
    const lh = Math.min(lens.offsetHeight || 340, window.innerHeight - 80);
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

  function renderLensContent(cell) {
    const title = cell.rule_label
      ? (curDataset === 'map'
          ? (cell.rule_label + ' × ' + cell.attack_label)
          : (cell.attack_label + ' × ' + cell.rule_label))
      : cell.title;
    const isSpot = !!cell.spotlight;
    const activeAudit = cell[curAxis].audit || cell.cls_prov;
    const clsOpenExtra = (curAxis === 'contrast' && cell.classical && cell.classical.code === 'OPEN' && activeAudit !== 'Open')
      ? ' <span class="prov-pill prov-open">Classical Open (§7.2)</span>'
      : '';
    const openSubPill = cell.open_subcase
      ? (activeAudit === 'Open'
          ? ' <span class="prov-pill prov-open">Open Additive Sub-Case (§7)</span>'
          : ' <span class="prov-pill prov-open">Open Frontier Sub-Case (§7)</span>')
      : '';
    const headerBadges =
      (isSpot ? '<span class="bk-badge st-CLS">★ Key result</span> ' : '') +
      (cell.gamma_sep ? '<span class="bk-badge st-SPLIT">γ-Split</span> ' : '') +
      provPillHtml(activeAudit) +
      clsOpenExtra +
      openSubPill;

    const axesStrip =
      '<div class="lens-axes-strip">' +
        [
          ['contrast', 'Contrast'],
          ['additive', 'Additive (E &amp; HM)'],
          ['classical', 'Classical (P ≠ NP)'],
        ].map(function (pair) {
          const ak = pair[0];
          const lbl = pair[1];
          const ao = cell[ak];
          return '<div class="lens-axis-card' + (ak === curAxis ? ' is-current' : '') + '">' +
            '<div class="lens-axis-lbl">' + lbl + '</div>' +
            badgeHtml(ao.code, ao.badge) +
          '</div>';
        }).join('') +
      '</div>';

    let priceHtml = '';
    if (!cell.is_decision && (cell.add_e_cmax || cell.add_unsc)) {
      const cells = [];
      if (cell.add_unsc) cells.push(['Unscaled / Unit', cell.add_unsc]);
      if (cell.add_cmin) cells.push(['Ratio-Free (<i>c</i><sub>min</sub>)', cell.add_cmin]);
      if (cell.add_e_cmax) cells.push(['Model E (<i>c</i><sub>max</sub>)', cell.add_e_cmax]);
      if (cell.add_hm_cmax) cells.push(['Model HM (<i>c</i><sub>max</sub>)', cell.add_hm_cmax]);
      priceHtml = '<div class="lens-price-grid">' +
        cells.map(function (kv) {
          return '<div class="lens-price-cell"><div class="lens-price-lbl">' + kv[0] + '</div><div class="lens-price-val">' + renderRich(kv[1]) + '</div></div>';
        }).join('') +
      '</div>';
    }

    let varTbl = '';
    if (cell.variants && cell.variants.length) {
      varTbl =
        '<table class="lens-table"><thead><tr>' +
        '<th>Variant / Regime</th><th>Classical</th><th>Add. E</th><th>Add. HM</th>' +
        '</tr></thead><tbody>' +
        cell.variants.map(function (v) {
          return '<tr>' +
            '<td><strong>' + renderRich(v.regime) + '</strong><div class="lens-var-note">' + renderRich(v.note) + '</div></td>' +
            '<td>' + renderRich(v.cls) + '</td>' +
            '<td>' + renderRich(v.add_e) + '</td>' +
            '<td>' + renderRich(v.add_hm) + '</td>' +
          '</tr>';
        }).join('') +
        '</tbody></table>';
    }

    const isDupAddNote = (curAxis === 'additive' && typeof cell.additive.summary === 'string' && cell.additive.summary.indexOf('Model E:') === 0 && cell.contrast && cell.contrast.summary);
    const primarySummary = isDupAddNote ? cell.contrast.summary : cell[curAxis].summary;
    const activeNote = '<div class="lens-note">' + renderRich(primarySummary) + '</div>';

    let extraHtml = '<div class="lens-baseline">';
    const hasOpenRe = /(?:\bopen\b|§7)/i;
    if (curAxis === 'contrast' && cell.classical && cell.classical.summary && cell.classical.summary !== cell.contrast.summary) {
      extraHtml += '<div><strong>Classical (P ≠ NP):</strong> ' + renderRich(cell.classical.summary) + '</div>';
    } else if (curAxis !== 'contrast' && !isDupAddNote && cell.contrast && cell.contrast.summary && cell.contrast.summary !== primarySummary) {
      const conHasOpen = hasOpenRe.test(cell.contrast.summary || '');
      extraHtml += '<div><strong>' + (conHasOpen ? 'Overview &amp; open sub-cases:' : 'Overview:') + '</strong> ' + renderRich(cell.contrast.summary) + '</div>';
    }
    if (curAxis === 'additive' && cell.open_subcase) {
      const visibleAddTxt = [primarySummary, cell.add_unsc, cell.add_cmin, cell.add_e_cmax, cell.add_hm_cmax, cell.lp_gap].join(' ');
      if (!hasOpenRe.test(visibleAddTxt) && cell.classical && cell.classical.summary && hasOpenRe.test(cell.classical.summary)) {
        extraHtml += '<div><strong>Open classical sub-case (P ≠ NP):</strong> ' + renderRich(cell.classical.summary) + '</div>';
      }
    }
    if (cell.lp_gap && cell.lp_gap !== 'N/A') {
      extraHtml += '<div><strong>LP integrality gap:</strong> ' + renderRich(cell.lp_gap) + '</div>';
    }
    if (cell.discrete) {
      extraHtml += '<div><strong>Discrete baseline:</strong> ' + renderRich(cell.discrete) + '</div>';
    }
    if (cell.continuous) {
      extraHtml += '<div><strong>Continuous relaxation:</strong> ' + renderRich(cell.continuous) + '</div>';
    }
    extraHtml += '<div><a href="../../bribery-town/index.html">Bribery Town continuous atlas →</a> · <a href="../../index.html#papers">ChoCo Papers →</a></div>';
    extraHtml += '</div>';

    lens.innerHTML =
      '<div class="lens-head">' +
        '<div><div class="lens-title">' + renderRich(title) + '</div><div class="lens-badges">' + headerBadges + '</div></div>' +
        '<div class="lens-head-act">' +
          '<span class="lens-hint">Click cell to pin</span>' +
          '<button type="button" class="lens-close" aria-label="Close detail card">Unpin ×</button>' +
        '</div>' +
      '</div>' +
      '<div class="lens-body">' +
        axesStrip +
        priceHtml +
        varTbl +
        activeNote +
        extraHtml +
      '</div>';

    const btn = lens.querySelector('.lens-close');
    if (btn) btn.addEventListener('click', function () { closeLens(true, true); });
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

  function renderPills(cellList) {
    if (!pillsMount) return;
    let defs;
    if (curAxis === 'additive') {
      defs = [
        ['all', 'All'],
        ['p', 'Exact P (+0)'],
        ['poly', '+poly(m) Additive'],
        ['split', 'Split / Non-Cloning'],
        ['add_no', 'Additive NO'],
        ['dec', 'Decision (N/A)'],
        ['new', 'New'],
        ['mix', 'Published + New'],
        ['pub', 'Published'],
        ['open_sub', 'Open Frontier (§7)'],
        ['gamma', 'γ-Ratio Split'],
        ['spot', '★ Key results'],
      ];
    } else if (curAxis === 'classical') {
      defs = [
        ['all', 'All'],
        ['p', 'Exact P'],
        ['cls_ptas', 'PTAS / FPTAS'],
        ['cls_const', 'O(1) Constant'],
        ['cls_sample', 'O(OPT + log m)'],
        ['cls_log', 'Θ(log m) / Ω(log m)'],
        ['split', 'Split'],
        ['cls_hard', 'Strong Inapprox / Hard'],
        ['cls_open', 'Open Classical (§7.2)'],
        ['dec', 'Decision (N/A)'],
        ['new', 'New'],
        ['mix', 'Published + New'],
        ['pub', 'Published'],
        ['open_sub', 'Open Frontier (§7)'],
      ];
    } else {
      defs = [
        ['all', 'All'],
        ['p', 'Exact P'],
        ['add_wins', 'Add ≫ Cls'],
        ['both_pos', 'Both+'],
        ['con_poly', '+poly (Cls ?)'],
        ['cls_wins', 'Cls ≫ Add'],
        ['split', 'Split / Phase Trans.'],
        ['both_neg', 'Both−'],
        ['con_no', 'Add NO (Cls ?)'],
        ['dec', 'Decision (N/A)'],
        ['new', 'New'],
        ['mix', 'Published + New'],
        ['pub', 'Published'],
        ['open_sub', 'Open Frontier (§7)'],
        ['gamma', 'γ-Ratio Split'],
        ['spot', '★ Key results'],
      ];
    }
    const hadPillFocus = pillsMount.contains(document.activeElement);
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
        curFilter = (curFilter === fid && fid !== 'all') ? 'all' : fid;
        renderExplorer();
      });
      pillsMount.appendChild(b);
    });
    if (hadPillFocus) {
      const activeBtn = pillsMount.querySelector('button[data-filter="' + curFilter + '"]');
      if (activeBtn) activeBtn.focus();
    }
  }

  function renderExplorer() {
    if (!DATA || !gridMount) return;
    closeLens(true);
    if (legendMount && AXIS_LEGENDS[curAxis]) {
      legendMount.innerHTML = AXIS_LEGENDS[curAxis];
      bindDefLinks(legendMount);
    }
    if (axisBanner) {
      axisBanner.innerHTML = AXIS_DESCS[curAxis] || '';
      bindDefLinks(axisBanner);
    }
    const naLeg = document.getElementById('bk-na-legend');
    if (naLeg) {
      naLeg.textContent = curDataset === 'town'
        ? 'not applicable (133 in Bribery Town; 117 decision cells marked Dec.)'
        : 'not applicable (0 in 10 × 10 Bribery Map)';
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
    corner.textContent = curDataset === 'town' ? 'Attack \\ Rule' : 'Rule \\ Variant';
    htr.appendChild(corner);

    const colItems = curDataset === 'town' ? ds.rules : ds.variants;
    const rowItems = curDataset === 'town' ? ds.attacks : ds.rules;
    colItems.forEach(function (col) {
      const th = document.createElement('th');
      th.className = 'bk-col-hdr';
      th.innerHTML = curDataset === 'town' ? renderTownVerticalHeader(col.label) : renderRich(col.label);
      th.title = HEADER_TOOLTIPS[col.id] || col.label;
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
      rth.title = HEADER_TOOLTIPS[row.id] || row.label;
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
        td.setAttribute('role', 'button');
        const plainTitle = toPlainText(curDataset === 'map'
          ? (cell.rule_label + ' × ' + cell.attack_label)
          : (cell.attack_label + ' × ' + cell.rule_label));
        td.setAttribute('aria-label', plainTitle + ': ' + axObj.badge);
        td.textContent = axObj.badge;
        if (cell.spotlight) {
          const sp = document.createElement('span');
          sp.className = 'bk-star';
          sp.setAttribute('aria-hidden', 'true');
          sp.textContent = '★';
          td.appendChild(sp);
        }
        if (cell.gamma_sep) {
          const dot = document.createElement('span');
          dot.className = 'bk-gamma-dot';
          dot.setAttribute('aria-hidden', 'true');
          td.appendChild(dot);
        }
        td.addEventListener('mouseenter', function () {
          if (!pinnedCell) showLensFor(cell, td, false);
        });
        td.addEventListener('mouseleave', scheduleLensHide);
        td.addEventListener('focus', function () {
          if (!pinnedCell && !suppressFocusOpen) showLensFor(cell, td, false);
        });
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

    if (spotMount) {
      if (curDataset === 'map' && DATA.bribery_map.spotlights) {
        let sh = '<div class="bk-spotlights"><div class="bk-spotlights-head">Six Companion Spotlight Families (Hover Any Row for Full Price-Ratio &amp; Model Details)</div><table><thead><tr><th>Spotlight Family</th><th>Contrast</th><th>Additive (E &amp; HM)</th><th>Classical (P ≠ NP)</th><th>Headline Structural Takeaway</th></tr></thead><tbody>';
        DATA.bribery_map.spotlights.forEach(function (sp, idx) {
          const spOk = matchesSearch(sp, curQuery);
          sh += '<tr class="bk-spot-row' + (spOk ? '' : ' dimmed') + '" data-spot-idx="' + idx + '">' +
            '<td><strong>' + renderRich(sp.title) + '</strong></td>' +
            '<td>' + badgeHtml(sp.contrast.code, sp.contrast.badge) + '</td>' +
            '<td>' + badgeHtml(sp.additive.code, sp.additive.badge) + '</td>' +
            '<td>' + badgeHtml(sp.classical.code, sp.classical.badge) + '</td>' +
            '<td>' + renderRich(sp.contrast.summary) + '</td>' +
          '</tr>';
        });
        sh += '</tbody></table></div>';
        spotMount.innerHTML = sh;
        spotMount.querySelectorAll('.bk-spot-row').forEach(function (rowEl) {
          const sp = DATA.bribery_map.spotlights[Number(rowEl.dataset.spotIdx)];
          rowEl.tabIndex = 0;
          rowEl.setAttribute('role', 'button');
          rowEl.setAttribute('aria-label', toPlainText(sp.title) + ': ' + sp[curAxis].badge);
          rowEl.addEventListener('mouseenter', function () {
            if (!pinnedCell) showLensFor(sp, rowEl, false);
          });
          rowEl.addEventListener('mouseleave', scheduleLensHide);
          rowEl.addEventListener('focus', function () {
            if (!pinnedCell && !suppressFocusOpen) showLensFor(sp, rowEl, false);
          });
          rowEl.addEventListener('blur', scheduleLensHide);
          rowEl.addEventListener('keydown', function (ev) {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault();
              if (pinnedCell === rowEl) closeLens(true);
              else showLensFor(sp, rowEl, true);
            }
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
      curFilter = 'all';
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
      if (lb && lb.classList.contains('open')) {
        closeLightbox();
        return;
      }
      if (pop && pop.classList.contains('open')) {
        hidePopover(true);
        return;
      }
      if (lens && lens.classList.contains('open')) {
        closeLens(true, true);
        return;
      }
      if (tocRail && tocRail.classList.contains('open')) {
        closeToc();
        if (tocToggle) tocToggle.focus();
      }
    }
  });

  if (DATA && gridMount) renderExplorer();

  /* ---------- 8. BibTeX Copy & Download ---------- */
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
      try {
        if (document.execCommand('copy')) flashCopied();
      } catch (_) {}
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
      a.download = 'choco-bribery-approx.bib';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
  }
})();
