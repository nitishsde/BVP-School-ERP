"use strict";
// Small fetch helper shared by forms, chat and dashboards. Cookies are HttpOnly, so no token is ever handled in JS.
// It never throws: callers always get { ok, status, data }. Error text is safe to show to visitors.
window.bvpApi = async function (method, path, data) {
  const OFFLINE = "The school server is not reachable right now. Please try again later or call the school office.";
  let res;
  try { res = await fetch("/api" + path, { method, credentials: "same-origin", headers: data ? { "Content-Type": "application/json", "X-Requested-With": "bvp" } : { "X-Requested-With": "bvp" }, body: data ? JSON.stringify(data) : undefined }); }
  catch (e) { return { ok: false, status: 0, data: { error: OFFLINE } }; }
  let json = null; try { json = await res.json(); } catch (e) { /* not json */ }
  if (!json || typeof json !== "object") json = {};
  if (!res.ok && !json.error) json.error = res.status === 404 || res.status >= 500 ? OFFLINE : res.status === 429 ? "Too many attempts. Please wait a minute and try again." : "Could not complete the request. Please check the form and try again.";
  return { ok: res.ok, status: res.status, data: json };
};
