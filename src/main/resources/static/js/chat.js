"use strict";
// School assistant widget (bottom right). Replies are typed out letter by letter; all text is inserted with textContent.
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const btn = $("#cb"), win = $("#cw"), box = $("#cm"), form = $("#cf"), inp = $("#ci"), chips = $("#cc");
  if (!btn) return;
  const history = []; let busy = false, started = false, pending = "";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const add = (cls, text) => { const d = document.createElement("div"); d.className = "m " + cls; d.textContent = text; box.append(d); box.scrollTop = box.scrollHeight; return d; };
  const typeOut = (el, text) => new Promise(res => {
    if (reduce) { el.textContent = text; res(); return; }
    let i = 0; el.classList.add("cur");
    const step = () => { i = Math.min(text.length, i + 2); el.textContent = text.slice(0, i); box.scrollTop = box.scrollHeight; if (i < text.length) setTimeout(step, 18); else { el.classList.remove("cur"); res(); } };
    step();
  });
  const dots = () => { const d = document.createElement("div"); d.className = "m b dt"; for (let i = 0; i < 3; i++) d.append(document.createElement("i")); box.append(d); box.scrollTop = box.scrollHeight; return d; };

  async function send(text) {
    text = text.trim(); if (!text || busy) return;
    busy = true; chips.hidden = true; add("u", text); history.push({ role: "user", content: text }); const d = dots();
    try {
      const r = await window.bvpApi("POST", "/chat", { messages: history.slice(-6) });
      d.remove(); const el = add("b", "");
      if (r.ok) { await typeOut(el, r.data.reply); history.push({ role: "assistant", content: r.data.reply }); if (r.data.canForward) { pending = text; fwd(); } }
      else await typeOut(el, r.data.error || "Sorry, I could not answer. Please call 9794377052.");
    } catch (e) { d.remove(); await typeOut(add("b", ""), "Network problem. Please try again."); }
    busy = false;
  }

  function fwd() {
    const row = document.createElement("div"); row.className = "chips"; row.style.padding = "0";
    const b = document.createElement("button"); b.type = "button"; b.textContent = "Send this request to the school office";
    b.addEventListener("click", () => { row.remove(); if (window.bvpOpenContact) window.bvpOpenContact({ type: "website-request", message: "Website change request: " + pending }); });
    row.append(b); box.append(row); box.scrollTop = box.scrollHeight;
  }

  const open = () => { win.classList.add("on"); btn.setAttribute("aria-expanded", "true"); inp.focus(); if (!started) { started = true; typeOut(add("b", ""), "Namaste! Main Bal Vidyalaya Prasadpur ka assistant hoon. Admission, classes, fees, login ya website me kuch badalna ho, poochhiye."); } };
  const close = () => { win.classList.remove("on"); btn.setAttribute("aria-expanded", "false"); (document.querySelector("#fabm") || btn).focus(); };
  btn.addEventListener("click", () => { if (win.classList.contains("on")) close(); else { if (window.bvpCloseContact) window.bvpCloseContact(); open(); } document.dispatchEvent(new CustomEvent("bvp:chat", { detail: win.classList.contains("on") })); });
  $("#cx").addEventListener("click", close);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && win.classList.contains("on")) close(); });
  form.addEventListener("submit", e => { e.preventDefault(); const t = inp.value; inp.value = ""; send(t); });
  chips.querySelectorAll("button").forEach(b => b.addEventListener("click", () => send(b.textContent)));
})();
