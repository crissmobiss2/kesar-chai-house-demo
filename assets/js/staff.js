/* Staff settings demo. Hydrates staff.html, persists to localStorage under the
   same key the public site reads. Nothing here talks to a server; in the real
   build these same fields write to the CMS. */

(function () {
  "use strict";

  var KEY = "kesar.staff.v1";
  var D = window.KESAR_DEFAULTS;
  if (!D) return;

  var clone = function (o) {
    return JSON.parse(JSON.stringify(o));
  };

  function isObj(v) {
    return v && typeof v === "object" && !Array.isArray(v);
  }
  function merge(base, over) {
    if (over === undefined || over === null) return clone(base);
    if (Array.isArray(base)) return Array.isArray(over) ? clone(over) : clone(base);
    if (!isObj(base)) return over === undefined ? base : over;
    var out = {};
    Object.keys(base).forEach(function (k) {
      out[k] = isObj(over) && k in over ? merge(base[k], over[k]) : clone(base[k]);
    });
    return out;
  }

  function loadSaved() {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "null");
    } catch (e) {
      return null;
    }
  }

  var state = merge(D, loadSaved());

  var $ = function (s, r) {
    return (r || document).querySelector(s);
  };
  var $$ = function (s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  };

  var money = function (n) {
    var v = Number(n) || 0;
    return "$" + (Number.isInteger(v) ? v.toFixed(0) : v.toFixed(2));
  };

  /* ---------------------------------------------------------- hydrate --- */

  function fieldValue(el) {
    var name = el.getAttribute("data-field");
    var scope = el.getAttribute("data-scope");
    if (scope === "links") return state.links[name] || "";
    if (scope === "delivery") return (state.links.delivery || [])[Number(name)] || "";
    if (scope === "legal") return state.legal[name] || "";
    return state.presale[name];
  }

  function setFieldValue(el, val) {
    var name = el.getAttribute("data-field");
    var scope = el.getAttribute("data-scope");
    if (scope === "links") state.links[name] = val;
    else if (scope === "delivery") {
      state.links.delivery = state.links.delivery || ["", "", ""];
      state.links.delivery[Number(name)] = val;
    } else if (scope === "legal") state.legal[name] = val;
    else state.presale[name] = val;
  }

  function hydrateFields() {
    $$("[data-field]").forEach(function (el) {
      var val = fieldValue(el);
      if (el.type === "checkbox") el.checked = !!val;
      else el.value = val === undefined || val === null ? "" : val;
    });

    $$('input[name="stage"]').forEach(function (r) {
      r.checked = r.value === state.presale.stage;
    });
  }

  /* ------------------------------------------------------- hours editor - */

  function buildHours() {
    var host = $("[data-hours-editor]");
    if (!host) return;
    host.innerHTML = state.hours
      .map(function (h, i) {
        var closed = !h.open;
        return (
          '<div class="hour-row">' +
          '<strong class="hour-day">' + h.day + "</strong>" +
          '<div class="hour-times">' +
          '<input class="input" type="time" data-hour="' + i + '" data-kind="open" value="' +
          (h.open || "07:00") + '"' + (closed ? " disabled" : "") + ' aria-label="' + h.day + ' opening time">' +
          '<span class="muted small">to</span>' +
          '<input class="input" type="time" data-hour="' + i + '" data-kind="close" value="' +
          (h.close || "16:00") + '"' + (closed ? " disabled" : "") + ' aria-label="' + h.day + ' closing time">' +
          "</div>" +
          '<label class="hour-closed">' +
          '<span class="switch"><input type="checkbox" data-hour="' + i + '" data-kind="closed" ' + (closed ? "checked" : "") + ' aria-label="' + h.day + ' closed"><span class="track"></span></span>' +
          "<span>Closed</span>" +
          "</label>" +
          "</div>"
        );
      })
      .join("");
  }

  /* -------------------------------------------------------- menu editor - */

  function buildMenu() {
    var host = $("[data-menu-editor]");
    if (!host) return;
    host.innerHTML = state.menu
      .map(function (cat) {
        return (
          '<div style="margin-bottom:1.5rem">' +
          '<h3 style="font-family:var(--sans);font-size:var(--t-xs);letter-spacing:.12em;text-transform:uppercase;color:var(--ink-3);font-weight:700;margin-bottom:.6rem">' +
          cat.name +
          "</h3>" +
          cat.items
            .map(function (item, j) {
              return (
                '<div style="display:grid;grid-template-columns:minmax(0,1fr) 88px 84px;gap:.5rem;align-items:center;padding-block:.45rem;border-bottom:1px solid var(--line-soft)">' +
                '<div style="min-width:0">' +
                '<span style="font-size:var(--t-sm);font-weight:600;display:block">' + item.name + "</span>" +
                '<input class="input" type="text" style="min-height:34px;font-size:.8125rem;margin-top:.2rem" ' +
                'data-menu-cat="' + cat.id + '" data-menu-item="' + j + '" data-menu-kind="desc" value="' +
                String(item.desc).replace(/"/g, "&quot;") + '" aria-label="' + item.name + ' description">' +
                "</div>" +
                '<input class="input" type="number" min="0" step="0.25" inputmode="decimal" style="min-height:40px" ' +
                'data-menu-cat="' + cat.id + '" data-menu-item="' + j + '" data-menu-kind="price" value="' + item.price + '" aria-label="' + item.name + ' price">' +
                '<label class="hour-closed" style="justify-self:end">' +
                '<span class="switch"><input type="checkbox" data-menu-cat="' + cat.id + '" data-menu-item="' + j + '" data-menu-kind="show" ' +
                (item.hidden ? "" : "checked") + ' aria-label="Show ' + item.name + '"><span class="track"></span></span>' +
                "<span>Show</span></label>" +
                "</div>"
              );
            })
            .join("") +
          "</div>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------- jobs editor -- */

  function buildJobs() {
    var host = $("[data-jobs-editor]");
    if (!host) return;
    host.innerHTML = state.jobs
      .map(function (j, i) {
        return (
          '<div class="edit-card" data-job-index="' + i + '">' +
          '<div class="edit-card-head">' +
          '<span class="edit-card-title">' + (j.title || "New role") + "</span>" +
          '<label class="hour-closed"><span class="switch"><input type="checkbox" data-job="' + i + '" data-job-kind="show" ' +
          (j.hidden ? "" : "checked") + ' aria-label="Show role"><span class="track"></span></span><span>Show</span></label>' +
          "</div>" +
          '<div class="form-grid">' +
          field(i, "title", "Job title", j.title) +
          field(i, "pay", "Pay", j.pay) +
          field(i, "type", "Full or part time", j.type) +
          field(i, "start", "Start date", j.start) +
          "</div>" +
          '<button class="btn btn-ghost" type="button" data-remove-job="' + i + '" style="margin-top:.6rem;min-height:36px;font-size:.75rem">Remove</button>' +
          "</div>"
        );
      })
      .join("");
  }

  function field(i, kind, label, value) {
    return (
      '<div class="field"><label for="j-' + kind + "-" + i + '">' + label + "</label>" +
      '<input class="input" id="j-' + kind + "-" + i + '" type="text" data-job="' + i + '" data-job-kind="' + kind + '" value="' +
      String(value == null ? "" : value).replace(/"/g, "&quot;") + '"></div>'
    );
  }

  /* ---------------------------------------------------- catering editor -- */

  function buildCatering() {
    var host = $("[data-catering-editor]");
    if (!host) return;
    host.innerHTML = state.catering
      .map(function (p, i) {
        return (
          '<div class="edit-card" data-pkg-index="' + i + '">' +
          '<div class="form-grid">' +
          '<div class="field"><label for="pkg-name-' + i + '">Package</label>' +
          '<input class="input" id="pkg-name-' + i + '" type="text" data-pkg="' + i + '" data-pkg-kind="name" value="' + String(p.name).replace(/"/g, "&quot;") + '"></div>' +
          '<div class="field"><label for="pkg-from-' + i + '">From (per person)</label>' +
          '<input class="input" id="pkg-from-' + i + '" type="text" data-pkg="' + i + '" data-pkg-kind="from" value="' + String(p.from).replace(/"/g, "&quot;") + '"></div>' +
          '<div class="field"><label for="pkg-min-' + i + '">Minimum</label>' +
          '<input class="input" id="pkg-min-' + i + '" type="text" data-pkg="' + i + '" data-pkg-kind="min" value="' + String(p.min).replace(/"/g, "&quot;") + '"></div>' +
          '<div class="field"><label for="pkg-unit-' + i + '">Unit</label>' +
          '<input class="input" id="pkg-unit-' + i + '" type="text" data-pkg="' + i + '" data-pkg-kind="unit" value="' + String(p.unit).replace(/"/g, "&quot;") + '"></div>' +
          '<div class="field span-2"><label for="pkg-body-' + i + '">Description</label>' +
          '<textarea class="textarea" id="pkg-body-' + i + '" data-pkg="' + i + '" data-pkg-kind="body" style="min-height:80px">' + String(p.body) + "</textarea></div>" +
          "</div></div>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------- legal + copy -- */

  function hydrateLegal() {
    $$("[data-legal]").forEach(function (el) {
      var key = el.getAttribute("data-legal");
      el.value = (state.legal && state.legal[key]) || "";
    });
    $$("[data-copy]").forEach(function (el) {
      var key = el.getAttribute("data-copy");
      el.value = (state.text && state.text[key]) || "";
    });
  }

  /* ----------------------------------------------------------- preview -- */

  function cta() {
    return state.presale.stage === "open"
      ? { text: "Order online", href: state.links.ordering || "toast-hosted.html?page=ordering" }
      : { text: "Buy presale credit", href: "presale.html" };
  }

  function presaleLabel() {
    if (state.presale.soldOut) return "Sold out";
    if (!state.presale.salesOpen) return "Coming soon";
    return "On sale";
  }

  function drawPreview() {
    var c = cta();
    var open = state.presale.stage === "open";

    var modePrev = $("[data-mode-preview]");
    if (modePrev) {
      modePrev.innerHTML =
        "<div><strong>Header &amp; homepage button</strong><br>" +
        c.text + " → <code>" + c.href + "</code></div>" +
        "<div><strong>Presale in main nav</strong><br>" + (open ? "hidden" : "shown") + "</div>" +
        "<div><strong>Delivery app links</strong><br>" + (open ? "shown under the hero buttons" : "hidden") + "</div>";
    }

    var pPrev = $("[data-presale-preview]");
    if (pPrev) {
      var total = Number(state.presale.price) + Number(state.presale.bonus);
      pPrev.innerHTML =
        "<div><strong>Page state</strong><br>" + presaleLabel() +
        " · " + money(state.presale.price) + " → " + money(total) +
        " · " + state.presale.spotsLeft + " of " + state.presale.cap + " left</div>" +
        "<div><strong>Tasting line</strong><br>" +
        (Number(state.presale.tastingSeats) > 0
          ? "shown: “first " + state.presale.tastingSeats + " buyers…”"
          : "hidden (0 seats left)") +
        "</div>" +
        "<div><strong>Buy button target</strong><br>" +
        (state.links.egift ? "<code>" + state.links.egift + "</code>" : "no link set → “Coming soon”") +
        "</div>";
    }

    var hint = $("[data-total-hint]");
    if (hint) {
      hint.textContent = "Guest spends " + money(Number(state.presale.price) + Number(state.presale.bonus)) + ".";
    }

    var card = $("[data-status-card]");
    if (card) {
      card.innerHTML =
        '<div class="preview-strip" style="background:#fff">' +
        "<div><strong>Mode</strong><br>" + (open ? "Open" : "Pre-opening") + "</div>" +
        "<div><strong>Presale</strong><br>" + presaleLabel() + "</div>" +
        "<div><strong>Spots left</strong><br>" + state.presale.spotsLeft + " / " + state.presale.cap + "</div>" +
        '<div><strong>Notice bar</strong><br>' +
        (state.presale.noticeBar ? "“" + state.presale.noticeBar + "”" : "off") +
        "</div>" +
        "</div>";
    }
  }

  /* ------------------------------------------------------------ events -- */

  function bind() {
    $$("[data-field]").forEach(function (el) {
      el.addEventListener("input", function () {
        var val;
        if (el.type === "checkbox") val = el.checked;
        else if (el.type === "number") val = el.value === "" ? 0 : Number(el.value);
        else val = el.value;
        setFieldValue(el, val);
        drawPreview();
      });
    });

    $$('input[name="stage"]').forEach(function (r) {
      r.addEventListener("change", function () {
        if (r.checked) state.presale.stage = r.value;
        drawPreview();
      });
    });

    // hours
    document.addEventListener("change", function (e) {
      var el = e.target;
      if (!el.hasAttribute("data-hour")) return;
      var i = Number(el.getAttribute("data-hour"));
      var kind = el.getAttribute("data-kind");
      if (kind === "closed") {
        if (el.checked) {
          state.hours[i].open = null;
          state.hours[i].close = null;
        } else {
          state.hours[i].open = "07:00";
          state.hours[i].close = "16:00";
        }
        buildHours();
      } else {
        state.hours[i][kind] = el.value;
      }
    });

    // menu
    document.addEventListener("input", function (e) {
      var el = e.target;
      if (!el.hasAttribute("data-menu-item")) return;
      var catId = el.getAttribute("data-menu-cat");
      var idx = Number(el.getAttribute("data-menu-item"));
      var kind = el.getAttribute("data-menu-kind");
      var cat = state.menu.filter(function (c) {
        return c.id === catId;
      })[0];
      if (!cat || !cat.items[idx]) return;
      if (kind === "price") cat.items[idx].price = Number(el.value) || 0;
      else if (kind === "desc") cat.items[idx].desc = el.value;
      else if (kind === "show") cat.items[idx].hidden = !el.checked;
    });

    // jobs
    document.addEventListener("input", function (e) {
      var el = e.target;
      if (!el.hasAttribute("data-job")) return;
      var i = Number(el.getAttribute("data-job"));
      var kind = el.getAttribute("data-job-kind");
      var job = state.jobs[i];
      if (!job) return;
      if (kind === "show") job.hidden = !el.checked;
      else {
        job[kind] = el.value;
        if (kind === "title") {
          var card = el.closest(".edit-card");
          var t = card && card.querySelector(".edit-card-title");
          if (t) t.textContent = el.value || "New role";
        }
      }
    });

    // catering
    document.addEventListener("input", function (e) {
      var el = e.target;
      if (!el.hasAttribute("data-pkg")) return;
      var i = Number(el.getAttribute("data-pkg"));
      var kind = el.getAttribute("data-pkg-kind");
      if (state.catering[i]) state.catering[i][kind] = el.value;
    });

    // legal + page text
    document.addEventListener("input", function (e) {
      var el = e.target;
      if (el.hasAttribute("data-legal")) {
        state.legal[el.getAttribute("data-legal")] = el.value;
      } else if (el.hasAttribute("data-copy")) {
        state.text[el.getAttribute("data-copy")] = el.value;
      }
    });

    // add / remove a job
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-add-job]")) {
        state.jobs.push({
          id: "role-" + Date.now(),
          title: "New role",
          pay: "",
          type: "Full time",
          start: "",
          summary: "",
          duties: [],
          requirements: [],
          hidden: false,
        });
        buildJobs();
      }
      var rm = e.target.closest("[data-remove-job]");
      if (rm) {
        state.jobs.splice(Number(rm.getAttribute("data-remove-job")), 1);
        buildJobs();
      }
    });
  }

  function save() {
    var payload = {
      presale: state.presale,
      links: state.links,
      hours: state.hours,
      menu: state.menu,
      reviews: state.reviews,
      jobs: state.jobs,
      catering: state.catering,
      legal: state.legal,
      text: state.text,
    };
    localStorage.setItem(KEY, JSON.stringify(payload));
    var saved = $("[data-saved]");
    if (saved) {
      saved.classList.add("show");
      setTimeout(function () {
        saved.classList.remove("show");
      }, 3200);
    }
  }

  function initActions() {
    var saveBtn = $("[data-save]");
    if (saveBtn) saveBtn.addEventListener("click", save);

    var discard = $("[data-discard]");
    if (discard)
      discard.addEventListener("click", function () {
        localStorage.removeItem(KEY);
        location.reload();
      });

    var reset = $("[data-reset]");
    if (reset)
      reset.addEventListener("click", function () {
        localStorage.removeItem(KEY);
        location.reload();
      });

    // tab highlighting
    var tabs = $$(".staff-tabs a");
    tabs.forEach(function (a) {
      a.addEventListener("click", function () {
        tabs.forEach(function (x) {
          x.classList.remove("on");
        });
        a.classList.add("on");
      });
    });
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (en) {
            if (!en.isIntersecting) return;
            tabs.forEach(function (x) {
              x.classList.toggle("on", x.getAttribute("href") === "#" + en.target.id);
            });
          });
        },
        { rootMargin: "-20% 0px -70% 0px" }
      );
      $$("section[id]").forEach(function (s) {
        io.observe(s);
      });
    }
  }

  hydrateFields();
  buildHours();
  buildMenu();
  buildJobs();
  buildCatering();
  hydrateLegal();
  bind();
  initActions();
  drawPreview();
})();
