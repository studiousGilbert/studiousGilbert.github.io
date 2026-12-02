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

  // Call-to-action buttons roll their label on hover: the visible label and a copy below it, which is
  // hidden from screen readers, sit in a one-line window (see .btn-roll in site.css).
  each(doc.querySelectorAll(".btn-accent, .btn-dark"), function (btn) {
    if (btn.children.length || !btn.textContent.trim()) { return; }
    var label = btn.textContent.trim();
    var roll = doc.createElement("span");
    var first = doc.createElement("span");
    var second = doc.createElement("span");
    roll.className = "btn-roll";
    first.textContent = label;
    second.textContent = label;
    second.setAttribute("aria-hidden", "true");
    roll.appendChild(first);
    roll.appendChild(second);
    btn.textContent = "";
    btn.appendChild(roll);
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
    // Each figure's place within its own row (the facts, or the score card) sets its stagger.
    var place = function (el) {
      var group = el.closest("dl, .facts") || el.parentNode;
      return Array.prototype.indexOf.call(group.querySelectorAll("[data-count]"), el);
    };
    // Only the digits change, like an odometer: they sit in a box held at the final figure's width and
    // stay joined to their unit ("359억"), so the line wraps in the same place on every frame.
    var prepare = function (el) {
      var m = el.textContent.match(/^(\D*?)(\d+(?:\.\d+)?)(.*)$/);
      if (!m || parseFloat(m[2]) < 5) { return false; }
      var unit = m[3].match(/^\S*/)[0];
      var keep = doc.createElement("span");
      var num = doc.createElement("span");
      keep.style.whiteSpace = "nowrap";
      num.className = "count-num";
      keep.appendChild(num);
      keep.appendChild(doc.createTextNode(unit));
      el.textContent = m[1];
      el.appendChild(keep);
      el.appendChild(doc.createTextNode(m[3].slice(unit.length)));
      el._count = { num: num, final: m[2], target: parseFloat(m[2]), decimals: (m[2].split(".")[1] || "").length };
      num.textContent = m[2];
      num.style.minWidth = num.getBoundingClientRect().width + "px";
      num.textContent = (0).toFixed(el._count.decimals);
      return true;
    };
    var run = function (el) {
      var c = el._count, start = null, duration = 2400;
      // Measure the final digits now, once the display font has loaded, then count up inside that width.
      c.num.textContent = c.final;
      c.num.style.minWidth = c.num.getBoundingClientRect().width + "px";
      c.num.textContent = (0).toFixed(c.decimals);
      var frame = function (now) {
        if (start === null) { start = now; }
        var t = Math.min(1, (now - start) / duration);
        c.num.textContent = t < 1 ? (c.target * ease(t)).toFixed(c.decimals) : c.final;
        if (t < 1) { window.requestAnimationFrame(frame); }
      };
      window.requestAnimationFrame(frame);
    };
    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          co.unobserve(e.target);
          var delay = 120 + Math.min(place(e.target), 3) * 160;
          window.setTimeout(function () { run(e.target); }, delay);
        }
      });
    }, { rootMargin: "0px 0px -4% 0px" });
    each(counters, function (el) { if (prepare(el)) { co.observe(el); } });
  }

  // Each tile's shade and blur reach just above its credit, so faces higher in the frame stay clear.
  // The credit wraps differently per tile and per screen, so its height is measured, and measured again
  // whenever the tile or the text changes size (a resize, or the web font arriving).
  var fitShade = function (tile) {
    var info = tile && tile.querySelector(".tile-info");
    if (!info || !tile.clientHeight) { return; }
    tile.style.setProperty("--text-h", Math.round(tile.clientHeight - info.offsetTop) + "px");
  };
  var shadeTiles = doc.querySelectorAll(".tile");
  if ("ResizeObserver" in window) {
    var shadeObserver = new ResizeObserver(function (entries) {
      entries.forEach(function (entry) { fitShade(entry.target.closest(".tile")); });
    });
    each(shadeTiles, function (tile) {
      shadeObserver.observe(tile);
      var info = tile.querySelector(".tile-info");
      if (info) { shadeObserver.observe(info); }
    });
  } else {
    each(shadeTiles, fitShade);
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
  // YouTube plays without its own controls (they cover the first seconds of every embed), under
  // the site's own control bar, which stays out of sight until the mouse moves or the video pauses.
  if (player && typeof player.showModal === "function") {
    var stage = player.querySelector(".player-stage");
    var frame = player.querySelector("[data-player-frame]");
    var blocked = player.querySelector("[data-player-blocked]");
    var blockedTitle = player.querySelector("[data-blocked-title]");
    var bar = player.querySelector("[data-pui-bar]");
    var timeEl = player.querySelector("[data-pui-time]");
    var fill = player.querySelector("[data-pui-fill]");
    var track = player.querySelector('[data-pui="seek"]');
    var toggleBtn = bar.querySelector('[data-pui="toggle"]');
    var muteBtn = bar.querySelector('[data-pui="mute"]');
    var lastTile = null, openedWithKeys = false, yt = null, tapYt = null, tapHeard = false, idleTimer, revealTimer, warmTimer, warming = false;
    var WARM_MS = 2000;
    // A mouse-driven screen. The custom YouTube player, its overlay crop, and the 1080p frame are for these
    // only; on phones and tablets YouTube's own player is better (see open()).
    var mouseScreen = window.matchMedia("(hover: hover) and (pointer: fine)");
    var st = { playing: false, cur: 0, dur: 0, muted: false };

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

    var fmt = function (s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); };
    var render = function () {
      stage.classList.toggle("is-paused", !st.playing && frame.classList.contains("is-playing"));
      stage.classList.toggle("is-muted", st.muted);
      timeEl.textContent = fmt(st.cur) + " / " + fmt(st.dur);
      var pct = st.dur ? Math.min(100, st.cur / st.dur * 100) : 0;
      fill.style.width = pct + "%";
      track.setAttribute("aria-valuenow", String(Math.round(pct)));
      toggleBtn.setAttribute("aria-label", bar.getAttribute(st.playing ? "data-l-pause" : "data-l-play"));
      muteBtn.setAttribute("aria-label", bar.getAttribute(st.muted ? "data-l-unmute" : "data-l-mute"));
    };
    var cmd = function (func, args) {
      if (yt && yt.contentWindow) { yt.contentWindow.postMessage(JSON.stringify({ event: "command", func: func, args: args || [] }), "*"); }
    };
    var wake = function () {
      if (!yt) { return; }
      stage.classList.add("ui-on");
      stage.classList.remove("ui-idle");
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(function () {
        if (st.playing && !bar.contains(doc.activeElement)) { stage.classList.remove("ui-on"); stage.classList.add("ui-idle"); }
      }, 2200);
    };
    var togglePlay = function () { if (st.playing) { cmd("pauseVideo"); st.playing = false; } else { cmd("playVideo"); st.playing = true; } render(); wake(); };
    var seekBy = function (d) { st.cur = Math.max(0, Math.min(st.dur || 0, st.cur + d)); cmd("seekTo", [st.cur, true]); render(); wake(); };

    // YouTube draws a pause icon over the first seconds after playback starts or seeks. The video
    // plays muted at quarter speed behind the still until that icon has gone, then returns to normal
    // speed with sound, under a second in. Seeking back to 0:00 would bring the icon back.
    var finishWarm = function () {
      window.clearTimeout(warmTimer);
      window.clearTimeout(revealTimer);
      if (warming) {
        warming = false;
        cmd("setPlaybackRate", [1]);
        cmd("unMute");
        cmd("playVideo");
        st.muted = false; st.playing = true;
      }
      window.setTimeout(function () { frame.classList.add("is-playing"); render(); }, 150);
    };
    var open = function (tile) {
      var src = tile.getAttribute("data-embed");
      if (!src) { return false; }
      var provider = tile.getAttribute("data-provider");
      // On touch screens YouTube plays in its own player: phones only start sound from a tap inside the
      // video, so a muted warm-up that unmutes remotely ends paused, and the overlay crop reads as zoomed in.
      var custom = provider === "YouTube" && mouseScreen.matches;
      frame.textContent = "";
      frame.classList.remove("is-playing");
      stage.classList.remove("is-paused", "is-muted", "ui-on", "ui-idle");
      stage.classList.toggle("is-custom", custom);
      // Touch screens: YouTube's own player sits under our still and a play button. Taps pass through to
      // YouTube (phones only start sound from a tap inside the video), and the still lifts once it plays,
      // so YouTube's title bar and large controls are not seen before playback.
      var tap = provider === "YouTube" && !custom;
      stage.classList.toggle("is-tap", tap);
      stage.classList.toggle("is-hires", custom && window.devicePixelRatio >= 1.5);
      var vertical = tile.hasAttribute("data-vertical");
      stage.classList.toggle("is-vertical", vertical);
      stage.parentNode.classList.toggle("is-vertical", vertical);
      bar.hidden = !custom;
      st = { playing: true, cur: 0, dur: 0, muted: false };
      warming = custom;
      window.clearTimeout(warmTimer);
      warmTimer = null;
      var still = tile.querySelector(".tile-media img");
      var poster = doc.createElement("div");
      poster.className = "player-poster";
      if (still) {
        var pimg = doc.createElement("img");
        // Bilibili's image host refuses requests that carry another site's referrer.
        if (still.referrerPolicy) { pimg.referrerPolicy = still.referrerPolicy; }
        pimg.src = still.currentSrc || still.src;
        pimg.alt = "";
        poster.appendChild(pimg);
      }
      var iframe = doc.createElement("iframe");
      if (custom) { src += "&origin=" + encodeURIComponent(location.origin); }
      else if (tap) {
        // YouTube's own controls, sound on, and full screen allowed.
        src = src.replace("controls=0", "controls=1").replace("&mute=1", "").replace("&disablekb=1", "").replace("&fs=0", "&fs=1");
        src += "&origin=" + encodeURIComponent(location.origin);
      }
      iframe.src = src;
      iframe.title = (tile.getAttribute("data-client") || "") + ": " + (tile.getAttribute("data-credit") || "");
      iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      if (custom) { iframe.tabIndex = -1; }
      frame.appendChild(iframe);
      frame.appendChild(poster);
      yt = custom ? iframe : null;
      tapYt = tap ? iframe : null;
      tapHeard = false;
      if (custom || tap) {
        iframe.addEventListener("load", function () {
          try { iframe.contentWindow.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*"); } catch (e) {}
        });
      }
      window.clearTimeout(revealTimer);
      revealTimer = window.setTimeout(function () {
        // In tap mode the still waits for playback, unless YouTube never answered at all.
        if (!tap || !tapHeard) { finishWarm(); }
      }, custom ? 9000 : tap ? 6000 : 5000);
      // Vimeo and Bilibili lift the still once they have loaded; the timer above is the fallback.
      if (!custom && !tap) {
        iframe.addEventListener("load", function () {
          if (lastTile === tile && player.open) { window.setTimeout(finishWarm, 250); }
        });
      }
      blocked.hidden = true;
      reachable(provider).then(function (ok) {
        if (ok || !player.open || lastTile !== tile) { return; }
        frame.textContent = "";
        bar.hidden = true;
        stage.classList.remove("is-custom", "is-paused");
        blockedTitle.textContent = (blockedTitle.getAttribute("data-template") || "").replace("%s", provider);
        blocked.hidden = false;
      });
      player.querySelector("[data-player-meta]").textContent = tile.getAttribute("data-kind") || "";
      player.querySelector("[data-player-client]").textContent = tile.getAttribute("data-client") || "";
      player.querySelector("[data-player-title]").textContent = tile.getAttribute("data-credit") || "";
      var srcLink = player.querySelector("[data-player-source]");
      var srcLabel = player.querySelector("[data-player-source-label]");
      srcLink.href = tile.href;
      srcLabel.textContent = (srcLabel.getAttribute("data-template") || "").replace("%s", provider || "");
      srcLink.title = srcLabel.textContent;
      lastTile = tile;
      render();
      player.showModal();
      // Focus the dialog, not the video: a focused YouTube frame shows its own controls, and a
      // focused Vimeo or Bilibili frame swallows Escape.
      player.focus({ preventScroll: true });
      return true;
    };

    window.addEventListener("message", function (event) {
      if (tapYt && event.source === tapYt.contentWindow) {
        tapHeard = true;
        var msg;
        try { msg = typeof event.data === "string" ? JSON.parse(event.data) : event.data; } catch (e) { return; }
        var playing = msg && (msg.event === "onStateChange" ? msg.info : (msg.info || {}).playerState) === 1;
        if (playing) { finishWarm(); }
        return;
      }
      if (!yt || event.source !== yt.contentWindow) { return; }
      var data;
      try { data = typeof event.data === "string" ? JSON.parse(event.data) : event.data; } catch (e) { return; }
      if (!data) { return; }
      var info = data.info || {};
      var state = data.event === "onStateChange" ? data.info : info.playerState;
      if (typeof info.duration === "number" && info.duration > 0) { st.dur = info.duration; }
      if (warming) {
        // The muted warm-up is running behind the still: start its clock once playback begins.
        if (state === 1 && !warmTimer) {
          cmd("setPlaybackRate", [0.25]);
          warmTimer = window.setTimeout(finishWarm, WARM_MS);
        }
        return;
      }
      if (typeof info.currentTime === "number") { st.cur = info.currentTime; }
      if (typeof info.muted === "boolean") { st.muted = info.muted; }
      if (state === 1) { st.playing = true; }
      else if (state === 2 || state === 0) { st.playing = false; stage.classList.add("ui-on"); }
      render();
    });

    stage.addEventListener("pointermove", wake);
    stage.addEventListener("click", function (event) {
      var b = event.target.closest && event.target.closest("[data-pui]");
      if (!b || !yt) { return; }
      var act = b.getAttribute("data-pui");
      if (act === "toggle") { togglePlay(); }
      else if (act === "mute") { cmd(st.muted ? "unMute" : "mute"); st.muted = !st.muted; render(); wake(); }
      else if (act === "full") {
        if (doc.fullscreenElement) { doc.exitFullscreen(); } else if (stage.requestFullscreen) { stage.requestFullscreen(); }
        wake();
      } else if (act === "seek") {
        var r = track.getBoundingClientRect();
        if (st.dur) { st.cur = Math.max(0, Math.min(1, (event.clientX - r.left) / r.width)) * st.dur; cmd("seekTo", [st.cur, true]); render(); wake(); }
      }
    });
    player.addEventListener("keydown", function (event) {
      if (!yt || event.altKey || event.ctrlKey || event.metaKey) { return; }
      var k = event.key, onButton = event.target.closest && event.target.closest("button, a");
      if ((k === " " && !onButton) || k === "k" || k === "K") { event.preventDefault(); togglePlay(); }
      else if (k === "m" || k === "M") { cmd(st.muted ? "unMute" : "mute"); st.muted = !st.muted; render(); wake(); }
      else if (k === "f" || k === "F") { if (doc.fullscreenElement) { doc.exitFullscreen(); } else if (stage.requestFullscreen) { stage.requestFullscreen(); } }
      else if (k === "ArrowRight") { event.preventDefault(); seekBy(5); }
      else if (k === "ArrowLeft") { event.preventDefault(); seekBy(-5); }
    });

    window.addEventListener("blur", function () {
      window.setTimeout(function () {
        if (tapYt && player.open && doc.activeElement === tapYt) { window.setTimeout(finishWarm, 500); }
      }, 0);
    });
    player.addEventListener("close", function () {
      window.clearTimeout(revealTimer);
      window.clearTimeout(idleTimer);
      window.clearTimeout(warmTimer); warmTimer = null; warming = false;
      if (doc.fullscreenElement) { doc.exitFullscreen(); }
      frame.classList.remove("is-playing");
      stage.classList.remove("is-custom", "is-tap", "is-paused", "is-muted", "ui-on", "ui-idle");
      frame.textContent = "";
      yt = null;
      tapYt = null;
      // Keyboard users get focus back on the tile they opened. A tap or click does not: on touch screens the
      // returned focus draws an outline around the tile, which looks like a glitch.
      if (lastTile && openedWithKeys) { lastTile.focus({ preventScroll: true }); }
      else if (doc.activeElement && doc.activeElement !== doc.body) { doc.activeElement.blur(); }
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
      if (!target || player.contains(target)) { return; }
      var tile = target.closest(".tile[data-embed]");
      var trigger = target.closest("[data-play-for]");
      if (trigger) { tile = doc.getElementById(trigger.getAttribute("data-play-for")); }
      // A click with no pointer position (event.detail 0) came from Enter or Space on a focused tile.
      openedWithKeys = event.detail === 0;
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
