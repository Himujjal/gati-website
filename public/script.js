/* Gati Marketing Site — Lightweight Progressive Enhancements */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 1. Theme Toggle ---------- */
  var themeBtn = document.querySelector("[data-theme-toggle]");
  function currentTheme() {
    var explicit = root.getAttribute("data-theme");
    if (explicit === "light" || explicit === "dark") return explicit;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  function syncThemeBtn() {
    if (!themeBtn) return;
    var isDark = currentTheme() === "dark";
    themeBtn.setAttribute("aria-pressed", String(isDark));
    themeBtn.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
  }
  /* Keep the head chrome metas in step with the applied theme: the
     color-scheme meta forbids UA algorithmic darkening for the chosen
     scheme, and theme-color tints the browser toolbar/overscroll. */
  function syncChromeMetas(theme) {
    var csmeta = document.getElementById("csmeta");
    if (csmeta) csmeta.setAttribute("content", theme === "dark" ? "only dark" : "only light");
    var tcmeta = document.getElementById("tcmeta");
    if (tcmeta) tcmeta.setAttribute("content", theme === "dark" ? "#161513" : "#f5f1ec");
  }
  syncThemeBtn();
  var userPickedTheme = false;
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = currentTheme() === "dark" ? "light" : "dark";
      userPickedTheme = true;
      root.setAttribute("data-theme", next);
      syncChromeMetas(next);
      try { localStorage.setItem("gati-theme", next); } catch (e) {}
      syncThemeBtn();
    });
  }
  /* Follow OS light/dark changes live — but only until the visitor picks a
     theme. The inline bootstrap already seeded data-theme from the OS when
     no gati-theme is saved; a saved preference (or a toggle click this
     session, in case storage is unavailable) always wins and is never
     overridden here. Manual choices still persist via the toggle above. */
  function savedTheme() {
    try {
      var saved = localStorage.getItem("gati-theme");
      return saved === "light" || saved === "dark" ? saved : null;
    } catch (e) { return null; }
  }
  var colorSchemeQuery = window.matchMedia("(prefers-color-scheme: dark)");
  function onColorSchemeChange(event) {
    if (userPickedTheme || savedTheme()) return;
    var osTheme = event.matches ? "dark" : "light";
    root.setAttribute("data-theme", osTheme);
    syncChromeMetas(osTheme);
    syncThemeBtn();
  }
  if (typeof colorSchemeQuery.addEventListener === "function") {
    colorSchemeQuery.addEventListener("change", onColorSchemeChange);
  } else if (typeof colorSchemeQuery.addListener === "function") {
    colorSchemeQuery.addListener(onColorSchemeChange); /* Older Safari */
  }

  /* ---------- 2. Dropdown & Mobile Navigation ---------- */
  /* One controller per [data-dropdown]: the masthead now carries two mega
     menus (Product, Resources), and every handler below is scoped to its
     own panel. Opening one closes the other, so the row can never show two
     panels at once. */
  var dropEls = Array.prototype.slice.call(document.querySelectorAll("[data-dropdown]"));
  /* Close-intent delay: leaving the trigger/panel schedules a close
     200ms later instead of slamming shut; re-entering (pointer or focus)
     before the timer fires cancels it. The panel also has an invisible
     CSS hover bridge across its visual gap (styles.css ::before), so
     most crossings never leave at all — the delay only has to absorb
     brief diagonal excursions. Hover/focus tracking means the menu
     stays open while either the pointer OR keyboard focus is inside. */
  var DROP_CLOSE_DELAY = 200;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var dropControllers = [];

  function closeDrops(except) {
    dropControllers.forEach(function (controller) {
      if (controller.drop !== except) controller.set(false);
    });
  }

  dropEls.forEach(function (drop) {
    var dropBtn = drop.querySelector("[data-dropdown-toggle]");
    if (!dropBtn) return;

    var dropCloseTimer = null;
    var dropHoverInside = false;
    var dropFocusInside = false;
    var suppressFocusOpen = false;

    function cancelDropClose() {
      if (dropCloseTimer) {
        clearTimeout(dropCloseTimer);
        dropCloseTimer = null;
      }
    }
    function setDrop(open) {
      cancelDropClose();
      drop.classList.toggle("is-open", open);
      dropBtn.setAttribute("aria-expanded", String(open));
    }
    function scheduleDropClose() {
      cancelDropClose();
      if (dropHoverInside || dropFocusInside) return;
      dropCloseTimer = setTimeout(function () {
        dropCloseTimer = null;
        if (!dropHoverInside && !dropFocusInside) setDrop(false);
      }, DROP_CLOSE_DELAY);
    }

    var controller = { drop: drop, set: setDrop };
    dropControllers.push(controller);

    dropBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = !drop.classList.contains("is-open");
      closeDrops(drop);
      setDrop(open);
    });
    document.addEventListener("click", function (e) {
      if (!drop.contains(e.target)) setDrop(false);
    });
    /* Picking an item closes the panel. Ordinary links navigate away, but
       a modified click (new tab) or same-page anchor would otherwise leave
       the menu open behind the click. */
    drop.addEventListener("click", function (e) {
      if (!e.target.closest("a[href]")) return;
      if (dropBtn.contains(e.target)) return;
      setDrop(false);
    });
    /* Pointer: fine pointers only — on touch, tap-to-toggle (click)
       plus focus handling below drive the menu instead. */
    drop.addEventListener("pointerenter", function () {
      if (!finePointer) return;
      dropHoverInside = true;
      closeDrops(drop);
      setDrop(true);
    });
    drop.addEventListener("pointerleave", function () {
      if (!finePointer) return;
      dropHoverInside = false;
      scheduleDropClose();
    });
    /* A pointer press focuses the button before the follow-up click
       toggles it; suppress that focusin-open so tap/click lands as a
       single toggle, not open-then-close. Cleared next tick, after
       the focus change the press caused has already fired. */
    dropBtn.addEventListener("pointerdown", function () {
      suppressFocusOpen = true;
      setTimeout(function () { suppressFocusOpen = false; }, 0);
    });
    /* Keyboard/focus: focusin anywhere inside opens; focusout only
       counts when focus actually leaves the whole dropdown. */
    drop.addEventListener("focusin", function () {
      dropFocusInside = true;
      if (suppressFocusOpen) return;
      closeDrops(drop);
      setDrop(true);
    });
    drop.addEventListener("focusout", function (e) {
      if (e.relatedTarget && drop.contains(e.relatedTarget)) return;
      dropFocusInside = false;
      scheduleDropClose();
    });
    /* Escape inside the dropdown: close and return focus to the
       trigger. The refocus is suppressed so it doesn't reopen the
       menu it just closed; Tab from there continues past it. */
    drop.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (!drop.classList.contains("is-open")) return;
      e.stopPropagation();
      setDrop(false);
      dropFocusInside = true;
      suppressFocusOpen = true;
      dropBtn.focus();
      suppressFocusOpen = false;
    });
  });

  if (dropControllers.length) {
    /* JS now owns the dropdowns: CSS drops its hover-only opening
       (no-JS fallback) in favour of the handlers above. */
    root.classList.add("dropdown-ready");
  }

  var burger = document.querySelector("[data-burger]");
  var drawer = document.querySelector("[data-drawer]");
  function setDrawer(open) {
    if (!burger || !drawer) return;
    drawer.classList.toggle("is-open", open);
    drawer.setAttribute("aria-hidden", String(!open));
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
    root.classList.toggle("is-drawer-open", open);
  }
  if (burger && drawer) {
    burger.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = !drawer.classList.contains("is-open");
      /* Only one menu at a time: opening the drawer retires any open
         dropdown, and vice versa (see the dropdown handlers). */
      if (open) closeDrops();
      setDrawer(open);
    });
    /* Close only on link navigation, explicit close button, or backdrop scrim —
       never when toggling accordion <summary> sections inside the drawer. */
    drawer.addEventListener("click", function (e) {
      var closeHit = e.target.closest("a[href], [data-drawer-close], [data-drawer-backdrop]");
      if (closeHit) setDrawer(false);
    });
    var mastheadEl = document.querySelector(".masthead");
    document.addEventListener("click", function (e) {
      if (!drawer.classList.contains("is-open")) return;
      if ((mastheadEl && mastheadEl.contains(e.target)) || drawer.contains(e.target)) return;
      setDrawer(false);
    });
  }

  /* Crossing the 1024px breakpoint swaps one menu for the other (desktop
     dropdowns above, accordion drawer below). */
  var desktopNavQuery = window.matchMedia("(min-width: 1024px)");
  function syncMenusToViewport() {
    if (desktopNavQuery.matches) setDrawer(false);
    else closeDrops();
  }
  if (typeof desktopNavQuery.addEventListener === "function") {
    desktopNavQuery.addEventListener("change", syncMenusToViewport);
  } else if (typeof desktopNavQuery.addListener === "function") {
    desktopNavQuery.addListener(syncMenusToViewport); /* Older Safari */
  }
  /* Resize path: some mobile browsers and rotations update the viewport
     without delivering a matchMedia change to an already-created query,
     so pair it with a frame-throttled resize check. */
  var menuSyncFrame = 0;
  window.addEventListener("resize", function () {
    if (menuSyncFrame) return;
    menuSyncFrame = window.requestAnimationFrame(function () {
      menuSyncFrame = 0;
      syncMenusToViewport();
    });
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeDrops();
      setDrawer(false);
    }
  });

  // Highlight active nav link
  var path = window.location.pathname.replace(/index\.html$/, "");
  document.querySelectorAll(".nav a[href], [data-drawer] a[href]").forEach(function (a) {
    var href = a.getAttribute("href");
    if (!href || href.indexOf("http") === 0) return;
    if (href === path || (href !== "/" && path.indexOf(href) === 0)) {
      a.setAttribute("aria-current", "page");
    }
  });

  /* ---------- 3. Scroll Progress & Sticky Header ---------- */
  var masthead = document.querySelector(".masthead");
  /* Home hero drives the masthead paint state: light translucent bar while
     the hero is under it, black bar past it. Subpages have no home hero and
     sit in the past-hero (black) state. Class hooks pair with CSS :has()
     light-state rules (newer browsers paint correctly even pre-JS). */
  var heroEl = document.querySelector(".hero--centered");
  if (heroEl) document.body.classList.add("has-hero"); /* masthead tucks over hero (CSS) */
  var scrollScheduled = false;
  function updateScroll() {
    scrollScheduled = false;
    var y = window.scrollY || window.pageYOffset || 0;
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    root.style.setProperty("--scroll", (Math.min(1, Math.max(0, y / max))).toFixed(4));
    if (masthead) {
      masthead.classList.toggle("is-scrolled", y > 8);
      var pastHero = true;
      if (heroEl) {
        var mh = masthead.offsetHeight || 63;
        pastHero = heroEl.getBoundingClientRect().bottom <= mh + 1;
      }
      masthead.classList.toggle("is-past-hero", pastHero);
      masthead.classList.toggle("is-over-hero", !pastHero);
    }
  }
  window.addEventListener("scroll", function () {
    if (!scrollScheduled) {
      scrollScheduled = true;
      window.requestAnimationFrame(updateScroll);
    }
  }, { passive: true });
  updateScroll();

  /* ---------- 4. Scroll Reveal ---------- */
  var reveals = document.querySelectorAll("[data-reveal]");
  if (reveals.length) {
    var groups = new Map();
    reveals.forEach(function (el) {
      var p = el.parentElement;
      var i = groups.get(p) || 0;
      el.style.setProperty("--i", String(Math.min(i, 5)));
      groups.set(p, i + 1);
    });

    if (reduceMotion || !("IntersectionObserver" in window)) {
      reveals.forEach(function (el) { el.classList.add("is-in"); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        });
      }, { rootMargin: "0px 0px -6% 0px", threshold: 0.08 });
      reveals.forEach(function (el) { io.observe(el); });
    }
  }

  /* ---------- 5. Interactive Tab Switchers ---------- */
  document.querySelectorAll("[data-tabs]").forEach(function (container) {
    var tabs = Array.prototype.slice.call(container.querySelectorAll('[role="tab"]'));
    var panels = Array.prototype.slice.call(container.querySelectorAll('[role="tabpanel"]'));
    if (!tabs.length || !panels.length) return;

    var autoTimer = null;
    var userInteracted = false;

    function activate(idx, focusTab) {
      tabs.forEach(function (t, i) {
        var on = i === idx;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        if (on && focusTab) t.focus();
      });
      panels.forEach(function (p, i) {
        p.classList.toggle("is-active", i === idx);
        p.hidden = i !== idx;
      });
    }

    function stopAuto() {
      userInteracted = true;
      if (autoTimer) {
        clearInterval(autoTimer);
        autoTimer = null;
      }
    }

    tabs.forEach(function (tab, idx) {
      tab.addEventListener("click", function () {
        stopAuto();
        activate(idx, false);
      });
      tab.addEventListener("keydown", function (e) {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        stopAuto();
        var next = e.key === "ArrowRight" ? (idx + 1) % tabs.length : (idx - 1 + tabs.length) % tabs.length;
        activate(next, true);
      });
    });

    if (container.hasAttribute("data-autoplay") && !reduceMotion) {
      var cur = 0;
      autoTimer = setInterval(function () {
        if (userInteracted || document.hidden) return;
        cur = (cur + 1) % tabs.length;
        activate(cur, false);
      }, 6000);
      container.addEventListener("pointerenter", function () { if (autoTimer) clearInterval(autoTimer); }, { once: true });
    }
  });

  /* ---------- 6. Pricing Savings Calculator ---------- */
  document.querySelectorAll("[data-calculator]").forEach(function (root) {
    var toolBtns = Array.prototype.slice.call(root.querySelectorAll("[data-price-monthly]"));
    var sizeBtns = Array.prototype.slice.call(root.querySelectorAll("[data-size]"));
    var periodBtns = Array.prototype.slice.call(root.querySelectorAll("[data-period]"));
    if (!toolBtns.length || !sizeBtns.length || !periodBtns.length) return;

    function out(sel) { return root.querySelector(sel); }
    var competitorEl = out("[data-calc-competitor]");
    var competitorPerEl = out("[data-calc-competitor-per]");
    var gatiPlanEl = out("[data-calc-gati-plan]");
    var gatiEl = out("[data-calc-gati]");
    var gatiPerEl = out("[data-calc-gati-per]");
    var saveEl = out("[data-calc-save]");
    var savePctEl = out("[data-calc-save-pct]");
    var noteEl = out("[data-calc-note]");
    if (!competitorEl || !gatiEl || !saveEl) return;

    function pressedValue(btns, attr, fallback) {
      for (var i = 0; i < btns.length; i++) {
        if (btns[i].getAttribute("aria-pressed") === "true") {
          var v = btns[i].getAttribute(attr);
          if (attr === "data-size") {
            var n = parseInt(v, 10);
            return isNaN(n) ? fallback : n;
          }
          return v || fallback;
        }
      }
      return fallback;
    }
    function money(n) {
      return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    function planFor(size) {
      if (size <= 2) return { name: "Duo", monthly: 0, annual: 0 };
      return size <= 25
        ? { name: "Team", monthly: 25, annual: 240 }
        : { name: "Unlimited", monthly: 100, annual: 960 };
    }

    function update() {
      var size = pressedValue(sizeBtns, "data-size", 10);
      var period = pressedValue(periodBtns, "data-period", "annual");
      var annual = period === "annual";
      var perUser = 0;
      var priceAttr = annual ? "data-price-annual" : "data-price-monthly";
      toolBtns.forEach(function (b) {
        if (b.getAttribute("aria-pressed") === "true") {
          var p = parseFloat(b.getAttribute(priceAttr));
          if (!isNaN(p)) perUser += p;
        }
      });
      var plan = planFor(size);
      var competitor = annual ? perUser * size * 12 : perUser * size;
      var gati = annual ? plan.annual : plan.monthly;
      var save = perUser > 0 ? Math.max(0, competitor - gati) : 0;
      var pct = competitor > 0 ? Math.round((save / competitor) * 100) : 0;
      var people = size + (size === 1 ? " person" : " people");

      competitorEl.textContent = money(competitor);
      if (competitorPerEl) competitorPerEl.textContent = (annual ? "/yr for " : "/mo for ") + people;
      if (gatiPlanEl) gatiPlanEl.textContent = "Gati " + plan.name;
      gatiEl.textContent = plan.name === "Duo" ? "Free" : money(gati);
      if (gatiPerEl) gatiPerEl.textContent = plan.name === "Duo" ? "" : annual ? "/yr, billed annually" : "/mo, billed monthly";
      saveEl.textContent = money(save);
      if (savePctEl) savePctEl.textContent = perUser > 0 ? "≈" + pct + "% less" : "";
      if (noteEl) {
        noteEl.textContent = perUser === 0
          ? "Select at least one tool above to compare costs."
          : plan.name === "Duo"
            ? "Gati Duo is free for up to 2 users per workspace, including Chat, Tasks, Docs, Sheets, Files and Calendar."
            : plan.name === "Team"
              ? "Gati Team covers up to 25 users per workspace. The calculator switches to Unlimited for larger teams."
              : "Gati Unlimited covers unlimited users per workspace.";
      }
    }

    toolBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        btn.setAttribute("aria-pressed", String(btn.getAttribute("aria-pressed") !== "true"));
        update();
      });
    });
    function singleSelect(btns) {
      btns.forEach(function (btn) {
        btn.addEventListener("click", function () {
          btns.forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
          update();
        });
      });
    }
    singleSelect(sizeBtns);
    singleSelect(periodBtns);
    update();
  });

  /* ---------- 7. Pricing plan Monthly/Annual toggle ---------- */
  document.querySelectorAll("[data-plan-toggle]").forEach(function (root) {
    var btns = Array.prototype.slice.call(root.querySelectorAll("[data-plan-period]"));
    if (!btns.length) return;
    var scope = root.closest("section") || document;
    btns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var annual = btn.getAttribute("data-plan-period") === "annual";
        btns.forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
        scope.querySelectorAll("[data-amount-monthly]").forEach(function (el) {
          el.textContent = annual ? el.getAttribute("data-amount-annual") : el.getAttribute("data-amount-monthly");
        });
        scope.querySelectorAll("[data-per-monthly]").forEach(function (el) {
          el.textContent = annual ? el.getAttribute("data-per-annual") : el.getAttribute("data-per-monthly");
        });
      });
    });
  });


  /* ---------- 8. Home hero app demo (interactive panes) ----------
     Guarded: only runs when .stage--appdemo exists (home page). Everything
     here is scoped to that subtree; no-op elsewhere and without JS the
     static markup (Chat default pane, Projects default list) still shows.
     The shared [data-tabs] hook above owns pane switching; this section
     never touches tab state and has no autoplay to fight. */
  var demo = document.querySelector(".stage--appdemo");
  if (demo) {
    function d$(sel, root) { return (root || demo).querySelector(sel); }
    function d$all(sel, root) { return Array.prototype.slice.call((root || demo).querySelectorAll(sel)); }
    function esc(s) {
      return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    function nowTime() {
      var d = new Date();
      var h = String(d.getHours()); if (h.length < 2) h = "0" + h;
      var m = String(d.getMinutes()); if (m.length < 2) m = "0" + m;
      return h + ":" + m;
    }

    /* Toast (in-demo feedback for downloads and minor actions) */
    var toastEl = d$("[data-toast]");
    var toastTimer = null;
    function toast(msg) {
      if (!toastEl) return;
      toastEl.textContent = msg;
      toastEl.hidden = false;
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2400);
    }

    /* Icons used by JS-rendered task rows (Lucide-style stroke paths,
       matching the inline SVGs in the static markup). */
    var SVG = {
      chev: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M4 6l4 4 4-4"/></svg>',
      urgent: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5h.01"/></svg>',
      barsHigh: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><rect x="4" y="14" width="3" height="6" rx="1"/><rect x="9.5" y="10" width="3" height="10" rx="1"/><rect x="15" y="6" width="3" height="14" rx="1"/></svg>',
      barsMed: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><rect x="4" y="14" width="3" height="6" rx="1"/><rect x="9.5" y="10" width="3" height="10" rx="1"/></svg>',
      flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
      clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
      cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
      flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/></svg>',
      ticks: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m2 13 4.5 4.5L15 9"/><path d="m9.5 13 4.5 4.5L22 9"/></svg>'
    };

    /* ---------- Projects: data-driven list + board ---------- */
    /* TASKS is populated from the Projects pane rows below when that pane
       exists. Product pages now show only their own module's pane, so on
       e.g. the Ask Gati AI page there is no Projects pane to read rows
       from — TASKS starts empty (the AI section below guards on it, and
       seeds a fallback list) instead of being undefined. */
    var TASKS = [];
    var projPane = d$("#ad-projects");
    if (projPane) {
      var taskListEl = d$("[data-task-list]", projPane);
      var boardEl = d$("[data-task-board]", projPane);
      var emptyEl = d$("[data-task-empty]", projPane);
      var countEl = d$("[data-task-count]", projPane);
      var searchInput = d$("[data-task-search]", projPane);
      var selCountEl = d$("[data-sel-count]", projPane);
      var selToggleBtn = d$("[data-select-toggle]", projPane);

      var TASKS = d$all(".appdemo__row[data-key]", projPane).map(function (row) {
        var nameEl = row.querySelector(".appdemo__name");
        return {
          key: row.getAttribute("data-key"),
          title: nameEl ? nameEl.textContent.trim() : row.getAttribute("data-key"),
          status: row.getAttribute("data-status") || "todo",
          priority: row.getAttribute("data-priority") || "none",
          due: row.getAttribute("data-due") || "",
          dueLabel: row.getAttribute("data-due-label") || "",
          parent: row.getAttribute("data-parent") || "",
          badge: row.getAttribute("data-badge") || "",
          subs: row.getAttribute("data-subs") || "",
          milestone: row.getAttribute("data-milestone") || ""
        };
      });

      var STATUS_LABEL = { todo: "Todo", ongoing: "Ongoing", review: "Review", working: "working", done: "Done" };
      var STATUS_CYCLE = ["todo", "ongoing", "review", "working", "done"];
      var PRIO_RANK = { urgent: 0, high: 1, medium: 2, none: 3 };
      var PRIO_LABEL = { urgent: "Urgent", high: "High", medium: "Medium", none: "No priority" };

      var pState = {
        group: "status", sort: "priority", scope: "open", query: "",
        fStatus: "any", fPriority: "any", view: "list",
        selecting: false, selected: {}, collapsedGroups: {}, collapsedParents: {}
      };

      function prioHTML(p) {
        if (p === "urgent") return '<span class="appdemo__prio appdemo__prio--urgent" aria-hidden="true">' + SVG.urgent + "</span>";
        if (p === "high") return '<span class="appdemo__prio appdemo__prio--high" aria-hidden="true">' + SVG.barsHigh + "</span>";
        if (p === "medium") return '<span class="appdemo__prio appdemo__prio--med" aria-hidden="true">' + SVG.barsMed + "</span>";
        return '<span class="appdemo__prio appdemo__prio--none" aria-hidden="true">—</span>';
      }
      function statusBtn(t) {
        var inner = t.status === "working" ? SVG.flame : "";
        return '<button type="button" class="appdemo__status appdemo__status--' + esc(t.status) + '" data-cycle="' + esc(t.key) + '" aria-label="Status: ' + esc(STATUS_LABEL[t.status] || t.status) + '. Activate to change status" title="Change status">' + inner + "</button>";
      }
      function taskByKey(k) {
        for (var i = 0; i < TASKS.length; i++) if (TASKS[i].key === k) return TASKS[i];
        return null;
      }
      function visibleTasks() {
        var q = pState.query.trim().toLowerCase();
        return TASKS.filter(function (t) {
          if (pState.scope === "open" && t.status === "done") return false;
          if (pState.fStatus !== "any" && t.status !== pState.fStatus) return false;
          if (pState.fPriority !== "any" && t.priority !== pState.fPriority) return false;
          if (q && (t.key + " " + t.title).toLowerCase().indexOf(q) === -1) return false;
          return true;
        });
      }
      function sortTasks(arr) {
        return arr.slice().sort(function (a, b) {
          if (pState.sort === "title") return a.title.localeCompare(b.title);
          if (pState.sort === "due") {
            var da = a.due || "9999-99-99", db = b.due || "9999-99-99";
            if (da !== db) return da < db ? -1 : 1;
            return a.title.localeCompare(b.title);
          }
          var ra = PRIO_RANK[a.priority], rb = PRIO_RANK[b.priority];
          if (ra !== rb) return ra - rb;
          var ea = a.due || "9999-99-99", eb = b.due || "9999-99-99";
          if (ea !== eb) return ea < eb ? -1 : 1;
          return a.title.localeCompare(b.title);
        });
      }
      function rowHTML(t, isSub, hasKids, kidsCollapsed) {
        var cls = "appdemo__row" + (isSub ? " appdemo__row--sub" : "") + (pState.selected[t.key] ? " is-selected" : "");
        var chev = hasKids
          ? '<button type="button" class="appdemo__rowchev-btn" data-parent-toggle="' + esc(t.key) + '" aria-expanded="' + String(!kidsCollapsed) + '" aria-label="' + (kidsCollapsed ? "Expand" : "Collapse") + " subtasks of " + esc(t.key) + '">' + SVG.chev + "</button>"
          : '<span class="appdemo__rowchev-spacer" aria-hidden="true"></span>';
        var nameCls = t.status === "done" ? "appdemo__name appdemo__name--done" : "appdemo__name";
        var h = '<li class="' + cls + '" data-key="' + esc(t.key) + '">';
        h += '<span class="appdemo__checkcell" aria-hidden="true"></span>' + chev + prioHTML(t.priority) + statusBtn(t);
        h += '<span class="appdemo__key">' + esc(t.key) + '</span><span class="' + nameCls + '">' + esc(t.title) + "</span>";
        if (t.badge) h += '<span class="appdemo__pill">' + SVG.flag + esc(t.badge) + "</span>";
        if (t.milestone) h += '<span class="appdemo__mpill" aria-hidden="true">' + esc(t.milestone) + "</span>";
        if (t.subs) h += '<span class="appdemo__meta">' + SVG.clock + esc(t.subs) + "</span>";
        if (t.dueLabel) h += '<span class="appdemo__meta">' + SVG.cal + esc(t.dueLabel) + "</span>";
        h += '<span class="appdemo__avatar" aria-hidden="true">H</span></li>';
        return h;
      }
      function renderList(visible) {
        var byKey = {};
        visible.forEach(function (t) { byKey[t.key] = t; });
        var tops = visible.filter(function (t) { return !t.parent || !byKey[t.parent]; });
        var groups = [];
        if (pState.group === "none") {
          groups = [{ label: "", tops: tops }];
        } else if (pState.group === "priority") {
          ["urgent", "high", "medium", "none"].forEach(function (p) {
            var g = tops.filter(function (t) { return t.priority === p; });
            if (g.length) groups.push({ label: PRIO_LABEL[p], tops: g, prio: p });
          });
        } else {
          ["ongoing", "todo", "review", "working", "done"].forEach(function (s) {
            var g = tops.filter(function (t) { return t.status === s; });
            if (g.length) groups.push({ label: STATUS_LABEL[s], tops: g, status: s });
          });
        }
        var html = "";
        groups.forEach(function (g) {
          var collapsed = !!pState.collapsedGroups[g.label];
          if (g.label) {
            var dot = g.status ? '<span class="appdemo__status appdemo__status--' + esc(g.status) + '" aria-hidden="true"></span>' : "";
            html += '<li><p class="appdemo__grouphead' + (g.status === "working" ? " appdemo__grouphead--plain" : "") + '">'
              + '<button type="button" class="appdemo__groupchev" data-group-toggle="' + esc(g.label) + '" aria-expanded="' + String(!collapsed) + '" aria-label="' + (collapsed ? "Expand" : "Collapse") + " " + esc(g.label) + ' group">' + SVG.chev + "</button>"
              + dot + "<span>" + esc(g.label) + '</span> <span class="appdemo__gcount">' + g.tops.length + '</span><span class="appdemo__gplus" aria-hidden="true">+</span></p>';
          } else {
            html += "<li>";
          }
          if (!collapsed) {
            html += '<ul class="appdemo__rows">';
            sortTasks(g.tops).forEach(function (t) {
              var kids = visible.filter(function (k) { return k.parent === t.key; });
              var kidsCollapsed = !!pState.collapsedParents[t.key];
              html += rowHTML(t, false, kids.length > 0, kidsCollapsed);
              if (kids.length && !kidsCollapsed) {
                sortTasks(kids).forEach(function (k) { html += rowHTML(k, true, false, false); });
              }
            });
            html += "</ul>";
          }
          html += "</li>";
        });
        return html;
      }
      function renderBoard(visible) {
        var cols = ["todo", "ongoing", "review", "working", "done"];
        var html = "";
        cols.forEach(function (s) {
          var colTasks = sortTasks(visible.filter(function (t) { return t.status === s; }));
          html += '<section class="appdemo__lane" aria-label="' + esc(STATUS_LABEL[s]) + '">'
            + '<p class="appdemo__lanehead"><span class="appdemo__status appdemo__status--' + esc(s) + '" aria-hidden="true"></span>' + esc(STATUS_LABEL[s]) + ' <span class="appdemo__gcount">' + colTasks.length + "</span></p>"
            + '<div class="appdemo__lanebody">';
          if (!colTasks.length) {
            html += '<p class="appdemo__laneempty">Nothing here</p>';
          } else {
            colTasks.forEach(function (t) {
              var parent = t.parent ? taskByKey(t.parent) : null;
              html += '<article class="appdemo__card' + (pState.selected[t.key] ? " is-selected" : "") + '" data-key="' + esc(t.key) + '">'
                + '<div class="appdemo__cardtop">' + prioHTML(t.priority) + statusBtn(t)
                + '<span class="appdemo__key">' + esc(t.key) + '</span><span class="appdemo__avatar" aria-hidden="true">H</span></div>'
                + '<p class="appdemo__cardtitle">' + esc(t.title) + "</p>";
              if (parent) html += '<p class="appdemo__cardsub">Sub-task of ' + esc(parent.key) + " · " + esc(parent.title) + "</p>";
              var foot = "";
              if (t.badge) foot += '<span class="appdemo__pill">' + SVG.flag + esc(t.badge) + "</span>";
              if (t.milestone) foot += '<span class="appdemo__mpill" aria-hidden="true">' + esc(t.milestone) + "</span>";
              if (t.subs) foot += '<span class="appdemo__meta">' + SVG.clock + esc(t.subs) + "</span>";
              if (t.dueLabel) foot += '<span class="appdemo__meta">' + SVG.cal + esc(t.dueLabel) + "</span>";
              if (foot) html += '<div class="appdemo__cardfoot">' + foot + "</div>";
              html += "</article>";
            });
          }
          html += "</div></section>";
        });
        return html;
      }
      function renderProjects() {
        var visible = visibleTasks();
        if (countEl) countEl.textContent = String(visible.length);
        var listScroll = taskListEl ? taskListEl.scrollTop : 0;
        var boardScroll = boardEl ? boardEl.scrollLeft : 0;
        var isBoard = pState.view === "board";
        if (taskListEl) {
          taskListEl.hidden = isBoard;
          taskListEl.innerHTML = renderList(visible);
          taskListEl.scrollTop = listScroll;
        }
        if (boardEl) {
          boardEl.hidden = !isBoard;
          boardEl.innerHTML = renderBoard(visible);
          boardEl.scrollLeft = boardScroll;
        }
        if (emptyEl) emptyEl.hidden = visible.length !== 0;
      }
      function updateSelCount() {
        var n = Object.keys(pState.selected).filter(function (k) { return pState.selected[k]; }).length;
        if (selCountEl) { selCountEl.hidden = !pState.selecting; selCountEl.textContent = String(n); }
      }

      /* Delegated clicks: status cycle, group/parent collapse, select rows */
      projPane.addEventListener("click", function (e) {
        var cyc = e.target.closest("[data-cycle]");
        if (cyc) {
          e.stopPropagation();
          var t = taskByKey(cyc.getAttribute("data-cycle"));
          if (t) {
            var i = STATUS_CYCLE.indexOf(t.status);
            t.status = STATUS_CYCLE[(i + 1) % STATUS_CYCLE.length];
            renderProjects();
          }
          return;
        }
        var gbtn = e.target.closest("[data-group-toggle]");
        if (gbtn) {
          var gl = gbtn.getAttribute("data-group-toggle");
          pState.collapsedGroups[gl] = !pState.collapsedGroups[gl];
          renderProjects();
          return;
        }
        var pbtn = e.target.closest("[data-parent-toggle]");
        if (pbtn) {
          var pk = pbtn.getAttribute("data-parent-toggle");
          pState.collapsedParents[pk] = !pState.collapsedParents[pk];
          renderProjects();
          return;
        }
        if (pState.selecting && !e.target.closest("button, input, a")) {
          var row = e.target.closest("[data-key]");
          if (row) {
            var k = row.getAttribute("data-key");
            pState.selected[k] = !pState.selected[k];
            renderProjects();
            updateSelCount();
          }
        }
      });

      if (searchInput) {
        searchInput.addEventListener("input", function () {
          pState.query = searchInput.value;
          renderProjects();
        });
      }
      d$("[data-collapse-all]", projPane).addEventListener("click", function () {
        visibleTasks().forEach(function (t) {
          if (pState.group === "priority") pState.collapsedGroups[PRIO_LABEL[t.priority]] = true;
          else if (pState.group === "status") pState.collapsedGroups[STATUS_LABEL[t.status]] = true;
          if (t.parent) pState.collapsedParents[t.parent] = true;
        });
        TASKS.forEach(function (t) { if (t.subs) pState.collapsedParents[t.key] = true; });
        renderProjects();
      });
      d$("[data-expand-all]", projPane).addEventListener("click", function () {
        pState.collapsedGroups = {};
        pState.collapsedParents = {};
        renderProjects();
      });
      var clearBtn = d$("[data-clear-filter]", projPane);
      if (clearBtn) {
        clearBtn.addEventListener("click", function () {
          pState.query = ""; pState.fStatus = "any"; pState.fPriority = "any";
          if (searchInput) searchInput.value = "";
          d$all("[data-filter-status]", projPane).forEach(function (b) {
            b.setAttribute("aria-checked", String(b.getAttribute("data-filter-status") === "any"));
          });
          d$all("[data-filter-priority]", projPane).forEach(function (b) {
            b.setAttribute("aria-checked", String(b.getAttribute("data-filter-priority") === "any"));
          });
          renderProjects();
        });
      }
      d$all("[data-view]", projPane).forEach(function (btn) {
        btn.addEventListener("click", function () {
          pState.view = btn.getAttribute("data-view");
          d$all("[data-view]", projPane).forEach(function (b) {
            var on = b === btn;
            b.classList.toggle("is-on", on);
            b.setAttribute("aria-pressed", String(on));
          });
          renderProjects();
        });
      });
      if (selToggleBtn) {
        selToggleBtn.addEventListener("click", function () {
          pState.selecting = !pState.selecting;
          selToggleBtn.setAttribute("aria-pressed", String(pState.selecting));
          demo.classList.toggle("is-selecting", pState.selecting);
          if (!pState.selecting) pState.selected = {};
          renderProjects();
          updateSelCount();
        });
      }

      /* Toolbar dropdown menus */
      var menuBtns = d$all("[data-menu-btn]", projPane);
      function closeMenus(except) {
        d$all("[data-menu]", projPane).forEach(function (m) {
          if (m !== except) m.hidden = true;
        });
        menuBtns.forEach(function (b) {
          if (!except || b.getAttribute("data-menu-btn") !== except.getAttribute("data-menu")) {
            b.setAttribute("aria-expanded", "false");
          }
        });
      }
      menuBtns.forEach(function (btn) {
        btn.addEventListener("click", function (e) {
          e.stopPropagation();
          var name = btn.getAttribute("data-menu-btn");
          var menu = d$('[data-menu="' + name + '"]', projPane);
          var willOpen = menu.hidden;
          closeMenus(null);
          menu.hidden = !willOpen;
          btn.setAttribute("aria-expanded", String(willOpen));
        });
      });
      projPane.addEventListener("click", function (e) {
        if (!e.target.closest(".appdemo__menuwrap")) closeMenus(null);
      });
      function markChecked(attr, value) {
        d$all("[" + attr + "]", projPane).forEach(function (b) {
          b.setAttribute("aria-checked", String(b.getAttribute(attr) === value));
        });
      }
      d$all("[data-filter-status]", projPane).forEach(function (b) {
        b.addEventListener("click", function (e) {
          e.stopPropagation();
          pState.fStatus = b.getAttribute("data-filter-status");
          markChecked("data-filter-status", pState.fStatus);
          renderProjects();
        });
      });
      d$all("[data-filter-priority]", projPane).forEach(function (b) {
        b.addEventListener("click", function (e) {
          e.stopPropagation();
          pState.fPriority = b.getAttribute("data-filter-priority");
          markChecked("data-filter-priority", pState.fPriority);
          renderProjects();
        });
      });
      d$all("[data-set-group]", projPane).forEach(function (b) {
        b.addEventListener("click", function (e) {
          e.stopPropagation();
          pState.group = b.getAttribute("data-set-group");
          d$("[data-group-value]", projPane).textContent = b.textContent.trim();
          markChecked("data-set-group", pState.group);
          closeMenus(null);
          renderProjects();
        });
      });
      d$all("[data-set-sort]", projPane).forEach(function (b) {
        b.addEventListener("click", function (e) {
          e.stopPropagation();
          pState.sort = b.getAttribute("data-set-sort");
          d$("[data-sort-value]", projPane).textContent = b.textContent.trim() === "Due date" ? "Due" : b.textContent.trim();
          markChecked("data-set-sort", pState.sort);
          closeMenus(null);
          renderProjects();
        });
      });
      d$all("[data-set-scope]", projPane).forEach(function (b) {
        b.addEventListener("click", function (e) {
          e.stopPropagation();
          pState.scope = b.getAttribute("data-set-scope");
          d$("[data-scope-value]", projPane).textContent = b.textContent.trim();
          markChecked("data-set-scope", pState.scope);
          closeMenus(null);
          renderProjects();
        });
      });

      renderProjects();
      /* Exposed for the Ask Gati AI approval action (same pattern as
         filesPane._closeEditor below): approving a proposal mutates a
         task and re-renders Projects so the change is visible there too. */
      projPane._renderProjects = renderProjects;
    }

    /* Single-pane pages without a Projects pane (e.g. Ask Gati AI): seed
       the same task list the Projects pane carries, so the AI replies and
       the approval action still read/mutate real demo data instead of an
       empty list. Only used when no pane rows were found above. */
    if (!TASKS.length) {
      TASKS = [
        { key: "HIMU-1", title: "Prepare launch checklist", status: "ongoing", priority: "urgent", due: "2026-12-19", dueLabel: "Dec 19", parent: "", badge: "Release", subs: "0/2", milestone: "" },
        { key: "HIMU-7", title: "Write announcement post", status: "todo", priority: "high", due: "2026-12-18", dueLabel: "Dec 18", parent: "HIMU-1", badge: "", subs: "", milestone: "" },
        { key: "HIMU-8", title: "Review pricing page copy", status: "todo", priority: "none", due: "2026-12-16", dueLabel: "Dec 16", parent: "HIMU-1", badge: "", subs: "", milestone: "" },
        { key: "HIMU-3", title: "Send customer invoice", status: "ongoing", priority: "medium", due: "2026-12-17", dueLabel: "Dec 17", parent: "", badge: "", subs: "", milestone: "M" },
        { key: "HIMU-5", title: "Update help center articles", status: "ongoing", priority: "medium", due: "2026-12-20", dueLabel: "Dec 20", parent: "", badge: "", subs: "", milestone: "" },
        { key: "HIMU-4", title: "Fix onboarding email sequence", status: "ongoing", priority: "none", due: "2026-12-21", dueLabel: "Dec 21", parent: "", badge: "", subs: "", milestone: "" },
        { key: "HIMU-6", title: "Collect feedback from beta users and summarise open requests", status: "ongoing", priority: "none", due: "2026-12-22", dueLabel: "Dec 22", parent: "", badge: "", subs: "", milestone: "" },
        { key: "HIMU-2", title: "Publish release notes draft", status: "working", priority: "none", due: "2026-12-19", dueLabel: "Dec 19", parent: "", badge: "", subs: "", milestone: "" },
        { key: "HIMU-9", title: "Set up analytics tracking", status: "done", priority: "medium", due: "2026-12-12", dueLabel: "Dec 12", parent: "", badge: "", subs: "", milestone: "" },
        { key: "HIMU-10", title: "Book venue for launch day", status: "done", priority: "none", due: "2026-12-11", dueLabel: "Dec 11", parent: "", badge: "", subs: "", milestone: "" }
      ];
    }

    /* ---------- Files: open editors, download toast, star/select ---------- */
    var filesPane = d$("#ad-files");
    if (filesPane) {
      var filesMain = d$("[data-files-main]", filesPane);
      var fileList = d$("[data-file-list]", filesPane);
      var savedScroll = 0;
      var currentFile = "";
      function editorFor(kind) {
        var name = kind === "doc" ? "doc" : kind === "sheet" ? "sheet" : "preview";
        return d$('[data-editor="' + name + '"]', filesPane);
      }
      function openEditor(row) {
        var kind = row.getAttribute("data-kind") || "pdf";
        currentFile = row.getAttribute("data-file") || "";
        savedScroll = fileList ? fileList.scrollTop : 0;
        if (filesMain) filesMain.hidden = true;
        var ed = editorFor(kind);
        if (!ed) { if (filesMain) filesMain.hidden = false; return; }
        if (kind === "doc") {
          var nameInput = d$("[data-doc-name]", ed);
          if (nameInput) nameInput.value = currentFile;
          var heading = d$("[data-doc-heading]", ed);
          if (heading) {
            var lowerName = currentFile.toLowerCase();
            if (lowerName.indexOf("onboarding") !== -1) {
              heading.textContent = "Onboarding sequence";
            } else if (lowerName.indexOf("announcement") !== -1) {
              heading.textContent = "Announcement draft";
            } else {
              var cleanName = currentFile.replace(/\.(docx?|gdoc)$/i, "").replace(/[-_]+/g, " ").trim();
              heading.textContent = cleanName ? cleanName.charAt(0).toUpperCase() + cleanName.slice(1) : "Announcement draft";
            }
          }
        }
        if (kind === "sheet") {
          var sheetNameInput = d$("[data-sheet-name]", ed) || d$(".appdemo__edname", ed);
          if (sheetNameInput) sheetNameInput.value = currentFile;
        }
        if (kind !== "doc" && kind !== "sheet") {
          d$all("[data-preview-name], [data-preview-name2]", ed).forEach(function (el) { el.textContent = currentFile; });
          var sz = d$("[data-preview-size]", ed), dt = d$("[data-preview-date]", ed);
          if (sz) sz.textContent = row.getAttribute("data-size") || "";
          if (dt) dt.textContent = row.getAttribute("data-date") || "";
        }
        ed.hidden = false;
        var back = d$("[data-editor-back]", ed);
        if (back) back.focus();
      }
      function closeEditor() {
        d$all("[data-editor]", filesPane).forEach(function (ed) { ed.hidden = true; });
        if (filesMain) filesMain.hidden = false;
        if (fileList) fileList.scrollTop = savedScroll;
      }
      filesPane.addEventListener("click", function (e) {
        var back = e.target.closest("[data-editor-back]");
        if (back) { closeEditor(); return; }
        var dl = e.target.closest("[data-download]");
        if (dl) {
          var row2 = dl.closest("[data-file]");
          var nm = row2 ? row2.getAttribute("data-file") : currentFile;
          toast("Download started — " + nm);
          return;
        }
        var more = e.target.closest("[data-more]");
        if (more) {
          var row3 = more.closest("[data-file]");
          toast("More actions for " + (row3 ? row3.getAttribute("data-file") : "this file") + " aren't included in this demo");
          return;
        }
        var star = e.target.closest(".appdemo__fstar");
        if (star) {
          star.setAttribute("aria-pressed", String(star.getAttribute("aria-pressed") !== "true"));
          return;
        }
        var chk = e.target.closest(".appdemo__checkbtn");
        if (chk) {
          var on = chk.getAttribute("aria-pressed") !== "true";
          chk.setAttribute("aria-pressed", String(on));
          var r4 = chk.closest("[data-file]");
          if (r4) r4.classList.toggle("is-checked", on);
          return;
        }
        var open = e.target.closest("[data-open-file]");
        if (open) {
          var row5 = open.closest("[data-file]");
          if (row5) openEditor(row5);
        }
      });

      /* Doc editor toolbar */
      var docPage = d$("[data-doc-page]", filesPane);
      if (docPage) {
        d$all("[data-cmd]", filesPane).forEach(function (btn) {
          btn.addEventListener("mousedown", function (e) { e.preventDefault(); });
          btn.addEventListener("click", function () {
            docPage.focus();
            try { document.execCommand(btn.getAttribute("data-cmd"), false, null); } catch (err) {}
          });
        });
        var fsSel = d$("[data-font-size]", filesPane);
        if (fsSel) {
          fsSel.addEventListener("change", function () {
            docPage.style.fontSize = fsSel.value + "px";
          });
        }
      }
      /* Sheet editor */
      var sheetTable = d$("[data-sheet]", filesPane);
      var cellRefEl = d$("[data-cell-ref]", filesPane);
      var formulaBar = d$("[data-formula-bar]", filesPane);
      var activeCell = null;
      function sheetNum(txt) {
        var n = parseFloat(String(txt).replace(/[^0-9.\-]/g, ""));
        return isNaN(n) ? 0 : n;
      }
      function sheetTotals() {
        var cSum = 0, dSum = 0;
        ["C2", "C3", "C4", "C5"].forEach(function (r) {
          var c = d$('[data-cell="' + r + '"]', filesPane);
          if (c) cSum += sheetNum(c.textContent);
        });
        ["D2", "D3", "D4", "D5"].forEach(function (r) {
          var c = d$('[data-cell="' + r + '"]', filesPane);
          if (c) dSum += sheetNum(c.textContent);
        });
        var c6 = d$('[data-cell="C6"]', filesPane), d6 = d$('[data-cell="D6"]', filesPane);
        if (c6) c6.textContent = String(Math.round(cSum));
        if (d6) d6.textContent = String(Math.round(dSum));
      }
      function selectCell(cell) {
        if (!cell) return;
        d$all(".appdemo__sheet td.is-active-cell", filesPane).forEach(function (c) { c.classList.remove("is-active-cell"); });
        cell.classList.add("is-active-cell");
        activeCell = cell;
        if (cellRefEl) cellRefEl.textContent = cell.getAttribute("data-cell") || "";
        if (formulaBar) formulaBar.value = cell.getAttribute("data-formula") || cell.textContent.trim();
      }
      if (sheetTable) {
        sheetTable.addEventListener("click", function (e) { selectCell(e.target.closest("td")); });
        sheetTable.addEventListener("focusin", function (e) { selectCell(e.target.closest("td")); });
        sheetTable.addEventListener("input", function (e) {
          var cell = e.target.closest("td");
          if (cell && !cell.getAttribute("data-formula")) sheetTotals();
          if (cell && formulaBar && !cell.getAttribute("data-formula")) {
            formulaBar.value = cell.textContent.trim();
          }
        });
        var initCell = d$('[data-cell="C6"]', filesPane);
        if (initCell) selectCell(initCell);
        var boldBtn = d$("[data-sheet-bold]", filesPane);
        if (boldBtn) {
          boldBtn.addEventListener("click", function () {
            var on = boldBtn.getAttribute("aria-pressed") !== "true";
            boldBtn.setAttribute("aria-pressed", String(on));
            if (activeCell) activeCell.style.fontWeight = on ? "700" : "";
          });
        }
        var fillBtn = d$("[data-sheet-fill]", filesPane);
        if (fillBtn) {
          fillBtn.addEventListener("click", function () {
            if (activeCell) activeCell.style.background = activeCell.style.background ? "" : "var(--app-surface-2)";
          });
        }
        var fmtBtn = d$("[data-sheet-format]", filesPane);
        if (fmtBtn && activeCell) {
          fmtBtn.addEventListener("click", function () {
            if (!activeCell) return;
            var n = sheetNum(activeCell.textContent);
            if (activeCell.getAttribute("data-formula")) { sheetTotals(); return; }
            activeCell.textContent = activeCell.getAttribute("data-fmt") === "1"
              ? String(n)
              : n.toLocaleString("en-US");
            activeCell.setAttribute("data-fmt", activeCell.getAttribute("data-fmt") === "1" ? "0" : "1");
          });
        }
        var sheetFs = d$("[data-sheet-fontsize]", filesPane);
        if (sheetFs) {
          sheetFs.addEventListener("change", function () { sheetTable.style.fontSize = sheetFs.value + "px"; });
        }
      }
      filesPane._closeEditor = closeEditor;
      filesPane._editorOpen = function () {
        return d$all("[data-editor]", filesPane).some(function (ed) { return !ed.hidden; });
      };
    }

    /* ---------- Chat: send messages, pinned dismiss/collapse ---------- */
    var chatPane = d$("#ad-chat");
    if (chatPane) {
      var chatForm = d$("[data-chat-form]", chatPane);
      var chatInput = d$("[data-chat-input]", chatPane);
      var chatList = d$("[data-chat-list]", chatPane);
      var chatScroll = d$("[data-chat-scroll]", chatPane);
      var micBtn = d$("[data-mic]", chatPane);
      var chatSendBtn = d$("[data-chat-send]", chatPane);
      function syncChatSend() {
        var has = chatInput && chatInput.value.trim().length > 0;
        if (chatSendBtn) chatSendBtn.hidden = !has;
        if (micBtn) micBtn.hidden = !!has;
      }
      if (chatInput) chatInput.addEventListener("input", syncChatSend);
      if (chatForm) {
        chatForm.addEventListener("submit", function (e) {
          e.preventDefault();
          var text = chatInput ? chatInput.value.trim() : "";
          if (!text || !chatList) return;
          var div = document.createElement("div");
          div.className = "appdemo__msg appdemo__msg--own";
          div.innerHTML = "<p>" + esc(text) + '<span class="appdemo__mtime">' + nowTime() + SVG.ticks + "</span></p>";
          chatList.appendChild(div);
          chatInput.value = "";
          syncChatSend();
          if (chatScroll) chatScroll.scrollTop = chatScroll.scrollHeight;
          chatInput.focus();
        });
      }
      var pinDismiss = d$("[data-pin-dismiss]", chatPane);
      if (pinDismiss) {
        pinDismiss.addEventListener("click", function () {
          var pin = d$("[data-pinned]", chatPane);
          if (pin) pin.hidden = true;
        });
      }
      var pinToggle = d$("[data-pin-toggle]", chatPane);
      if (pinToggle) {
        pinToggle.addEventListener("click", function () {
          var pin = d$("[data-pinned]", chatPane);
          var expanded = pinToggle.getAttribute("aria-expanded") !== "false";
          pinToggle.setAttribute("aria-expanded", String(!expanded));
          if (pin) {
            pin.classList.toggle("is-collapsed", expanded);
            var txt = d$(".appdemo__pintext", pin);
            if (txt) txt.style.whiteSpace = expanded ? "nowrap" : "normal";
          }
        });
      }
      var attachBtn = chatPane.querySelector("[data-attach]");
      if (attachBtn) attachBtn.addEventListener("click", function () { toast("Attachments aren't part of this demo"); });
      if (micBtn) micBtn.addEventListener("click", function () { toast("Voice messages aren't part of this demo"); });
    }

    /* Focus-input affordance buttons (emoji / expand) in both composers */
    d$all("[data-focus-input]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var inp = document.getElementById(btn.getAttribute("data-focus-input"));
        if (inp) inp.focus();
      });
    });

    /* ---------- Ask Gati AI: conversation thread, structured replies,
       and one approval action card (seeded in the thread; Approve mutates
       the shared task data so the change shows in Projects too). ---------- */
    var aiPane = d$("#ad-ai");
    if (aiPane) {
      var aiForm = d$("[data-ai-form]", aiPane);
      var aiInput = d$("[data-ai-input]", aiPane);
      var aiSendBtn = d$("[data-ai-send]", aiPane);
      var aiMain = d$("[data-ai-main]", aiPane);
      var aiThread = d$("[data-ai-thread]", aiPane);
      var seedHTML = aiThread ? aiThread.innerHTML : "";

      function findTask(k) {
        for (var i = 0; i < TASKS.length; i++) if (TASKS[i].key === k) return TASKS[i];
        return null;
      }
      function keySpan(k) { return '<span class="appdemo__aikey">' + esc(k) + "</span>"; }
      function taskLine(t, extra) {
        return "<li>" + keySpan(t.key) + " <strong>" + esc(t.title) + "</strong>"
          + (t.dueLabel ? " — due " + esc(t.dueLabel) : "") + (extra || "") + "</li>";
      }
      function dueSorted(list) {
        return list.slice().sort(function (a, b) {
          var da = a.due || "9999-99-99", db = b.due || "9999-99-99";
          return da < db ? -1 : da > db ? 1 : a.title.localeCompare(b.title);
        });
      }
      function aiReplyHTML(text) {
        var s = text.toLowerCase();
        var open = TASKS.filter(function (t) { return t.status !== "done"; });
        var done = TASKS.filter(function (t) { return t.status === "done"; });
        var head = function (t) { return '<p class="appdemo__aihead2">' + t + "</p>"; };
        var doneNote = done.length
          ? done.map(function (t) { return t.key; }).join(" and ") + " are already done."
          : "Nothing is marked done yet.";
        if (/(project|task|active|himu|my tasks|work)/.test(s)) {
          var urgent = open.filter(function (t) { return t.priority === "urgent"; });
          var ongoing = open.filter(function (t) { return t.status === "ongoing"; });
          var subs = open.filter(function (t) { return t.parent === "HIMU-1"; });
          var h = "<p>You have <strong>" + open.length + " open tasks</strong>. Here is where things stand:</p>";
          if (urgent.length) h += head("Urgent") + "<ul>" + urgent.map(function (t) { return taskLine(t, t.subs ? ", " + esc(t.subs) + " subtasks" : ""); }).join("") + "</ul>";
          if (ongoing.length) h += head("In progress") + "<ul>" + ongoing.map(function (t) { return taskLine(t); }).join("") + "</ul>";
          if (subs.length) h += head("Waiting on HIMU-1") + "<ul>" + subs.map(function (t) { return taskLine(t); }).join("") + "</ul>";
          h += "<p>Launch day is <strong>Jan 1, 2027</strong>; the checklist milestone is Dec 19. " + esc(doneNote) + "</p>";
          return h;
        }
        if (/(chat|channel|message|catch me up|general|maya)/.test(s)) {
          return "<p>Here is the short version of <strong>#general</strong> today:</p><ul>"
            + "<li><strong>Maya</strong> — the customer invoice (" + keySpan("HIMU-3") + ") is drafted and will go out once the pricing page review is done.</li>"
            + "<li><strong>You</strong> — confirmed " + keySpan("HIMU-8") + " is that review.</li>"
            + "<li><strong>Maya</strong> — pulling two quotes for the announcement post (" + keySpan("HIMU-7") + ").</li></ul>"
            + "<p>Launch day is <strong>Jan 1, 2027</strong> (" + keySpan("HIMU-1") + ", due Dec 19). The next hard date is the invoice on <strong>Dec 17</strong>.</p>";
        }
        if (/(doc|outline|launch plan|announcement|write)/.test(s)) {
          return "<p>Here is a clean outline you can paste into a doc:</p><ol>"
            + "<li><strong>What Gati is</strong> — one workspace for chat, tasks, files and docs, with an optional AI helper, releasing January 1, 2027.</li>"
            + "<li>" + keySpan("HIMU-1") + " <strong>Prepare launch checklist</strong> first — everything hangs off the Dec 19 milestone (launch day is Jan 1, 2027).</li>"
            + "<li>" + keySpan("HIMU-7") + " <strong>Write announcement post</strong> (due Dec 18).</li>"
            + "<li>" + keySpan("HIMU-8") + " <strong>Review pricing page copy</strong> (Dec 16), then " + keySpan("HIMU-3") + " <strong>Send customer invoice</strong> (Dec 17).</li>"
            + "<li>" + keySpan("HIMU-2") + " <strong>Publish release notes draft</strong> to link at the end.</li></ol>"
            + "<p>Want me to expand the announcement section next?</p>";
        }
        if (/(brainstorm|ideas|this week|plan my)/.test(s)) {
          var soon = dueSorted(open).slice(0, 5);
          return "<p>For this week, work in due-date order:</p><ul>"
            + soon.map(function (t) { return taskLine(t); }).join("") + "</ul>"
            + "<p>Clearing " + keySpan("HIMU-8") + " unblocks the invoice, and finishing " + keySpan("HIMU-1") + " keeps prep on track for Dec 19. " + esc(doneNote) + "</p>";
        }
        var next = dueSorted(open).slice(0, 3);
        return "<p>Based on your workspace: <strong>" + open.length + " tasks open</strong>, launch day Jan 1, 2027 (checklist milestone Dec 19), and #general has the latest on the invoice.</p>"
          + head("Coming up first") + "<ul>" + next.map(function (t) { return taskLine(t); }).join("") + "</ul>"
          + "<p>Ask me about your projects, the latest in #general, or a launch outline.</p>";
      }
      function appendBot(html) {
        if (!aiThread) return;
        var b = document.createElement("div");
        b.className = "appdemo__aimsg appdemo__aimsg--bot";
        b.innerHTML = '<p class="appdemo__ainame">Gati AI</p>' + html;
        aiThread.appendChild(b);
        if (aiMain) aiMain.scrollTop = aiMain.scrollHeight;
      }
      function sendAI(text) {
        var clean = (text || "").trim();
        if (!clean || !aiThread) return;
        var u = document.createElement("div");
        u.className = "appdemo__aimsg appdemo__aimsg--user";
        u.textContent = clean;
        aiThread.appendChild(u);
        appendBot(aiReplyHTML(clean));
      }
      if (aiInput) {
        aiInput.addEventListener("input", function () {
          if (aiSendBtn) aiSendBtn.disabled = aiInput.value.trim().length === 0;
        });
      }
      if (aiForm) {
        aiForm.addEventListener("submit", function (e) {
          e.preventDefault();
          sendAI(aiInput ? aiInput.value : "");
          if (aiInput) { aiInput.value = ""; if (aiSendBtn) aiSendBtn.disabled = true; aiInput.focus(); }
        });
      }
      d$all("[data-ai-chip]", aiPane).forEach(function (chip) {
        chip.addEventListener("click", function () { sendAI(chip.textContent); });
      });

      /* Approval card: Approve applies the proposed change to the shared
         task data and re-renders Projects; Decline changes nothing. Both
         replace the buttons with a written confirmation in the card. */
      var CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 6 9 17l-5-5"/></svg>';
      var X_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18M6 6l12 12"/></svg>';
      aiPane.addEventListener("click", function (e) {
        var yes = e.target.closest("[data-approve]");
        var no = e.target.closest("[data-decline]");
        if (!yes && !no) return;
        var card = (yes || no).closest("[data-approve-card]");
        if (!card || card.getAttribute("data-decided")) return;
        card.setAttribute("data-decided", "true");
        var pill = d$("[data-approve-state]", card);
        var actions = d$("[data-approve-actions]", card);
        if (yes) {
          card.classList.add("is-approved");
          if (pill) pill.textContent = "Approved";
          var t8 = findTask("HIMU-8");
          if (t8) t8.status = "ongoing";
          if (projPane && projPane._renderProjects) projPane._renderProjects();
          if (actions) {
            actions.innerHTML = '<p class="appdemo__approve-done">' + CHECK_SVG
              + "<span>Done — <strong>HIMU-8</strong> is Ongoing now."
              + (projPane ? " Switch to Projects to see it move on the Board." : "") + "</span></p>";
          }
          appendBot("<p>Done. I moved <strong>HIMU-8</strong> (Review pricing page copy) to <strong>Ongoing</strong>. Once that review is finished, <strong>HIMU-3</strong> can go out ahead of its Dec 17 date.</p>");
          toast("Approved — HIMU-8 moved to Ongoing");
        } else {
          card.classList.add("is-declined");
          if (pill) pill.textContent = "Declined";
          if (actions) {
            actions.innerHTML = '<p class="appdemo__approve-done appdemo__approve-done--muted">' + X_SVG
              + "<span>Declined — no change was made.</span></p>";
          }
          if (aiMain) aiMain.scrollTop = aiMain.scrollHeight;
        }
      });

      var newBtn = d$("[data-ai-new]", aiPane);
      if (newBtn) {
        newBtn.addEventListener("click", function () {
          if (aiThread) aiThread.innerHTML = seedHTML;
          if (aiInput) { aiInput.value = ""; if (aiSendBtn) aiSendBtn.disabled = true; aiInput.focus(); }
          if (aiMain) aiMain.scrollTop = aiMain.scrollHeight;
        });
      }
      /* Land at the latest message, like Chat — the hidden pane has no
         scrollHeight at load, so also scroll when the tab is opened. */
      var aiTabBtn = document.getElementById("ad-tab-ai");
      if (aiTabBtn && aiMain) {
        aiTabBtn.addEventListener("click", function () {
          window.requestAnimationFrame(function () { aiMain.scrollTop = aiMain.scrollHeight; });
        });
      }
      if (aiMain) aiMain.scrollTop = aiMain.scrollHeight;
    }

    /* Esc: close open menus first, otherwise go back from a Files editor */
    demo.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      var anyMenu = d$all("[data-menu]", demo).some(function (m) { return !m.hidden; });
      if (anyMenu) {
        d$all("[data-menu]", demo).forEach(function (m) { m.hidden = true; });
        d$all("[data-menu-btn]", demo).forEach(function (b) { b.setAttribute("aria-expanded", "false"); });
        return;
      }
      var fp = d$("#ad-files");
      if (fp && fp._editorOpen && fp._editorOpen() && fp._closeEditor) fp._closeEditor();
    });
  }

  /* ---------- 9. How it works demo (One core, 3 steps) ----------
     Own timer logic, deliberately separate from the generic [data-tabs]
     hook above (this wrapper carries no data-tabs attribute). Autoplay
     cycles only while the section is in view, pauses on hover/focus,
     and locks paused on any manual control (tabs, trigger buttons,
     BYOK pills, Pause). Under prefers-reduced-motion there is no
     autocycling and no typing: step 1 renders fully and the tabs /
     trigger buttons still advance manually. Guarded: no-op without
     [data-how] on the page. */
  var howRoot = document.querySelector("[data-how]");
  if (howRoot) {
    var howTabs = Array.prototype.slice.call(howRoot.querySelectorAll("[data-how-tab]"));
    var howPanels = Array.prototype.slice.call(howRoot.querySelectorAll("[data-how-panel]"));
    var howFills = howTabs.map(function (t) { return t.querySelector("[data-progress]"); });
    var howStage = howRoot.querySelector("[data-how-stage]");
    var pauseBtn = howRoot.querySelector("[data-how-pause]");
    var replayBtn = howRoot.querySelector("[data-how-replay]");
    var pauseIcon = pauseBtn ? pauseBtn.querySelector(".how__ic-pause") : null;
    var playIcon = pauseBtn ? pauseBtn.querySelector(".how__ic-play") : null;
    var turnBtn = howRoot.querySelector("[data-how-turn]");
    var typedEl = howRoot.querySelector("[data-typed]");
    var outputEl = howRoot.querySelector("[data-how-output]");
    var postBtn = howRoot.querySelector("[data-how-post]");
    var postLabel = postBtn ? postBtn.querySelector("[data-post-label]") : null;
    var badgeEl = howRoot.querySelector("[data-byok-badge]");
    var byokBtns = Array.prototype.slice.call(howRoot.querySelectorAll("[data-byok]"));
    var BYOK_TEXT = {
      deepseek: "Your key · api.deepseek.com · 0% markup",
      claude: "Your key · api.anthropic.com · 0% markup",
      openai: "Your key · api.openai.com · 0% markup",
      local: "Your key · On this device · 0% markup"
    };
    var DURATIONS = [3200, 3400, 4500];
    var typedText = typedEl ? typedEl.textContent.replace(/\s+/g, " ").trim() : "";

    var howIdx = 0;
    var howElapsed = 0;
    var manualLock = false;
    var hoverPause = false;
    var focusPause = false;
    var inView = false;
    var lastTs = null;
    var typeTimer = null;
    var reduceHow = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function howPlaying() {
      return !reduceHow && inView && !manualLock && !hoverPause && !focusPause && !document.hidden;
    }
    function updateProgress() {
      howFills.forEach(function (fill, i) {
        if (!fill) return;
        var p = 0;
        if (i < howIdx) p = 1;
        else if (i === howIdx) p = reduceHow ? 1 : Math.min(1, howElapsed / DURATIONS[howIdx]);
        fill.style.width = (p * 100) + "%";
      });
    }
    function updateControls() {
      var playing = howPlaying();
      if (pauseBtn) {
        pauseBtn.setAttribute("aria-pressed", String(manualLock));
        pauseBtn.setAttribute("aria-label", playing ? "Pause autoplay" : "Play autoplay");
      }
      if (pauseIcon) pauseIcon.hidden = !playing;
      if (playIcon) playIcon.hidden = playing;
      if (replayBtn) replayBtn.hidden = playing;
    }
    function stopTyping() {
      if (typeTimer) { clearInterval(typeTimer); typeTimer = null; }
    }
    function resetPost() {
      if (postBtn) postBtn.classList.remove("is-posted");
      if (postLabel) postLabel.textContent = "Post summary to #launch";
    }
    function startAgent() {
      resetPost();
      stopTyping();
      if (!outputEl) return;
      outputEl.classList.remove("is-shown");
      if (!typedEl) { outputEl.classList.add("is-shown"); return; }
      if (reduceHow) {
        typedEl.textContent = typedText;
        outputEl.classList.add("is-shown");
        return;
      }
      typedEl.textContent = "";
      var promptRow = typedEl.closest ? typedEl.closest(".how__prompt") : null;
      if (promptRow) promptRow.classList.remove("is-done");
      var n = 0;
      typeTimer = setInterval(function () {
        n += 1;
        typedEl.textContent = typedText.slice(0, n);
        if (n >= typedText.length) {
          stopTyping();
          if (promptRow) promptRow.classList.add("is-done");
          outputEl.classList.add("is-shown");
        }
      }, 14);
    }
    function activateHow(idx, focusTab) {
      howIdx = idx;
      howElapsed = 0;
      howTabs.forEach(function (t, i) {
        var on = i === idx;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        if (on && focusTab) t.focus();
      });
      howPanels.forEach(function (pnl, i) {
        var on = i === idx;
        pnl.hidden = !on;
        pnl.classList.toggle("is-active", on);
      });
      if (turnBtn) turnBtn.classList.remove("is-pressed");
      if (idx !== 2) stopTyping();
      if (idx === 2) startAgent();
      updateProgress();
      updateControls();
    }
    function lockAndGo(idx) {
      manualLock = true;
      activateHow(idx, false);
    }
    function howLoop(ts) {
      if (lastTs === null) lastTs = ts;
      var dt = ts - lastTs;
      lastTs = ts;
      if (howPlaying()) {
        if (dt > 250) dt = 0; /* tab was hidden / rAF stalled: don't lurch */
        howElapsed += dt;
        if (howIdx === 0 && turnBtn && howElapsed >= 2600 && howElapsed < DURATIONS[0]) {
          turnBtn.classList.add("is-pressed");
        }
        if (howElapsed >= DURATIONS[howIdx]) {
          activateHow((howIdx + 1) % howTabs.length, false);
        }
      }
      updateProgress();
      window.requestAnimationFrame(howLoop);
    }

    howTabs.forEach(function (tab, idx) {
      tab.addEventListener("click", function () { lockAndGo(idx); });
      tab.addEventListener("keydown", function (e) {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") return;
        e.preventDefault();
        var next = idx;
        if (e.key === "ArrowRight") next = (idx + 1) % howTabs.length;
        if (e.key === "ArrowLeft") next = (idx - 1 + howTabs.length) % howTabs.length;
        if (e.key === "Home") next = 0;
        if (e.key === "End") next = howTabs.length - 1;
        manualLock = true;
        activateHow(next, true);
      });
    });

    Array.prototype.forEach.call(howRoot.querySelectorAll("[data-how-advance]"), function (btn) {
      btn.addEventListener("click", function () {
        btn.classList.add("is-pressed");
        lockAndGo(parseInt(btn.getAttribute("data-how-advance"), 10) || 0);
      });
    });

    if (pauseBtn) {
      pauseBtn.addEventListener("click", function () {
        manualLock = !manualLock;
        updateControls();
      });
    }
    if (replayBtn) {
      replayBtn.addEventListener("click", function () {
        manualLock = false;
        activateHow(0, false);
      });
    }

    if (howStage) {
      howStage.addEventListener("mouseenter", function () { hoverPause = true; updateControls(); });
      howStage.addEventListener("mouseleave", function () { hoverPause = false; updateControls(); });
      howStage.addEventListener("focusin", function () { focusPause = true; updateControls(); });
      howStage.addEventListener("focusout", function (e) {
        if (e.relatedTarget && howStage.contains(e.relatedTarget)) return;
        focusPause = false;
        updateControls();
      });
    }

    byokBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        manualLock = true;
        byokBtns.forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
        var label = BYOK_TEXT[btn.getAttribute("data-byok")] || "";
        if (badgeEl && label) badgeEl.textContent = label;
        updateControls();
      });
    });

    if (postBtn) {
      postBtn.addEventListener("click", function () {
        manualLock = true;
        postBtn.classList.add("is-posted");
        if (postLabel) postLabel.textContent = "Posted ✓";
        updateControls();
      });
    }

    /* Hover/focus highlights: source-thread row and context chips ring
       the matching message/file inside the same panel. */
    Array.prototype.forEach.call(howRoot.querySelectorAll("[data-hl]"), function (el) {
      var panel = el.closest("[data-how-panel]") || howRoot;
      var target = panel.querySelector('[data-hl-target="' + el.getAttribute("data-hl") + '"]');
      if (!target) return;
      var offTimer = null;
      function on() {
        if (offTimer) { clearTimeout(offTimer); offTimer = null; }
        target.classList.add("is-hl");
      }
      function off() { target.classList.remove("is-hl"); }
      el.addEventListener("mouseenter", on);
      el.addEventListener("mouseleave", off);
      el.addEventListener("focus", on);
      el.addEventListener("blur", off);
      el.addEventListener("click", function () {
        on();
        if (offTimer) clearTimeout(offTimer);
        offTimer = setTimeout(off, 1200);
      });
    });

    if ("IntersectionObserver" in window) {
      var howIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          inView = entry.intersectionRatio >= 0.35;
          updateControls();
        });
      }, { threshold: [0, 0.35, 0.5] });
      howIO.observe(howRoot.closest("section") || howRoot);
    } else {
      inView = true;
    }
    document.addEventListener("visibilitychange", function () { updateControls(); });

    if (reduceHow) {
      if (typedEl) typedEl.textContent = typedText;
      if (outputEl) outputEl.classList.add("is-shown");
    }
    activateHow(0, false);
    window.requestAnimationFrame(howLoop);
  }

  /* ---------- 10. Attribution (gati_attr) ----------
     First/last touch from utm and ref URL params, persisted in the
     gati_attr cookie (D1 contract: {id, first, last}, allowlist keys
     only) so sign-up CTAs can hand the touch to the app. Written only
     when params arrive (or a cookie already exists) — a bare visit
     creates no empty touch. All storage access is fail-silent: blocked
     cookies must never surface a console error or break the page. */
  function truncateAttr(value) {
    return typeof value === "string" ? value.slice(0, 128) : value;
  }
  function cleanTouch(touch) {
    if (!touch || typeof touch !== "object") return null;
    var clean = {};
    var keys = ["source", "medium", "campaign", "ref", "landing"];
    for (var i = 0; i < keys.length; i++) {
      var v = touch[keys[i]];
      if (typeof v === "string" && v) clean[keys[i]] = v.slice(0, 128);
    }
    if (typeof touch.ts === "number" && touch.ts > 0) clean.ts = touch.ts;
    return Object.keys(clean).length ? clean : null;
  }
  function readAttributionCookie() {
    try {
      var parts = document.cookie ? document.cookie.split(";") : [];
      for (var i = 0; i < parts.length; i++) {
        var part = parts[i].replace(/^\s+/, "");
        if (part.indexOf("gati_attr=") === 0) {
          var parsed = JSON.parse(decodeURIComponent(part.slice("gati_attr=".length)));
          if (!parsed || typeof parsed !== "object") return null;
          return {
            id: typeof parsed.id === "string" && parsed.id ? parsed.id.slice(0, 128) : null,
            first: cleanTouch(parsed.first),
            last: cleanTouch(parsed.last),
          };
        }
      }
    } catch (e) {}
    return null;
  }
  function newAnonId() {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === "function") {
        return window.crypto.randomUUID();
      }
    } catch (e) {}
    return (
      Date.now().toString(36) + "-" +
      Math.random().toString(36).slice(2) +
      Math.random().toString(36).slice(2)
    );
  }
  function writeAttributionCookie(payload) {
    try {
      var parts = [
        "gati_attr=" + encodeURIComponent(JSON.stringify(payload)),
        "Path=/",
        "Max-Age=2592000",
        "SameSite=Lax",
      ];
      if (window.location.protocol === "https:") parts.push("Secure");
      var host = window.location.hostname || "";
      if (host === "usegati.com" || host === "app.usegati.com") {
        parts.push("Domain=.usegati.com");
      }
      document.cookie = parts.join("; ");
    } catch (e) {}
  }
  function captureAttribution() {
    var existing = readAttributionCookie();
    var touch = null;
    try {
      var params = new URLSearchParams(window.location.search);
      var fromParam = function (name) {
        var v = params.get(name);
        return v ? truncateAttr(v.trim()) : "";
      };
      var source = fromParam("utm_source");
      var medium = fromParam("utm_medium");
      var campaign = fromParam("utm_campaign");
      var ref = fromParam("ref");
      if (source || medium || campaign || ref) {
        touch = { landing: truncateAttr(window.location.pathname), ts: Date.now() };
        if (source) touch.source = source;
        if (medium) touch.medium = medium;
        if (campaign) touch.campaign = campaign;
        if (ref) touch.ref = ref;
        touch = cleanTouch(touch);
      }
    } catch (e) {}
    if (!touch && !existing) return null;
    if (!touch && existing) return existing; /* known visitor, no new campaign */
    var payload = {
      id: (existing && existing.id) || newAnonId(),
      first: (existing && existing.first && Object.keys(existing.first).length) ? existing.first : touch, /* first-touch is set-once */
      last: touch,
    };
    writeAttributionCookie(payload);
    return payload;
  }
  function rewriteSignupCtas(last) {
    if (!last) return;
    var pairs = [
      ["utm_source", last.source],
      ["utm_medium", last.medium],
      ["utm_campaign", last.campaign],
      ["ref", last.ref],
    ].filter(function (pair) { return typeof pair[1] === "string" && pair[1]; });
    if (!pairs.length) return;
    var links = document.querySelectorAll('a[href^="https://app.usegati.com/sign-up"]');
    Array.prototype.forEach.call(links, function (a) {
      try {
        var url = new URL(a.getAttribute("href"), window.location.href);
        pairs.forEach(function (pair) {
          if (!url.searchParams.has(pair[0])) url.searchParams.set(pair[0], pair[1]);
        });
        a.setAttribute("href", url.toString());
      } catch (e) {}
    });
  }
  try {
    var attribution = captureAttribution();
    var applyAttribution = function () {
      rewriteSignupCtas(attribution && attribution.last);
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", applyAttribution);
    } else {
      applyAttribution();
    }
  } catch (e) {}

})();
