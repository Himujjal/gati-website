// Reveal blocks as they enter the viewport. Progressive: without JS every
// block is simply visible, because the `.js` class is what hides them.
(function () {
  var blocks = document.querySelectorAll("[data-reveal]");
  if (!blocks.length) return;

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Stagger siblings a little, so a list reads as a sequence rather than a pop.
  var groups = new Map();
  Array.prototype.forEach.call(blocks, function (el) {
    var parent = el.parentElement;
    var i = groups.get(parent) || 0;
    el.style.setProperty("--i", String(Math.min(i, 4)));
    groups.set(parent, i + 1);
  });

  if (reduce || !("IntersectionObserver" in window)) {
    Array.prototype.forEach.call(blocks, function (el) {
      el.classList.add("is-in");
    });
    return;
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-in");
      io.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });

  Array.prototype.forEach.call(blocks, function (el) { io.observe(el); });
})();
