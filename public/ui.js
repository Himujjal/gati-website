/* ==========================================================================
   Gati UI — Zero-Dependency Vanilla JS Progressive Enhancements
   --------------------------------------------------------------------------
   Drives reusable UI primitives via data attributes:
     - [data-ui-accordion]  Smooth height/opacity animation on native <details>
     - [data-ui-spotlight]  Subtle pointer radial sheen (--ui-mx / --ui-my)
     - [data-ui-tabs]       Accessible tabs with sliding active indicator
     - [data-ui-reveal]     IntersectionObserver entrance stagger (--ui-i)
   Safe no-op when JS is disabled or prefers-reduced-motion is active.
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var finePointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");

  /* ---------- 1. Smooth Native <details> Accordion ---------- */
  document.querySelectorAll("[data-ui-accordion]").forEach(function (root) {
    var single = root.getAttribute("data-ui-single") === "true";
    var items = Array.prototype.slice.call(root.querySelectorAll("details"));
    var states = new WeakMap();

    function getSummaryAndBody(details) {
      var summary = details.querySelector(":scope > summary");
      var body = details.querySelector(":scope > [data-ui-accordion-body]") || details.querySelector(":scope > p, :scope > div");
      return { summary: summary, body: body };
    }

    function cancelAnim(details) {
      var st = states.get(details);
      if (st && st.anim) {
        st.anim.onfinish = null;
        st.anim.oncancel = null;
        st.anim.cancel();
      }
      if (st && st.bodyAnim) {
        st.bodyAnim.cancel();
      }
      states.delete(details);
      details.style.height = "";
      details.style.overflow = "";
    }

    function animateToggle(details, open) {
      if (reduceMotionQuery.matches || typeof details.animate !== "function") {
        details.open = open;
        return;
      }
      var els = getSummaryAndBody(details);
      if (!els.summary || !els.body) {
        details.open = open;
        return;
      }

      cancelAnim(details);
      var startHeight = details.offsetHeight;
      var style = window.getComputedStyle(details);
      var padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);

      if (open) {
        details.style.overflow = "hidden";
        details.open = true;
        var endHeight = details.scrollHeight;
        details.style.height = startHeight + "px";
        var openAnim = details.animate(
          { height: [startHeight + "px", endHeight + "px"] },
          { duration: 240, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
        );
        var bodyAnim = els.body.animate(
          [
            { opacity: 0, transform: "translateY(-4px)" },
            { opacity: 1, transform: "translateY(0)" }
          ],
          { duration: 220, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
        );
        states.set(details, { anim: openAnim, bodyAnim: bodyAnim });
        openAnim.onfinish = function () {
          details.style.height = "";
          details.style.overflow = "";
          states.delete(details);
        };
        openAnim.oncancel = function () {
          details.style.height = "";
          details.style.overflow = "";
        };
      } else {
        details.style.overflow = "hidden";
        var summaryStyle = window.getComputedStyle(els.summary);
        var collapsedHeight =
          els.summary.offsetHeight +
          padY +
          parseFloat(summaryStyle.marginTop) +
          parseFloat(summaryStyle.marginBottom);
        var closeAnim = details.animate(
          { height: [startHeight + "px", collapsedHeight + "px"] },
          { duration: 200, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
        );
        var fadeAnim = els.body.animate(
          [{ opacity: 1 }, { opacity: 0 }],
          { duration: 150, easing: "ease-out" }
        );
        states.set(details, { anim: closeAnim, bodyAnim: fadeAnim });
        closeAnim.onfinish = function () {
          details.open = false;
          details.style.height = "";
          details.style.overflow = "";
          states.delete(details);
        };
        closeAnim.oncancel = function () {
          details.style.height = "";
          details.style.overflow = "";
        };
      }
    }

    items.forEach(function (details) {
      var summary = details.querySelector(":scope > summary");
      if (!summary) return;
      summary.addEventListener("click", function (e) {
        e.preventDefault();
        var nextOpen = !details.open;
        if (nextOpen && single) {
          items.forEach(function (other) {
            if (other !== details && other.open) animateToggle(other, false);
          });
        }
        animateToggle(details, nextOpen);
      });
    });
  });

  /* ---------- 2. Subtle Pointer Spotlight (--ui-mx / --ui-my) ---------- */
  if (finePointerQuery.matches) {
    document.querySelectorAll("[data-ui-spotlight]").forEach(function (el) {
      var raf = 0;
      var lastX = 0;
      var lastY = 0;

      function apply() {
        raf = 0;
        var rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        var mx = ((lastX - rect.left) / rect.width) * 100;
        var my = ((lastY - rect.top) / rect.height) * 100;
        el.style.setProperty("--ui-mx", mx.toFixed(1) + "%");
        el.style.setProperty("--ui-my", my.toFixed(1) + "%");
      }

      el.addEventListener("pointermove", function (e) {
        if (reduceMotionQuery.matches) return;
        lastX = e.clientX;
        lastY = e.clientY;
        if (!raf) raf = window.requestAnimationFrame(apply);
      }, { passive: true });
    });
  }

  /* ---------- 3. Accessible Tabs with Sliding Indicator ---------- */
  document.querySelectorAll("[data-ui-tabs]").forEach(function (root) {
    var list = root.querySelector('[role="tablist"]');
    var indicator = root.querySelector("[data-ui-tab-indicator]");
    var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
    var panels = Array.prototype.slice.call(root.querySelectorAll('[role="tabpanel"]'));
    if (!tabs.length) return;

    function syncIndicator(activeTab) {
      if (!indicator || !list || !activeTab) return;
      indicator.style.width = activeTab.offsetWidth + "px";
      indicator.style.transform = "translateX(" + activeTab.offsetLeft + "px)";
    }

    function activate(idx, moveFocus) {
      var target = tabs[idx];
      if (!target) return;
      tabs.forEach(function (t, i) {
        var on = i === idx;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        if (on && moveFocus) t.focus();
      });
      panels.forEach(function (p, i) {
        var on = i === idx;
        p.classList.toggle("is-active", on);
        p.hidden = !on;
      });
      syncIndicator(target);
    }

    var initialIdx = Math.max(
      0,
      tabs.findIndex(function (t) { return t.getAttribute("aria-selected") === "true"; })
    );
    syncIndicator(tabs[initialIdx]);

    tabs.forEach(function (tab, idx) {
      tab.addEventListener("click", function () {
        activate(idx, false);
      });
      tab.addEventListener("keydown", function (e) {
        var next = idx;
        if (e.key === "ArrowRight") next = (idx + 1) % tabs.length;
        else if (e.key === "ArrowLeft") next = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = tabs.length - 1;
        else return;
        e.preventDefault();
        activate(next, true);
      });
    });

    if (typeof ResizeObserver !== "undefined" && list) {
      var ro = new ResizeObserver(function () {
        var active = tabs.find(function (t) { return t.getAttribute("aria-selected") === "true"; });
        if (active) syncIndicator(active);
      });
      ro.observe(list);
    }
  });

  /* ---------- 4. Scroll Reveal ([data-ui-reveal]) ---------- */
  var uiReveals = document.querySelectorAll("[data-ui-reveal]");
  if (uiReveals.length) {
    var parentCounts = new Map();
    uiReveals.forEach(function (el) {
      var p = el.parentElement;
      var i = parentCounts.get(p) || 0;
      el.style.setProperty("--ui-i", String(Math.min(i, 6)));
      parentCounts.set(p, i + 1);
    });

    if (reduceMotionQuery.matches || !("IntersectionObserver" in window)) {
      uiReveals.forEach(function (el) { el.classList.add("is-in"); });
    } else {
      var revealIo = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          revealIo.unobserve(entry.target);
        });
      }, { rootMargin: "0px 0px -6% 0px", threshold: 0.08 });
      uiReveals.forEach(function (el) { revealIo.observe(el); });
    }
  }

  /* ---------- 5. Sculptural GatiWing Cursor Parallax ([data-ui-wing]) ---------- */
  var wings = Array.prototype.slice.call(document.querySelectorAll("[data-ui-wing]"));
  if (wings.length && finePointerQuery.matches && !reduceMotionQuery.matches) {
    var wingTargetX = 0;
    var wingTargetY = 0;
    var wingCurrX = 0;
    var wingCurrY = 0;
    var wingRaf = 0;
    var wingLastTs = 0;

    function tickWing(ts) {
      wingRaf = 0;
      if (reduceMotionQuery.matches) return;
      var dt = wingLastTs ? Math.min(0.05, Math.max(0.001, (ts - wingLastTs) / 1000)) : 0.016;
      wingLastTs = ts;
      var damp = 1 - Math.exp(-dt * 7.5);
      wingCurrX += (wingTargetX - wingCurrX) * damp;
      wingCurrY += (wingTargetY - wingCurrY) * damp;
      for (var i = 0; i < wings.length; i++) {
        wings[i].style.setProperty("--wing-px", wingCurrX.toFixed(3));
        wings[i].style.setProperty("--wing-py", wingCurrY.toFixed(3));
      }
      if (Math.abs(wingTargetX - wingCurrX) > 0.002 || Math.abs(wingTargetY - wingCurrY) > 0.002) {
        wingRaf = window.requestAnimationFrame(tickWing);
      } else {
        wingLastTs = 0;
      }
    }

    window.addEventListener("pointermove", function (e) {
      if (reduceMotionQuery.matches) return;
      var vw = window.innerWidth || 1;
      var vh = window.innerHeight || 1;
      wingTargetX = (e.clientX / vw) * 2 - 1;
      wingTargetY = (e.clientY / vh) * 2 - 1;
      if (!wingRaf) wingRaf = window.requestAnimationFrame(tickWing);
    }, { passive: true });
  }
})();
