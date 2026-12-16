"use strict";
// Shared UI: preloader, toasts, scroll animations (Accenture style), header state, contact details from config.
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const C = window.BVP || {};
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // ---- Preloader: logo + BVP, once per browser session
  const pre = $("#pre");
  if (pre) {
    document.body.classList.add("loading");
    let seen = false; try { seen = sessionStorage.getItem("bvp-pre") === "1"; } catch (e) { /* storage blocked */ }
    const hide = () => { pre.classList.add("off"); document.body.classList.remove("loading"); setTimeout(() => pre.remove(), 700); try { sessionStorage.setItem("bvp-pre", "1"); } catch (e) { /* ignore */ } };
    if (seen || reduce) { pre.remove(); document.body.classList.remove("loading"); }
    else { const t0 = performance.now(); const done = () => setTimeout(hide, Math.max(0, 900 - (performance.now() - t0))); if (document.readyState === "complete") done(); else addEventListener("load", done); setTimeout(hide, 2500); }
  }

  // ---- Toasts (window.bvpToast). Text is always inserted with textContent.
  let host = $("#toasts"); if (!host) { host = mk("div"); host.id = "toasts"; host.setAttribute("aria-live", "polite"); document.body.append(host); }
  const ICON = { success: "fa-circle-check", error: "fa-circle-exclamation", info: "fa-circle-info", warn: "fa-triangle-exclamation" };
  const place = () => { const h = document.querySelector(".v6-h,.v5-h,header"); const b = h ? Math.round(h.getBoundingClientRect().bottom) : 0; host.style.setProperty("--tt", Math.max(12, b + 12) + "px"); };
  window.bvpToast = function (message, type = "info", opts = {}) {
    place();
    const t = mk("div", "toast " + type); t.setAttribute("role", type === "error" ? "alert" : "status");
    const ic = mk("i", "fa-solid " + (ICON[type] || ICON.info)); ic.setAttribute("aria-hidden", "true");
    const body = mk("div", "tb"); if (opts.title) body.append(mk("b", "", opts.title)); body.append(mk("span", "", message));
    const x = mk("button", "tx"); x.type = "button"; x.setAttribute("aria-label", "Dismiss"); const xi = mk("i", "fa-solid fa-xmark"); xi.setAttribute("aria-hidden", "true"); x.append(xi);
    const bar = mk("span", "tp"); const ms = opts.ms || (type === "error" ? 6500 : 4200); bar.style.setProperty("--ms", ms + "ms");
    t.append(ic, body, x, bar); host.append(t); while (host.children.length > 4) host.firstElementChild.remove();
    requestAnimationFrame(() => t.classList.add("in"));
    let timer; const close = () => { clearTimeout(timer); t.classList.remove("in"); t.classList.add("out"); setTimeout(() => t.remove(), 350); };
    const start = () => { timer = setTimeout(close, ms); t.classList.remove("hold"); }; start();
    t.addEventListener("mouseenter", () => { clearTimeout(timer); t.classList.add("hold"); }); t.addEventListener("mouseleave", start); x.addEventListener("click", close);
    return close;
  };

  // ---- Contact details from config.js
  $$("[data-bvp-email]").forEach(el => { if (C.email) { if (el.tagName === "A") el.href = "mailto:" + C.email; const s = $("span", el) || el; s.textContent = C.email; } else el.hidden = true; });
  $$("[data-bvp-wa]").forEach(a => { a.href = "https://wa.me/" + (C.whatsapp || "") + (a.dataset.text ? "?text=" + encodeURIComponent(a.dataset.text) : ""); });
  $$("[data-bvp-yt]").forEach(a => { if (C.youtube) a.href = C.youtube; else a.hidden = true; });
  const map = $("#map-frame"); if (map && C.mapsQuery) map.src = "https://www.google.com/maps?q=" + encodeURIComponent(C.mapsQuery) + "&output=embed";
  const dir = $("#map-dir"); if (dir && C.mapsQuery) dir.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(C.mapsQuery);

  // ---- Header: hide the top bar on scroll down, scroll progress line
  const hdr = $("header.site"), bar = mk("div", "sprog"); document.body.append(bar);
  let ticking = false;
  const onScroll = () => { ticking = false; const y = scrollY, h = document.documentElement.scrollHeight - innerHeight; bar.style.setProperty("--p", h > 0 ? (y / h).toFixed(4) : 0); if (hdr) hdr.classList.toggle("stuck", y > 24); $$("[data-par]").forEach(el => { if (reduce) return; const r = el.getBoundingClientRect(); if (r.bottom < -100 || r.top > innerHeight + 100) return; el.style.setProperty("--py", (((r.top + r.height / 2) - innerHeight / 2) * -parseFloat(el.dataset.par || .08)).toFixed(1) + "px"); }); };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true }); onScroll();

  // ---- Split headings into words that slide up (Accenture style)
  $$("[data-split],[data-words]").forEach(h => {
    if (h.dataset.done) return; h.dataset.done = "1"; const words = h.textContent.trim().split(/\s+/); h.textContent = ""; h.setAttribute("aria-label", words.join(" "));
    words.forEach((w, i) => { const o = mk("span", "w"); o.setAttribute("aria-hidden", "true"); const n = mk("span", "wi", w); n.style.setProperty("--i", i); o.append(n); h.append(o, document.createTextNode(" ")); });
  });
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .2, rootMargin: "0px 0px -6% 0px" });
    $$("[data-split],.clip,.draw,.stag").forEach(el => io.observe(el));
  } else $$("[data-split],.clip,.draw,.stag").forEach(el => el.classList.add("in"));

  // ---- Spotlight cards and magnetic buttons (pointer devices only)
  if (matchMedia("(hover:hover) and (pointer:fine)").matches && !reduce) {
    document.addEventListener("pointermove", e => { const c = e.target.closest && e.target.closest(".spot"); if (!c) return; const r = c.getBoundingClientRect(); c.style.setProperty("--mx", (e.clientX - r.left) + "px"); c.style.setProperty("--my", (e.clientY - r.top) + "px"); }, { passive: true });
    $$(".mag").forEach(b => { b.addEventListener("pointermove", e => { const r = b.getBoundingClientRect(); b.style.setProperty("--tx", ((e.clientX - r.left - r.width / 2) * .18).toFixed(1) + "px"); b.style.setProperty("--ty", ((e.clientY - r.top - r.height / 2) * .28).toFixed(1) + "px"); }); b.addEventListener("pointerleave", () => { b.style.setProperty("--tx", "0px"); b.style.setProperty("--ty", "0px"); }); });
    const hero = $(".hc"); if (hero) hero.addEventListener("pointermove", e => { const r = hero.getBoundingClientRect(); hero.style.setProperty("--gx", ((e.clientX - r.left) / r.width * 100).toFixed(1) + "%"); hero.style.setProperty("--gy", ((e.clientY - r.top) / r.height * 100).toFixed(1) + "%"); }, { passive: true });
  }
})();
