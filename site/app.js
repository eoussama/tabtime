// TabTime's site. Everything here runs in this tab and keeps nothing: no cookies, no storage, and no request to another website unless the trailer is played.
(() => {
  "use strict";

  const TRAILER = "https://www.youtube-nocookie.com/embed/N_UM1Z9FsPU?autoplay=1&rel=0";

  const MIN = 60;
  const HOUR = 3600;
  const DAY = 86400;
  const WEEK = 7 * DAY;
  const YEAR = 365 * DAY;

  const $ = sel => document.querySelector(sel);
  const $$ = sel => [...document.querySelectorAll(sel)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const now = () => performance.now() / 1000;
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  // Writes text only when it changed, so the one-second tick touches the page as little as it can.
  const setText = (el, text) => {
    if (el.textContent !== text) {
      el.textContent = text;
    }
  };

  // Durations and age colors, the way the extension writes them (src/lib/helpers/duration.helper.ts).
  function fmt(seconds) {
    const sec = Math.max(0, Math.floor(seconds));
    const join = (major, minor, unit) => (minor > 0 ? `${major} ${minor}${unit}` : major);

    if (sec < MIN) {
      return `${sec}s`;
    }
    if (sec < HOUR) {
      return `${Math.floor(sec / MIN)}m`;
    }
    if (sec < DAY) {
      return join(`${Math.floor(sec / HOUR)}h`, Math.floor((sec % HOUR) / MIN), "m");
    }

    const days = Math.floor(sec / DAY);

    if (days < 10) {
      return join(`${days}d`, Math.floor((sec % DAY) / HOUR), "h");
    }
    if (sec < YEAR) {
      return `${days}d`;
    }

    return join(`${Math.floor(sec / YEAR)}y`, Math.floor((sec % YEAR) / DAY), "d");
  }

  function ageLevel(sec) {
    if (sec < HOUR) {
      return "fresh";
    }
    if (sec < DAY) {
      return "hours";
    }

    return sec < WEEK ? "days" : "weeks";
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
  // Sections reached so far; their tabs open, like a new tab, the first time.
  const opened = new Set(["intro"]);
  // The visit's timeline: stretches of time, each with the section in front.
  const visit = [];
  let active = "intro";
  let since = now();
  let hidden = document.hidden;

  // Ends the current stretch of the visit's timeline.
  function close() {
    const t = now();
    const last = visit.at(-1);

    if (!hidden) {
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
    if (!opened.has(id)) {
      opened.add(id);
      tabs.get(id).classList.add("opened");
    }
    for (const [key, tab] of tabs) {
      tab.setAttribute("aria-current", String(key === id));
    }
    $("#hash").textContent = id === "intro" ? "" : `/#${id}`;
    // The tab shows its count right away, not at the next second.
    tick();
  }

  document.addEventListener("visibilitychange", () => {
    close();
    hidden = document.hidden;
  });

  // The section crossing the middle of the screen is the one in front, however tall it is.
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        setActive(e.target.id);
      }
    }
  }, { rootMargin: "-50% 0px -50% 0px" });

  $$("main section").forEach(s => io.observe(s));

  // The recap rows, one per section, made once and updated in place.
  const recap = new Map([...tabs.keys()].map((id) => {
    const li = document.createElement("li");

    li.style.setProperty("--c", `var(--c-${id})`);
    li.hidden = true;
    li.innerHTML = `<i></i><span>${tabs.get(id).querySelector(".name").textContent}</span><span class="track"><span></span></span><output></output>`;
    $("#recap").append(li);

    return [id, li];
  }));

  tabs.get("intro").classList.add("opened");

  function drawVisit(live) {
    const strip = $("#visit");
    const parts = visit.map(p => ({ ...p }));
    const last = parts.at(-1);

    if (last && last.id === active) {
      last.d += live;
    }
    else {
      parts.push({ id: active, d: live });
    }

    // The timeline under the address bar, one span per stretch.
    while (strip.children.length < parts.length) {
      const span = document.createElement("span");

      span.style.background = `var(--c-${parts[strip.children.length].id})`;
      strip.append(span);
    }
    parts.forEach((p, i) => {
      strip.children[i].style.flexGrow = p.d;
    });

    // The recap: time in front per section, from the same timeline.
    const totals = new Map();

    for (const p of parts) {
      totals.set(p.id, (totals.get(p.id) || 0) + p.d);
    }

    const max = Math.max(1, ...totals.values());
    const order = [...totals].sort((a, b) => b[1] - a[1]);
    const list = $("#recap");

    for (const [id, d] of order) {
      const li = recap.get(id);

      li.hidden = d < 1;
      li.querySelector(".track span").style.width = `${(d / max) * 100}%`;
      setText(li.querySelector("output"), fmt(d));
    }
    // Rows move only when the order changes.
    if (order.some(([id], i) => list.children[i] !== recap.get(id))) {
      list.prepend(...order.map(([id]) => recap.get(id)));
    }

    return totals;
  }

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
  const copies = r => r.page && open.filter(o => o.page === r.page).length > 1;
  const FILTERS = {
    all: () => true,
    forgotten: r => r.last >= WEEK,
    duplicates: copies,
    kept: r => r.kept,
    pinned: r => r.pinned,
  };

  // Like the extension: of each page's copies, a kept one stays, else the current one, else the oldest.
  function keeperOf(page) {
    const group = open.filter(r => r.page === page);

    return group.find(r => r.kept) ?? group.find(r => r.current) ?? group.reduce((a, b) => (b.age > a.age ? b : a));
  }
  const closable = r => !r.kept && !r.pinned && !r.current;
  // The filters with a button that closes their tabs: which ones, what it says, and the note beside it.
  const BULK = {
    forgotten: {
      targets: () => open.filter(r => FILTERS.forgotten(r) && closable(r)),
      label: n => `Close ${count(n, "tab", "tabs")}`,
      note: "Kept, pinned and current tabs stay open.",
    },
    duplicates: {
      targets: () => open.filter(r => copies(r) && closable(r) && keeperOf(r.page) !== r),
      label: n => `Close ${count(n, "extra copy", "extra copies")}`,
      note: "The oldest copy of each page stays open.",
    },
  };
  const ageOf = r => r.age + now() - started;

  function rowHtml(r, i) {
    const a = ageOf(r);
    const tags = (r.current ? "<span class=\"tag cur\">Current</span>" : "") + (r.kept ? "<span class=\"tag\">Kept</span>" : "") + (r.pinned ? "<span class=\"tag\">Pinned</span>" : "");

    return `<li data-id="${r.id}" style="--i:${i}"><span class="f" style="background:${r.c}">${r.l}</span><span class="t"><b>${r.t}</b><span>${r.u}${tags}</span></span><span class="age ${ageLevel(a)}">${fmt(a)}</span></li>`;
  }

  function renderDemo() {
    const list = open.filter(FILTERS[filter]).sort(SORTS[sort]);
    const bulk = BULK[filter];
    const targets = bulk ? bulk.targets() : [];

    for (const b of $$(".filters button")) {
      const key = b.dataset.filter;
      const n = open.filter(FILTERS[key]).length;

      b.querySelector("small").textContent = n;
      b.hidden = key !== "all" && n === 0;
      b.setAttribute("aria-pressed", String(key === filter));
    }
    $("#rows").innerHTML = list.length ? list.map((r, i) => rowHtml(r, i)).join("") : "<li class=\"muted\">Nothing here right now.</li>";
    $("#bulk").classList.toggle("on", targets.length > 0);
    if (targets.length) {
      $("#bulk-text").textContent = bulk.note;
      $("#bulk-do").textContent = armed ? "Click again to close" : bulk.label(targets.length);
    }
  }

  // Changes the demo with motion: the popup eases to its new height, the rows that stay glide
  // to their new place, and the new ones slide in.
  function animateDemo(update) {
    const box = $(".popup");
    const before = box.getBoundingClientRect().height;
    const tops = new Map($$("#rows li[data-id]").map(li => [li.dataset.id, li.getBoundingClientRect().top]));
    const ease = { duration: 380, easing: "cubic-bezier(.2, .8, .2, 1)" };

    update();
    if (reduced) {
      return;
    }
    for (const li of $$("#rows li[data-id]")) {
      const top = tops.get(li.dataset.id);

      if (top === undefined) {
        li.classList.add("new");
      }
      else if (top !== li.getBoundingClientRect().top) {
        li.animate([{ transform: `translateY(${top - li.getBoundingClientRect().top}px)` }, { transform: "none" }], ease);
      }
    }

    const after = box.getBoundingClientRect().height;

    if (after !== before) {
      box.animate([{ height: `${before}px` }, { height: `${after}px` }], ease);
    }
  }

  // Ages tick with the rest of the page.
  function drawAges() {
    for (const li of $$("#rows li[data-id]")) {
      const r = open.find(o => o.id === +li.dataset.id);
      const el = li.querySelector(".age");
      const a = ageOf(r);

      setText(el, fmt(a));
      el.className = `age ${ageLevel(a)}`;
    }
  }

  $(".filters").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-filter]");

    if (!b) {
      return;
    }
    filter = b.dataset.filter;
    armed = false;
    animateDemo(renderDemo);
  });
  $("#sort").addEventListener("change", (e) => {
    sort = e.target.value;
    animateDemo(renderDemo);
  });
  $("#bulk-do").addEventListener("click", () => {
    if (!armed) {
      armed = true;
      animateDemo(renderDemo);

      return;
    }

    const targets = BULK[filter].targets();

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
      $("#toast-text").textContent = `Closed ${count(targets.length, "tab", "tabs")}`;
      $("#toast").hidden = false;
      animateDemo(renderDemo);
    }, reduced ? 0 : 280);
  });
  $("#undo").addEventListener("click", () => {
    if (undo) {
      open = open.concat(undo);
    }
    undo = null;
    $("#toast").hidden = true;
    animateDemo(renderDemo);
  });
  renderDemo();
  $$("#rows li").forEach(li => li.classList.add("new"));

  // ---------- Once a second ----------
  function tick() {
    const t = now();
    const age = fmt(t);

    // The browser tab shows its age even while it is in the background.
    document.title = `${age} · TabTime: how long has that tab been open?`;
    if (hidden) {
      return;
    }
    setText($("#here"), age);
    setText($("#badge"), age);
    // Each tab counts only while its section is in front, as TabTime counts time on a site.
    const totals = drawVisit(t - since);

    for (const [id, tab] of tabs) {
      setText(tab.querySelector(".age"), opened.has(id) ? fmt(totals.get(id) || 0) : "new");
    }
    drawAges();
  }

  tick();
  setInterval(tick, 1000);

  // ---------- A sample day and a sample year ----------
  const SITES = [["github.com", "#a3e635"], ["youtube.com", "#ef4444"], ["developer.mozilla.org", "#22d3ee"], ["svelte.dev", "#f97316"], ["Other sites", "#64748b"]];
  // Each stretch of the day: its width, and the site in front, if any.
  const DAY_PARTS = [[7, 0], [2, null], [10, 2], [3, 0], [2, null], [9, 1], [4, null], [12, 0], [6, 3], [4, 4], [9, 2], [6, null], [11, 0], [5, 1], [10, null]];
  const today = new Date();
  const cells = [];

  $("#day").innerHTML = DAY_PARTS.map(([w, s], i) => `<span style="--i:${i};flex-grow:${w};background:${s === null ? "transparent" : SITES[s][1]}"></span>`).join("");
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
  // Each day keeps its level and its week; the CSS colors them in once the year is in view.
  $("#year").innerHTML = cells.map((c, i) => `<i data-i="${i}" data-l="${c.level}" style="--w:${Math.floor(i / 7)}"></i>`).join("");

  const dateText = d => d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  $("#year").addEventListener("pointerover", (e) => {
    const c = cells[e.target.dataset?.i];

    if (c) {
      $("#year-info").textContent = `${dateText(c.date)}: ${c.minutes ? `${fmt(c.minutes * 60)} on sites` : "no time on sites"}`;
    }
  });
  new IntersectionObserver((entries, obs) => {
    if (entries.some(e => e.isIntersecting)) {
      $("#year").classList.add("on");
      obs.disconnect();
    }
  }, { threshold: 0.3 }).observe($("#year"));
  // On narrow screens the year scrolls; start at today.
  requestAnimationFrame(() => {
    $("#year-wrap").scrollLeft = $("#year-wrap").scrollWidth;
  });

  // ---------- The daily limit demo ----------
  let limit = 30;
  let spent = 0;
  let playing = false;
  let timer = null;
  let restart = null;
  const meterMax = () => Math.max(45, limit * 1.5);

  function drawLimit() {
    const reached = spent >= limit;
    const label = fmt(limit * 60);

    $("#fill").style.transform = `scaleX(${Math.min(spent, meterMax()) / meterMax()})`;
    $("#fill").classList.toggle("reached", reached);
    $("#mark").style.left = `${(limit / meterMax()) * 100}%`;
    $("#spent").textContent = fmt(spent * 60);
    $("#notify-text").textContent = `You spent ${label} there today, and your limit is ${label}.`;
    $("#notify").classList.toggle("on", reached);
  }

  function run() {
    clearInterval(timer);
    clearTimeout(restart);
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
        restart = setTimeout(() => playing && run(), 4500);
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

  // ---------- Other websites this page contacted, counted honestly ----------
  const origins = new Set();

  function note(url) {
    try {
      const origin = new URL(url).origin;

      if (origin !== location.origin) {
        origins.add(origin);
        $("#requests").textContent = origins.size;
      }
    }
    catch {
      // Not a URL.
    }
  }

  performance.getEntriesByType("resource").forEach(e => note(e.name));
  try {
    new PerformanceObserver(list => list.getEntries().forEach(e => note(e.name))).observe({ type: "resource", buffered: true });
  }
  catch {
    // Older browsers: the first count stands.
  }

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
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    box.replaceChildren(frame);
    // The player is a website this page contacted, even before the browser reports its frame.
    note(TRAILER);
  }

  $("#trailer button").addEventListener("click", play);
  $("#watch").addEventListener("click", (e) => {
    e.preventDefault();
    $("#trailer").scrollIntoView({ block: "center" });
    play();
  });

  // ---------- The main button goes to this browser's store ----------
  // Its store, and its name when it is sure of it. Other Chromium browsers install from the Chrome Web Store;
  // anything else keeps the link to the install section, as without JavaScript.
  function storeFor() {
    const ua = navigator.userAgent;
    const brands = navigator.userAgentData?.brands?.map(b => b.brand) ?? [];

    if (/Firefox\//.test(ua)) {
      return ["firefox", "Firefox"];
    }
    if (/Edg\//.test(ua)) {
      return ["edge", "Edge"];
    }
    if (brands.includes("Google Chrome")) {
      return ["chrome", "Chrome"];
    }
    if (brands.includes("Chromium") || /Chrome\//.test(ua)) {
      return ["chrome", null];
    }

    return null;
  }

  // The stores that are live. A browser whose store isn't keeps the link to the install section.
  const LIVE = new Set(["edge", "firefox"]);
  const store = storeFor();

  if (store && LIVE.has(store[0])) {
    const [id, name] = store;
    const add = $(".hero .btn.primary");

    add.href = `https://to.ouss.es/tabtime/${id}`;
    add.target = "_blank";
    add.rel = "noopener";
    if (name) {
      add.textContent = `Add TabTime to ${name}`;
    }
  }

  // ---------- Things rise into view as they're reached ----------
  const REVEAL = ".kicker, h2, .this, .lead, .actions, .trailer, .list > div, .popup, .panel, .day, .claims p, .store, .source, .support";
  const revealer = new IntersectionObserver((entries) => {
    let n = 0;

    // What comes into view together comes in one after another.
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.style.setProperty("--i", n++);
        e.target.classList.add("in");
        revealer.unobserve(e.target);
      }
    }
  }, { threshold: 0.12 });
  const headline = $(".hero h1");

  $$(`main :is(${REVEAL})`).forEach((el) => {
    el.dataset.reveal = "";
    revealer.observe(el);
  });
  headline.innerHTML = headline.textContent.split(" ").map((w, i) => `<span class="word" style="--i:${i}">${w}</span>`).join(" ");

  // ---------- The field of tiles behind everything ----------
  // Two layers that move slower than the page. Each is drawn once, a row of tiles taller than the screen,
  // and slid by the compositor; it is redrawn only when a new row of tiles comes into view.
  const green = getComputedStyle(document.documentElement).getPropertyValue("--green").trim();
  const layers = [["#field-far", 0.25, 52, 0.07, 1], ["#field-near", 0.5, 88, 0.09, 2]].map(([sel, depth, pitch, alpha, seed]) => {
    const canvas = $(sel);

    return { canvas, ctx: canvas.getContext("2d"), depth, pitch, alpha, seed, row: null };
  });
  const pending = new Set();
  let width = 0;
  let height = 0;
  let dpr = 1;

  function paint(layer, row) {
    const { ctx, pitch, alpha, seed } = layer;

    layer.row = row;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height + pitch);
    ctx.fillStyle = green;
    for (let i = 0; i * pitch < width + pitch; i++) {
      for (let j = 0; j * pitch < height + pitch; j++) {
        const v = hash((row + j) * 7919 + i * 104729 + seed * 15485863);

        if (v >= 0.86) {
          ctx.globalAlpha = alpha * ((v - 0.86) / 0.14) * 1.8;
          ctx.beginPath();
          ctx.roundRect(i * pitch + pitch * 0.12, j * pitch + pitch * 0.12, pitch * 0.76, pitch * 0.76, pitch * 0.18);
          ctx.fill();
        }
      }
    }
  }

  function draw() {
    for (const layer of layers) {
      const y = scrollY * layer.depth;
      const row = Math.floor(y / layer.pitch);

      if (row !== layer.row) {
        paint(layer, row);
      }
      layer.canvas.style.transform = `translate3d(0, ${-(y % layer.pitch)}px, 0)`;
    }
  }

  // Sized once to the largest the screen gets, so the mobile address bar showing and hiding doesn't resize it.
  function size() {
    const w = document.documentElement.clientWidth;
    const h = Math.max(height, innerHeight, screen.height);
    const ratio = Math.min(2, devicePixelRatio || 1);

    if (w === width && h === height && ratio === dpr) {
      return;
    }
    width = w;
    height = h;
    dpr = ratio;
    for (const layer of layers) {
      layer.canvas.width = Math.round(width * dpr);
      layer.canvas.height = Math.round((height + layer.pitch) * dpr);
      layer.canvas.style.width = `${width}px`;
      layer.canvas.style.height = `${height + layer.pitch}px`;
      layer.row = null;
    }
    draw();
  }

  // Runs each queued job once, on the next frame.
  function queue(fn) {
    if (!pending.size) {
      requestAnimationFrame(() => {
        const jobs = [...pending];

        pending.clear();
        jobs.forEach(job => job());
      });
    }
    pending.add(fn);
  }

  addEventListener("resize", () => queue(size));
  if (!reduced) {
    addEventListener("scroll", () => queue(draw), { passive: true });
  }
  size();
})();
