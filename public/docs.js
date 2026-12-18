/**
 * Docs client behaviour — vanilla, no dependencies, progressive enhancement.
 *
 * 1. Mobile drawer: off-canvas sidebar + page bar (below 1022px)
 * 2. Table of contents: scroll-spy for the rail and the mobile <details>,
 *    active marker, smooth anchor scrolling
 * 3. Copy code buttons (delegated)
 * 4. Page actions: Copy page (Markdown twin), overflow menu, Copy link
 * 5. Feedback: local choice per page + prefilled GitHub issue on thumbs down
 * 6. Search palette: <dialog>, background-prefetched index, weighted matching
 *
 * Every block is guarded and no-ops when its markup is absent. Without JS the
 * page still reads: the sidebar stays in flow, the <details> TOC works natively.
 */
(function () {
  "use strict";

  var root = document.documentElement;
  // Marks the script as alive: docs.css only hides the drawer/controls behind
  // this class, so a blocked or broken docs.js leaves the page fully usable.
  root.classList.add("docs-ready");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var drawerQuery = window.matchMedia("(max-width: 63.874rem)");

  function $(selector, ctx) {
    return (ctx || document).querySelector(selector);
  }
  function $$(selector, ctx) {
    return Array.prototype.slice.call((ctx || document).querySelectorAll(selector));
  }

  /* ---------- Shared helpers ---------- */

  function announce(message) {
    var live = $("[data-docs-live]");
    if (!live) return;
    live.textContent = "";
    window.setTimeout(function () {
      live.textContent = message;
    }, 30);
  }

  function legacyCopy(text) {
    try {
      var previous = document.activeElement;
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.top = "-9999px";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      area.setSelectionRange(0, area.value.length);
      var ok = document.execCommand("copy");
      document.body.removeChild(area);
      if (previous && typeof previous.focus === "function") previous.focus();
      return ok;
    } catch (e) {
      return false;
    }
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        function () {
          return true;
        },
        function () {
          return legacyCopy(text);
        }
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  function setInert(element, value) {
    if (!element) return;
    if ("inert" in element) element.inert = value;
    else if (value) element.setAttribute("inert", "");
    else element.removeAttribute("inert");
  }

  /* ---------- 1. Mobile drawer ---------- */

  var sidebar = $("[data-docs-sidebar]");
  var scrim = $("[data-docs-scrim]");
  var drawerToggles = $$("[data-docs-drawer-toggle]");
  var drawerClose = $("[data-docs-drawer-close]");
  var drawerOpen = false;
  var drawerReturnFocus = null;

  function focusables(container) {
    return $$('a[href], button:not([disabled]), input:not([disabled]), summary, [tabindex]:not([tabindex="-1"])', container).filter(function (el) {
      return el.getClientRects().length > 0;
    });
  }

  function setDrawer(open, opts) {
    if (!sidebar) return;
    opts = opts || {};
    var next = !!open && drawerQuery.matches;
    if (next && !drawerOpen) drawerReturnFocus = opts.returnTo || document.activeElement;
    drawerOpen = next;

    sidebar.classList.toggle("is-open", drawerOpen);
    root.classList.toggle("docs-drawer-open", drawerOpen);
    drawerToggles.forEach(function (btn) {
      btn.setAttribute("aria-expanded", String(drawerOpen));
    });

    if (drawerQuery.matches) {
      sidebar.setAttribute("aria-hidden", drawerOpen ? "false" : "true");
      setInert(sidebar, !drawerOpen);
    } else {
      sidebar.removeAttribute("aria-hidden");
      setInert(sidebar, false);
    }

    if (drawerOpen) {
      var items = focusables(sidebar);
      if (items.length) items[0].focus();
    } else if (opts.restoreFocus) {
      var back = drawerReturnFocus;
      drawerReturnFocus = null;
      if (back && document.contains(back) && back.getClientRects().length) {
        try {
          back.focus();
        } catch (e) {}
      }
    }
  }

  function syncDrawerToViewport() {
    if (!sidebar) return;
    if (drawerQuery.matches) {
      if (!drawerOpen) {
        sidebar.setAttribute("aria-hidden", "true");
        setInert(sidebar, true);
      }
    } else {
      if (drawerOpen) {
        drawerOpen = false;
        sidebar.classList.remove("is-open");
        root.classList.remove("docs-drawer-open");
        drawerToggles.forEach(function (btn) {
          btn.setAttribute("aria-expanded", "false");
        });
      }
      sidebar.removeAttribute("aria-hidden");
      setInert(sidebar, false);
    }
  }

  // On desktop, make sure the current sidebar row is on screen. The nav starts
  // at the top; only a row that is outside the nav's scroll viewport triggers
  // a scroll, and then just enough to bring its group heading and row in.
  // Already-visible rows (including after browser scroll restoration) are left
  // alone, and the scroll is instant — never smooth.
  function revealSidebarActive() {
    if (!sidebar || drawerQuery.matches) return; // desktop column only
    var nav = $(".docs__nav", sidebar);
    if (!nav || !nav.clientHeight || nav.scrollHeight <= nav.clientHeight + 1) return;
    var active = nav.querySelector('.docs__link[aria-current="page"], .docs__group-link[aria-current="page"]');
    if (!active) return;

    var navRect = nav.getBoundingClientRect();
    var linkRect = active.getBoundingClientRect();
    // Already in view: do not scroll.
    if (linkRect.top >= navRect.top && linkRect.bottom <= navRect.bottom) return;

    var pad = 12;
    var viewTop = navRect.top + pad;
    var viewBottom = navRect.bottom - pad;
    var group = active.closest ? active.closest(".docs__group") : null;
    var heading = group ? $(".docs__group-title", group) : null;
    var headingRect = heading ? heading.getBoundingClientRect() : null;
    var delta;

    if (linkRect.top < navRect.top) {
      // Row is above the pane: scroll up to the heading when it and the row
      // fit together, otherwise stop at the row itself.
      var blockTop = headingRect ? Math.min(headingRect.top, linkRect.top) : linkRect.top;
      var blockFits = !headingRect || linkRect.bottom - blockTop <= viewBottom - viewTop;
      delta = (blockFits ? blockTop : linkRect.top) - viewTop;
    } else {
      // Row is below the pane: the smallest scroll that reveals it keeps the
      // heading on screen whenever both fit.
      delta = linkRect.bottom - viewBottom;
    }
    nav.scrollTop += delta;
  }

  if (sidebar) {
    syncDrawerToViewport();
    revealSidebarActive();
    window.addEventListener("load", revealSidebarActive);

    drawerToggles.forEach(function (btn) {
      btn.addEventListener("click", function () {
        setDrawer(!drawerOpen, { restoreFocus: true });
      });
    });
    if (drawerClose) {
      drawerClose.addEventListener("click", function () {
        setDrawer(false, { restoreFocus: true });
      });
    }
    if (scrim) {
      scrim.addEventListener("click", function () {
        setDrawer(false, { restoreFocus: true });
      });
    }

    // Following a nav link closes the drawer; the link itself navigates.
    sidebar.addEventListener("click", function (event) {
      var link = event.target.closest ? event.target.closest("a[href]") : null;
      if (link && drawerOpen) setDrawer(false, { restoreFocus: false });
    });

    // Keep Tab inside the open drawer.
    sidebar.addEventListener("keydown", function (event) {
      if (event.key !== "Tab" || !drawerOpen) return;
      var items = focusables(sidebar);
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      var active = document.activeElement;
      if (event.shiftKey && (active === first || !sidebar.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && drawerOpen) {
        event.preventDefault();
        setDrawer(false, { restoreFocus: true });
      }
    });

    var resizeFrame = 0;
    window.addEventListener("resize", function () {
      if (resizeFrame) return;
      resizeFrame = window.requestAnimationFrame(function () {
        resizeFrame = 0;
        syncDrawerToViewport();
      });
    });
    if (typeof drawerQuery.addEventListener === "function") {
      drawerQuery.addEventListener("change", syncDrawerToViewport);
    } else if (typeof drawerQuery.addListener === "function") {
      drawerQuery.addListener(syncDrawerToViewport);
    }
  }

  /* ---------- 2. Table of contents: scroll-spy + marker ---------- */

  var tocLinks = $$(".docs__toc-list a[href^='#']");
  var tocTargets = {};
  var tocIds = [];

  tocLinks.forEach(function (link) {
    var raw = (link.getAttribute("href") || "").slice(1);
    if (!raw) return;
    var id = raw;
    try {
      id = decodeURIComponent(raw);
    } catch (e) {}
    var target = document.getElementById(id);
    if (!target) return;
    if (!tocTargets[id]) {
      tocTargets[id] = { target: target, links: [] };
      tocIds.push(id);
    }
    tocTargets[id].links.push(link);
  });

  if (tocIds.length) {
    tocIds.sort(function (a, b) {
      var pos = tocTargets[a].target.compareDocumentPosition(tocTargets[b].target);
      if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
      if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
      return 0;
    });

    var currentTocId = null;
    var rail = $(".docs__toc");
    var railList = rail ? $(".docs__toc-list", rail) : null;
    var railScroll = rail ? $(".docs__toc-scroll", rail) : null;
    var railMarker = $("[data-toc-marker]");
    var mobileToc = $("[data-docs-mobile-toc]");

    function docsTop() {
      var parsed = parseFloat(window.getComputedStyle(root).getPropertyValue("--docs-top"));
      return isNaN(parsed) ? 63 : parsed;
    }

    function stickyOffset() {
      var top = docsTop() + 20;
      if (drawerQuery.matches) top += 48; // page bar under the masthead
      return top;
    }

    function keepVisibleInRail(link) {
      if (!railScroll || !railList) return;
      var linkRect = link.getBoundingClientRect();
      var boxRect = railScroll.getBoundingClientRect();
      var pad = 14;
      if (linkRect.top < boxRect.top + pad) {
        railScroll.scrollTop -= boxRect.top + pad - linkRect.top;
      } else if (linkRect.bottom > boxRect.bottom - pad) {
        railScroll.scrollTop += linkRect.bottom - boxRect.bottom + pad;
      }
    }

    function positionRailMarker(id) {
      if (!railMarker || !railList) return;
      var info = id ? tocTargets[id] : null;
      var active = null;
      if (info) {
        for (var i = 0; i < info.links.length; i++) {
          if (railList.contains(info.links[i])) {
            active = info.links[i];
            break;
          }
        }
      }
      if (!active) {
        railMarker.classList.remove("is-visible");
        return;
      }
      var li = active.parentElement;
      railMarker.style.height = li.offsetHeight + "px";
      railMarker.style.transform = "translateY(" + li.offsetTop + "px)";
      railMarker.classList.add("is-visible");
    }

    function setCurrentToc(id) {
      var changed = id !== currentTocId;
      currentTocId = id;
      if (changed) {
        tocIds.forEach(function (key) {
          var on = key === id;
          tocTargets[key].links.forEach(function (link) {
            if (on) link.setAttribute("aria-current", "true");
            else link.removeAttribute("aria-current");
          });
        });
      }
      positionRailMarker(id);
      if (id && railList) {
        var active = null;
        var links = tocTargets[id].links;
        for (var i = 0; i < links.length; i++) {
          if (railList.contains(links[i])) {
            active = links[i];
            break;
          }
        }
        if (active && railScroll) keepVisibleInRail(active);
      }
    }

    function updateSpy() {
      var offset = stickyOffset() + 12;
      var activeId = null;
      for (var i = 0; i < tocIds.length; i++) {
        var rect = tocTargets[tocIds[i]].target.getBoundingClientRect();
        if (rect.top <= offset) activeId = tocIds[i];
        else break;
      }
      var doc = document.documentElement;
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 2) {
        activeId = tocIds[tocIds.length - 1];
      }
      setCurrentToc(activeId);
    }

    var spyFrame = 0;
    function requestSpy() {
      if (spyFrame) return;
      spyFrame = window.requestAnimationFrame(function () {
        spyFrame = 0;
        updateSpy();
      });
    }

    function scrollToTarget(target) {
      var y = target.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0) - stickyOffset();
      window.scrollTo({ top: Math.max(0, y), behavior: reduceMotion ? "auto" : "smooth" });
    }

    // TOC and "back to top" clicks (delegated).
    document.addEventListener("click", function (event) {
      if (!event.target.closest) return;
      var topBtn = event.target.closest("[data-toc-top]");
      if (topBtn) {
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
        return;
      }
      var link = event.target.closest(".docs__toc-list a[href^='#']");
      if (!link) return;
      var raw = (link.getAttribute("href") || "").slice(1);
      var id = raw;
      try {
        id = decodeURIComponent(raw);
      } catch (e) {}
      var info = tocTargets[id];
      if (!info) return;
      event.preventDefault();
      // Collapse the disclosure first so the scroll target is measured after
      // the layout above it has closed up.
      if (mobileToc && mobileToc.open && mobileToc.contains(link)) mobileToc.open = false;
      scrollToTarget(info.target);
      setCurrentToc(id);
      if (window.history && window.history.pushState) {
        try {
          window.history.pushState(null, "", "#" + raw);
        } catch (e) {}
      }
    });

    window.addEventListener("scroll", requestSpy, { passive: true });
    window.addEventListener("resize", function () {
      requestSpy();
    });
    window.addEventListener("load", requestSpy);
    updateSpy();
  }

  /* ---------- 3. Copy code (delegated; works inside prose) ---------- */

  document.addEventListener("click", function (event) {
    var btn = event.target.closest ? event.target.closest("[data-copy-code]") : null;
    if (!btn) return;
    var block = btn.closest(".code-block");
    var pre = block ? $("pre", block) : null;
    if (!pre) return;
    copyText(pre.textContent || "").then(function (ok) {
      if (!ok) {
        announce("Couldn’t copy the code. Select it and copy manually.");
        return;
      }
      if (!btn.hasAttribute("data-label")) {
        btn.setAttribute("data-label", (btn.textContent || "Copy").trim() || "Copy");
      }
      btn.textContent = "Copied";
      btn.classList.add("is-copied");
      btn.setAttribute("aria-label", "Copied");
      announce("Code copied to clipboard");
      window.clearTimeout(btn._docsCopyTimer);
      btn._docsCopyTimer = window.setTimeout(function () {
        btn.textContent = btn.getAttribute("data-label") || "Copy";
        btn.classList.remove("is-copied");
        btn.setAttribute("aria-label", "Copy code");
      }, 1600);
    });
  });

  /* ---------- 4. Page actions: Copy page, menu, Copy link ---------- */

  var copyPageBtn = $("[data-copy-page]");
  if (copyPageBtn) {
    var copyPageLabel = $("[data-copy-page-label]", copyPageBtn);
    var copyPageTimer = 0;
    var copyPageReset = function () {
      copyPageBtn.classList.remove("is-copied");
      if (copyPageLabel) copyPageLabel.textContent = "Copy page";
      copyPageBtn.setAttribute("aria-label", "Copy page as Markdown");
    };
    copyPageBtn.setAttribute("aria-label", "Copy page as Markdown");

    copyPageBtn.addEventListener("click", function () {
      var mdPath = copyPageBtn.getAttribute("data-markdown-path") || "/docs/index.md";
      window
        .fetch(mdPath, { headers: { Accept: "text/markdown, text/plain, */*" } })
        .then(function (response) {
          if (!response.ok) throw new Error("HTTP " + response.status);
          return response.text();
        })
        .then(function (text) {
          return copyText(text).then(function (ok) {
            if (!ok) throw new Error("clipboard");
          });
        })
        .then(function () {
          copyPageBtn.classList.add("is-copied");
          if (copyPageLabel) copyPageLabel.textContent = "Copied";
          copyPageBtn.setAttribute("aria-label", "Page Markdown copied");
          announce("Page Markdown copied to clipboard");
          window.clearTimeout(copyPageTimer);
          copyPageTimer = window.setTimeout(copyPageReset, 2000);
        })
        .catch(function () {
          // The Markdown twin could not be fetched (or copied): fall back to
          // copying the page link so the action still does something useful.
          copyText(window.location.href.replace(/#.*$/, "")).then(function (ok) {
            announce(
              ok
                ? "Couldn’t copy the Markdown. Copied the page link instead."
                : "Couldn’t copy to the clipboard."
            );
          });
        });
    });
  }

  var menuToggle = $("[data-docs-menu-toggle]");
  var pageMenu = $("[data-docs-menu]");
  if (menuToggle && pageMenu) {
    var menuItems = function () {
      return $$('[role="menuitem"]', pageMenu);
    };
    var setMenu = function (open, focusFirst) {
      pageMenu.hidden = !open;
      menuToggle.classList.toggle("is-open", open);
      menuToggle.setAttribute("aria-expanded", String(open));
      if (open && focusFirst) {
        var items = menuItems();
        if (items.length) items[0].focus();
      }
    };

    menuToggle.addEventListener("click", function (event) {
      event.stopPropagation();
      var open = pageMenu.hidden;
      setMenu(open, open);
    });
    document.addEventListener("click", function (event) {
      if (pageMenu.hidden) return;
      if (pageMenu.contains(event.target) || menuToggle.contains(event.target)) return;
      setMenu(false, false);
    });
    pageMenu.addEventListener("keydown", function (event) {
      var items = menuItems();
      if (!items.length) return;
      var current = items.indexOf(document.activeElement);
      if (event.key === "ArrowDown") {
        event.preventDefault();
        items[(current + 1) % items.length].focus();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        items[(current - 1 + items.length) % items.length].focus();
      } else if (event.key === "Home") {
        event.preventDefault();
        items[0].focus();
      } else if (event.key === "End") {
        event.preventDefault();
        items[items.length - 1].focus();
      } else if (event.key === "Escape") {
        event.preventDefault();
        setMenu(false, false);
        menuToggle.focus();
      } else if (event.key === "Tab") {
        setMenu(false, false);
      }
    });
    document.addEventListener("click", function (event) {
      if (pageMenu.hidden) return;
      if (event.target.closest && event.target.closest('[role="menuitem"]')) setMenu(false, false);
    });
    document.addEventListener("focusin", function (event) {
      if (pageMenu.hidden) return;
      if (pageMenu.contains(event.target) || menuToggle.contains(event.target)) return;
      setMenu(false, false);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !pageMenu.hidden) {
        setMenu(false, false);
        menuToggle.focus();
      }
    });
  }

  var copyLinkBtn = $("[data-copy-link]");
  if (copyLinkBtn) {
    var copyLinkLabel = $("[data-copy-link-label]", copyLinkBtn);
    var copyLinkTimer = 0;
    copyLinkBtn.addEventListener("click", function () {
      var url = copyLinkBtn.getAttribute("data-copy-url") || window.location.href;
      copyText(url).then(function (ok) {
        if (!ok) {
          announce("Couldn’t copy the link.");
          return;
        }
        announce("Link copied to clipboard");
        if (copyLinkLabel) {
          copyLinkLabel.textContent = "Link copied";
          window.clearTimeout(copyLinkTimer);
          copyLinkTimer = window.setTimeout(function () {
            copyLinkLabel.textContent = "Copy link";
          }, 1600);
        }
      });
    });
  }

  /* ---------- 5. Feedback (local + prefilled GitHub issue) ---------- */

  var feedback = $("[data-docs-feedback]");
  if (feedback) {
    var feedbackKey = "gati-docs-feedback:" + (feedback.getAttribute("data-feedback-key") || window.location.pathname);
    var feedbackButtons = $$("[data-feedback]", feedback);
    var feedbackNote = $("[data-feedback-note]", feedback);
    var feedbackTitle = feedback.getAttribute("data-page-title") || document.title;
    var feedbackUrl = feedback.getAttribute("data-page-url") || window.location.href;

    var issueUrl = function () {
      var title = "Docs feedback: " + feedbackTitle;
      var body =
        "Page: " +
        feedbackUrl +
        "\nTitle: " +
        feedbackTitle +
        "\n\nWhat was missing or wrong?\n\n";
      return (
        "https://github.com/Himujjal/gati-website/issues/new?title=" +
        encodeURIComponent(title) +
        "&body=" +
        encodeURIComponent(body)
      );
    };

    var applyFeedback = function (choice, fresh) {
      feedbackButtons.forEach(function (btn) {
        btn.setAttribute("aria-pressed", String(btn.getAttribute("data-feedback") === choice));
      });
      if (!feedbackNote) return;
      feedbackNote.textContent = "";
      if (choice === "up") {
        feedbackNote.textContent = "Thanks — glad this page helped.";
      } else if (choice === "down") {
        feedbackNote.appendChild(
          document.createTextNode(
            fresh
              ? "Thanks — opening a prefilled GitHub issue so we can fix it. "
              : "Sorry this page missed something. "
          )
        );
        var link = document.createElement("a");
        link.href = issueUrl();
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = fresh ? "Issue didn’t open? Report it on GitHub" : "Report an issue on GitHub";
        feedbackNote.appendChild(link);
      }
    };

    var savedFeedback = null;
    try {
      savedFeedback = window.localStorage.getItem(feedbackKey);
    } catch (e) {}
    if (savedFeedback === "up" || savedFeedback === "down") applyFeedback(savedFeedback, false);

    feedbackButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var choice = btn.getAttribute("data-feedback");
        try {
          window.localStorage.setItem(feedbackKey, choice);
        } catch (e) {}
        applyFeedback(choice, true);
        if (choice === "down") {
          window.open(issueUrl(), "_blank", "noopener,noreferrer");
        }
      });
    });
  }

  /* ---------- 6. Search palette ---------- */

  var searchDialog = $("[data-docs-search]");
  if (searchDialog) {
    var searchInput = $("[data-search-input]", searchDialog);
    var searchResults = $("[data-search-results]", searchDialog);
    var searchState = $("[data-search-state]", searchDialog);
    var searchBody = $("[data-search-body]", searchDialog);

    if (searchInput && searchResults && searchState) {
      var hasShowModal = typeof searchDialog.showModal === "function";
      var indexUrl = searchDialog.getAttribute("data-index-url") || "/docs/search-index.json";
      var searchOpeners = $$("[data-docs-search-open]");

      var searchIndex = null;
      var searchLoading = null;
      var searchOptions = [];
      var searchActive = -1;
      var searchOpener = null;
      var searchTimer = 0;

      // Shortcut hints follow the platform: ⌘K on Apple, Ctrl K elsewhere.
      var isMac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || "");
      if (!isMac) {
        $$("[data-search-kbd]").forEach(function (el) {
          el.textContent = "Ctrl K";
        });
      }

      function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, function (ch) {
          return ch === "&" ? "&amp;" : ch === "<" ? "&lt;" : ch === ">" ? "&gt;" : ch === '"' ? "&quot;" : "&#39;";
        });
      }

      function escapeRegExp(value) {
        return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      }

      function searchTerms(query) {
        var seen = {};
        return query
          .toLowerCase()
          .split(/\s+/)
          .filter(function (term) {
            if (!term || seen[term]) return false;
            seen[term] = true;
            return true;
          });
      }

      function highlight(text, terms) {
        var source = String(text || "");
        if (!terms.length) return escapeHtml(source);
        var ordered = terms.slice().sort(function (a, b) {
          return b.length - a.length;
        });
        var re = new RegExp("(" + ordered.map(escapeRegExp).join("|") + ")", "gi");
        var out = "";
        var last = 0;
        var match;
        while ((match = re.exec(source))) {
          if (match[0] === "") {
            re.lastIndex += 1;
            continue;
          }
          out += escapeHtml(source.slice(last, match.index));
          out += "<mark>" + escapeHtml(match[0]) + "</mark>";
          last = match.index + match[0].length;
        }
        out += escapeHtml(source.slice(last));
        return out;
      }

      function makeSnippet(content, terms) {
        if (!content) return "";
        var lower = content.toLowerCase();
        var first = -1;
        terms.forEach(function (term) {
          var at = lower.indexOf(term);
          if (at !== -1 && (first === -1 || at < first)) first = at;
        });
        var start = 0;
        var end = Math.min(content.length, 170);
        if (first !== -1) {
          start = Math.max(0, first - 60);
          end = Math.min(content.length, start + 170);
          if (start > 0) {
            var lead = content.indexOf(" ", start);
            if (lead !== -1 && lead < first) start = lead + 1;
          }
        }
        if (end < content.length) {
          var tail = content.lastIndexOf(" ", end);
          if (tail > start + 80) end = tail;
        }
        return (start > 0 ? "… " : "") + highlight(content.slice(start, end).trim(), terms) + (end < content.length ? " …" : "");
      }

      function countOccurrences(haystack, needle, limit) {
        var count = 0;
        var pos = haystack.indexOf(needle);
        while (pos !== -1 && count < limit) {
          count += 1;
          pos = haystack.indexOf(needle, pos + needle.length);
        }
        return count;
      }

      function startsWord(text, index) {
        return index === 0 || !/[a-z0-9]/i.test(text.charAt(index - 1));
      }

      function dialogIsOpen() {
        return searchDialog.hasAttribute("open");
      }

      function renderState(title, text, opts) {
        opts = opts || {};
        searchResults.hidden = true;
        searchResults.innerHTML = "";
        searchOptions = [];
        searchActive = -1;
        searchInput.removeAttribute("aria-activedescendant");

        searchState.hidden = false;
        searchState.classList.toggle("is-loading", !!opts.loading);
        searchState.innerHTML = "";
        if (searchBody) searchBody.scrollTop = 0;

        if (opts.loading) {
          // Skeleton result rows: the search bar stays visible and usable while
          // the index is in flight; results replace these rows when it lands.
          var skeleton = document.createElement("div");
          skeleton.className = "docs-search__skeleton";
          skeleton.setAttribute("aria-hidden", "true");
          for (var rowIndex = 0; rowIndex < 5; rowIndex++) {
            var row = document.createElement("div");
            row.className = "docs-search__skeleton-row";

            var head = document.createElement("div");
            head.className = "docs-search__skeleton-head";

            var titleLine = document.createElement("span");
            titleLine.className = "docs-search__skeleton-line docs-search__skeleton-line--title";
            head.appendChild(titleLine);

            var pill = document.createElement("span");
            pill.className = "docs-search__skeleton-line docs-search__skeleton-line--pill";
            head.appendChild(pill);
            row.appendChild(head);

            var snippetLine = document.createElement("span");
            snippetLine.className = "docs-search__skeleton-line docs-search__skeleton-line--snippet";
            row.appendChild(snippetLine);

            var shortLine = document.createElement("span");
            shortLine.className =
              "docs-search__skeleton-line docs-search__skeleton-line--snippet is-short";
            row.appendChild(shortLine);

            skeleton.appendChild(row);
          }
          searchState.appendChild(skeleton);

          var srStatus = document.createElement("span");
          srStatus.className = "docs-sr";
          srStatus.setAttribute("role", "status");
          srStatus.textContent = title + (text ? " " + text : "");
          searchState.appendChild(srStatus);
          return;
        }
        var heading = document.createElement("p");
        heading.className = "docs-search__state-title";
        heading.textContent = title;
        searchState.appendChild(heading);
        if (text) {
          var copy = document.createElement("p");
          copy.className = "docs-search__state-text";
          copy.textContent = text;
          searchState.appendChild(copy);
        }
        if (opts.retry) {
          var retry = document.createElement("button");
          retry.type = "button";
          retry.className = "docs-search__retry";
          retry.textContent = "Try again";
          retry.addEventListener("click", function () {
            showLoadingState();
            loadSearchIndex().then(
              function () {
                if (dialogIsOpen()) runSearch();
              },
              function () {
                if (dialogIsOpen()) showErrorState();
              }
            );
          });
          searchState.appendChild(retry);
        }
      }

      function showLoadingState() {
        renderState("Searching the docs…", "Loading the index.", { loading: true });
      }

      function showErrorState() {
        renderState("Search is unavailable", "The docs index couldn’t be loaded. Check your connection and try again.", {
          retry: true,
        });
      }

      function loadSearchIndex() {
        if (searchIndex) return Promise.resolve(searchIndex);
        if (searchLoading) return searchLoading;
        searchLoading = window
          .fetch(indexUrl, { headers: { Accept: "application/json" } })
          .then(function (response) {
            if (!response.ok) throw new Error("HTTP " + response.status);
            return response.json();
          })
          .then(function (data) {
            var pages = Array.isArray(data && data.pages) ? data.pages : [];
            searchIndex = pages.map(function (page) {
              var title = String(page.title || "");
              var description = String(page.description || "");
              var sectionLabel = String(page.sectionLabel || page.section || "");
              var sections = (Array.isArray(page.sections) ? page.sections : []).map(function (item) {
                var heading = item && item.heading ? String(item.heading) : "";
                var text = String((item && item.text) || "");
                return {
                  heading: heading,
                  slug: String((item && item.slug) || ""),
                  depth: (item && item.depth) || 0,
                  text: text,
                  lowerHeading: heading.toLowerCase(),
                  lowerText: text.toLowerCase(),
                };
              });
              var lowerTitle = title.toLowerCase();
              var lowerDesc = description.toLowerCase();
              var lowerLabel = sectionLabel.toLowerCase();
              var lowerAll = [lowerTitle, lowerDesc, lowerLabel]
                .concat(
                  sections.map(function (section) {
                    return section.lowerHeading + " " + section.lowerText;
                  })
                )
                .join(" ");
              return {
                path: String(page.path || "/docs/"),
                title: title,
                description: description,
                sectionLabel: sectionLabel,
                sections: sections,
                lowerTitle: lowerTitle,
                lowerDesc: lowerDesc,
                lowerLabel: lowerLabel,
                lowerAll: lowerAll,
              };
            });
            return searchIndex;
          });
        // Keep a rejection from becoming an unhandled one; callers handle it.
        searchLoading.catch(function () {
          searchLoading = null;
        });
        return searchLoading;
      }

      function clearActive() {
        searchActive = -1;
        searchOptions.forEach(function (option) {
          option.classList.remove("is-active");
          option.setAttribute("aria-selected", "false");
        });
        searchInput.removeAttribute("aria-activedescendant");
      }

      function setActive(index, shouldScroll) {
        if (!searchOptions.length) {
          clearActive();
          return;
        }
        if (index < 0) index = searchOptions.length - 1;
        if (index >= searchOptions.length) index = 0;
        searchActive = index;
        searchOptions.forEach(function (option, i) {
          var on = i === index;
          option.classList.toggle("is-active", on);
          option.setAttribute("aria-selected", String(on));
        });
        var active = searchOptions[index];
        searchInput.setAttribute("aria-activedescendant", active.id);
        if (shouldScroll !== false && active.scrollIntoView) {
          active.scrollIntoView({ block: "nearest" });
        }
      }

      function renderResults(results, terms, query) {
        if (!results.length) {
          renderState("No results for “" + query + "”", "Check the spelling, or try a broader or shorter term.");
          return;
        }
        searchState.hidden = true;
        searchState.classList.remove("is-loading");
        searchState.innerHTML = "";

        var html = [];
        var optionIndex = 0;
        results.forEach(function (result) {
          var page = result.page;
          var snippet = makeSnippet(result.snippetSource, terms);
          var id = "docs-search-option-" + optionIndex++;
          html.push('<li class="docs-search__group" role="presentation">');
          html.push(
            '<a class="docs-search__result" role="option" id="' +
              id +
              '" href="' +
              escapeHtml(page.path) +
              '" aria-selected="false" tabindex="-1" data-search-option>' +
              '<span class="docs-search__result-head">' +
              '<span class="docs-search__result-title">' +
              highlight(page.title, terms) +
              "</span>" +
              (page.sectionLabel
                ? '<span class="docs-search__result-section">' + escapeHtml(page.sectionLabel) + "</span>"
                : "") +
              "</span>" +
              (snippet ? '<span class="docs-search__result-snippet">' + snippet + "</span>" : "") +
              "</a>"
          );
          if (result.sections.length) {
            html.push('<ul class="docs-search__subs" role="presentation">');
            result.sections.forEach(function (section) {
              var headingId = "docs-search-option-" + optionIndex++;
              html.push(
                '<li role="presentation"><a class="docs-search__sub" role="option" id="' +
                  headingId +
                  '" href="' +
                  escapeHtml(page.path + "#" + section.slug) +
                  '" aria-selected="false" tabindex="-1" data-search-option>' +
                  '<span class="docs-search__sub-title">' +
                  highlight(section.heading, terms) +
                  "</span></a></li>"
              );
            });
            html.push("</ul>");
          }
          html.push("</li>");
        });

        searchResults.innerHTML = html.join("");
        searchResults.hidden = false;
        searchOptions = $$("[data-search-option]", searchResults);
        if (searchBody) searchBody.scrollTop = 0;
        // Auto-select the first result so Enter opens it right after typing
        // and the keyboard always has a visible starting point.
        setActive(0, true);
      }

      function runSearch() {
        if (!searchIndex) return;
        var query = searchInput.value || "";
        var trimmed = query.trim();
        if (!trimmed) {
          renderState("Search the manual", "Find guides, MCP tools, and configuration. Type a few words to start.");
          return;
        }
        var terms = searchTerms(trimmed);
        var phrase = trimmed.toLowerCase();
        var results = [];

        searchIndex.forEach(function (page) {
          for (var i = 0; i < terms.length; i++) {
            if (page.lowerAll.indexOf(terms[i]) === -1) return;
          }

          var score = 0;
          if (page.lowerTitle.indexOf(phrase) !== -1) score += 120;
          if (page.lowerTitle.indexOf(phrase) === 0) score += 40;
          if (page.lowerDesc.indexOf(phrase) !== -1) score += 30;
          if (page.lowerLabel.indexOf(phrase) !== -1) score += 8;

          terms.forEach(function (term) {
            var titleAt = page.lowerTitle.indexOf(term);
            if (titleAt !== -1) {
              score += 40 + (titleAt === 0 ? 14 : 0) + (startsWord(page.lowerTitle, titleAt) ? 8 : 0);
            }
            if (page.lowerDesc.indexOf(term) !== -1) score += 14;
            if (page.lowerLabel.indexOf(term) !== -1) score += 6;
          });

          var bestSection = null;
          var matchedSections = [];
          var sectionScoreTotal = 0;

          page.sections.forEach(function (section) {
            var sectionScore = 0;
            var hits = 0;
            var lowerHeading = section.lowerHeading;
            var lowerText = section.lowerText;

            terms.forEach(function (term) {
              var headingAt = lowerHeading.indexOf(term);
              if (headingAt !== -1) {
                hits += 1;
                sectionScore +=
                  26 + (headingAt === 0 ? 10 : 0) + (startsWord(lowerHeading, headingAt) ? 6 : 0);
              }
              if (lowerText) {
                var textAt = lowerText.indexOf(term);
                if (textAt !== -1) {
                  hits += 1;
                  var count = countOccurrences(lowerText, term, 10);
                  sectionScore += 3 + Math.min(count, 8) * 2;
                  if (startsWord(lowerText, textAt)) sectionScore += 1;
                }
              }
            });

            if (phrase.length > 1) {
              if (lowerHeading.indexOf(phrase) !== -1) sectionScore += 18;
              if (lowerText.indexOf(phrase) !== -1) sectionScore += 8;
            }

            if (!hits) return;
            sectionScoreTotal += Math.min(sectionScore, 60);
            var entry = { section: section, score: sectionScore };
            if (section.text && (!bestSection || sectionScore > bestSection.score)) {
              bestSection = entry;
            }
            if (section.heading && section.slug) matchedSections.push(entry);
          });

          score += Math.min(sectionScoreTotal, 120);

          matchedSections.sort(function (a, b) {
            return b.score - a.score || a.section.depth - b.section.depth;
          });

          var snippetSource = bestSection && bestSection.section.text;
          if (!snippetSource) {
            snippetSource = page.description || (page.sections.length ? page.sections[0].text : "");
          }

          results.push({
            page: page,
            score: score,
            snippetSource: snippetSource,
            sections: matchedSections.slice(0, 3).map(function (entry) {
              return entry.section;
            }),
          });
        });

        results.sort(function (a, b) {
          return b.score - a.score || a.page.title.localeCompare(b.page.title);
        });
        renderResults(results.slice(0, 8), terms, trimmed);
      }

      // Run the current query once the index is ready (fetching it lazily on
      // first use, and re-trying after an error when the reader types again).
      function searchWithIndex() {
        if (searchIndex) {
          runSearch();
          return;
        }
        showLoadingState();
        loadSearchIndex().then(
          function () {
            if (dialogIsOpen()) runSearch();
          },
          function () {
            if (dialogIsOpen()) showErrorState();
          }
        );
      }

      function openSearch(opener) {
        searchOpener = opener || document.activeElement;
        if (hasShowModal) {
          if (!searchDialog.open) searchDialog.showModal();
        } else {
          searchDialog.setAttribute("open", "");
        }
        root.classList.add("docs-search-open");
        searchWithIndex();

        window.setTimeout(function () {
          if (!dialogIsOpen()) return;
          try {
            searchInput.focus();
            searchInput.select();
          } catch (e) {}
        }, 20);
      }

      function finishClose() {
        root.classList.remove("docs-search-open");
        if (searchTimer) {
          window.clearTimeout(searchTimer);
          searchTimer = 0;
        }
        var opener = searchOpener;
        searchOpener = null;
        if (opener && document.contains(opener) && opener.getClientRects().length) {
          try {
            opener.focus();
          } catch (e) {}
        }
      }

      function closeSearch() {
        if (!dialogIsOpen()) return;
        if (hasShowModal && searchDialog.open) searchDialog.close();
        else {
          searchDialog.removeAttribute("open");
          finishClose();
        }
      }

      searchDialog.addEventListener("close", finishClose);
      searchDialog.addEventListener("cancel", function (event) {
        if (!hasShowModal) {
          event.preventDefault();
          closeSearch();
        }
      });
      searchDialog.addEventListener("click", function (event) {
        if (event.target === searchDialog) closeSearch();
      });

      searchOpeners.forEach(function (btn) {
        btn.addEventListener("click", function () {
          var fromDrawer = drawerOpen && sidebar && sidebar.contains(btn);
          var opener = btn;
          if (fromDrawer) {
            opener = drawerToggles[0] || btn;
            setDrawer(false, { restoreFocus: false });
          }
          openSearch(opener);
        });
      });

      document.addEventListener("keydown", function (event) {
        if (
          (event.metaKey || event.ctrlKey) &&
          !event.altKey &&
          !event.shiftKey &&
          (event.key === "k" || event.key === "K")
        ) {
          event.preventDefault();
          if (dialogIsOpen()) closeSearch();
          else openSearch();
        }
      });

      searchInput.addEventListener("input", function () {
        // Query changed: drop the old active option immediately so a stale row
        // is neither highlighted nor opened by Enter while typing.
        clearActive();
        if (searchTimer) window.clearTimeout(searchTimer);
        searchTimer = window.setTimeout(function () {
          searchTimer = 0;
          if (!dialogIsOpen()) return;
          if (!searchIndex) {
            // A fetch is already in flight (or failed): only kick off a new
            // one when nothing is pending; the pending load re-runs the query.
            if (!searchLoading) searchWithIndex();
            return;
          }
          runSearch();
        }, 50);
      });

      searchInput.addEventListener("keydown", function (event) {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          if (!searchOptions.length) return;
          setActive(searchActive < 0 ? 0 : searchActive + 1, true);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          if (!searchOptions.length) return;
          setActive(searchActive < 0 ? searchOptions.length - 1 : searchActive - 1, true);
        } else if (event.key === "Enter") {
          if (searchTimer) {
            // Fold a still-pending debounce into this Enter press so the
            // opened row always belongs to the current query.
            window.clearTimeout(searchTimer);
            searchTimer = 0;
            if (dialogIsOpen()) {
              if (searchIndex) {
                runSearch();
              } else {
                if (!searchLoading) searchWithIndex();
                event.preventDefault();
                return;
              }
            }
          }
          if (!searchOptions.length) return;
          event.preventDefault();
          var target = searchOptions[searchActive >= 0 ? searchActive : 0];
          if (target) target.click();
        } else if (event.key === "Escape") {
          // A type="search" field would otherwise swallow the first Escape to
          // clear the query; the palette's Esc affordance closes it instead.
          if (event.isComposing) return;
          event.preventDefault();
          closeSearch();
        }
      });

      searchResults.addEventListener("pointermove", function (event) {
        if (!event.target.closest) return;
        var option = event.target.closest("[data-search-option]");
        if (!option) return;
        var index = searchOptions.indexOf(option);
        if (index !== -1 && index !== searchActive) setActive(index, false);
      });

      searchResults.addEventListener("click", function (event) {
        if (!event.target.closest) return;
        var option = event.target.closest("[data-search-option]");
        if (!option) return;
        // Let the anchor do its default (including cmd/ctrl-click new tab);
        // just retire the dialog so an in-page hash link lands visibly.
        closeSearch();
      });

      // Warm the index in the background so opening the palette is usually
      // instant. If it is still in flight when opened, openSearch() shows the
      // loading state and this same request feeds results when it settles.
      var prefetchIndex = function () {
        loadSearchIndex().catch(function () {});
      };
      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(prefetchIndex, { timeout: 1500 });
      } else {
        window.setTimeout(prefetchIndex, 250);
      }
    }
  }
})();
