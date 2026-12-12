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
  syncThemeBtn();
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = currentTheme() === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("gati-theme", next); } catch (e) {}
      syncThemeBtn();
    });
  }

  /* ---------- 2. Dropdown & Mobile Navigation ---------- */
  var drop = document.querySelector("[data-dropdown]");
  var dropBtn = drop ? drop.querySelector("[data-dropdown-toggle]") : null;
  /* Close-intent delay: leaving the trigger/panel schedules a close
     200ms later instead of slamming shut; re-entering (pointer or focus)
     before the timer fires cancels it. The panel also has an invisible
     CSS hover bridge across its visual gap (styles.css ::before), so
     most crossings never leave at all — the delay only has to absorb
     brief diagonal excursions. Hover/focus tracking means the menu
     stays open while either the pointer OR keyboard focus is inside. */
  var DROP_CLOSE_DELAY = 200;
  var dropCloseTimer = null;
  var dropHoverInside = false;
  var dropFocusInside = false;
  var suppressFocusOpen = false;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  function cancelDropClose() {
    if (dropCloseTimer) {
      clearTimeout(dropCloseTimer);
      dropCloseTimer = null;
    }
  }
  function setDrop(open) {
    if (!drop || !dropBtn) return;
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
  if (drop && dropBtn) {
    /* JS now owns the dropdown: CSS drops its hover-only opening
       (no-JS fallback) in favour of the handlers below. */
    root.classList.add("dropdown-ready");
    dropBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      setDrop(!drop.classList.contains("is-open"));
    });
    document.addEventListener("click", function (e) {
      if (!drop.contains(e.target)) setDrop(false);
    });
    /* Pointer: fine pointers only — on touch, tap-to-toggle (click)
       plus focus handling below drive the menu instead. */
    drop.addEventListener("pointerenter", function () {
      if (!finePointer) return;
      dropHoverInside = true;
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
  }

  var burger = document.querySelector("[data-burger]");
  var drawer = document.querySelector("[data-drawer]");
  function setDrawer(open) {
    if (!burger || !drawer) return;
    drawer.classList.toggle("is-open", open);
    burger.setAttribute("aria-expanded", String(open));
  }
  if (burger && drawer) {
    burger.addEventListener("click", function () {
      setDrawer(!drawer.classList.contains("is-open"));
    });
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      setDrop(false);
      setDrawer(false);
    }
  });

  // Highlight active nav link
  var path = window.location.pathname.replace(/index\.html$/, "");
  document.querySelectorAll(".nav a[href], .mobile-drawer a[href]").forEach(function (a) {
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

})();
