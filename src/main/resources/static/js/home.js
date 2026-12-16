"use strict";
// Landing page and gallery data driven sections: gallery (images and videos), faculty, events, testimonials, FAQ search.
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const C = window.BVP || {};
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const ic = c => { const i = mk("i", c); i.setAttribute("aria-hidden", "true"); return i; };
  const getJSON = u => (window.bvpStore ? window.bvpStore.fetchJSON(u) : fetch(u, { credentials: "same-origin" }).then(r => { if (!r.ok) throw new Error(u); return r.json(); }));
  const reveal = root => { const els = $$(".rv:not(.in),.stag:not(.in),.clip:not(.in)", root); if (!("IntersectionObserver" in window)) { els.forEach(e => e.classList.add("in")); return; } const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .12 }); els.forEach(e => io.observe(e)); };

  // ================= Gallery =================
  const grid = $("#gal-grid");
  const backup = [
    ["assembly","Morning assembly","Campus"],["computer-lab","Computer lab","Labs"],
    ["janmashtami","Janmashtami","Events"],["sports-day","Sports day","Sports"],
    ["annual-day","Annual day","Events"],["science-exhibition","Science exhibition","Labs"],
    ["library","School library","Campus"],["republic-day","Republic Day","Events"]
  ].map(([file,title,cat])=>({src:"images/gallery/"+file+".jpg",title,cat}));
  if (grid) fetch("data/gallery.json",{cache:"no-store",signal:window.AbortSignal?.timeout?.(5500)})
    .then(r=>r.ok?r.json():null).catch(()=>null).then(data=>{
    if (!Array.isArray(data?.items)||!data.items.some(x=>x?.src && x.title)) data={items:backup};
    const all = (data.items || []).filter(x => x && x.src && x.title); let list = all, limit = +grid.dataset.limit || 0;
    const cats = ["All", ...new Set(all.map(x => x.cat))]; if (all.some(x => x.type === "video")) cats.splice(1, 0, "Videos");
    const filters = $("#gal-filters"); let active = "All";
    const draw = () => {
      grid.textContent = ""; list = all.filter(x => active === "All" || (active === "Videos" ? x.type === "video" : x.cat === active)); const shown = limit ? list.slice(0, limit) : list;
      shown.forEach((it, i) => {
        const f = mk("figure", "gt stag"); f.style.setProperty("--i", i % 8); f.tabIndex = 0; f.setAttribute("role", "button"); f.setAttribute("aria-label", "Open " + (it.type === "video" ? "video: " : "photo: ") + it.title);
        const im = mk("img"); im.onerror=()=>{
          im.onerror=null;
          const fill=backup[i%backup.length];
          Object.assign(it,fill,{poster:null,type:"image"});
          im.src=fill.src; im.alt=fill.title;
          f.setAttribute("aria-label","Open photo: "+fill.title);
          f.querySelector("h3").textContent=fill.title;
          f.querySelector(".cat").textContent=fill.cat;
        }; im.src = it.poster || it.src; im.alt = it.alt || it.title; im.loading = i<4 ? "eager" : "lazy"; im.decoding = "async"; if (it.w && it.h) { im.width = it.w; im.height = it.h; }
        const cap = mk("figcaption"); cap.append(mk("span", "cat", it.cat), mk("h3", "", it.title));
        f.append(im); if (it.type === "video") { const p = mk("span", "play"); p.append(ic("fa-solid fa-play")); f.append(p); }
        const z = mk("span", "zoom"); z.append(ic("fa-solid fa-up-right-and-down-left-from-center")); f.append(z, cap);
        const open = () => lightbox(list, list.indexOf(it)); f.addEventListener("click", open); f.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
        grid.append(f);
      });
      requestAnimationFrame(() => $$(".stag", grid).forEach(el => el.classList.add("in")));
      const more = $("#gal-more"); if (more) more.hidden = !(limit && list.length > limit);
    };
    if (filters) { cats.forEach(c => { const b = mk("button", c === "All" ? "on" : "", c); b.type = "button"; b.addEventListener("click", () => { active = c; $$("button", filters).forEach(x => x.classList.toggle("on", x === b)); draw(); }); filters.append(b); }); }
    draw();
  }).catch(() => { grid.append(mk("p", "", "Gallery is not available right now.")); });

  function lightbox(list, start) {
    let box = $("#glb"); if (!box) {
      box = mk("div"); box.id = "glb"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Gallery viewer");
      const x = mk("button", "gx"); x.type = "button"; x.setAttribute("aria-label", "Close"); x.append(ic("fa-solid fa-xmark"));
      const pv = mk("button", "gp"); pv.type = "button"; pv.setAttribute("aria-label", "Previous"); pv.append(ic("fa-solid fa-chevron-left"));
      const nx = mk("button", "gn"); nx.type = "button"; nx.setAttribute("aria-label", "Next"); nx.append(ic("fa-solid fa-chevron-right"));
      const st = mk("div", "gs"); const cp = mk("p", "gc"); const ct = mk("span", "gk"); box.append(x, pv, nx, st, cp, ct); document.body.append(box);
    }
    let i = start, last = document.activeElement; const st = $(".gs", box), cp = $(".gc", box), ct = $(".gk", box);
    const render = () => {
      const it = list[i]; st.textContent = "";
      if (it.type === "video") { const v = mk("video"); v.src = it.src; if (it.poster) v.poster = it.poster; v.controls = true; v.playsInline = true; v.preload = "metadata"; st.append(v); } else { const im = mk("img"); im.src = it.src; im.alt = it.alt || it.title; st.append(im); }
      cp.textContent = it.title; ct.textContent = (i + 1) + " / " + list.length; box.classList.remove("swap"); void box.offsetWidth; box.classList.add("swap");
    };
    const close = () => { const v = $("video", st); if (v) v.pause(); box.classList.remove("on"); document.body.classList.remove("noscroll"); document.removeEventListener("keydown", key); if (last && last.focus) last.focus(); };
    const step = d => { const v = $("video", st); if (v) v.pause(); i = (i + d + list.length) % list.length; render(); };
    const key = e => { if (e.key === "Escape") close(); else if (e.key === "ArrowRight") step(1); else if (e.key === "ArrowLeft") step(-1); };
    $(".gx", box).onclick = close; $(".gp", box).onclick = () => step(-1); $(".gn", box).onclick = () => step(1); box.onclick = e => { if (e.target === box || e.target === st) close(); };
    let sx = 0; box.ontouchstart = e => { sx = e.touches[0].clientX; }; box.ontouchend = e => { const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 50) step(d < 0 ? 1 : -1); };
    document.addEventListener("keydown", key); box.classList.add("on"); document.body.classList.add("noscroll"); render(); $(".gx", box).focus();
  }

  // ================= Faculty carousel with social links =================
  // The faculty carousel is rendered once by v5.js.
  // ================= News and events (upcoming / recent) =================
  const evs = $("#ev-list");
  if (evs) getJSON("data/events.json").then(data => {
    const today = new Date(); today.setHours(0, 0, 0, 0); const all = (data.events || []).map(e => ({ ...e, d: new Date(e.date + "T00:00:00") })).filter(e => !isNaN(e.d));
    const up = all.filter(e => e.d >= today).sort((a, b) => a.d - b.d), rec = all.filter(e => e.d < today).sort((a, b) => b.d - a.d);
    const tabs = $("#ev-tabs"); let mode = up.length ? "up" : "rec";
    const draw = () => {
      evs.textContent = ""; const list = (mode === "up" ? up : rec).slice(0, 4); if (!list.length) evs.append(mk("p", "empty", mode === "up" ? "No upcoming events right now. Please check again soon." : "No recent events."));
      list.forEach((e, i) => {
        const a = mk("a", "ev stag"); a.style.setProperty("--i", i); a.href = e.href || "news.html"; const d = mk("div", "edt"); d.append(mk("b", "", String(e.d.getDate()).padStart(2, "0")), mk("span", "", e.d.toLocaleString("en-IN", { month: "short" })), mk("small", "", String(e.d.getFullYear())));
        const t = mk("div", "tx"); t.append(mk("span", "cat", e.cat), mk("h3", "", e.title), mk("p", "", e.text)); const meta = mk("div", "meta"); if (e.time) { const s = mk("span"); s.append(ic("fa-regular fa-clock"), document.createTextNode(" " + e.time)); meta.append(s); } if (e.place) { const s = mk("span"); s.append(ic("fa-solid fa-location-dot"), document.createTextNode(" " + e.place)); meta.append(s); } if (meta.children.length) t.append(meta);
        if (mode === "up") { const days = Math.round((e.d - today) / 864e5); const b = mk("span", "left", days === 0 ? "Today" : days === 1 ? "Tomorrow" : "In " + days + " days"); a.append(d, t, b); } else a.append(d, t);
        evs.append(a);
      }); requestAnimationFrame(() => $$(".stag", evs).forEach(el => el.classList.add("in")));
    };
    if (tabs) { $$("button", tabs).forEach(b => { b.classList.toggle("on", b.dataset.m === mode); b.addEventListener("click", () => { mode = b.dataset.m; $$("button", tabs).forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", String(x === b)); }); draw(); }); }); }
    draw();
  }).catch(() => evs.append(mk("p", "", "Events are not available right now.")));

  // ================= Testimonials =================
  const tm = $("#tm-track");
  if (tm) getJSON("data/testimonials.json").then(data => {
    const list = data.items || []; if (!list.length) { tm.append(mk("p", "empty", "Parents' feedback will appear here soon.")); return; }
    const dots = $("#tm-dots"); let i = 0, timer; const cards = [];
    list.forEach((t, n) => {
      const c = mk("figure", "tcard"); c.append(ic("fa-solid fa-quote-left")); c.firstChild.classList.add("qm"); const q = mk("blockquote", "", t.text); const cap = mk("figcaption"); const av = mk("span", "av a" + (n % 9), (t.name || "P").trim().slice(0, 1).toUpperCase()); const w = mk("span"); w.append(mk("b", "", t.name), mk("small", "", t.relation || ""));
      cap.append(av, w); const stars = mk("div", "stars"); stars.setAttribute("role", "img"); stars.setAttribute("aria-label", (t.rating || 5) + " out of 5"); for (let k = 0; k < 5; k++) { const s = ic("fa-solid fa-star"); if (k >= (t.rating || 5)) s.classList.add("off"); stars.append(s); } c.append(stars, q, cap);
      if (t.sample) c.append(mk("span", "smp", "Sample text. Replace with real feedback"));
      tm.append(c); cards.push(c); if (dots) { const b = mk("button"); b.type = "button"; b.setAttribute("aria-label", "Show feedback " + (n + 1)); b.addEventListener("click", () => { go(n); run(); }); dots.append(b); }
    });
    const go = n => { i = (n + cards.length) % cards.length; cards.forEach((c, k) => { c.classList.toggle("on", k === i); c.setAttribute("aria-hidden", String(k !== i)); }); if (dots) $$("button", dots).forEach((b, k) => b.classList.toggle("on", k === i)); };
    const run = () => { clearInterval(timer); if (!reduce && cards.length > 1) timer = setInterval(() => go(i + 1), 6500); };
    $("#tm-prev").addEventListener("click", () => { go(i - 1); run(); }); $("#tm-next").addEventListener("click", () => { go(i + 1); run(); });
    const host = tm.parentElement; host.addEventListener("mouseenter", () => clearInterval(timer)); host.addEventListener("mouseleave", run);
    let sx = 0; host.addEventListener("touchstart", e => { sx = e.touches[0].clientX; }, { passive: true }); host.addEventListener("touchend", e => { const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 45) { go(i + (d < 0 ? 1 : -1)); run(); } }, { passive: true });
    go(0); run();
  }).catch(() => tm.append(mk("p", "empty", "Feedback is not available right now.")));

  // ================= FAQ: search + one open at a time =================
  const faq = $("#faq-list");
  if (faq) {
    const items = $$("details", faq), q = $("#faq-q"), none = $("#faq-none");
    items.forEach(d => d.addEventListener("toggle", () => { if (d.open) items.forEach(o => { if (o !== d) o.open = false; }); }));
    if (q) q.addEventListener("input", () => { const t = q.value.trim().toLowerCase(); let n = 0; items.forEach(d => { const hit = !t || d.textContent.toLowerCase().includes(t); d.hidden = !hit; if (hit) n++; if (t && hit && n === 1) d.open = true; }); if (none) none.hidden = n > 0; });
  }
  reveal(document);
})();
