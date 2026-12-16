"use strict";
// Shared helpers for the login pages, the document download form and the ERP dashboards:
// server captcha widget, PDF download through the API, and small canvas charts (no outside library).
(function () {
  const api = window.bvpApi;
  const mk = (t, c, text) => { const e = document.createElement(t); if (c) e.className = c; if (text != null) e.textContent = text; return e; };

  /** Fills `host` with a captcha image, a refresh button and an input. The answer is checked by the server. */
  window.bvpCaptcha = function (host) {
    host.textContent = ""; host.classList.add("cap6");
    const img = mk("img"), btn = mk("button", "", ""), inp = mk("input"), err = mk("span", "cap6-er");
    img.alt = "Security code"; img.width = 150; img.height = 48;
    btn.type = "button"; btn.setAttribute("aria-label", "New code"); btn.textContent = "\u21BB";
    inp.maxLength = 5; inp.placeholder = "Type the code"; inp.autocomplete = "off"; inp.setAttribute("aria-label", "Security code");
    host.append(img, btn, inp, err);
    let token = "";
    async function load() {
      const r = await api("GET", "/captcha"); inp.value = "";
      if (r.ok) { img.src = r.data.image; token = r.data.token; err.textContent = ""; } else { token = ""; err.textContent = r.data.error || "Could not load the code."; }
    }
    btn.onclick = load; load();
    return { value: () => ({ captchaToken: token, captchaAnswer: inp.value.trim() }), reload: load, error: m => { err.textContent = m || ""; } };
  };

  /** Calls the API and saves the PDF it returns. Returns { ok, error, fields, docNo }. */
  window.bvpDownload = async function (method, path, body, fallback) {
    let res;
    try { res = await fetch("/api" + path, { method, credentials: "same-origin", headers: Object.assign({ "X-Requested-With": "bvp" }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined }); }
    catch (e) { return { ok: false, error: "The school server is not reachable right now." }; }
    if (!res.ok) { let j = {}; try { j = await res.json(); } catch (e) { /* not json */ } return { ok: false, status: res.status, error: j.error || "Could not download the file.", fields: j.fields }; }
    const blob = await res.blob(), cd = res.headers.get("Content-Disposition") || "", m = /filename="([^"]+)"/.exec(cd);
    const url = URL.createObjectURL(blob), a = mk("a"); a.href = url; a.download = m ? m[1] : fallback; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return { ok: true, docNo: res.headers.get("X-Doc-No") };
  };

  // ------------------------------------------------------------------ charts (canvas)
  const COL = ["#1f4e79", "#2a9d8f", "#e9a23b", "#c0504d", "#5b7c99", "#7a9e4e", "#8c6d46"];
  const redraw = new Set();
  function prep(cv, h) {
    const w = Math.max(240, cv.parentElement.clientWidth - 2), d = window.devicePixelRatio || 1;
    cv.style.width = w + "px"; cv.style.height = h + "px"; cv.width = w * d; cv.height = h * d;
    const g = cv.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    g.font = "12px Inter, Arial, sans-serif"; return { g, w, h };
  }
  const fmt = (n, o) => (o && o.format ? o.format(n) : Number(n).toLocaleString("en-IN"));
  function axes(g, w, h, max, pad, o) {
    g.strokeStyle = "#e1e6ee"; g.fillStyle = "#6a7587"; g.textAlign = "right"; g.lineWidth = 1;
    for (let i = 0; i <= 4; i++) { const y = pad.t + (h - pad.t - pad.b) * (1 - i / 4); g.beginPath(); g.moveTo(pad.l, y); g.lineTo(w - pad.r, y); g.stroke(); g.fillText(fmt(max * i / 4, o), pad.l - 6, y + 4); }
  }
  function draw(cv, fn) { const run = () => fn(cv); run(); redraw.add(run); }
  window.addEventListener("resize", () => redraw.forEach(f => f()));

  window.bvpChart = {
    clear() { redraw.clear(); },
    bars(cv, items, o) {
      o = o || {};
      draw(cv, () => {
        const { g, w, h } = prep(cv, o.height || 240), pad = { l: 46, r: 10, t: 12, b: 44 };
        const max = Math.max(1, ...items.map(i => Number(i.value))) * 1.1; axes(g, w, h, max, pad, o);
        const bw = (w - pad.l - pad.r) / Math.max(1, items.length);
        items.forEach((it, i) => {
          const bh = (h - pad.t - pad.b) * Number(it.value) / max, x = pad.l + i * bw + bw * .18, y = h - pad.b - bh;
          g.fillStyle = o.color || COL[0]; g.fillRect(x, y, bw * .64, bh);
          g.fillStyle = "#6a7587"; g.textAlign = "center"; g.save(); g.translate(pad.l + i * bw + bw / 2, h - pad.b + 14);
          if (items.length > 8) g.rotate(-0.6), g.textAlign = "right"; g.fillText(String(it.label).slice(0, 14), 0, 0); g.restore();
        });
      });
    },
    line(cv, items, o) {
      o = o || {};
      draw(cv, () => {
        const { g, w, h } = prep(cv, o.height || 240), pad = { l: 46, r: 32, t: 12, b: 30 };
        const max = o.max || Math.max(1, ...items.map(i => Number(i.value))) * 1.1; axes(g, w, h, max, pad, o);
        const sx = i => pad.l + (items.length === 1 ? 0 : i * (w - pad.l - pad.r) / (items.length - 1)), sy = v => h - pad.b - (h - pad.t - pad.b) * v / max;
        g.strokeStyle = o.color || COL[1]; g.lineWidth = 2.2; g.beginPath(); items.forEach((it, i) => i ? g.lineTo(sx(i), sy(it.value)) : g.moveTo(sx(i), sy(it.value))); g.stroke();
        g.fillStyle = o.color || COL[1]; items.forEach((it, i) => { g.beginPath(); g.arc(sx(i), sy(it.value), 3.2, 0, 7); g.fill(); });
        g.fillStyle = "#6a7587"; g.textAlign = "center"; items.forEach((it, i) => g.fillText(String(it.label).slice(0, 8), sx(i), h - pad.b + 16));
      });
    },
    donut(cv, items, o) {
      o = o || {};
      draw(cv, () => {
        const { g, w, h } = prep(cv, o.height || 220), total = items.reduce((a, i) => a + Number(i.value), 0) || 1, r = Math.min(h / 2 - 8, w / 3), cx = r + 12, cy = h / 2;
        let a0 = -Math.PI / 2;
        items.forEach((it, i) => { const a1 = a0 + Math.PI * 2 * Number(it.value) / total; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, a0, a1); g.closePath(); g.fillStyle = COL[i % COL.length]; g.fill(); a0 = a1; });
        g.globalCompositeOperation = "destination-out"; g.beginPath(); g.arc(cx, cy, r * .58, 0, 7); g.fill(); g.globalCompositeOperation = "source-over";
        g.fillStyle = "#1c2a3a"; g.textAlign = "center"; g.font = "bold 15px Inter, Arial, sans-serif"; g.fillText(fmt(total, o), cx, cy + 5); g.font = "12px Inter, Arial, sans-serif";
        g.textAlign = "left"; items.forEach((it, i) => { const y = 22 + i * 22; g.fillStyle = COL[i % COL.length]; g.fillRect(cx + r + 24, y - 9, 11, 11); g.fillStyle = "#33415a"; g.fillText(String(it.label) + "  " + fmt(it.value, o), cx + r + 42, y); });
      });
    }
  };
})();
