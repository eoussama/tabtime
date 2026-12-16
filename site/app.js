// TabTime's site. Everything here runs in this tab and keeps nothing: no cookies, no storage, no requests.
(() => {
  "use strict";

  // Store pages, filled in once the listings are live.
  const STORES = { edge: null, chrome: null, firefox: null };
  const TRAILER = "https://www.youtube-nocookie.com/embed/N_UM1Z9FsPU?autoplay=1&rel=0";

  const MIN = 60;
  const HOUR = 3600;
  const DAY = 86400;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const now = () => performance.now() / 1000;

  // Durations, written the way the extension writes them.
  function fmt(seconds) {
    const sec = Math.max(0, Math.floor(seconds));

    if (sec < 60) {
      return `${sec}s`;
    }

    const m = Math.floor(sec / 60);

    if (m < 60) {
      return `${m}m`;
    }

    const h = Math.floor(m / 60);

    if (h < 24) {
      return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
    }

    const d = Math.floor(h / 24);

    return h % 24 && d < 7 ? `${d}d ${h % 24}h` : `${d}d`;
  }

  // A small, steady hash, so the sample data and the tiles look the same on every visit.
  function hash(i) {
    let h = Math.imul(i ^ 0x9E3779B9, 2654435761);

    h ^= h >>> 15;
    h = Math.imul(h, 2246822507);
    h ^= h >>> 13;

    return (h >>> 0) / 4294967296;
  }

  // ---------- This tab, and the sections as tabs ----------
  const tabs = new Map($$(".tab").map(t => [t.dataset.for, t]));
  const firstSeen = { intro: 0 };
  const inFront = {};
  const visit = [];
  const NAMES = { intro: "TabTime", ages: "Tab ages", activity: "Your days", limits: "Limits", privacy: "Privacy", install: "Install" };
  const colorOf = id => getComputedStyle(document.documentElement).getPropertyValue(`--c-${id}`).trim();
  let active = "intro";
  let since = now();
  let hidden = document.hidden;

  // Ends the current stretch of the visit's timeline.
  function close() {
    const t = now();

    if (!hidden) {
      const last = visit.at(-1);

      inFront[active] = (inFront[active] || 0) + (t - since);
      if (last && last.id === active) {
        last.d += t - since;
      }
      else {
        visit.push({ id: active, d: t - since });
      }
    }
    since = t;
  }

  function setActive(id) {
    if (id === active) {
      return;
    }
    close();
    active = id;
    firstSeen[id] ??= now();
    for (const [key, tab] of tabs) {
      tab.setAttribute("aria-current", String(key === id));
    }
    $("#hash").textContent = id === "intro" ? "" : `/#${id}`;
  }

  document.addEventListener("visibilitychange", () => {
    close();
    hidden = document.hidden;
  });

  // The section taking most of the screen is the one in front.
  const seen = new Map();
  const io = new IntersectionObserver((entries) => {
    let best = active;
    let most = -1;

    for (const e of entries) {
      seen.set(e.target.id, e.intersectionRatio * e.target.offsetHeight);
    }
    for (const [id, v] of seen) {
      if (v > most) {
        most = v;
        best = id;
      }
    }
    setActive(best);
  }, { threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] });

  $$("main section").forEach(s => io.observe(s));

  function tick() {
    const t = now();
    const age = fmt(t);
    const live = hidden ? 0 : t - since;
    const parts = visit.map(p => ({ ...p }));
    const last = parts.at(-1);
    const strip = $("#visit");

    $("#here").textContent = age;
    $("#badge").textContent = age;
    document.title = `${age} · TabTime: how long has that tab been open?`;
    for (const [id, tab] of tabs) {
      tab.querySelector(".age").textContent = id in firstSeen ? fmt(t - firstSeen[id]) : "new";
    }

    // The visit's timeline under the address bar.
    if (last && last.id === active) {
      last.d += live;
    }
    else {
      parts.push({ id: active, d: live });
    }
    while (strip.children.length < parts.length) {
      strip.appendChild(document.createElement("span"));
    }
    while (strip.children.length > parts.length) {
      strip.lastChild.remove();
    }
    parts.forEach((p, i) => {
      strip.children[i].style.flexGrow = p.d;
      strip.children[i].style.background = colorOf(p.id);
    });

    // The recap at the end: time in front, per part of the page.
    const totals = Object.keys(NAMES)
      .map(id => ({ id, d: (inFront[id] || 0) + (id === active ? live : 0) }))
      .filter(p => p.d >= 1)
      .sort((a, b) => b.d - a.d);
    const max = Math.max(1, ...totals.map(p => p.d));

    $("#recap").innerHTML = totals.map(p => `<li><i style="background:${colorOf(p.id)}"></i><span>${NAMES[p.id]}</span><span class="track"><span style="width:${(p.d / max) * 100}%;background:${colorOf(p.id)}"></span></span><output>${fmt(p.d)}</output></li>`).join("");
  }

  tick();
  setInterval(tick, 1000);

  // ---------- The popup demo ----------
  const ROWS = [
    { id: 1, t: "Tab (interface) – Wikipedia", u: "en.wikipedia.org/wiki/Tab_(interface)", l: "W", c: "#0891b2", age: 19 * DAY, last: 12 * DAY, visits: 0 },
    { id: 2, t: "[1706.03762] Attention Is All You Need", u: "arxiv.org/abs/1706.03762", l: "A", c: "#dc2626", age: 9 * DAY + 4 * HOUR, last: 8 * DAY, visits: 2 },
    { id: 3, t: "tabs.query() – Mozilla | MDN", u: "developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/tabs/query", l: "D", c: "#059669", age: 6 * DAY + 2 * HOUR, last: 3 * HOUR, visits: 4, page: "mdn" },
    { id: 4, t: "What are runes? • Svelte Docs", u: "svelte.dev/docs/svelte/what-are-runes", l: "S", c: "#ea580c", age: 3 * DAY + 5 * HOUR, last: 40 * MIN, visits: 14, kept: true },
    { id: 5, t: "tabs.query() – Mozilla | MDN", u: "developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/tabs/query", l: "D", c: "#059669", age: 2 * DAY + 3 * HOUR, last: 2 * DAY, visits: 1, page: "mdn" },
    { id: 6, t: "r/webdev", u: "reddit.com/r/webdev", l: "R", c: "#f97316", age: DAY + 7 * HOUR, last: 5 * HOUR, visits: 5 },
    { id: 7, t: "Hacker News", u: "news.ycombinator.com", l: "N", c: "#ea580c", age: 5 * HOUR + 40 * MIN, last: 25 * MIN, visits: 6 },
    { id: 8, t: "lofi hip hop radio – beats to relax/study to", u: "youtube.com/watch", l: "Y", c: "#16a34a", age: 48 * MIN, last: 9 * MIN, visits: 3, pinned: true },
    { id: 9, t: "How to detect when a tab is closed? - Stack Overflow", u: "stackoverflow.com/questions/2350318", l: "S", c: "#ca8a04", age: 26 * MIN, last: 14 * MIN, visits: 2 },
    { id: 10, t: "Figma Community", u: "figma.com/community", l: "F", c: "#7c3aed", age: 11 * MIN, last: 4 * MIN, visits: 1 },
    { id: 11, t: "TabTime: how long has that tab been open?", u: "tabtime.ouss.es", l: "T", c: "#16a34a", age: 0, last: 0, visits: 1, current: true },
  ];
  const SORTS = {
    recent: (a, b) => a.last - b.last,
    oldest: (a, b) => b.age - a.age,
    newest: (a, b) => a.age - b.age,
    visits: (a, b) => b.visits - a.visits,
  };
  const started = now();
  let open = ROWS.slice();
  let filter = "all";
  let sort = "recent";
  let armed = false;
  let undo = null;
  const FILTERS = {
    all: () => true,
    forgotten: r => r.last >= 7 * DAY,
    duplicates: r => r.page && open.filter(o => o.page === r.page).length > 1,
    kept: r => r.kept,
    pinned: r => r.pinned,
  };
  const ageOf = r => (r.current ? now() - started : r.age + (now() - started));

  // Which tabs the bulk button closes: never kept, pinned or current ones, and the oldest copy of a page stays.
  function bulkTargets() {
    if (filter === "forgotten") {
      return open.filter(r => FILTERS.forgotten(r) && !r.kept && !r.pinned && !r.current);
    }
    if (filter === "duplicates") {
      const oldest = {};

      for (const r of open) {
        if (r.page && (!oldest[r.page] || r.age > oldest[r.page].age)) {
          oldest[r.page] = r;
        }
      }

      return open.filter(r => r.page && FILTERS.duplicates(r) && oldest[r.page] !== r);
    }

    return [];
  }

  function rowHtml(r) {
    const a = ageOf(r);
    const tags = (r.current ? "<span class=\"tag cur\">Current</span>" : "") + (r.kept ? "<span class=\"tag\">Kept</span>" : "") + (r.pinned ? "<span class=\"tag\">Pinned</span>" : "");

    return `<li data-id="${r.id}"><span class="f" style="background:${r.c}">${r.l}</span><span class="t"><b>${r.t}</b><span>${r.u}${tags}</span></span><span class="age${a >= 7 * DAY ? " old" : ""}" data-age="${r.id}">${fmt(a)}</span></li>`;
  }

  function bulkLabel(n) {
    if (armed) {
      return "Click again to close";
    }

    return filter === "duplicates" ? `Close ${n} extra ${n === 1 ? "copy" : "copies"}` : `Close ${n} ${n === 1 ? "tab" : "tabs"}`;
  }

  function renderDemo() {
    const list = open.filter(FILTERS[filter]).sort(SORTS[sort]);
    const targets = bulkTargets();

    for (const b of $$(".filters button")) {
      const key = b.dataset.filter;
      const n = open.filter(FILTERS[key]).length;

      b.querySelector("small").textContent = n;
      b.hidden = key !== "all" && n === 0;
      b.setAttribute("aria-pressed", String(key === filter));
    }
    $("#rows").innerHTML = list.length ? list.map(rowHtml).join("") : "<li class=\"muted\">Nothing here right now.</li>";
    $("#bulk").classList.toggle("on", targets.length > 0);
    if (targets.length) {
      $("#bulk-text").textContent = filter === "duplicates" ? "The oldest copy of each page stays open." : "Kept, pinned and current tabs stay open.";
      $("#bulk-do").textContent = bulkLabel(targets.length);
    }
  }

  // Ages tick without redrawing the list.
  setInterval(() => {
    for (const el of $$("[data-age]")) {
      const r = open.find(o => o.id === +el.dataset.age);

      if (r) {
        el.textContent = fmt(ageOf(r));
      }
    }
  }, 1000);

  $(".filters").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-filter]");

    if (!b) {
      return;
    }
    filter = b.dataset.filter;
    armed = false;
    renderDemo();
  });
  $("#sort").addEventListener("change", (e) => {
    sort = e.target.value;
    renderDemo();
  });
  $("#bulk-do").addEventListener("click", () => {
    if (!armed) {
      armed = true;
      renderDemo();

      return;
    }

    const targets = bulkTargets();

    for (const r of targets) {
      $(`#rows li[data-id="${r.id}"]`)?.classList.add("gone");
    }
    setTimeout(() => {
      undo = targets;
      open = open.filter(r => !targets.includes(r));
      armed = false;
      if (!open.some(FILTERS[filter])) {
        filter = "all";
      }
      $("#toast-text").textContent = `Closed ${targets.length} ${targets.length === 1 ? "tab" : "tabs"}`;
      $("#toast").hidden = false;
      renderDemo();
    }, reduced ? 0 : 280);
  });
  $("#undo").addEventListener("click", () => {
    if (undo) {
      open = open.concat(undo);
    }
    undo = null;
    $("#toast").hidden = true;
    renderDemo();
  });
  renderDemo();

  // ---------- A sample day and a sample year ----------
  const SITES = [["github.com", "#a3e635"], ["youtube.com", "#ef4444"], ["developer.mozilla.org", "#22d3ee"], ["svelte.dev", "#f97316"], ["Other sites", "#64748b"]];
  // Each stretch of the day: its width, and the site in front, if any.
  const DAY_PARTS = [[7, 0], [2, null], [10, 2], [3, 0], [2, null], [9, 1], [4, null], [12, 0], [6, 3], [4, 4], [9, 2], [6, null], [11, 0], [5, 1], [10, null]];
  const LEVELS = ["#161d2c", "#14532d", "#15803d", "#22c55e", "#86efac"];
  const today = new Date();
  const cells = [];

  $("#day").innerHTML = DAY_PARTS.map(([w, s]) => `<span style="flex-grow:${w};background:${s === null ? "transparent" : SITES[s][1]}"></span>`).join("");
  $("#legend").innerHTML = SITES.map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join("");

  // 53 weeks, ending today, starting on a Sunday.
  today.setHours(12, 0, 0, 0);
  const days = 52 * 7 + today.getDay() + 1;

  for (let i = 0; i < days; i++) {
    const date = new Date(today);

    date.setDate(today.getDate() - (days - 1 - i));

    const weekend = date.getDay() === 0 || date.getDay() === 6;
    const v = hash(i + 11) * (weekend ? 0.6 : 1);
    const minutes = v < 0.16 ? 0 : Math.round(20 + v * 300);

    cells.push({ date, minutes, level: minutes === 0 ? 0 : Math.min(4, 1 + Math.floor(v * 4)) });
  }
  $("#year").innerHTML = cells.map((c, i) => `<i data-i="${i}"></i>`).join("");
  // On narrow screens the year scrolls; start at today.
  $("#year-wrap").scrollLeft = $("#year-wrap").scrollWidth;

  const dateText = d => d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  $("#year").addEventListener("pointerover", (e) => {
    const c = cells[e.target.dataset?.i];

    if (c) {
      $("#year-info").textContent = `${dateText(c.date)}: ${c.minutes ? `${fmt(c.minutes * 60)} on sites` : "no time on sites"}`;
    }
  });

  // The year fills in, week by week, the first time it comes into view.
  function fillYear() {
    $$("#year i").forEach((el, i) => {
      const paint = () => {
        el.style.background = LEVELS[cells[i].level];
      };

      if (reduced) {
        paint();
      }
      else {
        setTimeout(paint, Math.floor(i / 7) * 18 + (i % 7) * 4);
      }
    });
  }

  new IntersectionObserver((entries, obs) => {
    if (entries.some(e => e.isIntersecting)) {
      fillYear();
      obs.disconnect();
    }
  }, { threshold: 0.3 }).observe($("#year"));

  // ---------- The daily limit demo ----------
  let limit = 30;
  let spent = 0;
  let playing = false;
  let timer = null;
  const meterMax = () => Math.max(45, limit * 1.5);

  function drawLimit() {
    const reached = spent >= limit;
    const label = fmt(limit * 60);

    $("#fill").style.width = `${(Math.min(spent, meterMax()) / meterMax()) * 100}%`;
    $("#fill").style.background = reached ? "#f59e0b" : "#ef4444";
    $("#mark").style.left = `${(limit / meterMax()) * 100}%`;
    $("#spent").textContent = fmt(spent * 60);
    $("#notify-text").textContent = `You spent ${label} there today, and your limit is ${label}.`;
    $("#notify").classList.toggle("on", reached);
  }

  function run() {
    clearInterval(timer);
    spent = reduced ? limit : Math.max(0, limit - 8);
    drawLimit();
    if (reduced) {
      return;
    }
    timer = setInterval(() => {
      if (!playing) {
        return;
      }
      spent = Math.min(limit, spent + 0.5);
      drawLimit();
      if (spent >= limit) {
        clearInterval(timer);
        setTimeout(() => playing && run(), 4500);
      }
    }, 220);
  }

  $(".limit-pick").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-limit]");

    if (!b) {
      return;
    }
    limit = +b.dataset.limit;
    $$(".limit-pick button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    run();
  });
  new IntersectionObserver((entries) => {
    const was = playing;

    playing = entries.some(e => e.isIntersecting);
    if (playing && !was) {
      run();
    }
  }, { threshold: 0.4 }).observe($("#limit-demo"));
  drawLimit();

  // ---------- Requests to other websites, counted honestly ----------
  const foreign = new Set();

  function note(entry) {
    try {
      if (new URL(entry.name).origin !== location.origin) {
        foreign.add(entry.name);
      }
    }
    catch {
      // Not a URL.
    }
  }

  function showCount() {
    $("#requests").textContent = foreign.size;
  }

  performance.getEntriesByType("resource").forEach(note);
  try {
    new PerformanceObserver((list) => {
      list.getEntries().forEach(note);
      showCount();
    }).observe({ type: "resource", buffered: true });
  }
  catch {
    // Older browsers: the first count stands.
  }
  showCount();

  // ---------- The trailer, from YouTube only on request ----------
  function play() {
    const box = $("#trailer");
    const frame = document.createElement("iframe");

    if (box.querySelector("iframe")) {
      return;
    }
    frame.src = TRAILER;
    frame.title = "TabTime trailer";
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    box.replaceChildren(frame);
    // YouTube's own requests happen inside its frame, so count the frame itself.
    foreign.add(TRAILER);
    showCount();
  }

  $("#trailer button").addEventListener("click", play);
  $("#watch").addEventListener("click", (e) => {
    e.preventDefault();
    $("#trailer").scrollIntoView({ block: "center" });
    play();
  });

  // ---------- Store links, once there are some ----------
  for (const card of $$("[data-store]")) {
    const url = STORES[card.dataset.store];

    if (url) {
      const a = document.createElement("a");

      a.className = card.className;
      a.href = url;
      a.dataset.store = card.dataset.store;
      a.innerHTML = card.innerHTML;
      a.querySelector("span").textContent = "Add it for free";
      card.replaceWith(a);
    }
  }

  // ---------- The field of tiles behind everything ----------
  const canvas = $("#field");
  const ctx = canvas.getContext("2d");
  let width = 0;
  let height = 0;
  let dpr = 1;
  let queued = false;

  function draw() {
    queued = false;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#4ade80";
    // Two layers that move slower than the page, each tile keyed to its place in the field, so nothing jumps.
    for (const [depth, pitch, alpha, seed] of [[0.25, 52, 0.07, 1], [0.5, 88, 0.09, 2]]) {
      const off = (scrollY * depth) % pitch;
      const row0 = Math.floor((scrollY * depth) / pitch);

      for (let i = 0; i * pitch < width + pitch; i++) {
        for (let j = -1; j * pitch < height + pitch; j++) {
          const v = hash((row0 + j) * 7919 + i * 104729 + seed * 15485863);

          if (v >= 0.86) {
            ctx.globalAlpha = alpha * ((v - 0.86) / 0.14) * 1.8;
            ctx.beginPath();
            ctx.roundRect(i * pitch + pitch * 0.12, j * pitch - off + pitch * 0.12, pitch * 0.76, pitch * 0.76, pitch * 0.18);
            ctx.fill();
          }
        }
      }
    }
  }

  function size() {
    dpr = Math.min(2, devicePixelRatio || 1);
    width = innerWidth;
    height = innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    draw();
  }

  addEventListener("resize", size);
  if (!reduced) {
    addEventListener("scroll", () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(draw);
      }
    }, { passive: true });
  }
  size();
})();
