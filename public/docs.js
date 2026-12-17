/**
 * Docs client behaviour — no dependencies, progressive enhancement only.
 *
 * 1. Sidebar filter: type to narrow the page list. Hidden groups collapse.
 * 2. Table of contents: mark the section you are reading.
 *
 * Both no-op when their elements are absent, so the same file is safe on every
 * docs page. Everything works without JS except the filter and the highlight.
 */
(function () {
  "use strict";

  var filterInput = document.querySelector("[data-docs-filter]");
  if (filterInput) {
    var groups = Array.prototype.slice.call(document.querySelectorAll("[data-docs-group]"));

    var applyFilter = function () {
      var query = filterInput.value.trim().toLowerCase();
      groups.forEach(function (group) {
        var visible = 0;
        Array.prototype.forEach.call(group.querySelectorAll(".docs__list li"), function (item) {
          var text = (item.textContent || "").toLowerCase();
          var match = query === "" || text.indexOf(query) !== -1;
          item.hidden = !match;
          if (match) visible += 1;
        });
        group.hidden = visible === 0;
      });
    };

    filterInput.addEventListener("input", applyFilter);
    filterInput.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        filterInput.value = "";
        applyFilter();
      }
    });
  }

  var menuToggle = document.querySelector("[data-docs-menu-toggle]");
  var sidebar = document.querySelector("[data-docs-sidebar]");
  if (menuToggle && sidebar) {
    var setMenuOpen = function (open) {
      sidebar.classList.toggle("is-open", open);
      menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
    };

    menuToggle.addEventListener("click", function () {
      var isOpen = sidebar.classList.contains("is-open");
      setMenuOpen(!isOpen);
      if (!isOpen && filterInput) {
        filterInput.focus();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && sidebar.classList.contains("is-open")) {
        setMenuOpen(false);
        menuToggle.focus();
      }
    });
  }

  var tocLinks = Array.prototype.slice.call(document.querySelectorAll(".docs__toc a"));
  if (tocLinks.length > 0 && "IntersectionObserver" in window) {
    var byId = new Map();
    tocLinks.forEach(function (link) {
      var id = decodeURIComponent((link.getAttribute("href") || "").replace(/^#/, ""));
      var target = id ? document.getElementById(id) : null;
      if (target) byId.set(target, link);
    });

    var markCurrent = function (activeLink) {
      tocLinks.forEach(function (link) {
        link.removeAttribute("aria-current");
      });
      if (activeLink) activeLink.setAttribute("aria-current", "true");
    };

    var observer = new IntersectionObserver(
      function (entries) {
        var visible = entries
          .filter(function (entry) {
            return entry.isIntersecting;
          })
          .sort(function (a, b) {
            return a.boundingClientRect.top - b.boundingClientRect.top;
          });
        if (visible.length > 0) markCurrent(byId.get(visible[0].target) || null);
      },
      { rootMargin: "-72px 0px -70% 0px", threshold: [0, 1] },
    );

    byId.forEach(function (_link, target) {
      observer.observe(target);
    });
  }
})();
