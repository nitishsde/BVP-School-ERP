"use strict";
// Auto-suggestion dropdown for inputs with data-suggest="villages|occupations|schools|classes|email".
(function () {
  const C = window.BVP || {}, S = C.suggest || {};
  let uid = 0;
  document.querySelectorAll("input[data-suggest]").forEach(inp => {
    const kind = inp.dataset.suggest, id = "sg" + (++uid), box = document.createElement("ul");
    box.className = "sg"; box.id = id; box.setAttribute("role", "listbox"); box.hidden = true;
    inp.setAttribute("role", "combobox"); inp.setAttribute("aria-autocomplete", "list"); inp.setAttribute("aria-controls", id); inp.setAttribute("aria-expanded", "false"); inp.autocomplete = "off";
    inp.parentElement.classList.add("sgw"); inp.parentElement.append(box);
    let items = [], act = -1;
    const options = () => {
      const v = inp.value;
      if (kind === "email") {
        const at = v.indexOf("@"); if (at < 1) return []; const user = v.slice(0, at), part = v.slice(at + 1).toLowerCase();
        return (S.emailDomains || []).filter(d => d.startsWith(part) && d !== part).map(d => ({ value: user + "@" + d, label: user + "@" + d, hl: "" }));
      }
      const q = v.trim().toLowerCase(), list = S[kind] || [];
      return list.filter(x => !q || x.toLowerCase().includes(q)).filter(x => x.toLowerCase() !== q).sort((a, b) => (a.toLowerCase().startsWith(q) ? 0 : 1) - (b.toLowerCase().startsWith(q) ? 0 : 1)).slice(0, 6).map(x => ({ value: x, label: x, hl: q }));
    };
    const close = () => { box.hidden = true; inp.setAttribute("aria-expanded", "false"); inp.removeAttribute("aria-activedescendant"); act = -1; };
    const pick = o => { inp.value = o.value; close(); inp.dispatchEvent(new Event("input", { bubbles: true })); inp.dispatchEvent(new Event("change", { bubbles: true })); inp.focus(); };
    const setAct = n => { act = (n + items.length) % items.length; [...box.children].forEach((li, i) => { li.setAttribute("aria-selected", String(i === act)); if (i === act) { inp.setAttribute("aria-activedescendant", li.id); li.scrollIntoView({ block: "nearest" }); } }); };
    const open = () => {
      items = options(); box.textContent = ""; if (!items.length) { close(); return; }
      items.forEach((o, i) => {
        const li = document.createElement("li"); li.id = id + "-" + i; li.setAttribute("role", "option"); li.setAttribute("aria-selected", "false");
        const t = o.label, k = o.hl ? t.toLowerCase().indexOf(o.hl) : -1;
        if (k >= 0) { li.append(document.createTextNode(t.slice(0, k))); const b = document.createElement("b"); b.textContent = t.slice(k, k + o.hl.length); li.append(b, document.createTextNode(t.slice(k + o.hl.length))); } else li.textContent = t;
        li.addEventListener("pointerdown", e => { e.preventDefault(); pick(o); }); box.append(li);
      });
      box.hidden = false; inp.setAttribute("aria-expanded", "true"); act = -1;
    };
    inp.addEventListener("input", open); inp.addEventListener("focus", () => { if (kind !== "email") open(); }); inp.addEventListener("blur", () => setTimeout(close, 120));
    inp.addEventListener("keydown", e => {
      if (box.hidden) { if (e.key === "ArrowDown") { open(); e.preventDefault(); } return; }
      if (e.key === "ArrowDown") { setAct(act + 1); e.preventDefault(); } else if (e.key === "ArrowUp") { setAct(act - 1); e.preventDefault(); }
      else if (e.key === "Enter" && act >= 0) { pick(items[act]); e.preventDefault(); } else if (e.key === "Escape") { close(); e.stopPropagation(); } else if (e.key === "Tab" && act >= 0) pick(items[act]);
    });
  });
  // quick-fill chips: <div class="qchips" data-for="message"><button data-text="...">
  document.querySelectorAll(".qchips").forEach(row => row.querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
    const t = row.closest("form").querySelector('[name="' + row.dataset.for + '"]'); if (!t) return;
    t.value = b.dataset.text; t.dispatchEvent(new Event("input", { bubbles: true })); t.focus();
    const type = b.dataset.type, sel = type && row.closest("form").querySelector('[name="type"]'); if (sel) sel.value = type;
  })));
})();
