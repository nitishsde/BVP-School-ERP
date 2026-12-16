"use strict";
// Forms: live validation, dynamic required fields, multi-step admission, image captcha, toasts.
// Client checks are only for convenience; the server validates everything again.
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const icon = c => { const i = mk("i", c); i.setAttribute("aria-hidden", "true"); return i; };
  const toast = (m, t, o) => (window.bvpToast ? window.bvpToast(m, t, o) : null);
  const NAME = /^[\p{L}\p{M}][\p{L}\p{M} .'-]{1,79}$/u, PHONE = /^[6-9]\d{9}$/, EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/, PIN = /^[1-9]\d{5}$/;

  // ---------- condition language for data-show-if / data-req-if:  field=a|b   field!=a   field~regex   field*  (non empty)
  function valueOf(form, name) {
    const els = $$('[name="' + name + '"]', form).filter(e => !e.disabled); if (!els.length) return "";
    if (els[0].type === "radio") { const c = els.find(e => e.checked); return c ? c.value : ""; }
    if (els[0].type === "checkbox") return els[0].checked ? els[0].value || "yes" : "";
    return els[0].value.trim();
  }
  function test(form, cond) {
    const m = /^(\w+)(!=|=|~|\*)(.*)$/.exec(cond || ""); if (!m) return true; const v = valueOf(form, m[1]);
    if (m[2] === "*") return v !== ""; if (m[2] === "=") return m[3].split("|").includes(v); if (m[2] === "!=") return !m[3].split("|").includes(v);
    try { return new RegExp(m[3]).test(v); } catch (e) { return false; }
  }
  function applyRules(form) {
    $$("[data-show-if]", form).forEach(el => { const on = test(form, el.dataset.showIf); if (el.hidden === on) { el.hidden = !on; } $$("input,select,textarea", el).forEach(i => { i.disabled = !on; }); });
    $$("[data-req-if]", form).forEach(el => { const on = test(form, el.dataset.reqIf); const i = el.matches("input,select,textarea") ? el : $("input,select,textarea", el); if (i) { i.required = on; } el.classList.toggle("req", on); });
  }

  // ---------- single field validation
  function message(el) {
    if (el.disabled || el.type === "hidden") return "";
    const v = el.value.trim(), kind = el.dataset.v, label = (el.dataset.label || "This field");
    if (el.type === "checkbox") return el.required && !el.checked ? (el.dataset.msg || "Please tick this box to continue.") : "";
    if (el.type === "radio") { const g = $$('[name="' + el.name + '"]', el.form).filter(x => !x.disabled); return g.some(x => x.required) && !g.some(x => x.checked) ? "Please choose one option." : ""; }
    if (!v) return el.required ? (el.dataset.msg || label + " is required.") : "";
    const min = +el.getAttribute("minlength") || 0; if (min && v.length < min) return "Please write at least " + min + " characters.";
    if (kind === "name" && !NAME.test(v)) return "Use letters only (no numbers or symbols).";
    if (kind === "phone" && !PHONE.test(v.replace(/\D/g, ""))) return "Enter a valid 10 digit mobile number starting with 6 to 9.";
    if (kind === "email" && !EMAIL.test(v)) return "Enter a valid email like name@gmail.com.";
    if (kind === "pin" && !PIN.test(v)) return "Enter a 6 digit PIN code.";
    if (kind === "pct" && !(/^\d{1,3}(\.\d{1,2})?$/.test(v) && +v <= 100)) return "Enter marks between 0 and 100.";
    if (kind === "captcha" && !/^[A-Za-z0-9]{5}$/.test(v)) return "Type the 5 characters shown in the image.";
    if (kind === "dob") { const d = new Date(v + "T00:00:00"), now = new Date(); if (isNaN(d) || d > now) return "Date of birth cannot be in the future."; if (d < new Date(now.getFullYear() - 25, now.getMonth(), now.getDate())) return "Please check the year of birth."; }
    if (el.tagName === "SELECT" && el.required && !v) return "Please select an option.";
    return "";
  }
  function show(el, msg, force) {
    const f = el.closest(".fld"); if (!f) return; const err = $(".err", f);
    if (!force && !el.dataset.touched) return;
    f.classList.toggle("bad", !!msg); f.classList.toggle("ok", !msg && !!(el.value || el.checked) && el.type !== "checkbox" && el.type !== "radio");
    $$("input,select,textarea", f).forEach(i => { if (msg) i.setAttribute("aria-invalid", "true"); else i.removeAttribute("aria-invalid"); });
    if (err) { err.textContent = msg; if (err.id) el.setAttribute("aria-describedby", err.id); }
  }
  function checkField(el, force) { const m = message(el); show(el, m, force); return m; }

  // ---------- captcha widget
  function captcha(box, form) {
    if (box.dataset.ready) return; box.dataset.ready = "1";
    const img = mk("img", "cimg"); img.alt = "Security code, 5 letters and numbers"; img.width = 190; img.height = 60;
    const re = mk("button", "cre"); re.type = "button"; re.setAttribute("aria-label", "Show a new code"); re.append(icon("fa-solid fa-rotate"));
    const inp = mk("input"); inp.name = "captchaAnswer"; inp.dataset.v = "captcha"; inp.dataset.label = "Security code"; inp.required = true; inp.maxLength = 5; inp.autocomplete = "off"; inp.autocapitalize = "characters"; inp.spellcheck = false; inp.placeholder = "Type the code"; inp.id = "cap-" + Math.random().toString(36).slice(2, 7); inp.setAttribute("aria-label", "Type the security code");
    const err = mk("span", "err"); err.id = inp.id + "-e"; err.dataset.err = "captcha"; const wrap = mk("div", "fld req capf"); const ci = mk("div", "cbox"); ci.append(img, re);
    const row = mk("div", "ckrow"); row.append(ci); const fi = mk("div", "fi"); fi.append(inp); wrap.append(fi, err); row.append(wrap);
    const lab = mk("div", "clab"); lab.append(icon("fa-solid fa-shield-halved"), document.createTextNode(" Security check: type the characters you see"));
    box.append(lab, row);
    let token = "", timer, localCode = ""; box.token = () => token; box.localOk = () => token !== "local" || inp.value.trim().toUpperCase() === localCode;
    const jsCode = () => { const ch = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", cv = document.createElement("canvas"); cv.width = 190; cv.height = 60; const g = cv.getContext("2d"); localCode = ""; for (let i = 0; i < 5; i++) localCode += ch[Math.floor(Math.random() * ch.length)];
      g.fillStyle = "#eef1f6"; g.fillRect(0, 0, 190, 60); for (let i = 0; i < 7; i++) { g.strokeStyle = "hsl(" + Math.random() * 360 + ",55%,60%)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(Math.random() * 190, Math.random() * 60); g.bezierCurveTo(Math.random() * 190, Math.random() * 60, Math.random() * 190, Math.random() * 60, Math.random() * 190, Math.random() * 60); g.stroke(); }
      g.font = "bold 32px monospace"; for (let i = 0; i < 5; i++) { g.save(); g.translate(18 + i * 33, 40 + (Math.random() - .5) * 8); g.rotate((Math.random() - .5) * .55); g.fillStyle = "#1a1a1a"; g.fillText(localCode[i], 0, 0); g.restore(); }
      for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(Math.random() * 190, Math.random() * 60, 1.5, 1.5); } img.src = cv.toDataURL(); token = "local"; err.textContent = ""; wrap.classList.remove("bad"); };
    box.jsCode = jsCode;
    const load = async () => {
      clearTimeout(timer); img.classList.add("ld"); inp.value = ""; wrap.classList.remove("bad", "ok"); err.textContent = ""; re.disabled = true; re.classList.add("spin");
      try { const r = await window.bvpApi("GET", "/captcha"); if (r.ok) { img.src = r.data.image; token = r.data.token; timer = setTimeout(load, (r.data.expiresIn - 30) * 1000); } else { jsCode(); } }
      catch (e) { jsCode(); }
      img.classList.remove("ld"); re.disabled = false; re.classList.remove("spin");
    };
    box.reload = load; re.addEventListener("click", () => { load(); inp.focus(); });
    if ("IntersectionObserver" in window) { const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); load(); } }, { rootMargin: "200px" }); io.observe(box); } else load();
  }

  // ---------- one form
  function setup(form) {
    const out = $(".msg", form), steps = $$(".step", form), isStep = steps.length > 0;
    let cur = 0, dirty = false, done = false;
    $$("input,select,textarea", form).forEach(el => { if (el.type === "hidden" || el.classList.contains("hp")) return; const f = el.closest(".fld"); if (f && !$(".err", f)) { const e = mk("span", "err"); e.dataset.err = el.name; f.append(e); } if (f) { const e = $(".err", f); if (!e.id) e.id = "e-" + (el.id || el.name) + Math.random().toString(36).slice(2, 5); e.setAttribute("aria-live", "polite"); } if (f && el.required) f.classList.add("req"); });
    $$("[data-captcha]", form).forEach(b => captcha(b, form));
    // phone: digits only, drop +91
    $$('[data-v="phone"]', form).forEach(el => { el.inputMode = "numeric"; el.maxLength = 14; el.addEventListener("input", () => { let d = el.value.replace(/\D/g, ""); if (d.length > 10) d = d.replace(/^(91|0)/, "").slice(0, 10); if (el.value !== d) el.value = d; }); });
    $$('[data-v="dob"]', form).forEach(el => { const n = new Date(); el.max = n.toISOString().slice(0, 10); n.setFullYear(n.getFullYear() - 25); el.min = n.toISOString().slice(0, 10); });
    // counters
    $$("[data-count]", form).forEach(t => { const c = mk("span", "cnt"); t.closest(".fld").append(c); const up = () => { c.textContent = t.value.length + " / " + t.maxLength; c.classList.toggle("warn", t.value.length > t.maxLength * .9); }; t.addEventListener("input", up); up(); t.addEventListener("reset", up); });
    // live validation
    const onEvt = el => { el.dataset.touched = "1"; applyRules(form); checkField(el); dirty = true; if (isStep) save(); };
    form.addEventListener("input", e => { const el = e.target; if (!el.name || el.classList.contains("hp")) return; if (el.dataset.touched || el.type === "checkbox" || el.type === "radio" || el.tagName === "SELECT") onEvt(el); else { applyRules(form); } });
    form.addEventListener("focusout", e => { const el = e.target; if (el.name && el.matches("input,select,textarea") && !el.classList.contains("hp") && el.value !== undefined) { if (el.type === "radio") return; el.dataset.touched = "1"; checkField(el); } });
    form.addEventListener("change", e => { const el = e.target; if (el.name) { applyRules(form); if (el.type === "radio" || el.tagName === "SELECT") { el.dataset.touched = "1"; checkField(el); } } });
    applyRules(form);

    // ----- steps
    const rail = $$(".rail li", form.closest(".admwrap") || form), bar = $(".pbar i", form.closest(".admwrap") || form), pct = $(".pct", form.closest(".admwrap") || form);
    const stepFields = n => $$("input,select,textarea", steps[n]).filter(e => e.name && !e.classList.contains("hp"));
    function validateStep(n) { let first = null, count = 0; stepFields(n).forEach(el => { el.dataset.touched = "1"; const m = checkField(el, true); if (m) { count++; if (!first) first = el; } }); if (first) { first.focus({ preventScroll: false }); (first.closest(".fld") || first).scrollIntoView({ block: "center", behavior: "smooth" }); } return count; }
    function go(n, quiet) {
      cur = Math.max(0, Math.min(steps.length - 1, n)); steps.forEach((s, i) => { s.hidden = i !== cur; s.classList.toggle("on", i === cur); });
      rail.forEach((li, i) => { li.classList.toggle("on", i === cur); li.classList.toggle("done", i < cur); if (i === cur) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current"); });
      if (bar) bar.style.setProperty("--w", ((cur + 1) / steps.length * 100) + "%"); if (pct) pct.textContent = "Step " + (cur + 1) + " of " + steps.length;
      $$("[data-prev]", form).forEach(b => { b.hidden = cur === 0; }); $$("[data-next]", form).forEach(b => { b.hidden = cur === steps.length - 1; }); $$("[data-submit]", form).forEach(b => { b.hidden = cur !== steps.length - 1; });
      if (steps[cur].dataset.review) review();
      if (!quiet) { (form.closest(".admwrap") || form).scrollIntoView({ behavior: "smooth", block: "start" }); const h = $("h2,h3", steps[cur]); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
    }
    function review() {
      const box = $("[data-review-box]", form); if (!box) return; box.textContent = "";
      steps.forEach((s, i) => {
        if (s.dataset.review) return; const g = mk("section", "rv-g"), hd = mk("div", "rv-h"); hd.append(mk("h4", "", s.dataset.title || "Step " + (i + 1)), (() => { const b = mk("button", "lnk", "Edit"); b.type = "button"; b.addEventListener("click", () => go(i)); return b; })()); g.append(hd);
        const dl = mk("dl");
        $$(".fld", s).forEach(f => { if (f.hidden || f.closest(".dyn[hidden]")) return; const inp = $("input:not([type=radio]):not([type=checkbox]),select,textarea", f) || $("input[type=radio]:checked", f); if (!inp || inp.disabled) return; let val = inp.tagName === "SELECT" ? (inp.selectedOptions[0] ? inp.selectedOptions[0].textContent : "") : inp.value; if (inp.type === "date" && val) val = new Date(val + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }); if (!val) return; const lb = $("legend", f) || $("label", f); dl.append(mk("dt", "", (lb ? lb.childNodes[0].textContent : inp.name).trim()), mk("dd", "", val)); });
        g.append(dl); box.append(g);
      });
    }
    const KEY = "bvp-draft-" + (form.dataset.draft || "");
    function save() { if (!form.dataset.draft || !window.bvpStore) return; try { const o = {}; $$("input,select,textarea", form).forEach(el => { if (!el.name || /captcha|declaration|website/.test(el.name)) return; if (el.type === "radio") { if (el.checked) o[el.name] = el.value; } else o[el.name] = el.value; }); window.bvpStore.write(KEY, o, 7); } catch (e) { /* ignore */ } }
    function restore() { if (!form.dataset.draft || !window.bvpStore) return; try { const o = window.bvpStore.read(KEY); if (!o || !Object.values(o).some(v => v)) return; Object.keys(o).forEach(k => { $$('[name="' + k + '"]', form).forEach(el => { if (el.type === "radio") el.checked = el.value === o[k]; else el.value = o[k]; }); }); applyRules(form); toast("We restored the details you entered earlier. Please check them before submitting.", "info", { title: "Draft restored" }); } catch (e) { /* ignore */ } }
    if (isStep) {
      restore(); go(0, true);
      $$("[data-next]", form).forEach(b => b.addEventListener("click", () => { applyRules(form); const bad = validateStep(cur); if (bad) { toast(bad === 1 ? "Please fix the highlighted field to continue." : "Please fix " + bad + " highlighted fields to continue.", "error", { title: "Some details need attention" }); return; } toast("Step " + (cur + 1) + " saved.", "success", { ms: 1600 }); go(cur + 1); }));
      $$("[data-prev]", form).forEach(b => b.addEventListener("click", () => go(cur - 1)));
      rail.forEach((li, i) => li.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); li.click(); } }));
      rail.forEach((li, i) => li.addEventListener("click", () => { if (i <= cur) go(i); else { let ok = true; for (let k = cur; k < i; k++) { applyRules(form); if (validateStep(k)) { go(k); ok = false; toast("Complete this step first.", "warn"); break; } } if (ok) go(i); } }));
      form.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("input:not([type=submit])") && cur < steps.length - 1) { e.preventDefault(); $("[data-next]", form).click(); } });
      addEventListener("beforeunload", e => { if (dirty && !done) { e.preventDefault(); e.returnValue = ""; } });
    }

    // ----- submit
    const okc = $(".okc", form.parentElement) || $(".okc", form);
    form.addEventListener("submit", async e => {
      e.preventDefault(); applyRules(form); if (out) { out.hidden = true; out.className = "msg"; }
      let bad = 0, firstStep = -1;
      const groups = isStep ? steps.map((_, i) => i) : [-1];
      groups.forEach(i => { const list = i < 0 ? $$("input,select,textarea", form).filter(x => x.name && !x.classList.contains("hp")) : stepFields(i); list.forEach(el => { el.dataset.touched = "1"; if (checkField(el, true)) { bad++; if (firstStep < 0) firstStep = i; } }); });
      if (bad) { if (isStep && firstStep >= 0 && firstStep !== cur) go(firstStep); const f = $(".fld.bad input,.fld.bad select,.fld.bad textarea", form); if (f) f.focus(); toast("Please fix " + (bad === 1 ? "the highlighted field" : bad + " highlighted fields") + " and try again.", "error", { title: "Form not submitted" }); return; }
      const data = {}; new FormData(form).forEach((v, k) => { data[k] = String(v); });
      if (data.firstName !== undefined) data.name = (data.firstName + " " + (data.lastName || "")).trim();
      const cb = $("[data-captcha]", form); if (cb) data.captchaToken = cb.token();
      if (cb && cb.localOk && !cb.localOk()) { toast("The security code does not match. Try the new code.", "warn"); cb.jsCode(); return; }
      if (cb && !data.captchaToken) { toast("The security code is not loaded yet. Tap the refresh button.", "warn"); if (cb.reload) cb.reload(); return; }
      const btns = $$('button[type="submit"]', form); btns.forEach(b => { b.disabled = true; b.classList.add("busy"); });
      try {
        const r = await window.bvpApi("POST", form.dataset.api, data);
        if (r.ok) {
          done = true; if (window.bvpStore) { window.bvpStore.del(KEY); window.bvpStore.addSubmission({ ref: r.data.reference, kind: form.dataset.draft ? "Admission" : (data.type || "Enquiry") }); window.bvpStore.renderSubs(); }
          toast((form.dataset.ok || "Submitted.") + " Reference: " + r.data.reference, "success", { title: "Sent successfully", ms: 7000 });
          if (okc) { $$("[data-ref]", okc).forEach(x => { x.textContent = r.data.reference; }); form.hidden = true; okc.hidden = false; okc.classList.add("in"); (form.closest(".admwrap") || okc).scrollIntoView({ behavior: "smooth", block: "start" }); const h = $("h2,h3", okc); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
          else if (out) { out.textContent = (form.dataset.ok || "Submitted.") + " Reference: " + r.data.reference; out.classList.add("ok"); out.hidden = false; }
          form.reset(); $$("[data-touched]", form).forEach(x => delete x.dataset.touched); $$(".fld", form).forEach(f => f.classList.remove("ok", "bad")); applyRules(form);
        } else {
          const f = r.data.fields || {}; let fs = -1;
          Object.keys(f).forEach(k => { const el = form.querySelector('[name="' + k + '"], [name="captchaAnswer"][data-err-for="' + k + '"]') || (k === "captcha" ? form.querySelector('[name="captchaAnswer"]') : (k === "name" ? form.querySelector('[name="firstName"]') : null)); if (el) { el.dataset.touched = "1"; show(el, f[k], true); const si = steps.findIndex(s => s.contains(el)); if (si >= 0 && (fs < 0 || si < fs)) fs = si; } else { const sp = form.querySelector('[data-err="' + k + '"]'); if (sp) sp.textContent = f[k]; } });
          if (isStep && fs >= 0) go(fs); const first = $(".fld.bad input,.fld.bad select,.fld.bad textarea", form); if (first) first.focus();
          toast(r.data.error || "Could not submit. Please try again.", r.status === 429 ? "warn" : "error", { title: r.status === 429 ? "Please wait" : "Not submitted" });
          if (cb && cb.reload) cb.reload();
        }
      } catch (er) { toast("Network problem. Check your internet and try again.", "error", { title: "Not submitted" }); }
      btns.forEach(b => { b.disabled = false; b.classList.remove("busy"); });
    });
    if (okc) $$("[data-again]", okc).forEach(b => b.addEventListener("click", () => { okc.hidden = true; form.hidden = false; done = false; if (isStep) go(0); const cb = $("[data-captcha]", form); if (cb && cb.reload) cb.reload(); }));
    $$("[data-copy]", okc || document.createElement("div")).forEach(b => b.addEventListener("click", async () => { const ref = $("[data-ref]", okc).textContent; try { await navigator.clipboard.writeText(ref); toast("Reference number copied.", "success", { ms: 2000 }); } catch (er) { toast("Please copy the number manually: " + ref, "info"); } }));
    form.addEventListener("reset", () => { setTimeout(() => { applyRules(form); $$("[data-count]", form).forEach(t => t.dispatchEvent(new Event("input"))); }, 0); });
  }
  $$("form[data-api]").forEach(setup);
  window.bvpForms = { setup, reloadCaptcha: form => { const b = form && $("[data-captcha]", form); if (b && b.reload) b.reload(); } };
})();
