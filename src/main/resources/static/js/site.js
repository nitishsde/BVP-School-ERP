"use strict";
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const yr = $("#yr"); if (yr) yr.textContent = new Date().getFullYear();

  // ---- Desktop dropdowns
  const dds = $$("nav .dd");
  const closeDD = except => dds.forEach(d => { if (d !== except) { d.classList.remove("open"); $("button", d).setAttribute("aria-expanded", "false"); } });
  dds.forEach(d => {
    const b = $("button", d);
    b.addEventListener("click", e => { e.stopPropagation(); const o = !d.classList.contains("open"); closeDD(d); d.classList.toggle("open", o); b.setAttribute("aria-expanded", String(o)); });
    d.addEventListener("mouseenter", () => { if (matchMedia("(hover:hover)").matches) { closeDD(d); d.classList.add("open"); b.setAttribute("aria-expanded", "true"); } });
    d.addEventListener("mouseleave", () => { if (matchMedia("(hover:hover)").matches) { d.classList.remove("open"); b.setAttribute("aria-expanded", "false"); } });
  });
  document.addEventListener("click", () => closeDD());

  // ---- Mobile drawer
  const dr = $("#drawer"), burger = $("#burger");
  const setDrawer = o => { dr.classList.toggle("open", o); dr.setAttribute("aria-hidden", String(!o)); burger.setAttribute("aria-expanded", String(o)); document.body.style.overflow = o ? "hidden" : ""; if (o) $("#dclose").focus(); else burger.focus(); };
  burger.addEventListener("click", () => setDrawer(true));
  $("#dclose").addEventListener("click", () => setDrawer(false));
  $$("button.dr", dr).forEach(b => b.addEventListener("click", () => { const o = b.getAttribute("aria-expanded") !== "true"; $$("button.dr", dr).forEach(x => x.setAttribute("aria-expanded", "false")); b.setAttribute("aria-expanded", String(o)); }));
  $$(".sub a, a.dr, .dfoot a", dr).forEach(a => a.addEventListener("click", () => setDrawer(false)));

  // ---- Search overlay (searches page titles and sections)
  const INDEX = [
    ["Home", "index.html", "school landing page"], ["About our school", "about.html", "overview vision mission values"], ["Management, MD / CEO", "about.html#management", "management director profile"],
    ["Our teachers", "about.html#teachers", "faculty staff"], ["Achievements", "about.html#achievements", "results milestones awards"], ["Annual Report", "annual-report.html", "report highlights"],
    ["Academics: LKG to Class 12", "academics.html#classes", "classes lkg ukg primary secondary science commerce arts"], ["JEE and NEET coaching", "academics.html#jee-neet", "competitive entrance medical engineering"],
    ["Facilities", "academics.html#features", "computer lab library sports transport"], ["Online admission", "admissions.html", "apply form admission"], ["Gallery", "gallery.html", "photos events"],
    ["News and notices", "news.html", "announcements exam"], ["Contact and enquiry", "contact.html", "phone address enquiry map"], ["Student login", "student-login.html", "dashboard attendance fees admit card"], ["Teacher login", "teacher-login.html", "enquiries students"]
  ];
  const sov = $("#sov"), sin = $("#sin"), sres = $("#sres");
  const openS = () => { sov.hidden = false; sin.value = ""; render(""); sin.focus(); };
  const closeS = () => { sov.hidden = true; };
  const render = q => {
    sres.textContent = ""; q = q.trim().toLowerCase();
    INDEX.filter(r => !q || (r[0] + " " + r[2]).toLowerCase().includes(q)).slice(0, 8).forEach(r => { const li = document.createElement("li"), a = document.createElement("a"), s = document.createElement("small"); a.href = r[1]; a.textContent = r[0]; s.textContent = r[1].replace(".html", ""); a.append(s); li.append(a); sres.append(li); });
  };
  $("#sbtn").addEventListener("click", openS); $("#dsearch").addEventListener("click", () => { setDrawer(false); openS(); }); $("#sx").addEventListener("click", closeS);
  sin.addEventListener("input", () => render(sin.value));
  document.addEventListener("keydown", e => { if (e.key === "Escape") { closeS(); if (dr.classList.contains("open")) setDrawer(false); closeDD(); } });

  // ---- Generic carousel: several lists of nodes move together, with a pill control
  function carousel(lists, pillEl, ms) {
    const n = lists[0].length; if (!n) return null; let i = 0, t, sx = 0;
    const dots = $(".pd", pillEl);
    const go = k => { i = (k + n) % n; lists.forEach(l => l.forEach((el, j) => el.classList.toggle("on", j === i))); $$("button", dots).forEach((d, j) => d.classList.toggle("on", j === i)); };
    const run = () => { clearInterval(t); if (!reduce) t = setInterval(() => go(i + 1), ms); };
    for (let k = 0; k < n; k++) { const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", "Go to item " + (k + 1)); b.addEventListener("click", () => { go(k); run(); }); dots.append(b); }
    $(".pv", pillEl).addEventListener("click", () => { go(i - 1); run(); }); $(".pn2", pillEl).addEventListener("click", () => { go(i + 1); run(); });
    const host = pillEl.parentElement; host.addEventListener("touchstart", e => { sx = e.touches[0].clientX; }, { passive: true });
    host.addEventListener("touchend", e => { const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 45) { go(i + (d < 0 ? 1 : -1)); run(); } }, { passive: true });
    host.addEventListener("mouseenter", () => clearInterval(t)); host.addEventListener("mouseleave", run);
    go(0); run(); return { go, next: () => go(i + 1), prev: () => go(i - 1), stop: () => clearInterval(t), run, idx: () => i };
  }
  const hero = $(".hc"); if (hero) carousel([$$(".slide", hero), $$(".hcard", hero)], $(".pillc", hero), 7000);
  const ar = $("#annual"); if (ar) carousel([$$(".ars", ar)], $(".pillc", ar), 8000);

  // ---- Data driven news and announcements (data/news.json); all text inserted with textContent
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const link = (h, text) => { const a = mk("a", "", text); a.href = h; return a; };
  const item = (n, full, withText) => { const d = mk("article", full ? "ni" : "nf rv"); d.append(mk("span", "cat", n.cat)); const h = mk("h3"); h.append(link(n.href || "news.html", n.title)); d.append(h); if (withText) d.append(mk("p", "", n.text)); d.append(mk("span", "date", n.date)); return d; };
  const needsData = $("#news-home") || $("#news-all") || $("#notices");
  if (needsData) fetch("data/news.json", { credentials: "same-origin" }).then(r => r.json()).then(data => {
    const news = Array.isArray(data.news) ? data.news : [], notes = Array.isArray(data.notices) ? data.notices : [];
    const home = $("#news-home");
    if (home && news.length) { const f = item(news[0], false, true); f.classList.remove("rv"); const l = mk("div", "nl"); news.slice(1, 5).forEach(n => { const it = item(n, true, false); l.append(it); }); home.append(f, l); }
    const all = $("#news-all"); if (all) news.forEach(n => { const it = item(n, true, true); it.id = n.id; all.append(it); });
    const box = $("#notices");
    if (box && notes.length) {
      notes.forEach(n => { const d = mk("div", "dsl"); d.append(mk("small", "", n.date)); d.append(link(n.href || "news.html", n.title)); box.append(d); });
      const slides = $$(".dsl", box); let i = 0, t, paused = reduce; const go = k => { i = (k + slides.length) % slides.length; slides.forEach((s, j) => s.classList.toggle("on", j === i)); };
      const run = () => { clearInterval(t); if (!paused) t = setInterval(() => go(i + 1), 6000); };
      $("#dkn").addEventListener("click", () => { go(i + 1); run(); }); $("#dkv").addEventListener("click", () => { go(i - 1); run(); });
      const pb = $("#dkp"); const ico = () => { pb.firstElementChild.className = paused ? "fa-solid fa-play" : "fa-solid fa-pause"; pb.setAttribute("aria-label", paused ? "Play announcements" : "Pause announcements"); };
      pb.addEventListener("click", () => { paused = !paused; ico(); run(); }); ico(); go(0); run();
    }
    observe();
  }).catch(() => { const h = $("#news-home") || $("#news-all"); if (h) h.append(mk("p", "", "News is not available right now.")); });

  // ---- Scroll reveal, counters, tabs, lightbox, back to top
  function observe() { if ("IntersectionObserver" in window) { if (!observe.o) observe.o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); observe.o.unobserve(e.target); } }), { threshold: .12 }); $$(".rv:not(.in)").forEach(el => observe.o.observe(el)); } else $$(".rv").forEach(el => el.classList.add("in")); }
  observe();
  if ("IntersectionObserver" in window) {
    const co = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return; co.unobserve(e.target);
      const el = e.target, n = +el.dataset.n, suf = el.dataset.s || ""; let c = 0; const step = Math.max(1, Math.ceil(n / 60));
      const id = setInterval(() => { c = Math.min(n, c + step); el.textContent = c.toLocaleString("en-IN") + suf; if (c >= n) clearInterval(id); }, 24);
    }), { threshold: .5 });
    $$("[data-n]").forEach(el => co.observe(el));
  } else $$("[data-n]").forEach(el => { el.textContent = el.dataset.n + (el.dataset.s || ""); });
  $$(".tabs").forEach(tb => $$("button", tb).forEach(b => b.addEventListener("click", () => { $$("button", tb).forEach(x => x.classList.toggle("on", x === b)); $$(".tp", tb.parentElement).forEach(p => p.classList.toggle("on", p.id === b.dataset.t)); })));
  const lb = $("#lb");
  if (lb) { const li = $("#lbi"), lc = $("#lbc"), close = () => lb.classList.remove("on"); $$(".gi").forEach(f => f.addEventListener("click", () => { const im = $("img", f); li.src = im.src; li.alt = im.alt; lc.textContent = im.alt; lb.classList.add("on"); })); $("#lbx").addEventListener("click", close); lb.addEventListener("click", e => { if (e.target === lb) close(); }); document.addEventListener("keydown", e => { if (e.key === "Escape") close(); }); }
  const top = $("#top"); if (top) { addEventListener("scroll", () => top.classList.toggle("on", scrollY > 500), { passive: true }); top.addEventListener("click", () => scrollTo({ top: 0, behavior: "smooth" })); }
  $$(".trk").forEach(t => { [...t.children].forEach(c => { const n = c.cloneNode(true); n.setAttribute("aria-hidden", "true"); t.append(n); }); });
})();
