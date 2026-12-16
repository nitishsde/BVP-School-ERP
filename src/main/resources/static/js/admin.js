"use strict";
// BVP ERP admin panel. Every call goes to /api/admin/** and the server checks the admin session each time;
// hiding a button here is only for convenience, it is never the protection.
(function () {
  const api = window.bvpApi, $ = (s, r) => (r || document).querySelector(s);
  const el = (tag, props, ...kids) => {
    const e = document.createElement(tag);
    if (props) for (const k in props) { const v = props[k]; if (v == null || v === false) continue; if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (v === true) e.setAttribute(k, ""); else e.setAttribute(k, v); }
    kids.flat().forEach(c => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return e;
  };
  const NS = "http://www.w3.org/2000/svg";
  const PATHS = { grid: "M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z", users: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M23 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75", user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
    key: "M21 2l-2 2 M11.4 11.6a5.5 5.5 0 1 1-7.8 7.8 5.5 5.5 0 0 1 7.8-7.8z M11.4 11.6L15.5 7.5 M15.5 7.5l3 3L22 7l-3-3", file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M16 13H8 M16 17H8", mail: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M22 6l-10 7L2 6",
    card: "M1 4h22v16H1z M1 10h22", bell: "M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9 M13.7 21a2 2 0 0 1-3.4 0", news: "M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2 M18 14h-8 M10 6h8v4h-8z", calendar: "M3 4h18v18H3z M16 2v4 M8 2v4 M3 10h18",
    book: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20 M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z", image: "M3 3h18v18H3z M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z M21 15l-5-5L5 21", shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z", clip: "M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2 M9 2h6v4H9z" };
  const icon = n => { const s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.setAttribute("class", "ic"); const p = document.createElementNS(NS, "path"); p.setAttribute("d", PATHS[n]); s.append(p); return s; };

  const CLASSES = ["LKG", "UKG", ...Array.from({ length: 10 }, (_, i) => "Class " + (i + 1)), "Class 11 Science", "Class 11 Commerce", "Class 11 Arts", "Class 12 Science", "Class 12 Commerce", "Class 12 Arts"];
  const inr = n => "\u20B9" + Number(n || 0).toLocaleString("en-IN");
  const dmy = s => { if (!s) return "-"; const d = new Date(String(s).replace(" ", "T")); return isNaN(d) ? String(s) : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); };
  const dt = s => { if (!s) return "-"; const d = new Date(String(s).replace(" ", "T")); return isNaN(d) ? String(s) : d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }); };
  const mon = ym => { const d = new Date(ym + "-01T00:00:00"); return isNaN(d) ? ym : d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }); };

  // ---------------------------------------------------------------- core helpers
  async function call(method, path, body) {
    const r = await api(method, path, body);
    if (r.status === 401) { location.replace("admin-login.html"); }
    return r;
  }
  function toast(msg, kind) { const t = el("div", { class: kind || "", text: msg }); $("#toast").append(t); setTimeout(() => t.remove(), 4200); }
  function modal(title, body, o) {
    o = o || {}; let m;
    const close = () => { m.remove(); document.removeEventListener("keydown", esc); };
    const esc = e => { if (e.key === "Escape") close(); };
    const foot = el("footer", null, (o.buttons || []).map(b => el("button", { class: "btn " + (b.cls || "line"), type: "button", text: b.label, onclick: () => b.run(api2) })));
    m = el("div", { class: "md", role: "dialog", "aria-modal": "true", "aria-label": title, onclick: e => { if (e.target === m) close(); } },
      el("div", { class: "mb2" + (o.wide ? " wide" : "") }, el("header", null, el("h2", { text: title }), el("button", { class: "x", type: "button", "aria-label": "Close", text: "\u00D7", onclick: close })), el("div", { class: "bd2" }, body), (o.buttons || []).length ? foot : null));
    const api2 = { close, root: m }; document.body.append(m); document.addEventListener("keydown", esc); return api2;
  }
  function confirmBox(msg, label, run) { modal("Please confirm", el("p", { text: msg }), { buttons: [{ label: "Cancel", run: m => m.close() }, { label, cls: "bad", run: async m => { await run(); m.close(); } }] }); }
  const badge = (t, k) => el("span", { class: "bd " + k, text: t });
  const live = v => Number(v) === 1 ? badge("Live", "ok") : badge("Hidden", "no");
  function table(cols, rows, empty) {
    const body = el("tbody");
    rows.forEach(r => body.append(el("tr", null, cols.map(c => { const v = c.f(r); return el("td", { class: c.cls || "" }, v == null ? "" : v); }))));
    if (!rows.length) body.append(el("tr", null, el("td", { colspan: cols.length, class: "empty", text: empty || "Nothing to show." })));
    return el("div", { class: "tw" }, el("table", null, el("thead", null, el("tr", null, cols.map(c => el("th", { text: c.h })))), body));
  }
  function pager(total, page, size, go) {
    const pages = Math.max(1, Math.ceil(total / size));
    return el("div", { class: "pgn" }, el("button", { class: "btn line sm", type: "button", text: "Previous", disabled: page <= 1, onclick: () => go(page - 1) }), el("span", { text: "Page " + page + " of " + pages + " (" + total + " records)" }), el("button", { class: "btn line sm", type: "button", text: "Next", disabled: page >= pages, onclick: () => go(page + 1) }));
  }
  const sel = (opts, cur, on, label) => el("select", { "aria-label": label || "Filter", onchange: e => on(e.target.value) }, opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return el("option", { value: v, text: t, selected: String(v) === String(cur) }); }));
  const btn = (text, run, cls) => el("button", { class: "btn sm " + (cls || "line"), type: "button", text, onclick: run });
  function form(spec, vals) {
    const inputs = {}, errs = {}, node = el("div", { class: "fg2" });
    spec.forEach(f => {
      let v = vals ? vals[f.k] : ""; if (v == null) v = "";
      let inp;
      if (f.type === "select") inp = el("select", { name: f.k }, f.opts.map(o => el("option", { value: o, text: o || "Select", selected: String(v) === String(o) })));
      else if (f.type === "textarea") { inp = el("textarea", { name: f.k, maxlength: f.max || 1000 }); inp.value = v; }
      else if (f.type === "checkbox") { inp = el("input", { type: "checkbox", name: f.k }); inp.checked = v === true || Number(v) === 1 || (vals == null && f.def === true); }
      else { inp = el("input", { type: f.type || "text", name: f.k, maxlength: f.max || 200, placeholder: f.ph || "" }); inp.value = v; if (f.type === "number") { inp.min = 0; } }
      const e = el("span", { class: "fe" }); inputs[f.k] = inp; errs[f.k] = e;
      node.append(f.type === "checkbox" ? el("label", { class: "fl chk" + (f.full ? " full" : "") }, inp, f.label) : el("label", { class: "fl" + (f.full ? " full" : "") }, f.label + (f.req ? " *" : ""), inp, e));
    });
    return { node, get() { const o = {}; spec.forEach(f => { o[f.k] = f.type === "checkbox" ? inputs[f.k].checked : inputs[f.k].value; }); return o; }, errors(m) { spec.forEach(f => { errs[f.k].textContent = (m && m[f.k]) || ""; }); } };
  }
  function csvDownload(name, rows) {
    const cell = x => { let s = x == null ? "" : String(x); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const blob = new Blob(["\uFEFF" + rows.map(r => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }), u = URL.createObjectURL(blob), a = el("a", { href: u, download: name });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 3000);
  }
  const smsNote = x => x === "queued" ? "SMS with the login details is being sent to the registered mobile number." : x === "no-mobile" ? "No valid mobile number is saved, so no SMS was sent. Please tell the person yourself." : "";
  function showCreds(title, list) {
    const one = list.length === 1;
    const body = el("div", null, el("p", { text: "Give these details to the student or teacher. The password is shown only now and cannot be seen again; if it is lost, make a new one." }),
      one ? el("div", { class: "cred" }, el("div", { text: list[0].name || "" }), el("div", null, "User ID: ", el("code", { text: list[0].username })), el("div", null, "Password: ", el("code", { text: list[0].password })), list[0].sms ? el("div", { class: "note", text: smsNote(list[0].sms) }) : null)
        : table([{ h: "Name", f: r => r.name }, { h: "Class", f: r => r.cls ? r.cls + " " + r.section + " / " + r.rollNo : "" }, { h: "User ID", f: r => el("code", { text: r.username }) }, { h: "Password", f: r => el("code", { text: r.password }) }, { h: "SMS", f: r => r.sms === "queued" ? "Sent" : r.sms === "no-mobile" ? "No mobile" : "" }], list));
    modal(title, body, { wide: !one, buttons: [{ label: "Copy", run: () => { const t = list.map(c => (c.name || "") + " | " + c.username + " | " + c.password).join("\n"); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast("Copied", "ok")).catch(() => toast("Copy is not available here. Use Download CSV.", "bad")); } },
      { label: "Download CSV", run: () => csvDownload("logins.csv", [["Name", "Class", "Section", "Roll", "User ID", "Password"]].concat(list.map(c => [c.name, c.cls || "", c.section || "", c.rollNo || "", c.username, c.password]))) }, { label: "Print", run: () => window.print() }, { label: "Close", cls: "", run: m => m.close() }] });
  }
  async function pdf(path, name) { const r = await window.bvpDownload("GET", path, null, name); toast(r.ok ? "Downloaded. Document number " + (r.docNo || "") : r.error, r.ok ? "ok" : "bad"); }

  // ---------------------------------------------------------------- dashboard
  async function dashboard(root) {
    const r = await call("GET", "/admin/dashboard"); if (!r.ok) return root.append(el("p", { class: "empty", text: r.data.error || "Could not load." }));
    const k = r.data.kpi, c = r.data.charts;
    root.append(el("div", { class: "kp" },
      el("div", { class: "kc" }, el("small", { text: "Active students" }), el("b", { text: k.students })), el("div", { class: "kc" }, el("small", { text: "Teachers" }), el("b", { text: k.teachers })),
      el("div", { class: "kc g" }, el("small", { text: "Student logins made" }), el("b", { text: k.studentLogins })), el("div", { class: "kc a" }, el("small", { text: "New admission forms" }), el("b", { text: k.newAdmissions })),
      el("div", { class: "kc a" }, el("small", { text: "New enquiries" }), el("b", { text: k.newEnquiries })), el("div", { class: "kc g" }, el("small", { text: "Fees collected" }), el("b", { text: inr(k.feeCollected) })),
      el("div", { class: "kc r" }, el("small", { text: "Fees due" }), el("b", { text: inr(k.feeDue) })), el("div", { class: "kc" }, el("small", { text: "Average attendance" }), el("b", { text: k.attendance + "%" }))));
    const cv = () => el("canvas", { height: 240 }), box = (t, canvas) => el("div", { class: "cd" }, el("h3", { text: t }), canvas);
    const a = cv(), b = cv(), d = cv(), e = cv(), f = cv(), g = cv();
    root.append(el("div", { class: "gr" }, box("Students by class", a), box("Fees collected by month", b), box("Attendance by month (%)", d), box("Gender", e), box("Fee records", f), box("Enquiries by type", g)));
    window.bvpChart.bars(a, c.byClass.map(x => ({ label: x.label.replace("Class ", "C").replace(" Science", " Sc").replace(" Commerce", " Cm"), value: x.value })));
    window.bvpChart.bars(b, c.collection.map(x => ({ label: mon(x.label), value: x.value })), { color: "#2a7a4b", format: n => n >= 100000 ? (n / 100000).toFixed(1) + "L" : Math.round(n / 1000) + "k" });
    window.bvpChart.line(d, c.attendance.map(x => ({ label: mon(x.label), value: x.value })), { max: 100, format: n => Math.round(n) + "%" });
    window.bvpChart.donut(e, c.gender, { height: 200 }); window.bvpChart.donut(f, c.feeStatus.map(x => ({ label: x.label === "PAID" ? "Paid" : "Due", value: x.value })), { height: 200 });
    window.bvpChart.donut(g, c.enquiries.length ? c.enquiries : [{ label: "None", value: 0 }], { height: 200 });
    root.append(el("div", { class: "cd" }, el("h3", { text: "Latest admission forms" }), table([{ h: "Reference", f: x => x.ref }, { h: "Student", f: x => x.name }, { h: "Class", f: x => x.cls }, { h: "Received", f: x => dt(x.at) }, { h: "Status", f: x => badge(x.status, x.status === "new" ? "warn" : "ok") }], r.data.recent, "No admission forms yet.")));
  }

  // ---------------------------------------------------------------- students
  const STUDENT_FIELDS = [
    { k: "name", label: "Student name", req: true, max: 100 }, { k: "fatherName", label: "Father's name", req: true, max: 100 }, { k: "motherName", label: "Mother's name", max: 100 },
    { k: "gender", label: "Gender", type: "select", opts: ["", "Male", "Female", "Other"], req: true }, { k: "dob", label: "Date of birth", type: "date", req: true }, { k: "cls", label: "Class", type: "select", opts: [""].concat(CLASSES), req: true },
    { k: "section", label: "Section", type: "select", opts: ["A", "B", "C", "D"] }, { k: "rollNo", label: "Roll number", type: "number", req: true, max: 4 }, { k: "phone", label: "Mobile number", type: "tel", req: true, max: 15 },
    { k: "altPhone", label: "Alternate mobile", type: "tel", max: 15 }, { k: "email", label: "Email", type: "email", max: 120 }, { k: "village", label: "Village / town", req: true, max: 80 },
    { k: "address", label: "Address", req: true, max: 250, full: true }, { k: "pincode", label: "PIN code", max: 6 }, { k: "bloodGroup", label: "Blood group", type: "select", opts: ["", "A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"] },
    { k: "category", label: "Category", type: "select", opts: ["", "General", "OBC", "SC", "ST"] }, { k: "prevSchool", label: "Previous school", max: 100 }, { k: "admissionDate", label: "Admission date", type: "date" },
    { k: "pickupPoint", label: "Bus pick-up point", max: 100 }, { k: "status", label: "Status", type: "select", opts: ["ACTIVE", "LEFT", "PASSED"] }, { k: "transport", label: "Uses school bus", type: "checkbox" }];

  function studentForm(id, vals, done) {
    const f = form(STUDENT_FIELDS, vals || { section: "A", status: "ACTIVE", admissionDate: new Date().toISOString().slice(0, 10) });
    modal(id ? "Edit student" : "Add student", f.node, { wide: true, buttons: [{ label: "Cancel", run: m => m.close() }, { label: "Save", cls: "", run: async m => {
      const r = await call(id ? "PUT" : "POST", "/admin/students" + (id ? "/" + id : ""), f.get()); f.errors(r.data.fields);
      if (r.ok) { toast(id ? "Student updated" : "Student added. ID " + (r.data.code || ""), "ok"); m.close(); done(); } else toast(r.data.error || "Could not save.", "bad"); } }] });
  }

  async function studentView(id, done) {
    const r = await call("GET", "/admin/students/" + id); if (!r.ok) return toast(r.data.error || "Not found.", "bad");
    const s = r.data, rows = [["Student ID", s.code], ["Name", s.name], ["Father", s.fatherName], ["Mother", s.motherName], ["Gender", s.gender], ["Date of birth", dmy(s.dob)], ["Class", s.cls + " " + s.section + " / Roll " + s.rollNo], ["Mobile", s.phone], ["Alternate mobile", s.altPhone], ["Email", s.email], ["Address", s.address + ", " + s.village + " " + (s.pincode || "")], ["Blood group", s.bloodGroup], ["Category", s.category], ["Previous school", s.prevSchool], ["Admission date", dmy(s.admissionDate)], ["School bus", Number(s.transport) === 1 ? "Yes, " + (s.pickupPoint || "") : "No"], ["Status", s.status], ["Fees due", inr(s.feeDue)], ["Attendance", s.attendance + "%"], ["Student login", Number(s.hasLogin) === 1 ? "Yes, last sign in " + dt(s.lastLogin) : "Not created"]];
    const dl = el("dl", { class: "kv" }); rows.forEach(([k, v]) => dl.append(el("dt", { text: k }), el("dd", { text: v == null || v === "" ? "-" : v })));
    const m = modal("Student " + s.code, el("div", null, dl, el("p", null, btn("Admit card PDF", () => pdf("/admin/students/" + id + "/documents/admit", "admit.pdf")), " ", btn("ID card PDF", () => pdf("/admin/students/" + id + "/documents/id", "id.pdf")), " ", btn("Fee receipt PDF", () => pdf("/admin/students/" + id + "/documents/fee", "fee.pdf")), " ", btn("Full record PDF", () => pdf("/admin/students/" + id + "/documents/record", "record.pdf")))), { wide: true, buttons: [
      { label: "Edit", run: mm => { mm.close(); studentForm(id, s, done); } },
      { label: Number(s.hasLogin) === 1 ? "New password" : "Create login", cls: "", run: async () => { const x = await call("POST", "/admin/students/" + id + "/credentials"); if (x.ok) { showCreds("Student login", [x.data]); done(); } else toast(x.data.error || "Could not create the login.", "bad"); } },
      { label: "Mark as left", cls: "bad line", run: mm => confirmBox("Mark " + s.name + " as left? The login will be switched off. Fee and attendance history stays.", "Mark as left", async () => { const x = await call("DELETE", "/admin/students/" + id); if (x.ok) { toast("Updated", "ok"); mm.close(); done(); } else toast(x.data.error || "Failed", "bad"); }) },
      { label: "Close", cls: "", run: mm => mm.close() }] });
    return m;
  }

  function bulkLogins(done) {
    let cls = CLASSES[0], sec = "";
    const body = el("div", null, el("p", { text: "Makes a user ID and password for every active student of the class who does not have a login yet (up to 100 at a time)." }), el("div", { class: "bar" }, sel(CLASSES, cls, v => { cls = v; }, "Class"), sel([["", "All sections"], "A", "B", "C", "D"], sec, v => { sec = v; }, "Section")));
    modal("Make logins for a class", body, { buttons: [{ label: "Cancel", run: m => m.close() }, { label: "Make logins", cls: "", run: async m => { const r = await call("POST", "/admin/credentials/bulk", { cls, section: sec }); if (!r.ok) return toast(r.data.error || "Failed", "bad"); m.close(); done(); if (!r.data.created) return toast("Every active student of this class already has a login.", "ok"); showCreds("New logins (" + r.data.created + ")" + (r.data.more ? ". Run again for the rest." : ""), r.data.items); } }] });
  }

  async function students(root) {
    const st = { q: "", cls: "", section: "", status: "ACTIVE", login: "", sort: "class", page: 1 };
    const out = el("div");
    const qs = () => "q=" + encodeURIComponent(st.q) + "&cls=" + encodeURIComponent(st.cls) + "&section=" + st.section + "&status=" + st.status + "&login=" + st.login;
    async function load() {
      const r = await call("GET", "/admin/students?" + qs() + "&sort=" + st.sort + "&page=" + st.page + "&size=25"); out.textContent = ""; if (!r.ok) return out.append(el("p", { class: "empty", text: r.data.error || "Could not load." }));
      out.append(table([{ h: "ID", f: s => s.code }, { h: "Name", f: s => s.name }, { h: "Father", f: s => s.fatherName }, { h: "Class", f: s => s.cls + " " + s.section }, { h: "Roll", f: s => s.rollNo }, { h: "Mobile", f: s => s.phone }, { h: "Village", f: s => s.village },
        { h: "Login", f: s => Number(s.hasLogin) === 1 ? badge("Yes", "ok") : badge("No", "no") }, { h: "", cls: "act", f: s => [btn("View", () => studentView(s.id, load)), btn("Edit", async () => { const d = await call("GET", "/admin/students/" + s.id); if (d.ok) studentForm(s.id, d.data, load); })] }], r.data.items, "No students match these filters."),
        pager(r.data.total, r.data.page, r.data.size, p => { st.page = p; load(); }));
    }
    const apply = () => { st.page = 1; load(); };
    root.append(el("div", { class: "bar" }, el("input", { type: "search", placeholder: "Search name, ID, father or mobile", "aria-label": "Search", onkeydown: e => { if (e.key === "Enter") { st.q = e.target.value; apply(); } } }),
      sel([["", "All classes"]].concat(CLASSES), st.cls, v => { st.cls = v; apply(); }, "Class"), sel([["", "All sections"], "A", "B", "C", "D"], st.section, v => { st.section = v; apply(); }, "Section"),
      sel([["ACTIVE", "Active"], ["LEFT", "Left"], ["PASSED", "Passed out"]], st.status, v => { st.status = v; apply(); }, "Status"), sel([["", "Any login"], ["yes", "Has login"], ["no", "No login"]], st.login, v => { st.login = v; apply(); }, "Login"),
      sel([["class", "Sort by class"], ["name", "Sort by name"], ["code", "Sort by ID"], ["village", "Sort by village"]], st.sort, v => { st.sort = v; apply(); }, "Sort"), el("span", { class: "sp" }),
      btn("Export CSV", async () => { const r = await window.bvpDownload("GET", "/admin/students/export?" + qs(), null, "students.csv"); toast(r.ok ? "Exported" : r.error, r.ok ? "ok" : "bad"); }), btn("Make class logins", () => bulkLogins(load)), btn("Add student", () => studentForm(null, null, load), ""))); 
    root.append(out); load();
  }

  // ---------------------------------------------------------------- admission forms and enquiries (data tables)
  const statusSel = (kind, ref, cur) => sel([["new", "New"], ["contacted", "Contacted"], ["closed", "Closed"]], cur, async v => { const r = await call("PATCH", "/teacher/" + kind + "/" + ref, { status: v }); toast(r.ok ? "Status saved" : (r.data.error || "Could not save"), r.ok ? "ok" : "bad"); }, "Status");
  function listView(path, cols, exportPath, exportName) {
    return async root => {
      const st = { status: "", q: "", page: 1 }, out = el("div");
      async function load() {
        const r = await call("GET", path + "?status=" + st.status + "&q=" + encodeURIComponent(st.q) + "&page=" + st.page + "&size=25"); out.textContent = ""; if (!r.ok) return out.append(el("p", { class: "empty", text: r.data.error || "Could not load." }));
        out.append(table(cols(load), r.data.items), pager(r.data.total, r.data.page, r.data.size, p => { st.page = p; load(); }));
      }
      root.append(el("div", { class: "bar" }, el("input", { type: "search", placeholder: "Search name, mobile or reference", "aria-label": "Search", onkeydown: e => { if (e.key === "Enter") { st.q = e.target.value; st.page = 1; load(); } } }),
        sel([["", "All status"], ["new", "New"], ["contacted", "Contacted"], ["closed", "Closed"]], st.status, v => { st.status = v; st.page = 1; load(); }, "Status"), el("span", { class: "sp" }),
        btn("Export CSV", async () => { const r = await window.bvpDownload("GET", exportPath + "?status=" + st.status, null, exportName); toast(r.ok ? "Exported" : r.error, r.ok ? "ok" : "bad"); })), out); load();
    };
  }
  function details(title, pairs) { const dl = el("dl", { class: "kv" }); pairs.forEach(([k, v]) => dl.append(el("dt", { text: k }), el("dd", { text: v == null || v === "" ? "-" : v }))); modal(title, dl, { wide: true, buttons: [{ label: "Close", cls: "", run: m => m.close() }] }); }
  const admissions = listView("/admin/admissions", reload => [{ h: "Reference", f: r => r.ref }, { h: "Received", f: r => dt(r.createdAt) }, { h: "Student", f: r => r.studentName }, { h: "Father", f: r => r.fatherName }, { h: "Class", f: r => r.cls }, { h: "Mobile", f: r => r.phone }, { h: "Village", f: r => r.village },
    { h: "Status", f: r => statusSel("admissions", r.ref, r.status) },
    { h: "", cls: "act", f: r => [btn("View", () => details("Admission form " + r.ref, [["Student", r.studentName], ["Gender", r.gender], ["Date of birth", dmy(r.dob)], ["Class", r.cls], ["Father", r.fatherName], ["Mother", r.motherName], ["Father occupation", r.fatherOccupation], ["Mobile", r.phone], ["Alternate mobile", r.altPhone], ["Email", r.email], ["Address", r.address + ", " + r.village + " " + (r.pincode || "")], ["Previous school", r.prevSchool], ["Previous class", r.prevClass], ["Previous percent", r.prevPercent], ["Target year", r.targetYear], ["School bus", r.transport === "yes" ? "Yes, " + (r.pickupPoint || "") : "No"], ["Received", dt(r.createdAt)]])),
      btn("Make student", () => confirmBox("Create a student record from this form for " + r.studentName + " (section A, next roll number)?", "Create student", async () => { const x = await call("POST", "/admin/admissions/" + r.ref + "/enroll", { section: "A" }); toast(x.ok ? "Student created. ID " + x.data.code : (x.data.error || "Could not create"), x.ok ? "ok" : "bad"); reload(); }))] }], "/admin/admissions/export", "admissions.csv");
  const enquiries = listView("/admin/enquiries", () => [{ h: "Reference", f: r => r.ref }, { h: "Received", f: r => dt(r.createdAt) }, { h: "Name", f: r => r.name }, { h: "Mobile", f: r => r.phone }, { h: "Type", f: r => r.type }, { h: "Message", f: r => r.message }, { h: "Class", f: r => r.classInterest }, { h: "Status", f: r => statusSel("enquiries", r.ref, r.status) }], "/admin/enquiries/export", "enquiries.csv");

  // ---------------------------------------------------------------- fees
  async function fees(root) {
    const st = { status: "DUE", cls: "", month: "", q: "", page: 1 }, out = el("div");
    async function load() {
      const r = await call("GET", "/admin/fees?status=" + st.status + "&cls=" + encodeURIComponent(st.cls) + "&month=" + st.month + "&q=" + encodeURIComponent(st.q) + "&page=" + st.page + "&size=25"); out.textContent = ""; if (!r.ok) return out.append(el("p", { class: "empty", text: r.data.error || "Could not load." }));
      out.append(el("p", { text: "Due in this list: " + inr(r.data.sumDue) }), table([{ h: "Student ID", f: x => x.code }, { h: "Name", f: x => x.name }, { h: "Class", f: x => x.cls + " " + x.section }, { h: "Month", f: x => mon(x.month) }, { h: "Amount", f: x => inr(x.amount) }, { h: "Status", f: x => x.status === "PAID" ? badge("Paid", "ok") : badge("Due", "warn") },
        { h: "Paid on", f: x => dmy(x.paidOn) }, { h: "Receipt no.", f: x => x.receiptNo }, { h: "", cls: "act", f: x => x.status === "DUE" ? btn("Take payment", () => pay(x)) : null }], r.data.items), pager(r.data.total, r.data.page, r.data.size, p => { st.page = p; load(); }));
    }
    function pay(x) {
      let mode = "Cash"; modal("Take payment", el("div", null, el("p", { text: x.name + " (" + x.code + "), " + mon(x.month) + ": " + inr(x.amount) }), el("label", { class: "fl" }, "Paid by", sel(["Cash", "UPI", "Cheque", "Card"], mode, v => { mode = v; }, "Payment mode"))), { buttons: [{ label: "Cancel", run: m => m.close() }, { label: "Mark as paid", cls: "", run: async m => { const r = await call("POST", "/admin/fees/" + x.id + "/pay", { mode }); if (r.ok) { toast("Paid. Receipt " + r.data.receiptNo, "ok"); m.close(); load(); } else toast(r.data.error || "Failed", "bad"); } }] });
    }
    function generate() {
      const f = form([{ k: "month", label: "Month (YYYY-MM)", ph: "2026-12", req: true, max: 7 }]);
      modal("Create monthly fee dues", el("div", null, el("p", { text: "Adds a due fee for the month to every active student, using the last fee amount of each student." }), f.node), { buttons: [{ label: "Cancel", run: m => m.close() }, { label: "Create", cls: "", run: async m => { const r = await call("POST", "/admin/fees/generate", f.get()); if (r.ok) { toast(r.data.created + " dues created", "ok"); m.close(); load(); } else toast(r.data.error || "Failed", "bad"); } }] });
    }
    root.append(el("div", { class: "bar" }, el("input", { type: "search", placeholder: "Search name or ID", "aria-label": "Search", onkeydown: e => { if (e.key === "Enter") { st.q = e.target.value; st.page = 1; load(); } } }), sel([["DUE", "Due"], ["PAID", "Paid"], ["", "All"]], st.status, v => { st.status = v; st.page = 1; load(); }, "Status"),
      sel([["", "All classes"]].concat(CLASSES), st.cls, v => { st.cls = v; st.page = 1; load(); }, "Class"), el("input", { type: "month", "aria-label": "Month", onchange: e => { st.month = e.target.value; st.page = 1; load(); } }), el("span", { class: "sp" }), btn("Create monthly dues", generate)), out); load();
  }

  // ---------------------------------------------------------------- teachers and logins
  const TEACHER_FIELDS = [{ k: "name", label: "Name", req: true, max: 80 }, { k: "roleTitle", label: "Designation", req: true, max: 80, ph: "Mathematics Teacher" }, { k: "subject", label: "Subject", max: 80 }, { k: "qualification", label: "Qualification", max: 120 }, { k: "classesAssigned", label: "Classes", max: 120 },
    { k: "phone", label: "Mobile", type: "tel", max: 15 }, { k: "email", label: "Email", type: "email", max: 120 }, { k: "bio", label: "Short introduction", type: "textarea", max: 300, full: true }, { k: "active", label: "Shown on website and allowed to log in", type: "checkbox", def: true }];
  async function teachers(root) {
    const out = el("div");
    function edit(t) { const f = form(TEACHER_FIELDS, t || null); modal(t ? "Edit teacher" : "Add teacher", f.node, { wide: true, buttons: [{ label: "Cancel", run: m => m.close() }, { label: "Save", cls: "", run: async m => { const r = await call(t ? "PUT" : "POST", "/admin/teachers" + (t ? "/" + t.id : ""), f.get()); f.errors(r.data.fields); if (r.ok) { toast("Saved", "ok"); m.close(); load(); } else toast(r.data.error || "Could not save", "bad"); } }] }); }
    function assign(t) {
      const cls = el("select", null, el("option", { value: "", text: "No class (remove)" }), ...CLASSES.map(c => el("option", { value: c, text: c, selected: c === t.classTeacherCls }))), sec = el("select", null, ...["A", "B", "C", "D"].map(x => el("option", { value: x, text: x, selected: x === (t.classTeacherSection || "A") })));
      modal("Class teacher: " + t.name, el("div", null, el("p", { text: "The class teacher sees only the students of this class and section, and can mark their attendance. One class has one class teacher." }), el("label", { class: "fl" }, "Class", cls), el("label", { class: "fl" }, "Section", sec)),
        { buttons: [{ label: "Cancel", run: m => m.close() }, { label: "Save", cls: "", run: async m => { const r = await call("PUT", "/admin/teachers/" + t.id + "/class", { cls: cls.value, section: sec.value }); if (r.ok) { toast("Saved", "ok"); m.close(); load(); } else toast(r.data.error || "Could not save", "bad"); } }] });
    }
    async function load() {
      const r = await call("GET", "/admin/teachers"); out.textContent = ""; if (!r.ok) return out.append(el("p", { class: "empty", text: r.data.error || "Could not load." }));
      out.append(table([{ h: "Name", f: t => t.name }, { h: "Designation", f: t => t.roleTitle }, { h: "Subject", f: t => t.subject }, { h: "Class teacher of", f: t => t.classTeacherCls ? el("span", null, t.classTeacherCls + " " + t.classTeacherSection, el("small", { text: " (" + t.classStudents + " students)" })) : badge("Not assigned", "no") }, { h: "Mobile", f: t => t.phone }, { h: "Login ID", f: t => t.username ? el("code", { text: t.username }) : badge("None", "no") }, { h: "Status", f: t => Number(t.active) === 1 ? badge("Active", "ok") : badge("Inactive", "no") },
        { h: "", cls: "act", f: t => [btn("Edit", () => edit(t)), btn("Assign class", () => assign(t)), btn(t.username ? "New password" : "Create login", async () => { const x = await call("POST", "/admin/teachers/" + t.id + "/credentials"); if (x.ok) { showCreds("Teacher login", [x.data]); load(); } else toast(x.data.error || "Failed", "bad"); })] }], r.data.items));
    }
    root.append(el("div", { class: "bar" }, el("span", { class: "sp" }), btn("Add teacher", () => edit(null), "")), out); load();
  }
  async function messaging(root) {
    const st = await call("GET", "/admin/messages/status");
    if (!st.ok) { root.append(el("p", { class: "empty", text: st.data.error || "Could not load." })); return; }
    const s = st.data, live = s.whatsapp.mode === "CLOUD";
    const cnt = s.counts, out = el("div");
    const AUTO = [["auto_absent", "Message the parent when the class teacher marks a student absent"], ["auto_fee_receipt", "Send a receipt when a fee is paid"], ["auto_fee_monthly", "Remind parents of unpaid fees on the 5th of every month at 10:00"]];
    const auto = el("div", { class: "cd" }, el("h3", { text: "Automatic messages" }), ...AUTO.map(([k, label]) => el("label", { class: "fl" }, el("input", { type: "checkbox", checked: s.settings[k] === true, class: "cbx", onchange: async e => { const r = await call("PUT", "/admin/messages/settings", { [k]: e.target.checked }); if (!r.ok) { e.target.checked = !e.target.checked; toast(r.data.error || "Could not save", "bad"); } else toast("Saved", "ok"); } }), label)));
    const info = el("div", { class: "gr" },
      el("div", { class: "cd" }, el("h3", { text: "WhatsApp" }), el("p", null, badge(live ? "Live" : "Dry run, nothing is sent", live ? "ok" : "no")), el("p", { class: "note", text: live ? "Messages go through the WhatsApp Business Cloud API." : "Set WHATSAPP_MODE=CLOUD, WHATSAPP_TOKEN and WHATSAPP_PHONE_ID in the .env file and restart. Until then messages are only recorded in the log below. See docs/MESSAGING.md." })),
      el("div", { class: "cd" }, el("h3", { text: "SMS" }), el("p", null, badge(s.sms.configured ? s.sms.provider : "Not configured", s.sms.configured ? "ok" : "no")), el("p", { class: "note", text: "SMS is used for new logins, admission updates and password reset codes." })),
      el("div", { class: "cd" }, el("h3", { text: "Messages so far" }), el("p", { text: "Waiting: " + cnt.queued + " | Sent: " + cnt.sent + " | Failed: " + cnt.failed + " | Not sent (dry run): " + cnt.skipped })), auto);
    // send form
    const KINDS = [["fee_due", "Fee reminder (unpaid fees)"], ["attendance_month", "Monthly attendance report"], ["exam_result", "Exam result"], ["exam_schedule", "Exam timetable"]];
    const kind = el("select", null, ...KINDS.map(k => el("option", { value: k[0], text: k[1] }))), cls = el("select", null, el("option", { value: "", text: "All classes" }), ...CLASSES.map(c => el("option", { value: c, text: c }))), sec = el("select", null, el("option", { value: "", text: "All sections" }), ...["A", "B", "C", "D"].map(x => el("option", { value: x, text: x })));
    const now = new Date(), ym = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0"), month = el("input", { type: "text", value: ym, maxlength: "7", placeholder: "2026-12" }), exam = el("input", { type: "text", maxlength: "60", placeholder: "Half Yearly Examination 2026-27" }), force = el("input", { type: "checkbox", class: "cbx" });
    const lMonth = el("label", { class: "fl" }, "Month (YYYY-MM)", month), lExam = el("label", { class: "fl" }, "Exam name (same as in Marks / Exam schedule)", exam), lForce = el("label", { class: "fl" }, force, "Send again even if it was already sent");
    const sync = () => { lMonth.hidden = !(kind.value === "fee_due" || kind.value === "attendance_month"); lExam.hidden = !kind.value.startsWith("exam"); lForce.hidden = kind.value !== "exam_result"; }; kind.onchange = sync; sync();
    async function logLoad(stt, page, box) {
      const r = await call("GET", "/admin/messages/log?status=" + stt + "&page=" + page + "&size=20"); box.textContent = ""; if (!r.ok) return;
      box.append(table([{ h: "Time", f: x => dt(x.createdAt) }, { h: "Type", f: x => x.channel === "SMS" ? "SMS" : "WhatsApp" }, { h: "What", f: x => x.kind }, { h: "Student", f: x => x.student || "-" }, { h: "Mobile", f: x => x.phone }, { h: "Message", f: x => x.body }, { h: "Status", f: x => badge(x.status === "SENT" ? "Sent" : x.status === "QUEUED" ? "Waiting" : x.status === "FAILED" ? "Failed" : "Not sent", x.status === "SENT" ? "ok" : "no") }, { h: "Note", f: x => x.error || "" }], r.data.items, "No messages yet."), pager(r.data.total, r.data.page, r.data.size, p => logLoad(stt, p, box)));
    }
    const send = btn("Queue messages", () => {
      const label = KINDS.find(k => k[0] === kind.value)[1], who = (cls.value || "all classes") + (sec.value ? " " + sec.value : "");
      confirmBox("Send \"" + label + "\" to the parents of " + who + "? Each message goes to the mobile number saved for the student." + (live ? "" : " WhatsApp is in dry run mode, so nothing leaves the server."), "Queue messages", async () => {
        const r = await call("POST", "/admin/messages/send", { kind: kind.value, cls: cls.value, section: sec.value, month: month.value, exam: exam.value, force: force.checked });
        if (r.ok) { toast("Queued " + r.data.queued + " of " + r.data.students + " students" + (r.data.duplicates ? ", " + r.data.duplicates + " already sent today" : "") + (r.data.noMobile ? ", " + r.data.noMobile + " without mobile number" : ""), "ok"); logLoad("", 1, out); } else toast(r.data.error || "Could not queue", "bad");
      });
    }, "");
    const retry = btn("Retry failed and dry run messages", async () => { const r = await call("POST", "/admin/messages/retry", {}); toast(r.ok ? r.data.requeued + " messages queued again" : (r.data.error || "Failed"), r.ok ? "ok" : "bad"); logLoad("", 1, out); });
    root.append(info, el("div", { class: "cd" }, el("h3", { text: "Send to parents on WhatsApp" }), el("p", { class: "note", text: "Messages use templates approved by WhatsApp. They are sent one by one in the background." }),
      el("div", { class: "fg2" }, el("label", { class: "fl" }, "What to send", kind), el("label", { class: "fl" }, "Class", cls), el("label", { class: "fl" }, "Section", sec), lMonth, lExam, lForce), el("div", { class: "bar" }, send, retry)),
      el("div", { class: "cd" }, el("h3", { text: "Message log" }), out)); logLoad("", 1, out);
  }
  async function users(root) {
    const st = { role: "", q: "", page: 1 }, out = el("div");
    async function load() {
      const r = await call("GET", "/admin/users?role=" + st.role + "&q=" + encodeURIComponent(st.q) + "&page=" + st.page + "&size=25"); out.textContent = ""; if (!r.ok) return out.append(el("p", { class: "empty", text: r.data.error || "Could not load." }));
      out.append(table([{ h: "User ID", f: u => el("code", { text: u.username }) }, { h: "Name", f: u => u.name }, { h: "Type", f: u => u.role }, { h: "Last sign in", f: u => dt(u.lastLogin) }, { h: "State", f: u => Number(u.active) !== 1 ? badge("Switched off", "bad") : Number(u.locked) === 1 ? badge("Locked", "warn") : badge("Active", "ok") },
        { h: "", cls: "act", f: u => [btn(Number(u.active) === 1 ? "Switch off" : "Switch on", async () => { const x = await call("PATCH", "/admin/users/" + u.id, { active: Number(u.active) !== 1 }); toast(x.ok ? "Saved" : (x.data.error || "Failed"), x.ok ? "ok" : "bad"); load(); }),
          u.role !== "ADMIN" ? btn("New password", () => confirmBox("Make a new password for " + u.username + "? The old password stops working.", "Make new password", async () => { const x = await call("POST", "/admin/users/" + u.id + "/reset"); if (x.ok) showCreds("New password", [{ name: u.name, username: x.data.username, password: x.data.password }]); else toast(x.data.error || "Failed", "bad"); })) : null] }], r.data.items), pager(r.data.total, r.data.page, r.data.size, p => { st.page = p; load(); }));
    }
    root.append(el("div", { class: "bar" }, el("input", { type: "search", placeholder: "Search user ID or name", "aria-label": "Search", onkeydown: e => { if (e.key === "Enter") { st.q = e.target.value; st.page = 1; load(); } } }), sel([["", "All types"], ["STUDENT", "Students"], ["TEACHER", "Teachers"], ["ADMIN", "Admins"]], st.role, v => { st.role = v; st.page = 1; load(); }, "Type")), out); load();
  }

  // ---------------------------------------------------------------- website content
  const TXT = (k, label, o) => Object.assign({ k, label }, o || {});
  const CONTENT = {
    notices: { title: "Notices", note: "Shown in the notice board on the home page.", fields: [TXT("title", "Notice", { req: true, max: 200, full: true }), TXT("date", "Date", { type: "date", req: true }), TXT("href", "Link (optional)", { max: 200, ph: "admissions.html" }), TXT("pinned", "Keep at the top", { type: "checkbox" }), TXT("active", "Show on website", { type: "checkbox", def: true })], cols: ["title", "date"] },
    announcements: { title: "Announcements", note: "Shown in the black announcement strip of the home page.", fields: [TXT("title", "Announcement", { req: true, max: 200, full: true }), TXT("date", "Date", { type: "date", req: true }), TXT("href", "Link (optional)", { max: 200 }), TXT("pinned", "Keep at the top", { type: "checkbox" }), TXT("active", "Show on website", { type: "checkbox", def: true })], cols: ["title", "date"] },
    news: { title: "News", note: "Shown on the News page and the home page.", fields: [TXT("category", "Category", { req: true, max: 40, ph: "Admissions" }), TXT("title", "Headline", { req: true, max: 200, full: true }), TXT("body", "Story", { type: "textarea", req: true, max: 4000, full: true }), TXT("date", "Date", { type: "date", req: true }), TXT("href", "Link (optional)", { max: 200 }), TXT("active", "Show on website", { type: "checkbox", def: true })], cols: ["category", "title", "date"] },
    events: { title: "Events", note: "Shown on the News and events page.", fields: [TXT("title", "Event", { req: true, max: 200, full: true }), TXT("date", "Date", { type: "date", req: true }), TXT("time", "Time", { max: 40, ph: "9:00 AM" }), TXT("place", "Place", { max: 80 }), TXT("category", "Category", { req: true, max: 40, ph: "Academics" }), TXT("body", "Details", { max: 400, full: true }), TXT("href", "Link (optional)", { max: 200 }), TXT("active", "Show on website", { type: "checkbox", def: true })], cols: ["title", "date", "place"] },
    syllabus: { title: "Syllabus and books", note: "Shown in Syllabus and books on the Academics page. The class group is the tab name, for example Class 1 to 5.", fields: [TXT("group", "Class group (tab)", { req: true, max: 40 }), TXT("title", "Book or subject", { req: true, max: 100 }), TXT("publisher", "Publisher / board", { req: true, max: 60, ph: "NCERT" }), TXT("color", "Cover colour", { type: "color", req: true }), TXT("order", "Order", { type: "number", max: 4 }), TXT("active", "Show on website", { type: "checkbox", def: true })], cols: ["group", "title", "publisher"] }
  };
  function contentView(kind) {
    return async root => {
      const cfg = CONTENT[kind], out = el("div");
      function edit(row) { const f = form(cfg.fields, row ? row : (kind === "syllabus" ? { color: "#1d4ed8", order: 100 } : { date: new Date().toISOString().slice(0, 10) })); modal((row ? "Edit " : "Add ") + cfg.title.toLowerCase(), f.node, { wide: true, buttons: [{ label: "Cancel", run: m => m.close() }, { label: "Save", cls: "", run: async m => { const r = await call(row ? "PUT" : "POST", "/admin/content/" + kind + (row ? "/" + row.id : ""), f.get()); f.errors(r.data.fields); if (r.ok) { toast("Saved", "ok"); m.close(); load(); } else toast(r.data.error || "Could not save", "bad"); } }] }); }
      async function load() {
        const r = await call("GET", "/admin/content/" + kind); out.textContent = ""; if (!r.ok) return out.append(el("p", { class: "empty", text: r.data.error || "Could not load." }));
        const names = Object.fromEntries(cfg.fields.map(f => [f.k, f.label]));
        out.append(table(cfg.cols.map(c => ({ h: names[c] || c, f: x => c === "date" ? dmy(x[c]) : x[c] })).concat([{ h: "On website", f: x => live(x.active) }, { h: "", cls: "act", f: x => [btn("Edit", () => edit(x)), btn(Number(x.active) === 1 ? "Hide" : "Show", async () => { const t = await call("PATCH", "/admin/content/" + kind + "/" + x.id + "/toggle"); toast(t.ok ? "Saved" : "Failed", t.ok ? "ok" : "bad"); load(); }), btn("Delete", () => confirmBox("Delete this item for good?", "Delete", async () => { const d = await call("DELETE", "/admin/content/" + kind + "/" + x.id); toast(d.ok ? "Deleted" : "Failed", d.ok ? "ok" : "bad"); load(); }), "bad line")] }]), r.data.items, "Nothing added yet."));
      }
      root.append(el("p", { class: "note", text: cfg.note }), el("div", { class: "bar" }, el("span", { class: "sp" }), btn("Add " + cfg.title.toLowerCase().replace(/s$/, ""), () => edit(null), "")), out); load();
    };
  }
  async function gallery(root) {
    const out = el("div", { class: "gal" });
    const f = form([{ k: "title", label: "Picture title", req: true, max: 160 }, { k: "category", label: "Category", req: true, max: 40, ph: "Events" }]);
    const file = el("input", { type: "file", accept: "image/jpeg,image/png", "aria-label": "Picture file" }), fe = el("span", { class: "fe" });
    const up = el("button", { class: "btn", type: "button", text: "Upload picture", onclick: async () => {
      const v = f.get(), fd = new FormData(); fd.append("title", v.title); fd.append("category", v.category); if (file.files[0]) fd.append("file", file.files[0]); up.disabled = true; fe.textContent = "";
      let res; try { res = await fetch("/api/admin/gallery", { method: "POST", credentials: "same-origin", headers: { "X-Requested-With": "bvp" }, body: fd }); } catch (e) { up.disabled = false; return toast("Server not reachable.", "bad"); }
      let j = {}; try { j = await res.json(); } catch (e) { /* none */ } up.disabled = false; if (res.status === 401) location.replace("admin-login.html");
      f.errors(j.fields); fe.textContent = (j.fields && j.fields.file) || ""; if (res.ok) { toast("Picture added", "ok"); file.value = ""; load(); } else toast(j.error || "Upload failed", "bad");
    } });
    root.append(el("div", { class: "cd" }, el("h3", { text: "Add a picture to the gallery" }), f.node, el("label", { class: "fl" }, "JPG or PNG, up to 3 MB", file, fe), up), el("p"), out);
    function edit(x) { const g = form([{ k: "title", label: "Title", req: true, max: 160 }, { k: "category", label: "Category", req: true, max: 40 }, { k: "order", label: "Order (small number shows first)", type: "number", max: 4 }, { k: "active", label: "Show on website", type: "checkbox" }], x); modal("Edit picture", g.node, { buttons: [{ label: "Cancel", run: m => m.close() }, { label: "Save", cls: "", run: async m => { const r = await call("PUT", "/admin/content/gallery/" + x.id, g.get()); g.errors(r.data.fields); if (r.ok) { toast("Saved", "ok"); m.close(); load(); } else toast(r.data.error || "Failed", "bad"); } }] }); }
    async function load() {
      const r = await call("GET", "/admin/content/gallery"); out.textContent = ""; if (!r.ok) return;
      r.data.items.forEach(x => out.append(el("div", { class: "it" }, el("img", { src: "/" + x.image, alt: x.title, loading: "lazy" }), el("div", { class: "in" }, el("b", { text: x.title }), el("small", { text: x.category + " | " + (Number(x.active) === 1 ? "Live" : "Hidden") }),
        el("div", { class: "row" }, btn("Edit", () => edit(x)), btn(Number(x.active) === 1 ? "Hide" : "Show", async () => { await call("PATCH", "/admin/content/gallery/" + x.id + "/toggle"); load(); }), btn("Delete", () => confirmBox("Delete this picture?", "Delete", async () => { await call("DELETE", "/admin/content/gallery/" + x.id); load(); }), "bad line"))))));
      if (!r.data.items.length) out.append(el("p", { class: "empty", text: "No pictures yet." }));
    }
    load();
  }

  // ---------------------------------------------------------------- audit trail and own profile
  async function audit(root) {
    const st = { q: "", page: 1 }, out = el("div");
    async function load() { const r = await call("GET", "/admin/audit?q=" + encodeURIComponent(st.q) + "&page=" + st.page + "&size=30"); out.textContent = ""; if (!r.ok) return; out.append(table([{ h: "Time", f: x => dt(x.at) }, { h: "User", f: x => x.username }, { h: "Action", f: x => x.action }, { h: "Detail", f: x => x.detail }, { h: "IP", f: x => x.ip }], r.data.items), pager(r.data.total, r.data.page, r.data.size, p => { st.page = p; load(); })); }
    root.append(el("p", { class: "note", text: "A record of sign ins, failed sign ins and every change made by staff." }), el("div", { class: "bar" }, el("input", { type: "search", placeholder: "Search user or action", "aria-label": "Search", onkeydown: e => { if (e.key === "Enter") { st.q = e.target.value; st.page = 1; load(); } } })), out); load();
  }
  async function profile(root) {
    const r = await call("GET", "/profile"), p = r.data || {};
    const f = form([{ k: "name", label: "Name", req: true, max: 80 }, { k: "email", label: "Email", type: "email", max: 120 }, { k: "phone", label: "Mobile", type: "tel", max: 15 }], p);
    const pw = form([{ k: "current", label: "Current password", type: "password", max: 100 }, { k: "next", label: "New password (10 or more characters with a capital letter, small letter and number)", type: "password", max: 100, full: true }]);
    const card = el("div", { class: "cd mb16" }); root.append(card); if (window.bvpProfileCard) window.bvpProfileCard(card);
    root.append(el("div", { class: "gr" }, el("div", { class: "cd" }, el("h3", { text: "Login details" }), el("p", null, "User ID: ", el("code", { text: p.username }), " | Last sign in: " + dt(p.lastLogin)), f.node, btn("Save profile", async () => { const x = await call("PUT", "/profile", f.get()); f.errors(x.data.fields); toast(x.ok ? "Saved" : (x.data.error || "Failed"), x.ok ? "ok" : "bad"); }, "")),
      el("div", { class: "cd" }, el("h3", { text: "Change password" }), pw.node, btn("Change password", async () => { const x = await call("PUT", "/password", pw.get()); pw.errors(x.data.fields); toast(x.ok ? "Password changed" : (x.data.error || "Failed"), x.ok ? "ok" : "bad"); }, ""))));
  }

  // ---------------------------------------------------------------- shell and router
  const VIEWS = [["Overview"], ["dashboard", "Dashboard", "grid", dashboard], ["People"], ["students", "Students", "users", students], ["teachers", "Teachers", "user", teachers], ["users", "Logins", "key", users],
    ["Admissions"], ["admissions", "Admission forms", "file", admissions], ["enquiries", "Contact messages", "mail", enquiries], ["Accounts"], ["fees", "Fees", "card", fees], ["messages", "WhatsApp and SMS", "mail", messaging],
    ["Website"], ["announcements", "Announcements", "bell", contentView("announcements")], ["notices", "Notices", "clip", contentView("notices")], ["news", "News", "news", contentView("news")], ["events", "Events", "calendar", contentView("events")], ["syllabus", "Syllabus and books", "book", contentView("syllabus")], ["gallery", "Gallery", "image", gallery],
    ["System"], ["audit", "Audit log", "shield", audit], ["profile", "My profile", "user", profile]];
  function render() {
    const id = location.hash.slice(1) || "dashboard", v = VIEWS.find(x => x[0] === id && x.length > 2) || VIEWS[1];
    $("#ttl").textContent = v[1]; document.title = v[1] + " | BVP ERP"; window.bvpChart.clear();
    document.querySelectorAll("#nav a.nv").forEach(a => a.classList.toggle("on", a.dataset.v === v[0])); $("#sb").classList.remove("on");
    const ct = $("#ct"); ct.textContent = ""; v[3](ct);
  }
  async function start() {
    const me = await call("GET", "/me"); if (!me.ok || me.data.role !== "admin") { location.replace("admin-login.html"); return; }
    $("#who").textContent = me.data.name;
    const nav = $("#nav"); VIEWS.forEach(v => { if (v.length === 1) nav.append(el("div", { class: "grp", text: v[0] })); else nav.append(el("a", { class: "nv", href: "#" + v[0], "data-v": v[0] }, icon(v[2]), v[1])); });
    $("#lo").onclick = async () => { await api("POST", "/logout", {}); location.href = "admin-login.html"; };
    $("#mb").onclick = () => $("#sb").classList.toggle("on"); window.addEventListener("hashchange", render); render();
  }
  start();
})();
