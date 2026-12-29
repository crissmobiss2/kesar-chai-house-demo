/* ==========================================================================
   Kesar Chai House site runtime
   Reads staff overrides from localStorage, applies them to every page, and
   handles nav, forms, analytics and the Path B checkout demo.
   ~4 KB gzipped, no dependencies.
   ========================================================================== */

(function () {
  "use strict";

  var KEY = "kesar.staff.v1";
  var DEFAULTS = window.KESAR_DEFAULTS;
  if (!DEFAULTS) return;

  /* ---------------------------------------------------------- state ---- */

  function isObj(v) {
    return v && typeof v === "object" && !Array.isArray(v);
  }

  function merge(base, over) {
    if (over === undefined || over === null) return base;
    if (Array.isArray(base)) return Array.isArray(over) ? over : base;
    if (!isObj(base)) return over === undefined ? base : over;
    var out = {};
    Object.keys(base).forEach(function (k) {
      out[k] = isObj(over) && k in over ? merge(base[k], over[k]) : base[k];
    });
    return out;
  }

  function read() {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "null");
    } catch (e) {
      return null;
    }
  }

  var saved = read();
  var state = merge(DEFAULTS, saved);
  var settings = state.presale;

  /* --------------------------------------------------------- helpers ---- */

  var $ = function (sel, root) {
    return (root || document).querySelector(sel);
  };
  var $$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };

  var ARROW =
    '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 8h11M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function money(n) {
    var v = Number(n) || 0;
    return "$" + (Number.isInteger(v) ? v.toFixed(0) : v.toFixed(2));
  }

  function fmtTime(hhmm) {
    if (!hhmm) return "";
    var p = hhmm.split(":").map(Number);
    var suffix = p[0] >= 12 ? "pm" : "am";
    var hr = p[0] % 12 === 0 ? 12 : p[0] % 12;
    return p[1] ? hr + ":" + String(p[1]).padStart(2, "0") + suffix : hr + suffix;
  }

  /** Append campaign parameters, the way the RFQ asks the eGift link to carry them. */
  function withCampaign(url, campaign) {
    if (!url || url.charAt(0) === "#") return url;
    var sep = url.indexOf("?") === -1 ? "?" : "&";
    return (
      url +
      sep +
      "utm_source=website&utm_medium=presale&utm_campaign=" +
      encodeURIComponent(campaign)
    );
  }

  function track(name, props) {
    var payload = Object.assign({ event: name }, props || {});
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(payload);
    if (window.console && window.console.debug) {
      console.debug("[analytics]", name, props || {});
    }
  }
  window.kesarTrack = track;

  /* ----------------------------------------------------------- notice --- */

  function applyNotice() {
    var bar = $("[data-notice]");
    if (!bar) return;
    var text = (settings.noticeBar || "").trim();
    if (!text) {
      bar.hidden = true;
      return;
    }
    var span = $("[data-notice-text]", bar);
    if (span) span.textContent = text;
    bar.hidden = false;
  }

  /* ------------------------------------------------------------ stage --- */

  function applyStage() {
    var open = settings.stage === "open";
    var st = presaleState();
    var cta = open
      ? { text: "Order online", href: state.links.ordering || "toast-hosted.html?page=ordering" }
      : st === "soldout"
      ? { text: "Sold out", href: "presale.html" }
      : st === "soon"
      ? { text: "Coming soon", href: "presale.html" }
      : { text: "Buy presale credit", href: "presale.html" };

    $$("[data-cta]").forEach(function (el) {
      el.setAttribute("href", cta.href);
      var t = $("[data-cta-text]", el);
      if (t) t.textContent = cta.text;
      else if (el.hasAttribute("data-cta-text")) el.textContent = cta.text;
      if (cta.text === "Order online") el.setAttribute("data-order-link", "");
    });

    $$("[data-nav-presale]").forEach(function (el) {
      el.hidden = open;
    });

    $$("[data-delivery]").forEach(function (el) {
      el.hidden = !open;
    });

    $$("[data-order-link]").forEach(function (el) {
      var href = state.links.ordering || "toast-hosted.html?page=ordering";
      if (el.tagName === "A") el.setAttribute("href", href);
    });

    applyDelivery();
  }

  /** Delivery links are staff-editable, so they are rendered from state. */
  function applyDelivery() {
    var urls = state.links.delivery || [];
    var names = state.links.deliveryNames || ["DoorDash", "Uber Eats", "Grubhub"];
    $$("[data-delivery]").forEach(function (box) {
      var label = $(".hd-label", box);
      var html = label
        ? label.outerHTML
        : '<span class="hd-label">Order for delivery</span>';
      html += urls
        .map(function (u, i) {
          return u
            ? '<a href="' + u + '" rel="noopener">' + (names[i] || "Delivery") + "</a>"
            : "";
        })
        .join("");
      box.innerHTML = html;
    });
  }

  /* ---------------------------------------------------------- presale --- */

  function presaleState() {
    if (settings.soldOut) return "soldout";
    if (!settings.salesOpen) return "soon";
    return "on";
  }

  function applyPresale() {
    var st = presaleState();
    var total = Number(settings.price || 0) + Number(settings.bonus || 0);

    $$("[data-presale-state]").forEach(function (el) {
      el.setAttribute("data-presale-state", st);
    });

    $$("[data-offer-price]").forEach(function (el) {
      el.textContent = money(settings.price);
    });
    $$("[data-offer-total]").forEach(function (el) {
      el.textContent = money(total);
    });
    $$("[data-offer-bonus]").forEach(function (el) {
      el.textContent = money(settings.bonus);
    });
    $$("[data-cap]").forEach(function (el) {
      el.textContent = settings.cap;
    });

    var left = Math.max(0, Number(settings.spotsLeft || 0));
    var cap = Math.max(1, Number(settings.cap || 1));
    $$("[data-spots]").forEach(function (el) {
      el.textContent = st === "soldout" ? "0 of " + cap + " left" : left + " of " + cap + " left";
    });
    $$("[data-progress]").forEach(function (el) {
      var pct = st === "soldout" ? 100 : Math.min(100, Math.max(0, ((cap - left) / cap) * 100));
      el.style.width = pct.toFixed(1) + "%";
    });

    $$("[data-tasting]").forEach(function (el) {
      el.hidden = Number(settings.tastingSeats || 0) <= 0;
    });
    $$("[data-tasting-seats]").forEach(function (el) {
      el.textContent = settings.tastingSeats;
    });

    var pill = $("[data-state-pill]");
    if (pill) {
      var label = st === "soldout" ? "Sold out" : st === "soon" ? "Coming soon" : "On sale";
      pill.textContent = label;
      pill.className =
        "state-pill" + (st === "soldout" ? " is-soldout" : st === "soon" ? " is-soon" : "");
    }

    var egift = state.links.egift || "";
    // Toast keeps UTM parameters on the eGift link when they are present.
    var egiftHref = egift ? withCampaign(egift, "preopening") : "";
    $$("[data-buy]").forEach(function (el) {
      if (!egiftHref) {
        el.removeAttribute("href");
        el.setAttribute("aria-disabled", "true");
        el.classList.add("is-disabled");
        var t = $("[data-buy-text]", el);
        if (t) t.textContent = "Coming soon";
      } else {
        el.setAttribute("href", egiftHref);
        el.removeAttribute("aria-disabled");
      }
    });

    $$("[data-egift-link]").forEach(function (el) {
      if (egiftHref) el.setAttribute("href", egiftHref);
    });

    $$("[data-balance-link]").forEach(function (el) {
      var b = state.links.balance || "";
      if (b) el.setAttribute("href", b);
    });

    $$("[data-rewards-link]").forEach(function (el) {
      var r = state.links.rewards || "";
      if (r) el.setAttribute("href", r);
      else {
        el.removeAttribute("href");
        el.setAttribute("aria-disabled", "true");
        el.textContent = "Rewards opening soon";
      }
    });

    $$("[data-buy-bar]").forEach(function (el) {
      el.hidden = st !== "on";
      if (st !== "on") el.classList.remove("is-on");
    });
  }

  /* ------------------------------------------------------------ hours --- */

  function todayIndex() {
    return (new Date().getDay() + 6) % 7; // Monday-first
  }

  function hoursHtml() {
    var t = todayIndex();
    return (
      '<ul class="hours">' +
      state.hours
        .map(function (h, i) {
          var line = h.open ? fmtTime(h.open) + " – " + fmtTime(h.close) : "Closed";
          return (
            '<li class="' + (i === t ? "is-today" : "") + '">' +
            '<span class="day">' + h.day + "</span>" +
            '<span class="' + (h.open ? "" : "closed") + '">' + line + "</span>" +
            "</li>"
          );
        })
        .join("") +
      "</ul>"
    );
  }

  function isOpenNow() {
    var h = state.hours[todayIndex()];
    if (!h || !h.open) return false;
    var now = new Date();
    var mins = now.getHours() * 60 + now.getMinutes();
    var toM = function (s) {
      var p = s.split(":").map(Number);
      return p[0] * 60 + p[1];
    };
    return mins >= toM(h.open) && mins < toM(h.close);
  }

  function applyHours() {
    var t = todayIndex();
    var h = state.hours[t];
    var status = $("[data-open-status]");
    var dot = $("[data-open-dot]");
    if (status) {
      if (settings.stage !== "open") {
        status.textContent = "Opening February 2027";
        if (dot) dot.classList.remove("closed");
      } else if (isOpenNow()) {
        status.textContent = "Open now until " + fmtTime(h.close);
        if (dot) dot.classList.remove("closed");
      } else {
        status.textContent = "Closed, opens " + (h.open ? fmtTime(h.open) : "tomorrow");
        if (dot) dot.classList.add("closed");
      }
    }
    $$("[data-hours]").forEach(function (el) {
      el.innerHTML = hoursHtml();
    });
  }

  /* ------------------------------------------------------------- menu --- */

  function applyMenu() {
    $$("[data-cat]").forEach(function (list) {
      var catId = list.getAttribute("data-cat");
      var cat = state.menu.filter(function (c) {
        return c.id === catId;
      })[0];
      if (!cat) return;
      $$("[data-item]", list).forEach(function (row) {
        var name = row.getAttribute("data-item");
        var item = cat.items.filter(function (i) {
          return i.name === name;
        })[0];
        if (!item) return;
        var price = $("[data-price]", row);
        if (price) price.textContent = "$" + (Number(item.price) || 0).toFixed(2);
        var desc = $(".menu-item-desc", row);
        if (desc && item.desc) desc.textContent = item.desc;
        row.hidden = item.hidden === true;
      });
    });
  }

  /* ------------------------------------------------------- jobs / etc --- */

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function applyJobs() {
    var host = $("[data-jobs]");
    if (!host || !state.jobs || !saved) return;
    var list = state.jobs.filter(function (j) {
      return !j.hidden;
    });
    host.innerHTML = list.length
      ? list
          .map(function (j, i) {
            return (
              '<details class="job-acc" data-job="' + esc(j.id) + '"' + (i === 0 ? " open" : "") + ">" +
              "<summary><div>" +
              '<h3 class="job-acc-title">' + esc(j.title) + "</h3>" +
              '<div class="job-acc-meta"><span>' + esc(j.pay) + "</span><span>" + esc(j.type) + "</span><span>" + esc(j.start) + "</span></div>" +
              "</div>" +
              '<span class="job-acc-icon" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 1v12M1 7h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></span>' +
              "</summary>" +
              '<div class="job-acc-body"><div><div class="job-acc-inner">' +
              '<p class="lede" style="font-size:var(--t-base);margin-bottom:1.5rem">' + esc(j.summary) + "</p>" +
              '<div class="job-cols">' +
              '<div><h4>What you will do</h4><ul class="job-list">' + (j.duties || []).map(function (d) { return "<li>" + esc(d) + "</li>"; }).join("") + "</ul></div>" +
              '<div><h4>What we need</h4><ul class="job-list">' + (j.requirements || []).map(function (d) { return "<li>" + esc(d) + "</li>"; }).join("") + "</ul></div>" +
              "</div>" +
              '<p style="margin-top:1.5rem"><a class="btn btn-ghost" href="#apply" data-role-pick="' + esc(j.title) + '">Apply for ' + esc(j.title) + " " + ARROW + "</a></p>" +
              "</div></div></div>" +
              "</details>"
            );
          })
          .join("")
      : '<p class="muted">There are no open roles right now. Follow along and we will post them here.</p>';
  }

  function applyPackages() {
    var host = $("[data-packages]");
    if (!host || !state.catering || !saved) return;
    host.innerHTML = state.catering
      .filter(function (p) {
        return !p.hidden;
      })
      .map(function (p) {
        return (
          '<div class="card catering-package card-tilt">' +
          '<div class="card-body" style="gap:.75rem">' +
          "<h3>" + esc(p.name) + "</h3>" +
          "<p>" + esc(p.body) + "</p>" +
          '<p class="card-price" style="font-size:var(--t-2xl);font-family:var(--display);margin-top:.5rem">' +
          esc(p.from) + ' <span style="font-family:var(--sans);font-size:var(--t-sm);font-weight:500;color:var(--ink-3)">' + esc(p.unit) + "</span></p>" +
          '<p class="small muted">' + esc(p.min) + "</p>" +
          "</div></div>"
        );
      })
      .join("");
  }

  function applyLegal() {
    if (!state.legal || !saved) return;
    var updated = state.legal.updated;

    function setBody(sel, html) {
      var el = $(sel);
      if (!el || !html) return;
      el.innerHTML = html;
      // keep the table of contents in step with the text
      var tocList = $(".toc ul");
      if (tocList) {
        var heads = $$("h2", el);
        if (heads.length) {
          tocList.innerHTML = heads
            .map(function (h) {
              if (!h.id) h.id = h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
              return '<li><a href="#' + h.id + '" data-spypill>' + esc(h.textContent) + "</a></li>";
            })
            .join("");
        }
      }
    }

    setBody("[data-terms-body]", state.legal.terms);
    setBody("[data-privacy-body]", state.legal.privacy);
    $$("[data-updated]").forEach(function (el) {
      if (updated) el.textContent = updated;
    });
  }

  function applyText() {
    if (!state.text || !saved) return;
    Object.keys(state.text).forEach(function (key) {
      $$('[data-text="' + key + '"]').forEach(function (el) {
        el.textContent = state.text[key];
      });
      $$('[data-html="' + key + '"]').forEach(function (el) {
        el.innerHTML = state.text[key];
      });
    });
  }

  /* ---------------------------------------------------------- reviews --- */

  function applyReviews() {
    var sec = $("[data-reviews]");
    if (!sec) return;
    var list = state.reviews || [];
    var on = settings.reviewsEnabled === true && list.length > 0;
    sec.hidden = !on;
    var host = $("[data-reviews-list]", sec);
    if (on && host) {
      host.innerHTML = list
        .map(function (r) {
          return (
            '<figure class="review-card">' +
            "<blockquote><p>" + esc(r.quote) + "</p></blockquote>" +
            "<figcaption><strong>" + esc(r.name) + "</strong>" +
            (r.source ? "<span>" + esc(r.source) + "</span>" : "") +
            "</figcaption></figure>"
          );
        })
        .join("");
    }
  }

  /* ------------------------------------------------------------- nav ---- */

  function initNav() {
    var toggle = $("[data-nav-toggle]");
    var drawer = $("[data-drawer]");
    if (!toggle || !drawer) return;

    function setOpen(open) {
      document.body.classList.toggle("nav-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) {
        var first = drawer.querySelector("a");
        if (first) first.focus({ preventScroll: true });
      }
    }

    toggle.addEventListener("click", function () {
      setOpen(!document.body.classList.contains("nav-open"));
    });

    drawer.addEventListener("click", function (e) {
      if (e.target.closest("a")) setOpen(false);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && document.body.classList.contains("nav-open")) {
        setOpen(false);
        toggle.focus();
      }
    });

    // close the drawer if the viewport grows past the breakpoint
    var mq = window.matchMedia("(min-width: 1020px)");
    var onChange = function (e) {
      if (e.matches) setOpen(false);
    };
    if (mq.addEventListener) mq.addEventListener("change", onChange);
  }

  function initHeader() {
    var header = $("[data-header]");
    if (!header) return;
    var onScroll = function () {
      header.classList.toggle("is-stuck", window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ----------------------------------------------------------- forms ---- */

  var MESSAGES = {
    contact: "Your message has reached the cafe. We reply within one business day.",
    catering: "Your quote request has reached the cafe. You will have a written price within one business day.",
    careers: "Your application has reached the cafe. You will hear from us within two weeks, either way.",
    checkout: "",
  };

  function fieldError(field, msg) {
    field.classList.add("invalid");
    var input = field.querySelector("input, select, textarea");
    var err = field.querySelector(".field-error");
    if (!err) {
      err = document.createElement("span");
      err.className = "field-error";
      field.appendChild(err);
    }
    err.textContent = msg;
    if (input) {
      input.setAttribute("aria-invalid", "true");
      if (!input.id) input.id = "f-" + Math.random().toString(36).slice(2, 8);
      err.id = err.id || input.id + "-err";
      var described = input.getAttribute("aria-describedby");
      input.setAttribute("aria-describedby", (described ? described + " " : "") + err.id);
    }
  }

  function clearErrors(form) {
    $$(".field.invalid", form).forEach(function (f) {
      f.classList.remove("invalid");
      var i = f.querySelector("input, select, textarea");
      if (i) i.removeAttribute("aria-invalid");
    });
  }

  function validateField(field) {
    var input = field.querySelector("input, select, textarea");
    if (!input) return true;
    var val = (input.value || "").trim();
    var required = input.hasAttribute("required") || input.hasAttribute("data-required-when-gift");

    if (required && !val) {
      fieldError(field, input.type === "file" ? "Please attach a file." : "This field is required.");
      return false;
    }
    if (!val) return true;

    if (input.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val)) {
      fieldError(field, "Enter an email address like name@example.com.");
      return false;
    }
    if (input.type === "tel" && val.replace(/\D/g, "").length < 10) {
      fieldError(field, "Enter a phone number with at least 10 digits.");
      return false;
    }
    if (input.type === "number") {
      var n = Number(val);
      var min = input.getAttribute("min");
      var max = input.getAttribute("max");
      if (isNaN(n) || (min !== null && n < Number(min)) || (max !== null && n > Number(max))) {
        fieldError(field, "Enter a number between " + min + " and " + max + ".");
        return false;
      }
    }
    if (input.type === "date") {
      var d = new Date(val + "T00:00:00");
      var today = new Date();
      today.setHours(0, 0, 0, 0);
      if (isNaN(d.getTime()) || d < today) {
        fieldError(field, "Choose a date in the future.");
        return false;
      }
    }
    return true;
  }

  function validateResume(input) {
    var file = input.files && input.files[0];
    if (!file) return true;
    var ok = /\.(pdf|docx?)$/i.test(file.name);
    if (!ok) {
      fieldError(input.closest(".field"), "Attach a PDF or Word document.");
      return false;
    }
    if (file.size > 5 * 1024 * 1024) {
      fieldError(input.closest(".field"), "That file is over 5 MB. Please compress it or send a link.");
      return false;
    }
    return true;
  }

  function setupForm(form) {
    var kind = form.getAttribute("data-form");
    form.dataset.ts = String(Date.now());

    // live-clear an error as soon as the field is usable
    form.addEventListener("input", function (e) {
      var field = e.target.closest(".field");
      if (field && field.classList.contains("invalid")) {
        field.classList.remove("invalid");
        e.target.removeAttribute("aria-invalid");
      }
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (kind === "checkout") return; // handled by the checkout demo

      var status = $("[data-form-status]", form);

      // honeypot, or a submission faster than anyone can read the form
      var honey = form.querySelector('[name="company"]');
      var tooFast = Date.now() - Number(form.dataset.ts) < 1200;
      if ((honey && honey.value) || tooFast) {
        fakeSuccess(form, kind, status);
        return;
      }

      clearErrors(form);
      var firstBad = null;
      $$(".field", form).forEach(function (field) {
        var input = field.querySelector("input, select, textarea");
        if (!input) return;
        if (input.type === "file") {
          if (!validateResume(input) && !firstBad) firstBad = input;
          return;
        }
        if (!validateField(field) && !firstBad) firstBad = input;
      });

      if (firstBad) {
        if (status) {
          status.className = "form-status err show";
          status.innerHTML =
            '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6.4" stroke="currentColor" stroke-width="1.4"/><path d="M8 4.8v3.8M8 11.1v.1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><span>Please fix the highlighted fields.</span>';
        }
        firstBad.focus();
        return;
      }

      fakeSuccess(form, kind, status);
    });
  }

  function fakeSuccess(form, kind, status) {
    track("form_submit", { form: kind });
    var name = (form.querySelector('[name="name"]') || {}).value || "";
    $$(".field, button[type=submit], .form-grid > *", form).forEach(function (el) {
      if (!el.classList.contains("form-status")) el.style.display = "none";
    });
    if (status) {
      status.className = "form-status ok show";
      status.innerHTML =
        '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8.5 6.2 12 13 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        "<span><strong>" +
        (name ? "Thanks, " + name.split(" ")[0] + ". " : "") +
        "</strong>" +
        (MESSAGES[kind] || "Thank you.") +
        "<br><em>Demo build: no email was actually sent. In production this delivers to the cafe inbox and shows the same message.</em></span>";
      status.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    form.setAttribute("data-submitted", "true");
  }

  function initForms() {
    $$("form[data-form]").forEach(setupForm);

    // resume file label
    $$('input[type="file"]').forEach(function (input) {
      input.addEventListener("change", function () {
        var label = input.closest("label");
        var target = label && label.querySelector("[data-file-label]");
        if (!target) return;
        var f = input.files && input.files[0];
        target.innerHTML = f
          ? '<span class="file-name">' + f.name + "</span> · " + Math.max(1, Math.round(f.size / 1024)) + " KB"
          : "Drop a file here, or <strong>browse</strong>";
      });
    });

    // "Apply for this role" pre-fills the role select
    $$("[data-role-pick]").forEach(function (a) {
      a.addEventListener("click", function () {
        var select = $("#j-role");
        if (!select) return;
        select.value = a.getAttribute("data-role-pick");
        var name = $("#j-name");
        if (name) setTimeout(function () { name.focus({ preventScroll: true }); }, 400);
      });
    });
  }

  /* --------------------------------------------------- analytics wiring - */

  function initTracking() {
    document.addEventListener(
      "click",
      function (e) {
        var a = e.target.closest("a");
        if (!a) return;
        if (a.hasAttribute("data-buy")) track("presale_buy_click");
        else if (a.hasAttribute("data-order-link")) track("order_online_click");
        else if (a.closest("[data-delivery]")) track("delivery_click", { app: a.textContent.trim() });
        else if (/maps\.google|maps\.app/.test(a.href || "")) track("directions_click");
        else if ((a.getAttribute("href") || "").indexOf("tel:") === 0) track("phone_click");
      },
      { capture: true }
    );
    track("page_view", { page: document.body.getAttribute("data-page") });
  }

  /* ------------------------------------------------------ toast mock ---- */

  function initToastMock() {
    var title = $("[data-toast-title]");
    if (!title) return;
    var page = new URLSearchParams(location.search).get("page") || "ordering";
    var map = {
      ordering: "Toast Online Ordering",
      egift: "Toast eGift cards",
      balance: "Toast gift card balance",
      rewards: "Toast rewards sign-up",
      delivery: "Delivery partner",
    };
    title.textContent = map[page] || "Toast-hosted page";
  }

  /* --------------------------------------------------- checkout demo ---- */

  function initCheckout() {
    var root = $("[data-ck-panel]");
    if (!root) return;

    var form = $('form[data-form="checkout"]');
    var giftRadios = $$("[data-gift-choice]");
    var recipient = $("[data-recipient]");

    function syncGift() {
      var chosen = form.querySelector('[name="gift"]:checked');
      var isGift = chosen && chosen.value === "gift";
      recipient.hidden = !isGift;
      $$("[data-required-when-gift]", recipient).forEach(function (i) {
        if (isGift) i.setAttribute("required", "");
        else i.removeAttribute("required");
      });
    }
    giftRadios.forEach(function (r) {
      r.addEventListener("change", syncGift);
    });
    syncGift();

    function step(n) {
      $$("[data-ck-panel]").forEach(function (p) {
        p.hidden = p.getAttribute("data-ck-panel") !== String(n);
      });
      $$(".ck-steps span").forEach(function (s) {
        var i = Number(s.getAttribute("data-step"));
        s.className = i === Number(n) ? "on" : i < Number(n) ? "done" : "";
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      clearErrors(form);
      var firstBad = null;
      $$(".field", form).forEach(function (field) {
        if (field.closest("[data-recipient]") && recipient.hidden) return;
        if (!validateField(field) && !firstBad) firstBad = field.querySelector("input, select, textarea");
      });
      if (!form.querySelector('[name="gift"]:checked')) {
        var status = $("[data-form-status]", form);
        status.className = "form-status err show";
        status.innerHTML = "<span>Please choose “For me” or “A gift”.</span>";
        return;
      }
      if (firstBad) {
        firstBad.focus();
        return;
      }
      var email = form.querySelector('[name="email"]').value;
      var target = $("[data-ck-email]");
      if (target) target.textContent = email;
      step(2);
    });

    var pay = $("[data-ck-pay]");
    if (pay) {
      pay.addEventListener("click", function () {
        track("presale_buy_click", { path: "stripe_demo_paid" });
        step(3);
      });
    }
  }

  /* ------------------------------------------------------------- boot --- */

  applyNotice();
  applyStage();
  applyPresale();
  applyHours();
  applyMenu();
  applyJobs();
  applyPackages();
  applyLegal();
  applyText();
  applyReviews();
  initNav();
  initHeader();
  initForms();
  initTracking();
  initToastMock();
  initCheckout();
})();
