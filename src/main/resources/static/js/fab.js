"use strict";
// Floating assistant: one button that opens Chat, WhatsApp, Call and a quick contact form (with captcha).
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const fab = $("#fab"), main = $("#fabm"), menu = $("#fabmenu"), qcb = $("#qcb"), qc = $("#qc"), form = qc && $("form", qc);
  if (!fab || !main) return;
  const setMenu = o => { fab.classList.toggle("open", o); main.setAttribute("aria-expanded", String(o)); main.setAttribute("aria-label", o ? "Close help menu" : "Open help menu"); };
  main.addEventListener("click", e => { e.stopPropagation(); setMenu(!fab.classList.contains("open")); });
  document.addEventListener("click", e => { if (!fab.contains(e.target)) setMenu(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") { if (qc.classList.contains("on")) closeQC(); else if (fab.classList.contains("open")) { setMenu(false); main.focus(); } } });
  menu.addEventListener("click", e => { if (e.target.closest("a")) setMenu(false); });
  const chatBtn = $("#cb"); if (chatBtn) chatBtn.addEventListener("click", () => setMenu(false));

  function openQC(pre) {
    const chatWin = $("#cw"); if (chatWin && chatWin.classList.contains("on")) $("#cx").click();
    setMenu(false); qc.classList.add("on"); qcb.setAttribute("aria-expanded", "true");
    if (pre && form) {
      if (pre.type && form.elements.type) form.elements.type.value = pre.type;
      if (pre.message && form.elements.message) { form.elements.message.value = pre.message.slice(0, 1000); form.elements.message.dispatchEvent(new Event("input", { bubbles: true })); }
    }
    if (window.bvpForms) window.bvpForms.reloadCaptcha(form);
    setTimeout(() => { const f = form && form.elements.firstName; if (f) f.focus(); }, 150);
  }
  function closeQC() { qc.classList.remove("on"); qcb.setAttribute("aria-expanded", "false"); main.focus(); }
  qcb.addEventListener("click", () => (qc.classList.contains("on") ? closeQC() : openQC()));
  $("#qcx").addEventListener("click", closeQC);
  window.bvpOpenContact = openQC; window.bvpCloseContact = () => { qc.classList.remove("on"); qcb.setAttribute("aria-expanded", "false"); };
  document.querySelectorAll("[data-open-contact]").forEach(b => b.addEventListener("click", e => { e.preventDefault(); openQC({ type: b.dataset.type, message: b.dataset.message }); }));
  document.querySelectorAll("[data-open-chat]").forEach(b => b.addEventListener("click", () => { const cb = $("#cb"); if (cb && !$("#cw").classList.contains("on")) cb.click(); }));
  document.addEventListener("bvp:chat", e => { if (e.detail) setMenu(false); });
  // a small nudge after a few seconds so visitors notice the assistant (once per session)
  try { if (!sessionStorage.getItem("bvp-nudge") && !matchMedia("(prefers-reduced-motion: reduce)").matches) { setTimeout(() => { fab.classList.add("nudge"); sessionStorage.setItem("bvp-nudge", "1"); setTimeout(() => fab.classList.remove("nudge"), 6000); }, 6000); } } catch (e) { /* storage blocked */ }
})();
