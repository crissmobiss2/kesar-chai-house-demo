/* ==========================================================================
   Kesar — motion layer
   Scroll-driven storytelling, 3D objects and pointer physics.
   One rAF loop, transform/opacity only. Skips out entirely under
   prefers-reduced-motion, and every effect degrades to a static page.
   ========================================================================== */

(function () {
  "use strict";

  var root = document.documentElement;
  if (root.classList.contains("motion-off")) return;
  if (root.classList.contains("js-motion") === false) return;

  var clamp = function (v, a, b) {
    return v < a ? a : v > b ? b : v;
  };
  var lerp = function (a, b, t) {
    return a + (b - a) * t;
  };
  var $$ = function (s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  };

  var fine = false;
  try {
    fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  } catch (e) {}

  /* ------------------------------------------------------- split words --- */

  function wordSpan(text) {
    var w = document.createElement("span");
    w.className = "word";
    w.textContent = text;
    return w;
  }

  function wrapNode(node) {
    var w = document.createElement("span");
    w.className = "word";
    w.appendChild(node.cloneNode(true));
    return w;
  }

  function splitWords(el) {
    if (el.getAttribute("data-split") === "done") return;
    var nodes = Array.prototype.slice.call(el.childNodes);
    var frag = document.createDocumentFragment();
    var i = 0;
    var lastWord = null;
    var pendingSpace = false;
    var emitted = false;

    function emitSpace() {
      if (emitted && pendingSpace) {
        frag.appendChild(document.createTextNode(" "));
        pendingSpace = false;
      }
    }

    function push(text) {
      emitSpace();
      var w = wordSpan(text);
      w.style.setProperty("--i", i++);
      frag.appendChild(w);
      lastWord = w;
      emitted = true;
      pendingSpace = false;
    }

    nodes.forEach(function (node) {
      if (node.nodeType === 3) {
        node.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            pendingSpace = true;
            return;
          }
          // Trailing punctuation belongs to the word before it, never its own line.
          if (!pendingSpace && lastWord && /^[.,;:!?…·—–)\]»”"']+$/.test(part)) {
            lastWord.appendChild(document.createTextNode(part));
            return;
          }
          push(part);
        });
      } else if (node.nodeType === 1) {
        emitSpace();
        var w2 = wrapNode(node);
        w2.style.setProperty("--i", i++);
        frag.appendChild(w2);
        lastWord = w2;
        emitted = true;
        pendingSpace = false;
      }
    });

    if (!i) return;
    el.innerHTML = "";
    el.appendChild(frag);
    el.setAttribute("data-split", "done");
  }

  /* ----------------------------------------------------- scroll state --- */

  var scrollY = window.scrollY || 0;
  var lastScrollY = scrollY;
  var velocity = 0;
  var ticking = false;

  function onScroll() {
    ticking = true;
  }

  /* ------------------------------------------------------------ reveal -- */

  var revealEls = $$("[data-reveal], .split-words");

  function initReveal() {
    if (!("IntersectionObserver" in window)) {
      revealEls.forEach(function (el) {
        el.classList.add("is-in");
      });
      return;
    }
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          en.target.classList.add("is-in");
          io.unobserve(en.target);
        });
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0 }
    );
    revealEls.forEach(function (el) {
      io.observe(el);
    });
  }

  /* ------------------------------------------------------------- scrub -- */

  var scrubEl = document.querySelector("[data-scrub]");
  var scrubWords = [];

  function initScrub() {
    if (!scrubEl) return;
    var text = scrubEl.textContent.trim();
    scrubEl.textContent = "";
    text.split(/\s+/).forEach(function (w, i) {
      var s = document.createElement("span");
      s.className = "sw";
      s.textContent = w;
      scrubEl.appendChild(s);
      if (i < text.split(/\s+/).length - 1) scrubEl.appendChild(document.createTextNode(" "));
      scrubWords.push(s);
    });
  }

  /* ---------------------------------------------------------- parallax -- */

  function parallax(el, factor, extra) {
    var r = el.getBoundingClientRect();
    if (r.bottom < -200 || r.top > window.innerHeight + 200) return;
    var centre = r.top + r.height / 2 - window.innerHeight / 2;
    var y = centre * factor * -1;
    el.style.transform = "translate3d(0," + y.toFixed(2) + "px,0)" + (extra || "");
  }

  /**
   * Media parallax: move the image inside its frame, never the frame itself,
   * so a shift can never expose a gap. The 1.12 scale gives it room.
   */
  function parallaxMedia(el, factor) {
    var target = el.querySelector("img") || el;
    var r = el.getBoundingClientRect();
    if (r.bottom < -200 || r.top > window.innerHeight + 200) return;
    var centre = r.top + r.height / 2 - window.innerHeight / 2;
    // Clamp so the 1.2x scale always has enough bleed to cover the shift.
    var max = r.height * 0.08;
    var y = Math.max(-max, Math.min(max, centre * factor * -1));
    target.style.transform =
      "translate3d(0," + y.toFixed(2) + "px,0) scale(1.2)";
  }

  /* ------------------------------------------------------------- hero --- */

  var hero = document.querySelector("[data-hero]");
  var heroMedia = document.querySelector("[data-hero-media]");
  var heroInner = hero ? hero.querySelector(".hero-v2-inner") : null;

  function heroFrame(y) {
    if (!hero) return;
    var h = hero.offsetHeight || 1;
    if (y > h * 1.2) return;
    var p = clamp(y / h, 0, 1);
    if (heroMedia) {
      heroMedia.style.transform =
        "translate3d(0," + (y * 0.32).toFixed(2) + "px,0) scale(" + (1 + p * 0.06).toFixed(4) + ")";
    }
    if (heroInner) {
      heroInner.style.transform = "translate3d(0," + (y * 0.12).toFixed(2) + "px,0)";
      heroInner.style.opacity = String(clamp(1 - p * 1.25, 0, 1));
    }
  }

  /* ----------------------------------------------------------- ritual --- */

  var ritual = document.querySelector("[data-ritual]");
  var ritualSteps = ritual ? $$("[data-ritual-step]", ritual) : [];
  var ritualShots = ritual ? $$("[data-ritual-shot]", ritual) : [];
  var ritualBar = ritual ? ritual.querySelector("[data-ritual-bar]") : null;
  var ritualGhost = ritual ? ritual.querySelector("[data-ritual-ghost]") : null;
  var ritualIndex = 0;

  function ritualFrame() {
    if (!ritual || window.innerWidth < 880) return;
    var r = ritual.getBoundingClientRect();
    var span = ritual.offsetHeight - window.innerHeight;
    if (span <= 0) return;
    var p = clamp(-r.top / span, 0, 1);

    if (ritualBar) ritualBar.style.width = (p * 100).toFixed(2) + "%";

    var idx = Math.min(ritualSteps.length - 1, Math.floor(p * ritualSteps.length * 0.999));
    if (idx !== ritualIndex) {
      ritualIndex = idx;
      ritualSteps.forEach(function (el, i) {
        el.classList.toggle("is-active", i === idx);
      });
      ritualShots.forEach(function (el, i) {
        el.classList.toggle("is-active", i === idx);
      });
      if (ritualGhost) {
        var t = ritualSteps[idx] && ritualSteps[idx].querySelector(".rt");
        if (t) ritualGhost.setAttribute("data-ghost", t.textContent);
      }
    }
  }

  /* ------------------------------------------------------------- tilt --- */

  var tilts = $$("[data-tilt]").map(function (el) {
    return { el: el, rx: 0, ry: 0, trx: 0, try_: 0, active: false };
  });

  /* ------------------------------------------------- 3D presale card ---- */

  var card = document.querySelector("[data-card-tilt]");
  var cardScene = card ? card.closest(".ps-card-scene") : null;
  var cardState = { px: 0, py: 0, cx: 0, cy: 0, spin: 0, tspin: 0 };

  function initCardPointer() {
    if (!card || !fine) return;
    var sheen = card.querySelector(".ps-card-sheen");
    cardScene.addEventListener("pointermove", function (e) {
      var r = card.getBoundingClientRect();
      var nx = (e.clientX - r.left) / r.width - 0.5;
      var ny = (e.clientY - r.top) / r.height - 0.5;
      cardState.tspin = nx * 16;
      cardState.px = -ny * 14;
      cardState.py = nx * 14;
      if (sheen) {
        sheen.style.setProperty("--mx", (nx * 90).toFixed(1) + "px");
        sheen.style.setProperty("--my", (ny * 60).toFixed(1) + "px");
      }
    });
    cardScene.addEventListener("pointerleave", function () {
      cardState.px = 0;
      cardState.py = 0;
      cardState.tspin = 0;
    });
  }

  function cardFrame() {
    if (!card) return;
    var r = card.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) return;
    // scroll drives a slow rotation through a shallow arc, never flat
    var p = clamp(1 - (r.top + r.height / 2) / window.innerHeight, 0, 1);
    var base = lerp(-17, -5, p);
    cardState.cx = lerp(cardState.cx, cardState.px + 7, 0.12);
    cardState.cy = lerp(cardState.cy, cardState.py, 0.12);
    cardState.spin = lerp(cardState.spin, cardState.tspin, 0.12);
    card.style.transform =
      "rotateX(" + cardState.cx.toFixed(2) + "deg) rotateY(" +
      (base + cardState.cy + cardState.spin).toFixed(2) + "deg) rotateZ(" +
      (base * 0.06).toFixed(2) + "deg)";
  }

  /* ---------------------------------------------------------- magnetic -- */

  function initMagnetic() {
    if (!fine) return;
    $$("[data-magnetic]").forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
        var dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        el.style.transform =
          "translate(" + (dx * 5).toFixed(2) + "px," + (dy * 3.5).toFixed(2) + "px)";
      });
      el.addEventListener("pointerleave", function () {
        el.style.transform = "";
      });
    });
  }

  /* ----------------------------------------------------------- cursor --- */

  var cursor = null;

  function initCursor() {
    if (!fine) return;
    var dot = document.createElement("div");
    var ring = document.createElement("div");
    dot.className = "cur-dot";
    dot.setAttribute("aria-hidden", "true");
    ring.className = "cur-ring";
    ring.setAttribute("aria-hidden", "true");
    document.body.appendChild(dot);
    document.body.appendChild(ring);

    var mx = -200;
    var my = -200;
    var rx = mx;
    var ry = my;

    document.body.classList.add("has-cursor");

    window.addEventListener(
      "pointermove",
      function (e) {
        if (e.pointerType === "touch") {
          document.body.classList.remove("has-cursor");
          return;
        }
        document.body.classList.add("has-cursor");
        mx = e.clientX;
        my = e.clientY;
      },
      { passive: true }
    );

    window.addEventListener("pointerover", function (e) {
      var hot = e.target.closest("a, button, [data-tilt], .ps-card");
      ring.classList.toggle("is-hot", !!hot);
    });

    cursor = function () {
      rx = lerp(rx, mx, 0.16);
      ry = lerp(ry, my, 0.16);
      dot.style.transform = "translate3d(" + mx + "px," + my + "px,0)";
      ring.style.transform = "translate3d(" + rx.toFixed(2) + "px," + ry.toFixed(2) + "px,0)";
    };
  }

  /* ------------------------------------------------------------ ticker -- */

  var tickerWrap = document.querySelector("[data-ticker-wrap]");

  function tickerFrame() {
    if (!tickerWrap) return;
    var skew = clamp(velocity * 0.12, -6, 6);
    tickerWrap.style.transform = "skewX(" + skew.toFixed(2) + "deg)";
  }

  /* --------------------------------------------------------- progress --- */

  var bar = document.querySelector("[data-scroll-progress]");

  /* -------------------------------------------------------- scrollspy --- */

  var spyLinks = $$("[data-spypill]");

  function initSpy() {
    if (!spyLinks.length) return;
    var targets = [];
    var map = new Map();
    spyLinks.forEach(function (a) {
      var id = (a.getAttribute("href") || "").replace(/^#/, "");
      var t = id ? document.getElementById(id) : null;
      if (!t) return;
      if (!map.has(t)) {
        map.set(t, []);
        targets.push(t);
      }
      map.get(t).push(a);
    });
    if (!targets.length || !("IntersectionObserver" in window)) return;

    var setActive = function (target) {
      spyLinks.forEach(function (a) {
        a.classList.remove("is-active");
      });
      (map.get(target) || []).forEach(function (a) {
        a.classList.add("is-active");
      });
    };

    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) setActive(en.target);
        });
      },
      { rootMargin: "-42% 0px -52% 0px", threshold: 0 }
    );
    targets.forEach(function (t) {
      io.observe(t);
    });
  }

  /* --------------------------------------------------------- buy bar --- */

  var buyBar = document.querySelector("[data-buy-bar]");
  var buyAnchor = document.getElementById("buy");
  var footerEl = document.querySelector(".site-footer");

  function buyBarFrame() {
    if (!buyBar || buyBar.hidden || !buyAnchor) return;
    var r = buyAnchor.getBoundingClientRect();
    var fr = footerEl ? footerEl.getBoundingClientRect() : null;
    var pastOffer = r.bottom < 0;
    var beforeFooter = !fr || fr.top > window.innerHeight - 40;
    buyBar.classList.toggle("is-on", pastOffer && beforeFooter);
  }

  /* -------------------------------------------------- page transition --- */

  function initPageTransition() {
    var curtain = document.createElement("div");
    curtain.className = "page-curtain";
    curtain.setAttribute("aria-hidden", "true");
    document.body.appendChild(curtain);

    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      var a = e.target.closest("a");
      if (!a) return;
      if (a.target && a.target !== "_self") return;
      if (a.hasAttribute("download")) return;

      var href = a.getAttribute("href");
      if (!href || href.charAt(0) === "#") return;
      if (/^(mailto:|tel:|javascript:)/i.test(href)) return;
      // External links never get the curtain — on file:// every absolute URL is external.
      if (/^https?:/i.test(href) && href.indexOf(location.origin) !== 0) return;

      e.preventDefault();
      document.body.classList.add("is-leaving");
      window.setTimeout(function () {
        location.href = a.href;
      }, 300);
      window.setTimeout(function () {
        document.body.classList.remove("is-leaving");
      }, 1800);
    });

    window.addEventListener("pageshow", function () {
      document.body.classList.remove("is-leaving");
    });
  }

  /* ----------------------------------------------------------- header --- */

  var headerEl = document.querySelector("[data-header]");
  var overHero = !!(
    document.querySelector("[data-hero]") || document.querySelector("[data-dark-hero]")
  );
  var heroOn = null;

  function headerFrame(y) {
    if (!headerEl || !overHero) return;
    var on = y < 80 && !document.body.classList.contains("nav-open");
    if (on === heroOn) return;
    heroOn = on;
    headerEl.classList.toggle("is-over-hero", on);
  }

  /* ------------------------------------------------------------- loop --- */

  function frame() {
    var y = window.scrollY || 0;
    velocity = y - lastScrollY;
    lastScrollY = y;

    if (bar) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = "scaleX(" + (max > 0 ? clamp(y / max, 0, 1) : 0).toFixed(4) + ")";
    }

    heroFrame(y);
    headerFrame(y);
    ritualFrame();
    cardFrame();
    buyBarFrame();

    $$("[data-parallax-media]").forEach(function (el) {
      parallaxMedia(el, parseFloat(el.getAttribute("data-parallax-media")) || 0.06);
    });

    if (scrubWords.length) {
      var r = scrubEl.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) {
        var p = clamp(
          (window.innerHeight * 0.82 - r.top) / (window.innerHeight * 0.42 + r.height * 0.5),
          0,
          1
        );
        var upto = Math.round(p * scrubWords.length * 1.08);
        scrubWords.forEach(function (w, i) {
          w.classList.toggle("on", i < upto);
        });
      }
    }

    tilts.forEach(function (t) {
      if (t.active) {
        t.rx = lerp(t.rx, t.trx, 0.14);
        t.ry = lerp(t.ry, t.try_, 0.14);
        t.el.style.transform =
          "perspective(900px) rotateX(" + t.rx.toFixed(2) + "deg) rotateY(" + t.ry.toFixed(2) + "deg)";
      }
    });

    if (cursor) cursor();
    tickerFrame();

    ticking = false;
    window.requestAnimationFrame(frame);
  }

  function initTiltCards() {
    if (!fine) return;
    tilts.forEach(function (t) {
      t.el.addEventListener("pointermove", function (e) {
        var r = t.el.getBoundingClientRect();
        var nx = (e.clientX - r.left) / r.width - 0.5;
        var ny = (e.clientY - r.top) / r.height - 0.5;
        t.trx = -ny * 7;
        t.try_ = nx * 9;
        t.active = true;
      });
      t.el.addEventListener("pointerleave", function () {
        t.trx = 0;
        t.try_ = 0;
        t.active = true;
        setTimeout(function () {
          t.active = false;
          t.el.style.transform = "";
        }, 420);
      });
    });
  }

  /* ------------------------------------------------------------- boot --- */

  function boot() {
    $$("[data-split]").forEach(splitWords);
    initScrub();
    initReveal();
    initSpy();
    initCursor();
    initMagnetic();
    initCardPointer();
    initTiltCards();
    initPageTransition();

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", function () {
      ticking = true;
      ritualIndex = -1;
    });

    headerFrame(window.scrollY || 0);
    window.requestAnimationFrame(frame);
  }

  try {
    boot();
  } catch (e) {
    // Never leave content hidden because an effect failed to initialise.
    root.className += " motion-off";
  }
})();
