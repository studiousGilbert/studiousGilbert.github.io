// Simon Ton: site behaviour. No libraries.
// Reveals content on scroll, hides the header on scroll down, filters the work grid,
// plays work in one dialog (closing it removes the player, so sound stops), and copies the email.
(function () {
  "use strict";

  var doc = document;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };

  // Remember a language picked in the switcher, so the home page never overrides it.
  each(doc.querySelectorAll(".langs a[hreflang]"), function (link) {
    link.addEventListener("click", function () {
      try { localStorage.setItem("lang", link.getAttribute("hreflang").split("-")[0]); } catch (e) {}
    });
  });

  // iOS only applies :active styles once a touch listener exists.
  doc.addEventListener("touchstart", function () {}, { passive: true });

  // Scroll reveals. Only elements below the fold wait, so nothing visible ever flashes or hides.
  var reveals = doc.querySelectorAll("[data-reveal]");
  if ("IntersectionObserver" in window && !reduce.matches && reveals.length) {
    var limit = window.innerHeight * 0.9;
    var waiting = [];
    each(reveals, function (el) {
      if (el.getBoundingClientRect().top > limit) { el.classList.add("rv-wait"); waiting.push(el); }
    });
    var io = new IntersectionObserver(function (entries) {
      var shown = entries.filter(function (e) { return e.isIntersecting; });
      shown.sort(function (a, b) {
        return (a.boundingClientRect.top - b.boundingClientRect.top) || (a.boundingClientRect.left - b.boundingClientRect.left);
      });
      var rowTop = null, step = 0;
      shown.forEach(function (e) {
        var el = e.target, top = Math.round(e.boundingClientRect.top);
        if (rowTop === null || Math.abs(top - rowTop) > 8) { rowTop = top; step = 0; } else { step = Math.min(step + 1, 4); }
        if (!el.style.getPropertyValue("--d")) { el.style.setProperty("--d", step * 60 + "ms"); }
        el.classList.remove("rv-wait");
        el.classList.add("rv-in");
        io.unobserve(el);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    waiting.forEach(function (el) { io.observe(el); });
  }

  // Figures count up once when they first come into view (skipped for reduced motion).
  var counters = doc.querySelectorAll("[data-count]");
  if ("IntersectionObserver" in window && !reduce.matches && counters.length) {
    // Quadratic ease-out over 2.4 s: each digit is readable on the way up, and it slows onto the figure.
    var ease = function (t) { return 1 - (1 - t) * (1 - t); };
    var order = 0;
    var prepare = function (el) {
      var text = el.textContent;
      var m = text.match(/^(\D*?)(\d+(?:\.\d+)?)(.*)$/);
      if (!m || parseFloat(m[2]) < 5) { return false; }
      el._count = { text: text, pre: m[1], target: parseFloat(m[2]), post: m[3], decimals: (m[2].split(".")[1] || "").length };
      el.style.minWidth = el.getBoundingClientRect().width + "px";
      el.textContent = m[1] + (0).toFixed(el._count.decimals) + m[3];
      return true;
    };
    var run = function (el) {
      var c = el._count, start = null, duration = 2400;
      var frame = function (now) {
        if (start === null) { start = now; }
        var t = Math.min(1, (now - start) / duration);
        el.textContent = c.pre + (c.target * ease(t)).toFixed(c.decimals) + c.post;
        if (t < 1) { window.requestAnimationFrame(frame); } else { el.textContent = c.text; el.style.minWidth = ""; }
      };
      window.requestAnimationFrame(frame);
    };
    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          co.unobserve(e.target);
          var delay = 350 + Math.min(order, 3) * 180;
          order += 1;
          window.setTimeout(function () { run(e.target); }, delay);
        }
      });
    }, { rootMargin: "0px 0px -12% 0px" });
    each(counters, function (el) { if (prepare(el)) { co.observe(el); } });
  }

  // Header: solid after a few pixels, hides on scroll down, returns on any scroll up.
  var header = doc.querySelector("[data-header]");
  var player = doc.querySelector("[data-player]");
  if (header) {
    var lastY = window.scrollY, ticking = false;
    var update = function () {
      var y = window.scrollY, h = header.offsetHeight;
      header.classList.toggle("is-solid", y > 8);
      var keep = reduce.matches || header.contains(doc.activeElement) || (player && player.open);
      if (!keep && y > h * 2 && y > lastY + 4) { header.classList.add("is-hidden"); }
      else if (y < lastY - 6 || y <= h * 2 || keep) { header.classList.remove("is-hidden"); }
      lastY = y;
      ticking = false;
    };
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
    }, { passive: true });
    header.addEventListener("focusin", function () { header.classList.remove("is-hidden"); });
    update();
  }

  // Work filters. The pill slides to the chosen chip; tiles dip out, then rise in one after another.
  // "All" hides featured pieces (shown above the grid); filtered views include them.
  var grid = doc.querySelector("[data-grid]");
  var chipBox = doc.querySelector("[data-filters]");
  var chips = doc.querySelectorAll("[data-filter]");
  var status = doc.querySelector("[data-filter-status]");
  var ind = doc.querySelector("[data-chip-ind]");
  if (grid && chips.length) {
    var current = "all", swapTimer;
    var place = function (instant) {
      if (!ind) { return; }
      var on = chipBox.querySelector('[aria-pressed="true"]');
      if (!on) { return; }
      if (instant) { chipBox.classList.add("is-placing"); }
      ind.style.width = on.offsetWidth + "px";
      ind.style.height = on.offsetHeight + "px";
      ind.style.transform = "translate(" + on.offsetLeft + "px," + on.offsetTop + "px)";
      if (instant) { ind.offsetWidth; chipBox.classList.remove("is-placing"); }
    };
    var apply = function (key) {
      var count = 0;
      each(grid.querySelectorAll(".tile"), function (tile) {
        var dup = tile.hasAttribute("data-dup");
        var show = key === "all" ? !dup : tile.getAttribute("data-category") === key;
        tile.hidden = !show;
        if (show) { count += 1; }
      });
      if (status) { status.textContent = String(count); }
    };
    var choose = function (key) {
      if (key === current) { return; }
      current = key;
      each(chips, function (chip) { chip.setAttribute("aria-pressed", String(chip.getAttribute("data-filter") === key)); });
      place(false);
      if (reduce.matches) { apply(key); return; }
      window.clearTimeout(swapTimer);
      grid.classList.add("is-leaving");
      swapTimer = window.setTimeout(function () {
        apply(key);
        grid.classList.remove("is-leaving");
        var shown = grid.querySelectorAll(".tile:not([hidden])");
        each(shown, function (tile, i) {
          tile.classList.remove("swap-in", "rv-in", "rv-wait");
          tile.style.setProperty("--d", Math.min(i, 8) * 45 + "ms");
          void tile.offsetWidth;
          tile.classList.add("swap-in");
        });
      }, 150);
    };
    if (ind) { chipBox.classList.add("has-ind"); place(true); window.addEventListener("resize", function () { place(true); }); }
    if (doc.fonts && doc.fonts.ready) { doc.fonts.ready.then(function () { place(true); }); }
    each(chips, function (chip) {
      chip.addEventListener("click", function () { choose(chip.getAttribute("data-filter")); });
    });
  }

  // Player. A tile is a real link to the video; with JavaScript it plays here instead.
  if (player && typeof player.showModal === "function") {
    var frame = player.querySelector("[data-player-frame]");
    var blocked = player.querySelector("[data-player-blocked]");
    var blockedTitle = player.querySelector("[data-blocked-title]");
    // YouTube and Vimeo are blocked in some regions (mainland China among them). A tiny image probe
    // tells us whether the platform is reachable; if not, the player shows a note and Simon's email.
    var probeUrls = { YouTube: "https://www.youtube.com/favicon.ico", Vimeo: "https://vimeo.com/favicon.ico" };
    var probes = {};
    var reachable = function (provider) {
      if (!probeUrls[provider]) { return Promise.resolve(true); }
      if (!probes[provider]) {
        probes[provider] = new Promise(function (resolve) {
          var img = new Image(), settled = false;
          var finish = function (ok) { if (!settled) { settled = true; window.clearTimeout(timer); resolve(ok); } };
          var timer = window.setTimeout(function () { finish(false); }, 4000);
          img.onload = function () { finish(true); };
          img.onerror = function () { finish(false); };
          img.src = probeUrls[provider] + "?t=" + Date.now();
        });
      }
      return probes[provider];
    };
    var lastTile = null;
    var warmed = {};
    var warm = function (tile) {
      var src = tile.getAttribute("data-embed");
      if (!src) { return; }
      reachable(tile.getAttribute("data-provider"));
      var origin;
      try { origin = new URL(src).origin; } catch (e) { return; }
      if (warmed[origin]) { return; }
      warmed[origin] = true;
      var link = doc.createElement("link");
      link.rel = "preconnect";
      link.href = origin;
      doc.head.appendChild(link);
    };
    var open = function (tile) {
      var src = tile.getAttribute("data-embed");
      if (!src) { return false; }
      frame.textContent = "";
      var iframe = doc.createElement("iframe");
      iframe.src = src;
      iframe.title = (tile.getAttribute("data-client") || "") + ": " + (tile.getAttribute("data-credit") || "");
      iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      frame.appendChild(iframe);
      blocked.hidden = true;
      var provider = tile.getAttribute("data-provider");
      reachable(provider).then(function (ok) {
        if (ok || !player.open || lastTile !== tile) { return; }
        frame.textContent = "";
        blockedTitle.textContent = (blockedTitle.getAttribute("data-template") || "").replace("%s", provider);
        blocked.hidden = false;
      });
      player.querySelector("[data-player-meta]").textContent = tile.getAttribute("data-kind") || "";
      player.querySelector("[data-player-client]").textContent = tile.getAttribute("data-client") || "";
      player.querySelector("[data-player-title]").textContent = tile.getAttribute("data-credit") || "";
      player.querySelector("[data-player-source]").href = tile.href;
      lastTile = tile;
      player.showModal();
      return true;
    };
    player.addEventListener("close", function () {
      frame.textContent = "";
      if (lastTile) { lastTile.focus({ preventScroll: true }); }
    });
    player.addEventListener("click", function (event) {
      if (event.target === player) { player.close(); }
    });
    doc.addEventListener("pointerover", function (event) {
      var tile = event.target.closest && event.target.closest(".tile[data-embed]");
      if (tile) { warm(tile); }
    }, { passive: true });
    doc.addEventListener("click", function (event) {
      if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) { return; }
      var target = event.target.closest ? event.target : null;
      if (!target) { return; }
      var tile = target.closest(".tile[data-embed]");
      var trigger = target.closest("[data-play-for]");
      if (trigger) { tile = doc.getElementById(trigger.getAttribute("data-play-for")); }
      if (tile && open(tile)) { event.preventDefault(); }
    });
  }

  // Copy the email address. "Copied" appears only after the clipboard accepts it.
  if (navigator.clipboard && window.isSecureContext) {
    each(doc.querySelectorAll("[data-copy]"), function (button) {
      var label = button.querySelector("[data-copy-label]");
      var original = label.textContent;
      var timer;
      button.hidden = false;
      button.addEventListener("click", function () {
        navigator.clipboard.writeText(button.getAttribute("data-copy")).then(function () {
          button.classList.add("is-copied");
          label.textContent = button.getAttribute("data-copied");
          window.clearTimeout(timer);
          timer = window.setTimeout(function () {
            button.classList.remove("is-copied");
            label.textContent = original;
          }, 2000);
        }, function () {});
      });
    });
  }
})();
