/* ==========================================================================
   SANJAI ANALYTICS V2 APPLICATION SCRIPT
   Vertical Rail Navigation + Scroll-Spy + Button Workflows + Integrity Guard
   ========================================================================== */

(function () {
  'use strict';

  var SECTIONS = ['results', 'projects', 'cockpit', 'experience', 'skills', 'contact'];
  var LEGACY_INDEX_TO_SECTION = {
    0: 'results',
    1: 'cockpit',
    2: 'projects',
    3: 'skills',
    4: 'experience',
    5: 'contact'
  };

  /* Single Canonical DATA Integrity Object (Source of Truth) */
  var DATA = window.SA_PORTFOLIO_DATA = {
    person: {
      name: 'Sanjai Ram M',
      jobTitle: 'Data Analyst & BI Specialist',
      city: 'Chennai',
      region: 'Tamil Nadu',
      country: 'IN',
      email: 'sanjairam1179@gmail.com',
      phone: '+91 9445780179',
      alumniOf: 'Guru Nanak College',
      cgpa: '8.6 / 10',
      hsc: '85.0% (Distinction)',
      github: 'https://github.com/sanj2006-ram',
      linkedin: 'https://www.linkedin.com/in/sanjai-ram-395627304'
    },
    facts: {
      rawSales: 13198,
      cleanSales: 12800,
      daxTotal: 47,
      daxSales: 18,
      daxOpex: 15,
      daxInventory: 14,
      speedupSales: 47.94,
      speedupOpex: 154.35,
      speedupInventory: 963.25,
      opexVouchers: 5173,
      opexValid: 5038,
      invMovements: 36797,
      orders: 12299,
      netRevenueCr: 52.77,
      yoyPct: 8.03,
      sqlMs: 12.435,
      defaultRevenue: 180000,
      defaultMargin: 32,
      defaultRepeat: 40
    }
  };

  var REDUCED_MOTION = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var IS_COARSE_POINTER = !!(window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches);

  var deckTrack = null;
  var lastFocusedTrigger = null;

  /* --------------------------------------------------------------------------
     1. ANALYTICS HELPER (Fires custom event + gtag if configured)
     -------------------------------------------------------------------------- */
  function trackEvent(eventName, payload) {
    try {
      window.dispatchEvent(new CustomEvent('sa:analytics', { detail: { event: eventName, payload: payload || {} } }));
      if (typeof window.gtag === 'function') {
        window.gtag('event', eventName, payload || {});
      }
    } catch (e) {}
  }

  /* --------------------------------------------------------------------------
     2. THEME PERSISTENCE (data-theme on <html>, saved as sa_theme)
     -------------------------------------------------------------------------- */
  function updateThemeUI(theme) {
    var nextLabel = theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode';
    var btns = [document.getElementById('btn-theme-toggle'), document.getElementById('btn-mobile-theme')];
    btns.forEach(function (b) {
      if (!b) return;
      b.setAttribute('aria-label', nextLabel);
      b.setAttribute('title', nextLabel);
    });
    var metaTheme = document.querySelector('meta[name="theme-color"]:not([media])') || document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#121010' : '#FAF7F2');
    }
  }

  function initTheme() {
    var stored = null;
    try {
      stored = localStorage.getItem('sa_theme');
    } catch (e) {}
    var theme = (stored === 'light' || stored === 'dark')
      ? stored
      : ((window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark');
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.dataset.theme = theme;
    updateThemeUI(theme);
  }

  window.toggleTheme = function () {
    var current = document.documentElement.getAttribute('data-theme') || 'dark';
    var next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('sa_theme', next);
    } catch (e) {}
    updateThemeUI(next);
    announce('Switched to ' + next + ' theme');

    // Replay chart bar growth animation on theme toggle
    if (!REDUCED_MOTION) {
      document.querySelectorAll('.cockpit-bar-fill').forEach(function (bar) {
        bar.style.animation = 'none';
        void bar.offsetHeight;
        bar.style.animation = '';
      });
    }
  };

  /* --------------------------------------------------------------------------
     3. NAVIGATION, SMOOTH SCROLL & INTERSECTIONOBSERVER SCROLL-SPY
     -------------------------------------------------------------------------- */
  function announce(msg) {
    var region = document.getElementById('sa-live-announcer');
    if (region) region.textContent = msg || '';
  }

  function setActiveNav(sectionId) {
    var activeIdx = SECTIONS.indexOf(sectionId);
    if (activeIdx < 0) activeIdx = 0;

    var nav = document.getElementById('rail-stepper-nav');
    if (nav) {
      var progress = SECTIONS.length > 1 ? (activeIdx / (SECTIONS.length - 1)) : 0;
      nav.style.setProperty('--nav-progress', String(progress));
    }

    document.querySelectorAll('[data-nav]').forEach(function (link) {
      var linkSec = link.getAttribute('data-nav');
      var linkIdx = SECTIONS.indexOf(linkSec);
      var active = linkSec === sectionId;
      var passed = linkIdx !== -1 && linkIdx < activeIdx;
      link.classList.toggle('is-active', active);
      link.classList.toggle('is-passed', passed);
      if (active) {
        link.setAttribute('aria-current', 'true');
        if (link.classList.contains('mobile-nav-pill') && link.scrollIntoView) {
          try {
            link.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          } catch (e) {}
        }
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function initISTClock() {
    function renderIST() {
      var txt = '--:-- IST local time';
      try {
        var fmt = new Intl.DateTimeFormat('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        });
        txt = fmt.format(new Date()) + ' IST local time';
      } catch (e) {}
      var r = document.getElementById('rail-ist-clock');
      var m = document.getElementById('mobile-ist-clock');
      if (r) r.textContent = txt;
      if (m) m.textContent = txt;
    }
    renderIST();
    setInterval(renderIST, 30000);
  }

  window.toggleFooterDisclosure = function (kind) {
    var kinds = ['privacy', 'terms'];
    var target = document.getElementById('footer-disclosure-' + kind);
    if (!target) return;
    var wasOpen = target.classList.contains('is-open');

    kinds.forEach(function (k) {
      var panel = document.getElementById('footer-disclosure-' + k);
      var trigger = document.getElementById('btn-footer-' + k);
      var shouldOpen = (k === kind) && !wasOpen;
      if (panel) {
        panel.classList.toggle('is-open', shouldOpen);
        panel.setAttribute('aria-hidden', shouldOpen ? 'false' : 'true');
        if (shouldOpen) panel.removeAttribute('inert');
        else panel.setAttribute('inert', '');
        panel.querySelectorAll('button, a').forEach(function (el) {
          el.setAttribute('tabindex', shouldOpen ? '0' : '-1');
        });
      }
      if (trigger) {
        trigger.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
      }
    });
    announce(wasOpen ? (kind + ' disclosure closed') : (kind + ' disclosure expanded'));
  };

  var manualNavLockUntil = 0;

  window.scrollToSection = function (sectionId, updateHash) {
    var target = document.getElementById(sectionId);
    if (!target) return;
    manualNavLockUntil = Date.now() + (REDUCED_MOTION ? 50 : 750);
    setActiveNav(sectionId);
    target.scrollIntoView({ behavior: REDUCED_MOTION ? 'auto' : 'smooth', block: 'start' });
    if (updateHash !== false && window.history && window.history.replaceState) {
      try {
        window.history.replaceState(null, '', '#' + sectionId);
      } catch (e) {}
    }
  };

  // Preserved legacy screen index bridge for command palette / inline handlers
  window.goToScreen = function (idx, updateHash) {
    var sec = LEGACY_INDEX_TO_SECTION[idx] || 'results';
    window.scrollToSection(sec, updateHash);
  };

  function initScrollSpy() {
    var navLinks = document.querySelectorAll('[data-nav]');
    navLinks.forEach(function (link) {
      link.addEventListener('click', function (e) {
        var targetId = link.getAttribute('data-nav');
        if (targetId) {
          e.preventDefault();
          window.scrollToSection(targetId, true);
        }
      });
    });

    if ('IntersectionObserver' in window) {
      var observer = new IntersectionObserver(function (entries) {
        if (Date.now() < manualNavLockUntil) return;
        var visible = entries.filter(function (en) { return en.isIntersecting; });
        if (!visible.length) return;
        visible.sort(function (a, b) { return b.intersectionRatio - a.intersectionRatio; });
        var id = visible[0].target.id;
        if (SECTIONS.indexOf(id) !== -1) {
          setActiveNav(id);
        }
      }, { rootMargin: '-20% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] });

      SECTIONS.forEach(function (id) {
        var el = document.getElementById(id);
        if (el) observer.observe(el);
      });
    }

    window.addEventListener('scroll', function () {
      var docEl = document.documentElement;
      var progEl = document.getElementById('sa-top-prog');
      if (progEl) {
        var frac = docEl.scrollTop / Math.max(1, docEl.scrollHeight - docEl.clientHeight);
        progEl.style.transform = 'scaleX(' + Math.min(1, Math.max(0, frac)).toFixed(4) + ')';
      }
      if (Date.now() < manualNavLockUntil) return;
      if (window.scrollY <= 36) {
        setActiveNav('results');
      } else if ((window.innerHeight + window.scrollY) >= (docEl.scrollHeight - 24)) {
        setActiveNav('contact');
      }
    }, { passive: true });

    var hash = (window.location.hash || '').replace('#', '');
    if (SECTIONS.indexOf(hash) !== -1) {
      setTimeout(function () { window.scrollToSection(hash, false); }, 50);
    }
  }

  /* --------------------------------------------------------------------------
     4. INTERSECTIONOBSERVER REVEALS & 900MS RESULT COUNT-UP
     -------------------------------------------------------------------------- */
  function animateCountUp(el) {
    if (!el || el.dataset.counted === '1') return;
    el.dataset.counted = '1';
    var target = parseFloat(el.dataset.target || '0');
    var decimals = parseInt(el.dataset.decimals || '0', 10);
    var suffix = el.dataset.suffix || '';
    if (REDUCED_MOTION) {
      el.textContent = decimals > 0 ? target.toFixed(decimals) + suffix : Math.round(target).toLocaleString('en-US') + suffix;
      return;
    }

    var duration = 900;
    var start = performance.now();
    function tick(now) {
      var progress = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - progress, 3);
      var val = target * eased;
      el.textContent = decimals > 0
        ? val.toFixed(decimals) + suffix
        : Math.round(val).toLocaleString('en-US') + suffix;
      if (progress < 1) {
        requestAnimationFrame(tick);
      } else {
        el.textContent = decimals > 0
          ? target.toFixed(decimals) + suffix
          : Math.round(target).toLocaleString('en-US') + suffix;
      }
    }
    requestAnimationFrame(tick);
  }

  function initRevealsAndCounters() {
    var reveals = document.querySelectorAll('.sa-reveal');
    if (REDUCED_MOTION || !('IntersectionObserver' in window)) {
      reveals.forEach(function (el) { el.classList.add('is-visible'); });
      document.querySelectorAll('.js-countup').forEach(animateCountUp);
      return;
    }

    var revealObs = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        entry.target.querySelectorAll('.js-countup').forEach(animateCountUp);
        obs.unobserve(entry.target);
      });
    }, { threshold: 0.08 });

    reveals.forEach(function (el, idx) {
      el.style.setProperty('--reveal-delay', (idx * 60) + 'ms');
      revealObs.observe(el);
    });
  }

  /* --------------------------------------------------------------------------
     5. BUTTON WORKFLOWS (Download Resume, Call, Adaptive Email, Toast)
     -------------------------------------------------------------------------- */
  window.showToast = function (msg) {
    var toast = document.getElementById('toast-message-pill');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(function () {
      toast.classList.remove('show');
    }, 2400);
  };

  window.printResume = function () {
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
      window.open('/Sanjai_Ram_M_Resume.pdf', '_blank', 'noopener');
      return;
    }
    var f = document.createElement('iframe');
    f.src = '/resume.html?view=page';
    f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    f.onload = function () {
      setTimeout(function () {
        try {
          f.contentWindow.focus();
          f.contentWindow.print();
        } catch (e) {}
      }, 300);
    };
    document.body.appendChild(f);
    setTimeout(function () {
      if (f.parentNode) f.parentNode.removeChild(f);
    }, 60000);
  };

  window.handleResumeDownload = function (btn) {
    if (!btn) return;
    if (btn.getAttribute('aria-busy') === 'true') return; // ignore repeat clicks

    var labelEl = btn.querySelector('.btn-label');
    var originalText = labelEl ? labelEl.textContent : 'Download resume';
    var lockedWidth = Math.ceil(btn.getBoundingClientRect().width);
    if (lockedWidth > 0) {
      btn.style.width = lockedWidth + 'px';
    }

    btn.setAttribute('aria-busy', 'true');
    if (labelEl) labelEl.textContent = 'Preparing';

    trackEvent('resume_download', { source: btn.id || 'action-bar' });

    setTimeout(function () {
      if (labelEl) labelEl.textContent = 'Ready';
      window.printResume();
      window.showToast('Resume print/PDF dialog opened');
      announce('Resume PDF ready');

      setTimeout(function () {
        if (labelEl) labelEl.textContent = originalText;
        btn.removeAttribute('aria-busy');
        btn.style.width = '';
      }, 2600);
    }, 500);
  };

  function initAdaptiveLinks() {
    document.querySelectorAll('.js-email-link').forEach(function (a) {
      if (IS_COARSE_POINTER && a.dataset.mailto) {
        a.setAttribute('href', a.dataset.mailto);
        a.removeAttribute('target');
      }
    });

    document.querySelectorAll('.js-call-btn').forEach(function (el) {
      el.addEventListener('click', function (e) {
        if (IS_COARSE_POINTER) return; // Allow tel: natively on phones
        e.preventDefault();
        var phone = '+91 9445780179';
        var finishCopy = function () {
          window.showToast('Phone number copied: ' + phone);
          var label = el.querySelector('.btn-label');
          if (label) {
            var orig = label.textContent;
            label.textContent = 'Copied';
            setTimeout(function () { label.textContent = orig; }, 1500);
          }
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(phone).then(finishCopy).catch(finishCopy);
        } else {
          fallbackCopy(phone);
          finishCopy();
        }
      });
    });
  }

  /* --------------------------------------------------------------------------
     6. PROJECTS FILTERING (Single Select, 150ms fade, Arrow Keys) & CASE STUDY
     -------------------------------------------------------------------------- */
  var CASE_STUDIES = {
    sales: {
      title: 'Sales and revenue analytics pipeline',
      eyebrow: 'BI & SQL CASE STUDY · SEED=2026',
      repo: 'https://github.com/sanj2006-ram/sales-revenue-analytics-pipeline',
      question: 'How do regional commercial teams unify inconsistent CSV sales exports (5 date formats, dirty INR currency text, embedded cities, and duplicate customers) without rebuilding manual spreadsheets every review cycle?',
      data: 'Synthetic seeded dataset (SEED=2026): 13,198 raw transaction lines across Chennai, Bangalore, Coimbatore, and Hyderabad (FY 2024–25 and FY 2025–26, Apr–Mar), plus 150 intentional fault records.',
      method: 'Python ETL and Power Query M normalize dates to ISO-8601, extract INR currency values, split cities, consolidate 360 canonical customer entities, deduplicate 248 repeated order lines, quarantine 150 malformed lines (0 drop delta), and load 12,800 valid rows into a 3NF MySQL/SQLite star schema paired with 18 DAX measures.',
      result: 'Realized revenue ₹52.77 Cr across 12,299 fulfilled orders (32.01% gross margin, +8.03% YoY). Indexed SQL 4-view reporting cycles averaged 84.34 ms vs 4,043.05 ms unindexed CSV scans (47.94x speedup), verified by 6 passing unit tests.'
    },
    opex: {
      title: 'Departmental OPEX Variance & Budget Allocation Model',
      eyebrow: 'FINANCE & TALLY CASE STUDY · SEED=2026',
      repo: 'https://github.com/sanj2006-ram/opex-variance-budget-allocation',
      question: 'How can finance controllers reconcile Tally Prime Dr/Cr voucher exports against monthly departmental OPEX budgets and flag >=10% threshold overruns consistently?',
      data: 'Synthetic seeded dataset (SEED=2026): 5,173 simulated Tally Daybook vouchers (Debit postings + Credit Note offsets) and 912 monthly budget lines across 6 cost centers and 16 GL expense accounts (FY 2024–26).',
      method: 'Normalized Tally Dr (+) / Cr (-) accounting signs, standardized aliases (distinguishing Ops & Logistics vs People Ops), quarantined 60 malformed vouchers, tied out Trial Balance net sums, and authored 15 DAX measures in Indian FY Apr–Mar.',
      result: 'Reconciled 5,038 valid vouchers totaling ₹11.32 Cr net actual vs ₹10.84 Cr budget (+4.44% overall variance), flagging 223 Critical Overrun lines (including CC-OPS +14.78%) at 154.35x query speedup (5 unit tests passing).'
    },
    inventory: {
      title: 'Retail Inventory Turnover & Stockout Prevention Engine',
      eyebrow: 'SUPPLY CHAIN CASE STUDY · SEED=2026',
      repo: 'https://github.com/sanj2006-ram/retail-inventory-stockout-engine',
      question: 'How can multi-hub retail stores minimize both unmet stockout losses and 18% annual inventory carrying costs when supplier lead times slip?',
      data: 'Synthetic seeded dataset (SEED=2026): 36,797 raw SKU movement entries and 1,671 replenishment POs across 4 South India stores x 24 SKUs over 365 days (FY 2024–25).',
      method: 'Reconstructed daily Store x SKU inventory balances after quarantining 80 malformed movements (36,264 valid), calculated 95% service-level Safety Stock (z=1.65) and Reorder Points via SQL CTEs + Pareto ABC window functions, paired with 14 DAX measures.',
      result: 'Quantified 21.76x turnover (16.77 days on hand), 98.96% fill rate (2,477 unmet stockout units), ₹12.06L annual holding cost, 19 Reorder Alerts, and 2 active Stockouts at 963.25x query speedup (4 unit tests passing).'
    }
  };

  window.filterProjects = function (cat, clickedBtn) {
    var chips = document.querySelectorAll('.filter-chips-group .chip');
    chips.forEach(function (c) {
      var active = c.getAttribute('data-filter') === cat;
      c.classList.toggle('is-active', active);
      c.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    var list = document.getElementById('projects-list');
    var countEl = document.getElementById('projects-visible-count');
    var items = list ? list.querySelectorAll('[data-category]') : [];

    var applyFilter = function () {
      var visibleCount = 0;
      items.forEach(function (item) {
        var cats = (item.getAttribute('data-category') || '').split(/\s+/);
        var show = (cat === 'all') || (cats.indexOf(cat) !== -1);
        if (show) {
          item.removeAttribute('hidden');
          visibleCount += 1;
        } else {
          item.setAttribute('hidden', '');
        }
      });
      if (countEl) countEl.textContent = visibleCount + ' of ' + items.length;
    };

    if (REDUCED_MOTION || !list) {
      applyFilter();
      return;
    }

    list.classList.remove('is-filtered-in');
    list.classList.add('is-filtering');
    setTimeout(function () {
      applyFilter();
      list.classList.remove('is-filtering');
      list.classList.add('is-filtered-in');
    }, 150);
  };

  function initFilterKeyboardNav() {
    var chips = Array.prototype.slice.call(document.querySelectorAll('.filter-chips-group .chip'));
    chips.forEach(function (chip, idx) {
      chip.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          var dir = e.key === 'ArrowRight' ? 1 : -1;
          var next = chips[(idx + dir + chips.length) % chips.length];
          next.focus();
          next.click();
        }
      });
    });
  }

    var BENCHMARK_MODES = {
      speedup: {
        sales: { scale: Math.log10(DATA.facts.speedupSales) / 3, label: DATA.facts.speedupSales + 'x speedup' },
        opex: { scale: Math.log10(DATA.facts.speedupOpex) / 3, label: DATA.facts.speedupOpex + 'x speedup' },
        inventory: { scale: Math.log10(DATA.facts.speedupInventory) / 3, label: DATA.facts.speedupInventory + 'x speedup' }
      },
      volume: {
        sales: { scale: DATA.facts.rawSales / DATA.facts.invMovements, label: DATA.facts.rawSales.toLocaleString('en-US') + ' rows' },
        opex: { scale: DATA.facts.opexVouchers / DATA.facts.invMovements, label: DATA.facts.opexVouchers.toLocaleString('en-US') + ' vouchers' },
        inventory: { scale: 1, label: DATA.facts.invMovements.toLocaleString('en-US') + ' movements' }
      }
    };

    window.setBenchmarkMode = function (mode, btn) {
      var card = document.getElementById('benchmarks-card');
      var cfg = BENCHMARK_MODES[mode];
      if (!card || !cfg) return;
      card.setAttribute('data-mode', mode);
      card.querySelectorAll('.segmented-btn').forEach(function (b) {
        var active = b.getAttribute('data-bench') === mode;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      ['sales', 'opex', 'inventory'].forEach(function (k) {
        var bar = document.getElementById('bench-bar-' + k);
        var val = document.getElementById('bench-val-' + k);
        if (bar) bar.style.setProperty('--bench-scale', String(cfg[k].scale));
        if (val) val.textContent = cfg[k].label;
      });
      announce('Benchmarks switched to ' + mode + ' view');
    };

    window.toggleCaseStudy = function (key, triggerEl) {
      var panel = document.getElementById('cs-panel-' + key);
      if (!panel) return;
      var willOpen = !panel.classList.contains('is-open');
      panel.classList.toggle('is-open', willOpen);
      panel.setAttribute('aria-hidden', willOpen ? 'false' : 'true');
      if (willOpen) panel.removeAttribute('inert');
      else panel.setAttribute('inert', '');
      if (triggerEl) {
        triggerEl.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        var lbl = triggerEl.querySelector('.btn-label');
        if (lbl) lbl.textContent = willOpen ? 'Hide case study' : 'Case study';
      }
      announce(key + ' case study ' + (willOpen ? 'expanded' : 'collapsed'));
    };

    window.toggleExperienceResponsibilities = function (btn) {
      var panel = document.getElementById('exp-resp-accordion');
      if (!panel) return;
      var willOpen = !panel.classList.contains('is-open');
      panel.classList.toggle('is-open', willOpen);
      panel.setAttribute('aria-hidden', willOpen ? 'false' : 'true');
      if (willOpen) panel.removeAttribute('inert');
      else panel.setAttribute('inert', '');
      if (btn) {
        btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        var lbl = btn.querySelector('.btn-label');
        if (lbl) lbl.textContent = willOpen ? 'Hide responsibilities' : 'Show responsibilities';
      }
      announce('Internship responsibilities ' + (willOpen ? 'expanded' : 'collapsed'));
    };

    var PROJECT_TITLES = {
      sales: 'Sales Pipeline',
      opex: 'OPEX Variance',
      inventory: 'Inventory Engine'
    };

    function initSkillLinking() {
      var chips = Array.prototype.slice.call(document.querySelectorAll('.skill-chip'));
      var cards = Array.prototype.slice.call(document.querySelectorAll('.project-linkable[data-project]'));
      var status = document.getElementById('skills-match-status');
      if (!chips.length || !cards.length) return;

      var pinnedChip = null;

      function applyMatch(chip) {
        if (!chip) {
          cards.forEach(function (c) {
            c.classList.remove('is-dimmed', 'is-linked-highlight');
          });
          if (status) status.textContent = 'Hover, focus, or click a skill chip to highlight matching projects.';
          return;
        }
        var raw = (chip.getAttribute('data-projects') || '').split(',').filter(Boolean);
        var names = raw.map(function (k) { return PROJECT_TITLES[k] || k; });
        cards.forEach(function (c) {
          var proj = c.getAttribute('data-project');
          var matched = raw.indexOf(proj) !== -1;
          c.classList.toggle('is-linked-highlight', matched);
          c.classList.toggle('is-dimmed', !matched);
        });
        if (status) {
          status.textContent = 'Used in: ' + names.join(', ') + ' (' + chip.getAttribute('data-skill') + ')';
        }
      }

      chips.forEach(function (chip) {
        chip.addEventListener('mouseenter', function () {
          if (!pinnedChip) applyMatch(chip);
        });
        chip.addEventListener('mouseleave', function () {
          if (!pinnedChip) applyMatch(null);
        });
        chip.addEventListener('focus', function () {
          if (!pinnedChip) applyMatch(chip);
        });
        chip.addEventListener('blur', function () {
          if (!pinnedChip) applyMatch(null);
        });
        chip.addEventListener('click', function () {
          var wasPinned = (pinnedChip === chip);
          chips.forEach(function (other) {
            other.classList.remove('is-pinned');
            other.setAttribute('aria-pressed', 'false');
          });
          if (wasPinned) {
            pinnedChip = null;
            applyMatch(null);
          } else {
            pinnedChip = chip;
            chip.classList.add('is-pinned');
            chip.setAttribute('aria-pressed', 'true');
            applyMatch(chip);
          }
        });
      });
    }

  window.openCaseStudy = function (key, triggerEl) {
    var cs = CASE_STUDIES[key];
    if (!cs) return;
    lastFocusedTrigger = triggerEl || document.activeElement;
    var titleEl = document.getElementById('cs-modal-title');
    var eyebrowEl = document.getElementById('cs-modal-eyebrow');
    var bodyEl = document.getElementById('cs-modal-body');
    var ghEl = document.getElementById('cs-modal-github');

    if (titleEl) titleEl.textContent = cs.title;
    if (eyebrowEl) eyebrowEl.textContent = cs.eyebrow;
    if (ghEl) ghEl.setAttribute('href', cs.repo);
    if (bodyEl) {
      bodyEl.innerHTML = [
        '<div><strong>Question:</strong> ' + cs.question + '</div>',
        '<div><strong>Data:</strong> ' + cs.data + '</div>',
        '<div><strong>Method:</strong> ' + cs.method + '</div>',
        '<div><strong>Result:</strong> ' + cs.result + '</div>'
      ].join('');
    }
    window.openModal('modal-case-study', lastFocusedTrigger);
  };

  /* --------------------------------------------------------------------------
     7. COCKPIT INTERACTIVITY (Series Toggle, Data Table, Sliders, DAX, SQL)
     -------------------------------------------------------------------------- */
  function formatINR(val) {
    var rounded = Math.round(val || 0);
    var s = rounded.toString();
    var lastThree = s.substring(s.length - 3);
    var otherNumbers = s.substring(0, s.length - 3);
    if (otherNumbers !== '') lastThree = ',' + lastThree;
    return '₹' + otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;
  }

  window.setCockpitSeries = function (series, btn) {
    var grid = document.getElementById('cockpit-bars-grid');
    var card = document.getElementById('cockpit');
    if (grid) grid.setAttribute('data-series', series);
    if (card) {
      card.querySelectorAll('.segmented-btn[data-series]').forEach(function (b) {
        var active = b.getAttribute('data-series') === series;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }
    announce('Cockpit series set to ' + series);
  };

  window.toggleChartDataTable = function (btn) {
    var wrap = document.getElementById('cockpit-data-table-wrap');
    if (!wrap || !btn) return;
    var isHidden = wrap.hasAttribute('hidden');
    if (isHidden) {
      wrap.removeAttribute('hidden');
      btn.setAttribute('aria-pressed', 'true');
      btn.classList.add('is-active');
    } else {
      wrap.setAttribute('hidden', '');
      btn.setAttribute('aria-pressed', 'false');
      btn.classList.remove('is-active');
    }
  };

  window.recalculateSimulation = function () {
    var revSlider = document.getElementById('range-rev');
    var marginSlider = document.getElementById('range-margin');
    var retSlider = document.getElementById('range-ret');
    if (!revSlider || !marginSlider || !retSlider) return;

    var revenue = parseFloat(revSlider.value);
    var marginPct = parseFloat(marginSlider.value) / 100;
    var retentionPct = parseFloat(retSlider.value) / 100;

    [revSlider, marginSlider, retSlider].forEach(function (sl) {
      var mn = parseFloat(sl.min || '0');
      var mx = parseFloat(sl.max || '100');
      var pct = mx > mn ? (((parseFloat(sl.value) - mn) / (mx - mn)) * 100).toFixed(2) + '%' : '0%';
      sl.style.setProperty('--v', pct);
    });

    var revFmt = formatINR(revenue);
    var marginText = marginSlider.value + '%';
    var retText = retSlider.value + '%';

    revSlider.setAttribute('aria-valuetext', revFmt);
    marginSlider.setAttribute('aria-valuetext', marginText);
    retSlider.setAttribute('aria-valuetext', retText);

    var revDisp = document.getElementById('ctrl-rev-display');
    var mDisp = document.getElementById('ctrl-margin-display');
    var rDisp = document.getElementById('ctrl-ret-display');
    if (revDisp) revDisp.textContent = revFmt;
    if (mDisp) mDisp.textContent = marginText;
    if (rDisp) rDisp.textContent = retText;

    var netProfit = revenue * marginPct;
    var retRev = revenue * retentionPct;

    var kpiMargin = document.getElementById('kpi-margin-pct');
    var kpiProfit = document.getElementById('kpi-net-profit');
    var kpiRet = document.getElementById('kpi-retention-gmv');
    if (kpiMargin) kpiMargin.textContent = (marginPct * 100).toFixed(1) + '%';
    if (kpiProfit) kpiProfit.textContent = formatINR(netProfit);
    if (kpiRet) kpiRet.textContent = formatINR(retRev);

    var daxM = document.getElementById('dax-margin-param');
    var daxR = document.getElementById('dax-retention-param');
    if (daxM) daxM.textContent = marginPct.toFixed(2);
    if (daxR) daxR.textContent = retentionPct.toFixed(2);

    var junRevBar = document.getElementById('cockpit-bar-jun-rev');
    var junProfitBar = document.getElementById('cockpit-bar-jun-profit');
    if (junRevBar) {
      var revHeightPct = Math.min(100, Math.max(18, Math.round((revenue / 220000) * 90)));
      junRevBar.style.setProperty('--bar-h', revHeightPct + '%');
    }
    if (junProfitBar) {
      var profitHeightPct = Math.min(95, Math.max(10, Math.round((netProfit / 90000) * 64)));
      junProfitBar.style.setProperty('--bar-h', profitHeightPct + '%');
    }

    var tblRev = document.getElementById('tbl-jun-rev');
    var tblMargin = document.getElementById('tbl-jun-margin');
    var tblProfit = document.getElementById('tbl-jun-profit');
    if (tblRev) tblRev.textContent = revFmt;
    if (tblMargin) tblMargin.textContent = (marginPct * 100).toFixed(1) + '%';
    if (tblProfit) tblProfit.textContent = formatINR(netProfit);
  };

  window.copyFormulaCode = function (btnEl) {
    var codeEl = document.getElementById('dax-formula-render');
    var text = codeEl ? codeEl.textContent : '';
    if (!text) return;
    var btn = btnEl || document.getElementById('btn-copy-dax');
    var label = btn ? btn.querySelector('.btn-label') : null;

    var onDone = function () {
      if (label) {
        var orig = label.textContent;
        label.textContent = 'Copied';
        setTimeout(function () { label.textContent = orig; }, 1500);
      }
      window.showToast('DAX expression copied');
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onDone).catch(function () { fallbackCopy(text); onDone(); });
    } else {
      fallbackCopy(text);
      onDone();
    }
  };

  var SQL_OUTPUTS = {
    1: "> Electronics         | 4,146 orders | ₹28.25 Cr | 30.89% margin\n> Hardware & IT       | 4,113 orders | ₹20.68 Cr | 34.42% margin\n> Commercial Supplies | 4,040 orders | ₹3.84 Cr  | 27.27% margin\n[Measured locally in SQLite 3: 12.435 ms | MySQL 8 DDL in sql/schema.sql]",
    2: "> Chennai    | 4,690 orders | ₹19.69 Cr | AOV ₹41,981.18 | 32.03%\n> Bangalore  | 4,105 orders | ₹17.65 Cr | AOV ₹42,994.37 | 32.04%\n> Coimbatore | 2,005 orders | ₹8.82 Cr  | AOV ₹43,978.02 | 31.94%\n> Hyderabad  | 1,499 orders | ₹6.62 Cr  | AOV ₹44,141.68 | 31.93%\n[Measured locally in SQLite 3: 7.669 ms | 360 Canonical Customers]",
    3: "> FY2024-25 | 6,134 orders | ₹25.37 Cr | GM ₹8.14 Cr\n> FY2025-26 | 6,165 orders | ₹27.40 Cr | GM ₹8.75 Cr (+8.03% YoY)\n[Measured locally in SQLite 3: 13.683 ms | Benchmark: 47.94x vs unindexed CSV]"
  };

  window.runSQLTest = function (testId, btnEl) {
    var out = document.getElementById('sql-console-zone');
    if (out && SQL_OUTPUTS[testId]) out.textContent = SQL_OUTPUTS[testId];
    document.querySelectorAll('.sql-preset-row .chip').forEach(function (c, i) {
      var active = (i + 1) === testId;
      c.classList.toggle('is-active', active);
      c.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  };

  window.runStreamingSqlQuery = function (btnEl) {
    var out = document.getElementById('sql-console-zone');
    if (!out) return;
    var btn = btnEl || document.getElementById('btn-run-sql');
    if (btn && btn.getAttribute('aria-busy') === 'true') return;
    var lbl = btn ? btn.querySelector('.btn-label') : null;
    if (btn) btn.setAttribute('aria-busy', 'true');
    if (lbl) lbl.textContent = 'Running';

    var streamLines = [
      { html: '&gt; <span title="₹28,25,39,712.00">Electronics         | 4,146 orders | ₹28.25 Cr | 30.89% margin</span>' },
      { html: '&gt; <span title="₹20,68,33,083.00">Hardware &amp; IT       | 4,113 orders | ₹20.68 Cr | 34.42% margin</span>' },
      { html: '&gt; <span title="₹3,83,55,098.00">Commercial Supplies | 4,040 orders | ₹3.84 Cr  | 27.27% margin</span>' }
    ];

    if (REDUCED_MOTION) {
      out.innerHTML = streamLines.map(function (r) { return r.html; }).join('\n') +
        '\n[Measured locally in SQLite 3: 12.435 ms | MySQL 8 DDL in sql/schema.sql]';
      if (btn) btn.removeAttribute('aria-busy');
      if (lbl) lbl.textContent = 'Run query';
      announce('SQL query completed in 12.435 ms');
      return;
    }

    var lines = [];
    out.textContent = '> Executing category_mix.sql against SQLite 3 parity store...';
    streamLines.forEach(function (row, idx) {
      setTimeout(function () {
        lines.push(row.html);
        var tail = (idx === streamLines.length - 1)
          ? '\n[Measured locally in SQLite 3: 12.435 ms | MySQL 8 DDL in sql/schema.sql]'
          : '';
        out.innerHTML = lines.join('\n') + tail;
        if (idx === streamLines.length - 1) {
          if (btn) btn.removeAttribute('aria-busy');
          if (lbl) lbl.textContent = 'Run query';
          announce('SQL query completed in 12.435 ms');
        }
      }, (idx + 1) * 380);
    });
  };

  window.copyContactValue = function (val, btnEl, toastText) {
    var btn = btnEl || null;
    var label = btn ? btn.querySelector('.btn-label') : null;
    var finish = function () {
      window.showToast(toastText || 'Copied');
      announce(toastText || 'Copied to clipboard');
      if (label) {
        var orig = label.textContent;
        label.textContent = 'Copied';
        setTimeout(function () { label.textContent = orig; }, 1500);
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(val).then(finish).catch(function () { fallbackCopy(val); finish(); });
    } else {
      fallbackCopy(val);
      finish();
    }
  };

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  /* --------------------------------------------------------------------------
     8. MODALS, FOCUS TRAP & COMMAND PALETTE (Esc closes & restores focus)
     -------------------------------------------------------------------------- */
  function getFocusable(container) {
    return Array.prototype.slice.call(
      container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter(function (el) { return el.offsetParent !== null; });
  }

  window.openModal = function (modalId, triggerEl) {
    var modal = document.getElementById(modalId);
    if (!modal) return;
    lastFocusedTrigger = triggerEl || document.activeElement;
    window.closeAllModals(true);
    modal.removeAttribute('hidden');
    modal.removeAttribute('inert');
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    var focusables = getFocusable(modal);
    if (focusables.length) {
      setTimeout(function () { focusables[0].focus(); }, 20);
    }
  };

  window.closeModal = function (modalId, skipRestoreFocus) {
    var modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
    modal.setAttribute('hidden', '');
    modal.setAttribute('inert', '');
    document.body.style.overflow = '';
    if (!skipRestoreFocus && lastFocusedTrigger && typeof lastFocusedTrigger.focus === 'function') {
      try { lastFocusedTrigger.focus(); } catch (e) {}
      lastFocusedTrigger = null;
    }
  };

  window.closeAllModals = function (skipRestoreFocus) {
    document.querySelectorAll('.modal-backdrop.active').forEach(function (m) {
      window.closeModal(m.id, skipRestoreFocus);
    });
  };

  window.openAvatarModal = function () { window.openModal('modal-avatar-preview', document.activeElement); };
  window.openPrivacyModal = function () { window.openModal('modal-privacy-policy', document.activeElement); };
  window.closePrivacyModal = function () { window.closeModal('modal-privacy-policy'); };
  window.openTermsModal = function () { window.openModal('modal-terms-conditions', document.activeElement); };
  window.closeTermsModal = function () { window.closeModal('modal-terms-conditions'); };

  window.toggleCommandPalette = function () {
    var modal = document.getElementById('modal-command-palette');
    if (!modal) return;
    if (modal.classList.contains('active')) {
      window.closeModal('modal-command-palette');
    } else {
      window.openModal('modal-command-palette', document.activeElement);
      var input = document.getElementById('palette-search-input');
      if (input) {
        input.value = '';
        window.filterPaletteItems('');
        setTimeout(function () { input.focus(); }, 30);
      }
    }
  };

  window.filterPaletteItems = function (query) {
    var q = (query || '').toLowerCase().trim();
    var items = document.querySelectorAll('#palette-results-list .palette-item');
    var firstVisible = null;
    items.forEach(function (item) {
      item.classList.remove('palette-active');
      var hit = !q || item.textContent.toLowerCase().indexOf(q) !== -1;
      item.style.display = hit ? 'flex' : 'none';
      if (hit && !firstVisible) firstVisible = item;
    });
    if (firstVisible) firstVisible.classList.add('palette-active');
  };

  function initGlobalKeyHandlers() {
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        window.toggleCommandPalette();
        return;
      }

      var activeModal = document.querySelector('.modal-backdrop.active');
      if (!activeModal) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        window.closeModal(activeModal.id);
        return;
      }

      if (e.key === 'Tab') {
        var focusables = getFocusable(activeModal);
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
        return;
      }

      if (activeModal.id === 'modal-command-palette') {
        var visible = Array.prototype.slice.call(activeModal.querySelectorAll('.palette-item')).filter(function (el) {
          return el.style.display !== 'none';
        });
        if (!visible.length) return;
        var curIdx = visible.findIndex(function (el) { return el.classList.contains('palette-active'); });
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (curIdx >= 0) visible[curIdx].classList.remove('palette-active');
          visible[(curIdx + 1) % visible.length].classList.add('palette-active');
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (curIdx >= 0) visible[curIdx].classList.remove('palette-active');
          visible[(curIdx - 1 + visible.length) % visible.length].classList.add('palette-active');
        } else if (e.key === 'Enter' && document.activeElement.id === 'palette-search-input') {
          e.preventDefault();
          var target = curIdx >= 0 ? visible[curIdx] : visible[0];
          if (target) target.click();
        }
      }
    });
  }

  /* --------------------------------------------------------------------------
     9. CONTACT FORM & HONEYPOT PROTECTION
     -------------------------------------------------------------------------- */
  function hasSentEmailThisSession() {
    try {
      if (sessionStorage.getItem('sa_email_sent') === '1') return true;
      var match = document.cookie.match(/(?:^|;\s*)sa_email_sent=([^;]*)/);
      if (match && match[1] === '1') return true;
    } catch (e) {}
    return false;
  }

  function markEmailSentThisSession() {
    try {
      sessionStorage.setItem('sa_email_sent', '1');
      document.cookie = 'sa_email_sent=1; SameSite=Strict; path=/';
    } catch (e) {}
  }

  function sanitizeInput(str) {
    return (str || '').replace(/<[^>]*>?/gm, '').trim();
  }

  function showFormFeedback(msg, kind) {
    var feedback = document.getElementById('contact-status-feedback');
    if (!feedback) return;
    feedback.textContent = msg;
    feedback.className = 'form-status-msg contact-status-' + kind;
    feedback.removeAttribute('hidden');
  }

  window.handleContactSubmit = function (form) {
    if (!form) return false;
    var submitBtn = form.querySelector('button[type="submit"]');
    var labelEl = submitBtn ? submitBtn.querySelector('.btn-label') : null;

    if (form._hp_trap && form._hp_trap.value) {
      return false; // Honeypot tripped silently
    }

    if (submitBtn && submitBtn.getAttribute('aria-busy') === 'true') {
      return false;
    }

    ['err-name', 'err-email', 'err-msg', 'err-consent'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = '';
    });

    if (hasSentEmailThisSession()) {
      showFormFeedback('A message was already prepared in this session.', 'warning');
      return false;
    }

    var name = sanitizeInput(form.name && form.name.value);
    var email = sanitizeInput(form.email && form.email.value);
    var message = sanitizeInput(form.message && form.message.value);
    var consentOk = !(form.privacy_consent && !form.privacy_consent.checked);
    var hasErr = false;

    if (!name) {
      var en = document.getElementById('err-name');
      if (en) en.textContent = 'Name is required.';
      hasErr = true;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      var ee = document.getElementById('err-email');
      if (ee) ee.textContent = 'Enter a valid email address.';
      hasErr = true;
    }
    if (!message || message.length < 10) {
      var em = document.getElementById('err-msg');
      if (em) em.textContent = 'Please enter at least 10 characters.';
      hasErr = true;
    }
    if (!consentOk) {
      var ec = document.getElementById('err-consent');
      if (ec) ec.textContent = 'Consent is required before sending.';
      hasErr = true;
    }

    if (hasErr) {
      showFormFeedback('Please enter valid details in the highlighted fields.', 'error');
      return false;
    }

    if (submitBtn) {
      submitBtn.setAttribute('aria-busy', 'true');
      if (labelEl) labelEl.textContent = 'Sending';
    }

    markEmailSentThisSession();
    var subject = encodeURIComponent('Data Analytics & BI Opportunity — ' + name);
    var body = encodeURIComponent('From: ' + name + ' (' + email + ')\n\n' + message);
    var mailUrl = IS_COARSE_POINTER
      ? ('mailto:sanjairam1179@gmail.com?subject=' + subject + '&body=' + body)
      : ('https://mail.google.com/mail/?view=cm&fs=1&to=sanjairam1179@gmail.com&su=' + subject + '&body=' + body);

    if (IS_COARSE_POINTER) {
      window.location.href = mailUrl;
    } else {
      window.open(mailUrl, '_blank', 'noopener,noreferrer');
    }

    showFormFeedback('Email draft opened cleanly. Thank you for reaching out.', 'success');
    announce('Contact email draft opened');
    form.reset();

    setTimeout(function () {
      if (submitBtn) {
        submitBtn.removeAttribute('aria-busy');
        if (labelEl) labelEl.textContent = 'Send message';
      }
    }, 1500);

    return false;
  };

  /* --------------------------------------------------------------------------
     10. COOKIE CONSENT BANNER
     -------------------------------------------------------------------------- */
  window.initCookieConsent = function () {
    var banner = document.getElementById('cookie-consent-banner');
    if (!banner) return;
    var decided = false;
    try {
      if (localStorage.getItem('sa_cookie_consent')) decided = true;
      if (document.cookie.indexOf('sa_cookie_consent=') !== -1) decided = true;
    } catch (e) {}
    if (!decided) {
      banner.removeAttribute('hidden');
      banner.removeAttribute('inert');
      banner.style.display = 'block';
    }
  };

  window.acceptCookies = function (choice) {
    try {
      localStorage.setItem('sa_cookie_consent', choice || 'essential');
      document.cookie = 'sa_cookie_consent=' + (choice || 'essential') + '; max-age=31536000; SameSite=Lax; path=/';
    } catch (e) {}
    window.closeCookieBanner();
  };

  window.closeCookieBanner = function () {
    try {
      if (!localStorage.getItem('sa_cookie_consent')) {
        localStorage.setItem('sa_cookie_consent', 'dismissed');
        document.cookie = 'sa_cookie_consent=dismissed; max-age=31536000; SameSite=Lax; path=/';
      }
    } catch (e) {}
    var banner = document.getElementById('cookie-consent-banner');
    if (banner) {
      banner.style.display = 'none';
      banner.setAttribute('hidden', '');
      banner.setAttribute('inert', '');
    }
  };

  /* --------------------------------------------------------------------------
     11. LOADING OVERLAYS (First-Session Splash & Repeat Quick-Loader)
     -------------------------------------------------------------------------- */
  function initLoadingExperience() {
    var html = document.documentElement;
    var splash = document.getElementById('splash');
    var quickLoader = document.getElementById('quick-loader');
    var fill = document.getElementById('splash-progress-fill');
    var pctEl = document.getElementById('splash-percent');

    if (html.classList.contains('splash-on') && splash) {
      var duration = REDUCED_MOTION ? 400 : 1400;
      var start = window.__SA_SPLASH_START || performance.now();
      var done = false;

      var finishSplash = function () {
        if (done) return;
        done = true;
        try { sessionStorage.setItem('sa_intro_seen', '1'); } catch (e) {}
        splash.classList.add('splash-out');
        setTimeout(function () {
          html.classList.remove('splash-on');
          if (splash.parentNode) splash.parentNode.removeChild(splash);
          window.initCookieConsent();
        }, REDUCED_MOTION ? 10 : 250);
      };

      var step = function (now) {
        if (done) return;
        var p = Math.min(1, (now - start) / duration);
        var pct = Math.round(p * 100);
        if (fill) fill.style.width = pct + '%';
        if (pctEl) pctEl.textContent = pct + '%';
        if (p < 1) {
          requestAnimationFrame(step);
        } else {
          finishSplash();
        }
      };
      requestAnimationFrame(step);
      splash.addEventListener('click', finishSplash);
      setTimeout(finishSplash, 2600);
    } else if (html.classList.contains('is-repeat') && quickLoader) {
      setTimeout(function () {
        html.classList.remove('is-repeat', 'ql-lock');
        if (quickLoader.parentNode) quickLoader.parentNode.removeChild(quickLoader);
        window.initCookieConsent();
      }, REDUCED_MOTION ? 10 : 450);
    } else {
      window.initCookieConsent();
    }

    window.addEventListener('pageshow', function (e) {
      if (e.persisted) {
        html.classList.remove('splash-on', 'is-repeat', 'ql-lock');
        if (splash && splash.parentNode) splash.parentNode.removeChild(splash);
        if (quickLoader && quickLoader.parentNode) quickLoader.parentNode.removeChild(quickLoader);
      }
    });
  }

  /* --------------------------------------------------------------------------
     12. SARVESH WORKS ATTRIBUTION & INTEGRITY FAIL-SAFE (DO NOT ALTER)
     -------------------------------------------------------------------------- */
  function initIntegrityGuard() {
    var anchor = document.getElementById('sw-credit-anchor');
    var colophon = document.getElementById('sw-footer-colophon');
    var overlay = document.getElementById('integrity-error-overlay');

    function verifyAttribution() {
      if (!anchor || !colophon || !anchor.isConnected) {
        triggerLockdown();
        return;
      }
      var href = anchor.getAttribute('href') || '';
      var text = anchor.textContent || '';
      if (href.indexOf('sarveshworks.vercel.app') === -1) {
        triggerLockdown();
        return;
      }
      if (text.indexOf('Maintained & Developed by Sarvesh Works') === -1 && text.indexOf('Sarvesh Works') === -1) {
        triggerLockdown();
        return;
      }
      var style = window.getComputedStyle(anchor);
      if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) < 0.05) {
        triggerLockdown();
        return;
      }
    }

    function triggerLockdown() {
      if (overlay) {
        overlay.removeAttribute('hidden');
        overlay.removeAttribute('inert');
        overlay.classList.add('active');
        overlay.setAttribute('aria-hidden', 'false');
      }
      if (deckTrack) {
        deckTrack.style.filter = 'grayscale(1) contrast(0.5)';
        deckTrack.style.pointerEvents = 'none';
      }
    }

    if (colophon && window.MutationObserver) {
      var observer = new MutationObserver(verifyAttribution);
      observer.observe(colophon, { childList: true, subtree: true, attributes: true, characterData: true });
    }

    setInterval(verifyAttribution, 1500);
    verifyAttribution();
  }

  /* --------------------------------------------------------------------------
     13. BOOTSTRAP
     -------------------------------------------------------------------------- */
  document.addEventListener('DOMContentLoaded', function () {
    deckTrack = document.getElementById('deck-track');
    initTheme();
    initISTClock();
    initLoadingExperience();
    initScrollSpy();
    initRevealsAndCounters();
    initAdaptiveLinks();
    initFilterKeyboardNav();
    initSkillLinking();
    initGlobalKeyHandlers();
    window.recalculateSimulation();
    initIntegrityGuard();
  });
})();
