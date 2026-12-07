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
  function setDrop(open) {
    if (!drop || !dropBtn) return;
    drop.classList.toggle("is-open", open);
    dropBtn.setAttribute("aria-expanded", String(open));
  }
  if (drop && dropBtn) {
    dropBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      setDrop(!drop.classList.contains("is-open"));
    });
    document.addEventListener("click", function (e) {
      if (!drop.contains(e.target)) setDrop(false);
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
  var scrollScheduled = false;
  function updateScroll() {
    scrollScheduled = false;
    var y = window.scrollY || window.pageYOffset || 0;
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    root.style.setProperty("--scroll", (Math.min(1, Math.max(0, y / max))).toFixed(4));
    if (masthead) masthead.classList.toggle("is-scrolled", y > 8);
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

  /* ---------- 5. Pointer Spotlight Cards ---------- */
  if (window.matchMedia("(pointer: fine)").matches && !reduceMotion) {
    document.querySelectorAll("[data-spotlight]").forEach(function (card) {
      var raf = 0;
      card.addEventListener("pointermove", function (e) {
        if (raf) return;
        raf = window.requestAnimationFrame(function () {
          raf = 0;
          var r = card.getBoundingClientRect();
          card.style.setProperty("--cx", (e.clientX - r.left) + "px");
          card.style.setProperty("--cy", (e.clientY - r.top) + "px");
        });
      }, { passive: true });
    });
  }

  /* ---------- 6. Interactive Tab Switchers ---------- */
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

  /* ---------- 7. Live Release Countdown (Jan 1, 2027 UTC) ---------- */
  var countdowns = document.querySelectorAll("[data-countdown]");
  if (countdowns.length) {
    var target = Date.UTC(2027, 0, 1, 0, 0, 0);
    function pad(n) { return n < 10 ? "0" + n : String(n); }
    function tick() {
      var diff = Math.max(0, target - Date.now());
      var d = Math.floor(diff / 86400000);
      var h = Math.floor((diff % 86400000) / 3600000);
      var m = Math.floor((diff % 3600000) / 60000);
      var s = Math.floor((diff % 60000) / 1000);

      countdowns.forEach(function (el) {
        var compact = el.getAttribute("data-countdown") === "mini";
        if (diff === 0) {
          el.textContent = "Released on GitHub";
          return;
        }
        if (compact) {
          el.textContent = d + "d " + pad(h) + "h " + pad(m) + "m " + pad(s) + "s to Jan 1";
          return;
        }
        var dEl = el.querySelector("[data-days]");
        var hEl = el.querySelector("[data-hours]");
        var mEl = el.querySelector("[data-mins]");
        var sEl = el.querySelector("[data-secs]");
        if (dEl) dEl.textContent = pad(d);
        if (hEl) hEl.textContent = pad(h);
        if (mEl) mEl.textContent = pad(m);
        if (sEl) sEl.textContent = pad(s);
      });
    }
    tick();
    setInterval(tick, 1000);
  }
})();
