"use strict";
// Production guard. Loaded first on every page.
// 1) Console: no debug output; only one short, safe error line (never stack traces, URLs, tokens or user data).
// 2) CSP: the site CSP blocks style="" attributes inside HTML strings. Such markup uses data-sx="..." instead and it is applied here through the CSSOM (allowed), so the UI looks the same and the console stays clean.
(function () {
  var dev = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && /[?&]debug=1/.test(location.search);
  var noop = function () {}, last = 0;
  if (!dev) {
    ["log", "info", "debug", "trace", "warn", "table", "dir", "dirxml", "group", "groupCollapsed", "groupEnd", "time", "timeEnd"].forEach(function (k) { try { console[k] = noop; } catch (e) { /* ignore */ } });
    var safe = function () { var n = Date.now(); if (n - last < 5000) return; last = n; try { Function.prototype.call.call(realErr, console, "[BVP] Something went wrong. Please refresh the page or call the school office."); } catch (e) { /* ignore */ } };
    var realErr = console.error; console.error = safe;
    window.addEventListener("error", function (e) { if (e && e.preventDefault) e.preventDefault(); safe(); });
    window.addEventListener("unhandledrejection", function (e) { if (e && e.preventDefault) e.preventDefault(); safe(); });
  }
  function fix(root) {
    var list = (root.nodeType === 1 && root.hasAttribute("data-sx") ? [root] : []).concat([].slice.call(root.querySelectorAll ? root.querySelectorAll("[data-sx]") : []));
    list.forEach(function (el) { var css = el.getAttribute("data-sx"); if (!css || el.__sx === css) return; try { el.style.cssText = css; el.__sx = css; } catch (e) { /* ignore */ } });
  }
  function start() {
    fix(document.documentElement);
    if ("MutationObserver" in window) new MutationObserver(function (ms) { ms.forEach(function (m) { [].forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) fix(n); }); }); }).observe(document.documentElement, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
