"use strict";
// Student and teacher portal. All data comes from the server after login; nothing sensitive is kept in the page or in storage.
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const page = document.body.dataset.page;
  const el = (t, props, ...kids) => { const e = document.createElement(t); Object.assign(e, props || {}); kids.forEach(k => e.append(k)); return e; };
  const td = (v) => el("td", { textContent: v == null ? "" : String(v) });
  const rupee = n => "\u20B9" + Number(n).toLocaleString("en-IN");
  const api = window.bvpApi;

  /** Forgot password: the school sends a 6 digit code by SMS to the mobile number saved with the school, then the person sets a new password. */
  function forgot(role, form) {
    const link = el("a", { href: "#", textContent: "Forgot password?" }), p = el("p", { className: "fp" }, link), box = el("div", { className: "card", hidden: true });
    form.after(p); p.after(box);
    let built = false;
    link.onclick = e => { e.preventDefault(); box.hidden = !box.hidden; if (!box.hidden && !built) { built = true; build(); } };
    function build() {
      const idf = field(role === "student" ? "Student ID" : "Teacher login ID", "fid", "", "text", { maxLength: 20 }), capHost = el("div"), m1 = el("p", { className: "fm", role: "status" });
      const go = el("button", { type: "button", className: "btn", textContent: "Send code by SMS" });
      const cap = window.bvpCaptcha ? window.bvpCaptcha(capHost) : null;
      const step2 = el("div", { hidden: true });
      const otp = field("6 digit code from SMS", "otp", "", "text", { maxLength: 6, inputMode: "numeric", autocomplete: "one-time-code" }), n1 = field("New password", "next", "", "password", { maxLength: 64, autocomplete: "new-password" });
      const m2 = el("p", { className: "fm", role: "status" }), done = el("button", { type: "button", className: "btn", textContent: "Change password" });
      step2.append(el("p", { className: "fm", textContent: "The code works for 10 minutes. Use at least 10 characters with letters and numbers." }), otp.wrap, n1.wrap, done, m2);
      box.append(el("h4", { textContent: "Reset your password" }), el("p", { className: "fm", textContent: "We will send a 6 digit code to the mobile number saved with the school." }), idf.wrap, capHost, go, m1, step2);
      go.onclick = async () => {
        go.disabled = true; showErrors({ fid: idf }, {});
        const r = await api("POST", "/password/forgot", Object.assign({ role, id: idf.input.value.trim().toUpperCase() }, cap ? cap.value() : {}));
        go.disabled = false; showErrors({ fid: idf }, { fields: { fid: r.data.fields && r.data.fields.id } });
        note(m1, r.ok, r.ok ? r.data.message : (r.data.error || "Could not send the code."));
        if (r.ok) step2.hidden = false; else if (cap) cap.reload();
      };
      done.onclick = async () => {
        done.disabled = true;
        const r = await api("POST", "/password/reset", { role, id: idf.input.value.trim().toUpperCase(), otp: otp.input.value.trim(), next: n1.input.value });
        done.disabled = false; showErrors({ otp, next: n1 }, r.data); note(m2, r.ok, r.ok ? r.data.message : (r.data.error || "Could not change the password."));
        if (r.ok) { otp.input.value = ""; n1.input.value = ""; }
      };
    }
  }

  async function login(role) {
    const f = $("#lf"), er = $("#le"), cfg = await api("GET", "/config");
    
    if (cfg.data.googleClientId) {
      $("#gor").hidden = false; $("#gbtn").hidden = false;
      const sc = document.createElement("script"); sc.src = "https://accounts.google.com/gsi/client"; sc.async = true;
      sc.onload = () => {
        window.google.accounts.id.initialize({ client_id: cfg.data.googleClientId, callback: async resp => {
          er.textContent = ""; const r = await api("POST", "/login/google", { role, credential: resp.credential });
          if (r.ok) location.href = role + "-dashboard.html"; else er.textContent = r.data.error || "Google login failed.";
        } });
        window.google.accounts.id.renderButton($("#gbtn"), { theme: "outline", size: "large", text: "continue_with", shape: "pill", width: 320 });
      };
      document.head.append(sc);
    }
    const me = await api("GET", "/me"); if (me.ok && me.data.role === role) { location.replace(role + "-dashboard.html"); return; }
    forgot(role, f);
    f.addEventListener("submit", async e => {
      e.preventDefault(); er.textContent = ""; const b = $("button[type=submit]", f); b.disabled = true;
      if (!$("#lu").value.trim() || !$("#lp").value) { er.textContent="Enter your ID and password."; b.disabled=false; return; }
      const cap = window.bvpLoginCaptcha ? window.bvpLoginCaptcha.value() : {};
      const r = await window.bvpLoginRequest(Object.assign({ role, id: $("#lu").value, password: $("#lp").value }, cap));
      if (r.ok) location.href = role + "-dashboard.html"; else { er.textContent = r.data.error || "Login failed."; $("#lp").value=""; if (window.bvpLoginCaptcha) window.bvpLoginCaptcha.reload(); }
    });
  }

  function shell(role) {
    $("#lo").addEventListener("click", async () => { await api("POST", "/logout", {}); location.href = role + "-login.html"; });
    $$(".side button").forEach(b => b.addEventListener("click", () => { $$(".side button").forEach(x => x.classList.toggle("on", x === b)); $$(".pn").forEach(p => p.classList.toggle("on", p.id === b.dataset.p)); document.dispatchEvent(new CustomEvent("pn", { detail: b.dataset.p })); }));
  }
  const guard = async (role) => { const r = await api("GET", role === "student" ? "/student/me" : "/teacher/overview"); if (!r.ok) { location.replace(role + "-login.html"); return null; } return r.data; };


  // ---- shared pieces for the dashboards (forms, messages, password change)
  const field = (label, name, value, type, extra) => { const i = el("input", Object.assign({ name, type: type || "text", value: value == null ? "" : String(value), autocomplete: "off" }, extra || {})), e = el("span", { className: "fe" }); return { wrap: el("label", { className: "ff" }, label, i, e), input: i, err: e }; };
  const showErrors = (fs, data) => { Object.keys(fs).forEach(k => { fs[k].err.textContent = (data.fields && data.fields[k]) || ""; }); };
  const note = (box, ok, msg) => { box.textContent = msg; box.className = "fm " + (ok ? "ok" : "bad"); };
  const selectBox = (label, name, values, current) => { const s = el("select", { name }); values.forEach(v => s.append(el("option", { value: v, textContent: v, selected: v === current }))); const e = el("span", { className: "fe" }); return { wrap: el("label", { className: "ff" }, label, s, e), input: s, err: e }; };

  function passwordCard(host) {
    const cur = field("Current password", "current", "", "password", { autocomplete: "current-password", maxLength: 100 }), nw = field("New password (10 or more characters with capital, small letter and number)", "next", "", "password", { autocomplete: "new-password", maxLength: 100 }), msg = el("p", { className: "fm", role: "status" });
    const btn = el("button", { className: "btn", type: "button", textContent: "Change password" });
    btn.onclick = async () => { const r = await api("PUT", "/password", { current: cur.input.value, next: nw.input.value }); showErrors({ current: cur, next: nw }, r.data); note(msg, r.ok, r.ok ? "Password changed." : (r.data.error || "Could not change the password.")); if (r.ok) { cur.input.value = ""; nw.input.value = ""; } };
    host.append(el("h4", { textContent: "Change password" }), cur.wrap, nw.wrap, btn, msg);
  }

  async function studentExtras(d) {
    const dm = $("#dcm");
    $$("[data-doc]").forEach(b => b.addEventListener("click", async () => { note(dm, true, "Preparing your PDF..."); const r = await window.bvpDownload("GET", "/student/documents/" + b.dataset.doc, null, "document.pdf"); note(dm, r.ok, r.ok ? "Downloaded. Document number " + (r.docNo || "") : r.error); }));
    const p = d.profile, host = $("#pfb");
    if (window.bvpProfileCard) window.bvpProfileCard($("#pfc"));
    host.append(el("h4", { textContent: "School record" }), el("div", { className: "grid g2" }, ...[["Name", p.name], ["Student ID", p.code], ["Class", p.cls + " " + p.section + " / Roll " + p.rollNo], ["Father", p.fatherName], ["Date of birth", p.dob], ["Village", p.village]].map(([k, v]) => el("div", {}, el("b", { textContent: k + ": " }), String(v)))));
    const fs = { phone: field("Mobile number", "phone", p.phone, "tel", { maxLength: 15 }), altPhone: field("Alternate mobile (optional)", "altPhone", p.altPhone, "tel", { maxLength: 15 }), email: field("Email (optional)", "email", p.email, "email", { maxLength: 120 }), address: field("Address", "address", p.address, "text", { maxLength: 250 }) };
    const msg = el("p", { className: "fm", role: "status" }), btn = el("button", { className: "btn", type: "button", textContent: "Save contact details" });
    btn.onclick = async () => { const r = await api("PUT", "/student/profile", { phone: fs.phone.input.value, altPhone: fs.altPhone.input.value, email: fs.email.input.value, address: fs.address.input.value }); showErrors(fs, r.data); note(msg, r.ok, r.ok ? "Saved." : (r.data.error || "Could not save.")); };
    host.append(el("h4", { textContent: "Contact details you can change" }), ...Object.values(fs).map(f => f.wrap), btn, msg);
    passwordCard($("#pwb"));
    let drawn = false;
    document.addEventListener("pn", async e => {
      if (e.detail !== "p-gr" || drawn) return; drawn = true;
      const r = await api("GET", "/student/summary"); if (!r.ok) return;
      window.bvpChart.line($("#cv-att"), r.data.attendance, { max: 100, format: n => Math.round(n) + "%" });
      const last = r.data.marks.length ? r.data.marks[r.data.marks.length - 1].exam : null, rows = r.data.marks.filter(m => m.exam === last);
      $("#mk-t").textContent = last ? "Marks (%): " + last : "Marks (%)";
      window.bvpChart.bars($("#cv-mk"), rows.map(m => ({ label: m.subject, value: Math.round(m.marks / m.max * 100) })), { format: n => Math.round(n) + "%" });
      window.bvpChart.donut($("#cv-fee"), [{ label: "Paid", value: r.data.fees.paid }, { label: "Due", value: r.data.fees.due }], { format: n => rupee(n) });
    });
  }

  const todayStr = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  async function classFees() {
    const r = await api("GET", "/teacher/fees"), tb = $("#tfb"); if (!tb) return; tb.textContent = "";
    (r.data.items || []).forEach(x => tb.append(el("tr", {}, td(x.id), td(x.name), td(x.roll), td(x.month), td(rupee(x.amount)), td(x.status))));
    if (!(r.data.items || []).length) tb.append(el("tr", {}, el("td", { colSpan: 6, textContent: r.data.assigned === false ? "No class is assigned to you yet." : "No fee records." })));
  }

  async function dailyAttendance(host) {
    const info = await api("GET", "/teacher/class");
    if (!info.data.assigned) { host.append(el("p", { className: "fm bad", textContent: "No class is assigned to you yet. Ask the school office (admin) to assign your class." })); return; }
    host.append(el("p", { className: "fm", textContent: "Class: " + info.data.label + ". Mark Present, Absent or Late for each student. Parents of absent students get a WhatsApp message when the office has switched on automatic alerts." }));
    const date = el("input", { type: "date", value: todayStr(), max: todayStr(), "aria-label": "Date" }), allp = el("button", { type: "button", className: "btn sm line", textContent: "Mark all present" }), save = el("button", { type: "button", className: "btn", textContent: "Save attendance" });
    const msg = el("p", { className: "fm", role: "status" }), tb = el("tbody"), list = el("datalist", { id: "tcodes" });
    host.append(el("div", { className: "flt" }, date, allp, save), el("div", { className: "tw" }, el("table", {}, el("thead", {}, el("tr", {}, ...["Roll", "ID", "Name", "Present", "Absent", "Late"].map(h => el("th", { textContent: h })))), tb)), msg, list);
    const radio = (id, v, on) => el("td", {}, el("input", { type: "radio", name: "att-" + id, value: v, checked: on, "aria-label": v === "P" ? "Present" : v === "A" ? "Absent" : "Late" }));
    async function load() {
      const r = await api("GET", "/teacher/attendance/day?date=" + encodeURIComponent(date.value)); tb.textContent = ""; list.textContent = "";
      (r.data.items || []).forEach(s => { tb.append(el("tr", {}, td(s.roll), td(s.id), td(s.name), radio(s.id, "P", s.status !== "A" && s.status !== "L"), radio(s.id, "A", s.status === "A"), radio(s.id, "L", s.status === "L"))); list.append(el("option", { value: s.id })); });
      document.querySelectorAll('input[name=studentCode]').forEach(i => i.setAttribute("list", "tcodes"));
      if (!r.ok) note(msg, false, r.data.error || "Could not load the class."); else note(msg, true, (r.data.items || []).length ? "Not saved yet. Tick Absent or Late where needed, then press Save." : "No students in this class.");
    }
    allp.onclick = () => $$("input[type=radio][value=P]", tb).forEach(x => { x.checked = true; });
    date.onchange = load;
    save.onclick = async () => {
      const records = [...new Set($$("input[type=radio]", tb).map(x => x.name))].map(n => { const c = $("input[name='" + n + "']:checked", tb); return c ? { code: n.slice(4), status: c.value } : null; }).filter(Boolean);
      save.disabled = true; const r = await api("PUT", "/teacher/attendance/day", { date: date.value, records }); save.disabled = false;
      note(msg, r.ok, r.ok ? "Saved " + r.data.saved + " students. Absent: " + r.data.absent + ". WhatsApp alerts queued: " + r.data.alertsQueued + "." : (r.data.error || "Could not save."));
    };
    load();
  }

  async function teacherExtras() {
    // students with search and paging
    let pg = 1; const sc = $("#sc"), sb = $("#sb"), classes = ["All classes", "LKG", "UKG", ...Array.from({ length: 10 }, (_, i) => "Class " + (i + 1)), "Class 11 Science", "Class 11 Commerce", "Class 11 Arts", "Class 12 Science", "Class 12 Commerce", "Class 12 Arts"];
    classes.forEach((c, i) => sc.append(el("option", { value: i ? c : "", textContent: c })));
    async function load() {
      const r = await api("GET", "/teacher/students?page=" + pg + "&size=25&q=" + encodeURIComponent($("#sq").value) + "&cls=" + encodeURIComponent(sc.value)); sb.textContent = "";
      if (r.data.label && r.data.label !== "All classes") sc.hidden = true;
      (r.data.items || []).forEach(s => sb.append(el("tr", {}, td(s.id), td(s.name), td(s.cls), td(s.section), td(s.roll), td(s.phone), td(Number(s.dueMonths) ? rupee(s.dueAmount) + " (" + s.dueMonths + " mo)" : "Paid"))));
      if (!(r.data.items || []).length) sb.append(el("tr", {}, el("td", { colSpan: 7, textContent: r.data.assigned === false ? "No class is assigned to you yet. Ask the school office." : "No students found." })));
      const pages = Math.max(1, Math.ceil((r.data.total || 0) / 25)); $("#spi").textContent = "Page " + pg + " of " + pages + " (" + (r.data.total || 0) + " students)"; $("#spv").disabled = pg <= 1; $("#snx").disabled = pg >= pages;
    }
    $("#sgo").onclick = () => { pg = 1; load(); }; $("#sq").addEventListener("keydown", e => { if (e.key === "Enter") { pg = 1; load(); } });
    $("#spv").onclick = () => { pg--; load(); }; $("#snx").onclick = () => { pg++; load(); }; load();
    // daily attendance of my class, class fee status, student id suggestions
    dailyAttendance($("#tad")); classFees();
    // attendance entry
    const now = new Date(), ym = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
    const a = { studentCode: field("Student ID", "studentCode", "", "text", { placeholder: "BVP26-0001", maxLength: 20 }), ym: field("Month (YYYY-MM)", "ym", ym, "text", { maxLength: 7 }), working: field("Working days", "working", "24", "number", { min: 1, max: 31 }), present: field("Present days", "present", "", "number", { min: 0, max: 31 }) }, am = el("p", { className: "fm", role: "status" }), ab = el("button", { className: "btn", type: "button", textContent: "Save attendance" });
    ab.onclick = async () => { const r = await api("PUT", "/teacher/attendance", { studentCode: a.studentCode.input.value.trim().toUpperCase(), ym: a.ym.input.value.trim(), working: a.working.input.value, present: a.present.input.value }); showErrors(a, r.data); note(am, r.ok, r.ok ? "Attendance saved." : (r.data.error || "Could not save.")); };
    $("#tab").append(...Object.values(a).map(f => f.wrap), ab, am);
    // marks entry
    const m = { studentCode: field("Student ID", "studentCode", "", "text", { placeholder: "BVP26-0001", maxLength: 20 }), exam: field("Exam name", "exam", "Half Yearly Exam", "text", { maxLength: 60 }), subject: field("Subject", "subject", "", "text", { maxLength: 40 }), max: field("Maximum marks", "max", "100", "number", { min: 1, max: 500 }), marks: field("Marks obtained", "marks", "", "number", { min: 0, max: 500 }) }, mm = el("p", { className: "fm", role: "status" }), mb = el("button", { className: "btn", type: "button", textContent: "Save marks" });
    mb.onclick = async () => { const r = await api("PUT", "/teacher/marks", { studentCode: m.studentCode.input.value.trim().toUpperCase(), exam: m.exam.input.value, subject: m.subject.input.value, max: m.max.input.value, marks: m.marks.input.value }); showErrors(m, r.data); note(mm, r.ok, r.ok ? "Marks saved." : (r.data.error || "Could not save.")); };
    $("#tmb").append(...Object.values(m).map(f => f.wrap), mb, mm);
    // own profile
    if (window.bvpProfileCard) window.bvpProfileCard($("#tpc"));
    const pr = await api("GET", "/profile"), pd = pr.data || {};
    const fs = { name: field("Name", "name", pd.name, "text", { maxLength: 80 }), email: field("Email", "email", pd.email, "email", { maxLength: 120 }), phone: field("Mobile number", "phone", pd.phone, "tel", { maxLength: 15 }) }, pm = el("p", { className: "fm", role: "status" }), pb = el("button", { className: "btn", type: "button", textContent: "Save profile" });
    pb.onclick = async () => { const r = await api("PUT", "/profile", { name: fs.name.input.value, email: fs.email.input.value, phone: fs.phone.input.value }); showErrors(fs, r.data); note(pm, r.ok, r.ok ? "Saved." : (r.data.error || "Could not save.")); };
    $("#tpb").append(el("h4", { textContent: "Profile (login ID: " + (pd.username || "") + ")" }), ...Object.values(fs).map(f => f.wrap), pb, pm);
    passwordCard($("#tpw"));
  }

  async function student() {
    const d = await guard("student"); if (!d) return; shell("student");
    $("#who").textContent = d.name + " | " + d.cls + " | Roll " + d.roll;
    const tp = d.attendance.reduce((a, m) => a + m.present, 0), tw = d.attendance.reduce((a, m) => a + m.working, 0);
    const due = d.fees.rows.filter(r => r.status === "Due");
    const k = $("#kpi");
    [[Math.round(tp / tw * 100) + "%", "Attendance this session"], [due.length ? rupee(due.reduce((a, r) => a + r.amount, 0)) : "None", "Fees due"], [d.cls, "Class"], [String(d.roll), "Roll number"]].forEach(([v, l]) => k.append(el("div", {}, el("b", { textContent: v }), l)));
    const ab = $("#atb"); d.attendance.forEach(m => { const pc = Math.round(m.present / m.working * 100), bar = el("div", { className: "bar" }, el("i")); bar.firstChild.style.width = pc + "%"; ab.append(el("tr", {}, td(m.month), td(m.working), td(m.present), td(m.working - m.present), el("td", {}, bar), td(pc + "%"))); });
    const fb = $("#fb"); d.fees.rows.forEach(r => fb.append(el("tr", {}, td(r.month), td(rupee(r.amount)), el("td", {}, el("span", { className: "pill " + (r.status === "Paid" ? "ok" : "due"), textContent: r.status })), td(r.paidOn || "-"))));
    $("#fn").textContent = "Monthly fee: " + rupee(d.fees.monthly) + ". Fees are paid at the school office; online payment can be added later.";
    const set = (id, v) => { $(id).textContent = v; };
    set("#ac-n", d.name); set("#ac-id", d.id); set("#ac-c", d.cls + " (" + d.section + ")"); set("#ac-r", d.roll); set("#ac-f", d.fatherName); set("#ac-d", d.dob); set("#ac-e", d.exam.name); set("#ac-v", d.exam.centre + ", reporting " + d.exam.reporting);
    const pb = $("#acp"); d.exam.papers.forEach(p => pb.append(el("tr", {}, td(p[0]), td(p[1]), td(p[2]))));
    $("#dl").addEventListener("click", async () => { const r = await window.bvpDownload("GET", "/student/documents/admit", null, "AdmitCard.pdf"); if (!r.ok && window.bvpToast) window.bvpToast(r.error, "warn", { title: "Download" }); });
    $("#pr").addEventListener("click", () => window.print());
    studentExtras(d);
  }

  async function teacher() {
    const o = await guard("teacher"); if (!o) return; shell("teacher");
    const k = $("#kpi");
    [[o.enquiries, "Enquiries"], [o.newEnquiries, "New enquiries"], [o.admissions, "Admission forms"], [o.students, o.classLabel ? "Students (" + o.classLabel + ")" : "Students"]].forEach(([v, l]) => k.append(el("div", {}, el("b", { textContent: String(v) }), l)));
    const status = (kind, r) => { const s = el("select", { ariaLabel: "Status" }); ["new", "contacted", "closed"].forEach(v => s.append(el("option", { value: v, textContent: v, selected: v === r.status }))); s.addEventListener("change", async () => { const x = await api("PATCH", "/teacher/" + kind + "/" + r.id, { status: s.value }); if (!x.ok) alert(x.data.error || "Could not update."); }); return el("td", {}, s); };
    const when = iso => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
    const enq = await api("GET", "/teacher/enquiries"), eb = $("#eb");
    (enq.data.items || []).forEach(r => eb.append(el("tr", {}, td(r.id), td(when(r.createdAt)), td(r.name), td(r.phone), td(r.type), td(r.message), status("enquiries", r))));
    if (!(enq.data.items || []).length) eb.append(el("tr", {}, el("td", { colSpan: 7, textContent: "No enquiries yet." })));
    const adm = await api("GET", "/teacher/admissions"), ab = $("#ab");
    (adm.data.items || []).forEach(r => ab.append(el("tr", {}, td(r.id), td(when(r.createdAt)), td(r.studentName), td(r.cls), td(r.fatherName), td(r.phone), status("admissions", r))));
    if (!(adm.data.items || []).length) ab.append(el("tr", {}, el("td", { colSpan: 7, textContent: "No admission forms yet." })));
    if (o.assigned === false) $("#p-ov").append(el("div", { className: "card" }, el("h3", { textContent: "No class assigned yet" }), el("p", { textContent: "The school office (admin) assigns a class to each class teacher. Until then you will not see any students. Please contact the office." })));
    teacherExtras();
  }

  if (page === "student-login") login("student");
  else if (page === "teacher-login") login("teacher");
  else if (page === "student-dashboard") student();
  else if (page === "teacher-dashboard") teacher();
})();
