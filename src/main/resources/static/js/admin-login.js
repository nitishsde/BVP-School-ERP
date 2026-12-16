"use strict";
// ERP sign in for admin, teacher and student. Passwords and tokens are never stored in the page: the server sets an HttpOnly cookie.
(function () {
  const $ = s => document.querySelector(s), api = window.bvpApi;
  const HOME = { admin: "admin.html", teacher: "teacher-dashboard.html", student: "student-dashboard.html" };
  let role = "admin";
  const cap = window.bvpCaptcha($("#cap"));
  document.querySelectorAll("#tabs button").forEach(b => b.addEventListener("click", () => {
    role = b.dataset.r; document.querySelectorAll("#tabs button").forEach(x => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-selected", on); });
    $("#u").placeholder = role === "student" ? "DEMO26-0001" : role === "teacher" ? "TCH001" : "Admin ID"; $("#er").textContent = ""; cap.reload();
  }));
  api("GET", "/me").then(r => { if (r.ok && HOME[r.data.role]) location.replace(HOME[r.data.role]); });
  $("#lf").addEventListener("submit", async e => {
    e.preventDefault(); const er = $("#er"), btn = $("#go"); er.textContent = "";
    const id = $("#u").value.trim(), pw = $("#p").value;
    if (!id || !pw) { er.textContent = "Enter your ID and password."; return; }
    btn.disabled = true;
    const r = await window.bvpLoginRequest(Object.assign({ role, id, password: pw }, cap.value()));
    if (r.ok) { location.href = HOME[r.data.role] || "admin-login.html"; return; }
    er.textContent = r.data.error || "Sign in failed."; $("#p").value = ""; cap.reload();
  });
})();
