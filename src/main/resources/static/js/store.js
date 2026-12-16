"use strict";
// Local data store (browser localStorage). Everything is wrapped in try/catch because storage can be blocked.
//  - cache of the JSON content files (gallery, faculty, events...) so the site still shows them offline
//  - form drafts that survive a refresh or closing the tab (kept 7 days)
//  - list of the reference numbers submitted from this device
// No passwords, tokens or captcha values are ever stored.
(function () {
  const NS = "bvp:", DAY = 864e5;
  const ok = (() => { try { localStorage.setItem(NS + "t", "1"); localStorage.removeItem(NS + "t"); return true; } catch (e) { return false; } })();
  const read = k => { if (!ok) return null; try { const o = JSON.parse(localStorage.getItem(NS + k)); if (!o) return null; if (o.exp && o.exp < Date.now()) { localStorage.removeItem(NS + k); return null; } return o.v; } catch (e) { return null; } };
  const write = (k, v, days) => { if (!ok) return false; try { localStorage.setItem(NS + k, JSON.stringify({ v, at: Date.now(), exp: days ? Date.now() + days * DAY : 0 })); return true; } catch (e) { return false; } };
  const del = k => { if (ok) try { localStorage.removeItem(NS + k); } catch (e) { /* ignore */ } };
  // network first, cached copy when offline or the server fails
  async function fetchJSON(url) {
    try { const r = await fetch(url, { credentials: "same-origin" }); if (!r.ok) throw new Error(url); const d = await r.json(); write("json:" + url, d, 30); return d; }
    catch (e) { const c = read("json:" + url); if (c) return c; throw e; }
  }
  const subs = () => read("subs") || [];
  function addSubmission(s) { const l = subs(); l.unshift({ ref: s.ref, kind: s.kind, at: Date.now() }); write("subs", l.slice(0, 20), 90); }
  function renderSubs() {
    document.querySelectorAll("[data-mysub]").forEach(box => {
      box.textContent = ""; const l = subs(); const head = document.createElement("header"); const t = document.createElement("b"); t.textContent = "Your recent submissions on this device"; head.append(t);
      if (l.length) { const b = document.createElement("button"); b.type = "button"; b.textContent = "Clear list"; b.addEventListener("click", () => { del("subs"); renderSubs(); if (window.bvpToast) window.bvpToast("List cleared from this device.", "info", { ms: 2200 }); }); head.append(b); }
      box.append(head);
      if (!l.length) { const p = document.createElement("p"); p.textContent = ok ? "Nothing yet. Reference numbers you receive will be listed here so you can find them later." : "Your browser blocks local storage, so references cannot be kept here. Please note them down."; box.append(p); return; }
      const ul = document.createElement("ul");
      l.forEach(x => { const li = document.createElement("li"); const b = document.createElement("b"); b.textContent = x.ref; const s = document.createElement("small"); s.textContent = (x.kind || "") + " | " + new Date(x.at).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); li.append(b, s); ul.append(li); });
      box.append(ul);
    });
  }
  window.bvpStore = { ok, read, write, del, fetchJSON, addSubmission, renderSubs };
  document.addEventListener("DOMContentLoaded", renderSubs);
})();
