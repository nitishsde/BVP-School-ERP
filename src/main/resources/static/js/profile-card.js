"use strict";
// Profile card for student, teacher and admin dashboards: photo upload and additional information.
// Everything the server sends is written with textContent, never as HTML.
(function () {
  const api = window.bvpApi;
  const el = (t, props, ...kids) => { const e = document.createElement(t); Object.assign(e, props || {}); kids.forEach(k => { if (k != null) e.append(k); }); return e; };
  const initials = n => (String(n || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("") || "?").toUpperCase();
  const BLOOD = ["", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

  async function uploadPhoto(file) {
    const fd = new FormData(); fd.append("file", file);
    try {
      const res = await fetch("/api/profile/photo", { method: "POST", credentials: "same-origin", headers: { "X-Requested-With": "bvp" }, body: fd });
      let j = {}; try { j = await res.json(); } catch (e) { /* not json */ }
      if (!res.ok && !j.error) j.error = res.status === 413 ? "The picture is too large (maximum 3 MB)." : "The picture could not be uploaded. Please try again.";
      return { ok: res.ok, data: j };
    } catch (e) { return { ok: false, data: { error: "The school server is not reachable right now." } }; }
  }

  window.bvpProfileCard = async function (host) {
    host.textContent = "";
    const r = await api("GET", "/profile/card");
    if (!r.ok) { host.append(el("p", { className: "fm bad", textContent: r.data.error || "Could not load the profile card." })); return; }
    const d = r.data, isStudent = d.role === "student";
    const card = el("div", { className: "pcard" });

    // ---- left: photo
    const av = el("div", { className: "pc-av" }), msg = el("p", { className: "fm pc-msg", role: "status" });
    const paint = () => {
      av.textContent = "";
      if (d.photo) av.append(el("img", { src: d.photo + "?v=" + Date.now(), alt: "Profile photo of " + (d.name || "user"), width: 140, height: 140 }));
      else av.append(el("span", { textContent: initials(d.name), "aria-hidden": "true" }));
    };
    paint();
    const file = el("input", { type: "file", accept: "image/jpeg,image/png", hidden: true, id: "pc-file" });
    const pick = el("button", { type: "button", className: "btn sm", textContent: d.photo ? "Change photo" : "Upload photo" });
    const del = el("button", { type: "button", className: "btn sm line", textContent: "Remove", hidden: !d.photo });
    pick.onclick = () => file.click();
    file.onchange = async () => {
      const f = file.files[0]; file.value = ""; if (!f) return;
      if (!/^image\/(jpeg|png)$/.test(f.type)) { msg.className = "fm pc-msg bad"; msg.textContent = "Only JPG or PNG pictures are allowed."; return; }
      if (f.size > 3 * 1024 * 1024) { msg.className = "fm pc-msg bad"; msg.textContent = "The picture must be smaller than 3 MB."; return; }
      pick.disabled = true; msg.className = "fm pc-msg"; msg.textContent = "Uploading...";
      const u = await uploadPhoto(f); pick.disabled = false;
      if (u.ok) { d.photo = u.data.photo; paint(); pick.textContent = "Change photo"; del.hidden = false; msg.className = "fm pc-msg ok"; msg.textContent = "Photo saved."; }
      else { msg.className = "fm pc-msg bad"; msg.textContent = u.data.error || "Upload failed."; }
    };
    del.onclick = async () => { const x = await api("DELETE", "/profile/photo"); if (x.ok) { d.photo = ""; paint(); pick.textContent = "Upload photo"; del.hidden = true; msg.className = "fm pc-msg ok"; msg.textContent = "Photo removed."; } };
    const left = el("div", { className: "pc-left" }, av, el("div", { className: "pc-btns" }, pick, del), file, msg,
      el("p", { className: "pc-hint", textContent: "JPG or PNG, up to 3 MB. The picture is cropped to a square." }));

    // ---- facts (read only school record)
    const facts = el("dl", { className: "pc-facts" });
    [["Login ID", d.username], ["Mobile", d.phone || "-"], ["Email", d.email || "-"]].concat(d.facts || []).forEach(f => facts.append(el("dt", { textContent: f[0] }), el("dd", { textContent: f[1] })));

    // ---- additional information form
    const F = {}, grid = el("div", { className: "pc-grid" });
    const add = (key, label, type, opts = {}) => {
      const id = "pc-" + key, wrap = el("div", { className: "pc-f" + (opts.wide ? " wide" : "") });
      let input;
      if (type === "textarea") input = el("textarea", { id, rows: 3, maxLength: opts.max || 500, value: d[key] || "" });
      else if (type === "select") { input = el("select", { id }); BLOOD.forEach(b => input.append(el("option", { value: b, textContent: b || "Select", selected: b === (d[key] || "") }))); }
      else input = el("input", { id, type: type || "text", maxLength: opts.max || 120, value: d[key] || "", inputMode: opts.mode || "text", placeholder: opts.ph || "" });
      const err = el("small", { className: "pc-err", id: id + "-e" }); input.setAttribute("aria-describedby", id + "-e");
      wrap.append(el("label", { htmlFor: id, textContent: label }), input, err); F[key] = { input, err }; grid.append(wrap);
    };
    add("about", "About me", "textarea", { wide: true, max: 500 });
    add("altPhone", "Alternate mobile", "tel", { max: 10, mode: "numeric", ph: "10 digit number" });
    add("emergencyContact", "Emergency contact", "tel", { max: 10, mode: "numeric", ph: "10 digit number" });
    add("bloodGroup", "Blood group", "select");
    if (!isStudent) { add("qualification", "Qualification", "text", { max: 120 }); add("experience", "Experience", "text", { max: 60, ph: "for example 8 years" }); }
    add("address", "Address", "textarea", { wide: true, max: 250 });
    add("otherInfo", "Other information (hobbies, achievements, notes)", "textarea", { wide: true, max: 500 });
    const save = el("button", { type: "button", className: "btn", textContent: "Save information" }), sm = el("p", { className: "fm", role: "status" });
    save.onclick = async () => {
      Object.values(F).forEach(f => { f.err.textContent = ""; f.input.removeAttribute("aria-invalid"); });
      const body = {}; Object.keys(F).forEach(k => { body[k] = F[k].input.value.trim(); });
      save.disabled = true; const x = await api("PUT", "/profile/extra", body); save.disabled = false;
      if (x.ok) { sm.className = "fm ok"; sm.textContent = "Saved."; return; }
      sm.className = "fm bad"; sm.textContent = x.data.error || "Could not save.";
      Object.entries(x.data.fields || {}).forEach(([k, v]) => { if (F[k]) { F[k].err.textContent = v; F[k].input.setAttribute("aria-invalid", "true"); } });
    };
    const right = el("div", { className: "pc-right" }, el("h4", { textContent: d.name || "" }), el("p", { className: "pc-role", textContent: (d.role || "").toUpperCase() }), facts,
      el("h5", { textContent: "Additional information" }), grid, el("div", { className: "pc-act" }, save, sm));
    card.append(left, right); host.append(card);
  };
})();
