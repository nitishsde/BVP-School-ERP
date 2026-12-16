"use strict";
// State info, sign-in, language and accessibility above the original navbar, mobile drawer,
// footer, animated bus route, campus info block, mixed-size gallery tiles. Runs after js/v5.js.
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var LS = { get: function (k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var B = window.BVP || {}, P = B.phone || "9794377052";
  var ORDER = ["en", "hi", "ur", "bn", "sa"], LN = { en: ["EN", "English"], hi: ["HI", "हिन्दी"], ur: ["UR", "اردو"], bn: ["BN", "বাংলা"], sa: ["SA", "संस्कृतम्"] };
  var lang = LS.get("v6lang", "en"); if (!LN[lang]) lang = "en";
  var theme = "light";

  // UI words: [English, Hindi, Urdu, Bengali, Sanskrit]. Anything not listed stays in English.
  var D = {
    About: ["About", "हमारे बारे में", "ہمارے بارے میں", "আমাদের সম্পর্কে", "अस्माकं विषये"],
    Academics: ["Academics", "शैक्षणिक", "تعلیمی", "একাডেমিক", "शैक्षणिकम्"],
    Admissions: ["Admissions", "प्रवेश", "داخلے", "ভর্তি", "प्रवेशः"],
    Services: ["Services", "सेवाएँ", "خدمات", "সেবা", "सेवाः"],
    Gallery: ["Gallery", "गैलरी", "گیلری", "গ্যালারি", "चित्रशाला"],
    News: ["News", "समाचार", "خبریں", "সংবাদ", "वार्ताः"],
    Contact: ["Contact", "संपर्क", "رابطہ", "যোগাযোগ", "सम्पर्कः"],
    "Apply online": ["Apply online", "ऑनलाइन आवेदन", "آن لائن درخواست", "অনলাইন আবেদন", "ऑनलाइन आवेदनम्"],
    "Contact us": ["Contact us", "हमसे संपर्क करें", "ہم سے رابطہ کریں", "যোগাযোগ করুন", "अस्मान् सम्पर्कयतु"],
    Search: ["Search", "खोजें", "تلاش", "খুঁজুন", "अन्विष्यताम्"],
    "Quick links": ["Quick links", "त्वरित लिंक", "فوری لنکس", "দ্রুত লিংক", "शीघ्रलिङ्कानि"],
    "Follow us": ["Follow us", "हमें फॉलो करें", "ہمیں فالو کریں", "আমাদের অনুসরণ করুন", "अनुसरत"],
    "School bus routes": ["School bus routes", "स्कूल बस मार्ग", "اسکول بس روٹس", "স্কুল বাস রুট", "विद्यालय-बस-मार्गाः"],
    India: ["India", "भारत", "بھارت", "ভারত", "भारतम्"]
  };
  function t(k) { var r = D[k]; return r ? (r[ORDER.indexOf(lang)] || k) : k; }

  var NAV = [
    ["About", "about.html", [["Know BVP", [["Overview", "about.html#overview"], ["Management", "about.html#management"], ["Our teachers", "index.html#teachers"]]], ["Reports", [["Annual report", "annual-report.html"], ["News and events", "news.html"]]]]],
    ["Academics", "academics.html", [["Programmes", [["Classes LKG to 12", "academics.html#classes"], ["JEE and NEET", "academics.html#jee-neet"]]], ["Resources", [["Syllabus and books", "academics.html#syllabus"]]]]],
    ["Admissions", "admissions.html", [["Join BVP", [["Apply online", "admissions.html"], ["Admission process", "index.html#admission-process"], ["Enquiry", "contact.html"], ["FAQ", "index.html#faq"]]], ["Announcements", [["Admission notice", "index.html#notices"], ["Notice board", "news.html"], ["News and events", "index.html#events"]]], ["Portals", [["Student login", "student-login.html"], ["Teacher login", "teacher-login.html"], ["Admin / ERP login", "admin-login.html"]]]]],
    ["Services", "index.html#bus", [["Downloads", [["Admit card download", "#svc:admit"], ["ID card download", "#svc:id"], ["Fee receipt", "#svc:fee"]]], ["Campus", [["Syllabus and books", "#svc:syl"], ["School bus routes", "index.html#bus"]]]]],
    ["Gallery", "gallery.html"], ["News", "news.html"], ["Contact", "contact.html"]
  ];
  function flat(n) { return (n[2] || []).reduce(function (a, g) { return a.concat(g[1]); }, []); }
  var SOC = [["facebook", "fb", B.facebook, "#1877f2"], ["instagram", "ig", B.instagram, "#e4405f"], ["youtube", "yt", B.youtube, "#ff0000"], ["whatsapp", "wa", B.whatsapp ? "https://wa.me/" + B.whatsapp : "", "#25d366"]];
  var FLAG = '<svg class="v6fl" viewBox="0 0 24 16" width="22" height="15" aria-hidden="true"><rect width="24" height="5.4" fill="#ff9933"/><rect y="5.3" width="24" height="5.4" fill="#fff"/><rect y="10.6" width="24" height="5.4" fill="#138808"/><circle cx="12" cy="8" r="2.1" fill="none" stroke="#000080" stroke-width=".6"/><circle cx="12" cy="8" r=".4" fill="#000080"/></svg>';
  var GLOBE = '<i class="fa-solid fa-globe" aria-hidden="true"></i>';
  function ic(n) { return window.BVPI ? window.BVPI(n) : ""; }
  function soc(cls) { return SOC.filter(function (s) { return s[2]; }).map(function (s) { return '<a class="' + cls + '" data-sx="--c:' + s[3] + '" href="' + s[2] + '" target="_blank" rel="noopener noreferrer" aria-label="' + s[0] + '">' + '<img class="social-mark" src="images/'+s[0]+'.svg" width="19" height="19" alt=""></a>'; }).join(""); }
  function mail() { return B.email ? '<a class="m" href="mailto:' + B.email + '"><span class="ci g"><svg class="ic gm" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="1.8" fill="#fff"/><rect x="2" y="7" width="3.6" height="12" fill="#4285F4"/><rect x="18.4" y="7" width="3.6" height="12" fill="#34A853"/><polyline points="2.6,6.2 12,13.2 21.4,6.2" fill="none" stroke="#EA4335" stroke-width="2.4" stroke-linejoin="round"/><path d="M2 6.4V5.6A1.6 1.6 0 0 1 3.6 4H4L5.6 5.2V7z" fill="#C5221F"/><path d="M22 6.4V5.6A1.6 1.6 0 0 0 20.4 4H20l-1.6 1.2V7z" fill="#FBBC04"/></svg></span><span>' + B.email + "</span></a>" : ""; }
  function langMenu() { return '<div class="v6-lm" role="menu">' + ORDER.map(function (k) { return '<button type="button" role="menuitem" data-lang="' + k + '"' + (k === lang ? ' class="on"' : "") + "><b>" + LN[k][0] + "</b> " + LN[k][1] + "</button>"; }).join("") + "</div>"; }
  function themeBtn() { return '<button type="button" class="v6-th" role="switch" aria-label="Dark theme" aria-checked="false"><span class="theme-track" aria-hidden="true"><span></span></span><span class="theme-caption">Light</span></button>'; }

  function shell() {
    $$(".v5-h,.v5-ft,.v6-top,.v6-h,.v6-dr,.v6-bd,.v6-ft").forEach(function (e) { e.remove(); });
    var top = document.createElement("div"); top.className = "v6-top";
    top.innerHTML = '<div class="bvp-strip"><div class="bvp-region"><span lang="hi">उत्तर प्रदेश सरकार</span><span>Government of UTTAR PRADESH</span></div>' +
      '<div class="bvp-tools">' + themeBtn() + '<a href="admin-login.html" aria-label="ERP sign in" title="ERP sign in"><i class="fa-solid fa-right-to-bracket" aria-hidden="true"></i><span class="offline-icon">↪</span></a>' +
      '<div class="v6-lw"><button type="button" aria-label="Language" class="v6-lb" aria-expanded="false"><span lang="hi">अ</span><sub>A</sub></button>'+langMenu()+'</div>' +
      '<div class="bvp-access"><button type="button" id="access-trigger" aria-expanded="false" aria-controls="access-panel" aria-label="Accessibility"><i class="fa-solid fa-universal-access" aria-hidden="true"></i><span class="offline-icon">⚙</span></button>'+
      '<div id="access-panel" hidden><strong>Accessibility</strong><div><button type="button" data-size="90">A−</button><button type="button" data-size="100">Reset</button><button type="button" data-size="115">A+</button></div><a href="contact.html">Contact school</a></div></div></div></div>';
    var panel=top.querySelector("#access-panel"), trigger=top.querySelector("#access-trigger");
    function toggleAccess(open){panel.hidden=!open;trigger.setAttribute("aria-expanded",String(open));}
    trigger.onclick=function(){toggleAccess(panel.hidden);};
    document.addEventListener("click",function(e){if(!e.target.closest(".bvp-access"))toggleAccess(false);},true);
    document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!panel.hidden){toggleAccess(false);trigger.focus();}});
    function size(x){document.documentElement.style.zoom=["90","100","115"].includes(x)?x+"%":"100%";}
    size(LS.get("bvp-size","100"));
    top.querySelectorAll("[data-size]").forEach(function(el){el.onclick=function(){size(el.dataset.size);LS.set("bvp-size",el.dataset.size);};});
    if(document.fonts)document.fonts.load('900 18px "Font Awesome 6 Free"').then(function(fonts){if(fonts.length)top.classList.add("icons-ready");}).catch(function(){});
    var h = document.createElement("header"); h.className = "v6-h";
    var items = NAV.map(function (n) {
      if (!n[2]) return '<li><a href="' + n[1] + '">' + t(n[0]) + "</a></li>";
      return '<li class="dd"><button type="button" aria-haspopup="true" aria-expanded="false">' + t(n[0]) + ' <i class="fa-solid fa-chevron-down" aria-hidden="true"></i></button><div class="v6-mega"><div class="v6-mi"><a class="ttl" href="' + n[1] + '">' + t(n[0]) + ' <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></a><div class="v6-cols">' + n[2].map(function (g) { return "<div><h4>" + t(g[0]) + "</h4>" + g[1].map(function (l) { return '<a href="' + l[1] + '">' + t(l[0]) + "</a>"; }).join("") + "</div>"; }).join("") + "</div></div></div></li>";
    }).join("");
    h.innerHTML = '<div class="v6-hi"><a class="v6-br" href="index.html" aria-label="Bal Vidyalaya Prasadpur home"><img src="images/logo-sm.png" alt="BVP school logo" width="54" height="51"><span><b>BAL VIDYALAYA PRASADPUR</b><small>Senior Secondary School</small></span></a><nav aria-label="Main"><ul class="v6-nv">' + items + '</ul></nav><div class="v6-tl"><button type="button" class="v6-sb" aria-label="' + t("Search") + '"><i class="fa-solid fa-magnifying-glass"></i></button><a class="v6-ap" href="admissions.html">' + t("Apply online") + '</a><button type="button" class="v6-bu" aria-label="Open menu" aria-expanded="false"><i class="fa-solid fa-bars"></i></button></div></div>';
    var bd = document.createElement("div"); bd.className = "v6-bd";
    var dr = document.createElement("aside"); dr.className = "v6-dr"; dr.setAttribute("aria-hidden", "true"); dr.setAttribute("aria-label", "Menu");
    dr.innerHTML = '<div class="v6-dt"><a href="index.html"><img src="images/logo-sm.png" alt="BVP" width="46" height="44"></a><span><button type="button" class="v6-sb" aria-label="' + t("Search") + '"><i class="fa-solid fa-magnifying-glass"></i></button><i class="bar"></i><button type="button" class="v6-dx" aria-label="Close menu"><i class="fa-solid fa-xmark"></i></button></span></div><ul class="v6-dl">' + NAV.map(function (n) {
      if (!n[2]) return '<li><a class="row" href="' + n[1] + '">' + t(n[0]) + '<i class="fa-solid fa-chevron-right" aria-hidden="true"></i></a></li>';
      return '<li><button type="button" class="row" aria-expanded="false">' + t(n[0]) + '<i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button><ul class="sub">' + n[2].map(function (g) { return '<li class="gh">' + t(g[0]) + "</li>" + g[1].map(function (l) { return '<li><a href="' + l[1] + '">' + t(l[0]) + "</a></li>"; }).join(""); }).join("") + "</ul></li>";
    }).join("") + '</ul><div class="v6-df"><a href="admissions.html">' + t("Apply online") + ' <i class="fa-solid fa-arrow-up-right-from-square"></i></a><a href="contact.html">' + t("Contact us") + ' <i class="fa-solid fa-arrow-right"></i></a><div class="v6so">' + soc("v6s") + '</div><div class="bt"><div class="v6-lw up"><button type="button" class="v6-lb" aria-haspopup="true" aria-expanded="false">' + FLAG + "<span>" + t("India") + '</span><i class="sep"></i><b>' + LN[lang][0] + "</b></button>" + langMenu() + "</div>" + themeBtn() + "</div></div>";
    document.body.insertBefore(bd, document.body.firstChild); document.body.insertBefore(dr, bd); document.body.insertBefore(h, dr); document.body.insertBefore(top, h);

    var foot = document.createElement("footer"); foot.className = "v6-ft";
    var qs = [["Home", "index.html"], ["About", "about.html"], ["Academics", "academics.html"], ["Admissions", "admissions.html"], ["Gallery", "gallery.html"], ["News", "news.html"], ["Contact", "contact.html"]];
    foot.innerHTML = '<div class="v6-fi"><div class="c1"><a class="v6-br" href="index.html"><img src="images/logo-sm.png" alt="BVP school logo" width="54" height="51"><span><b>BAL VIDYALAYA PRASADPUR</b><small>Senior Secondary School</small></span></a><p>Affiliated: Bharatiya Shiksha Board. A caring school from LKG to Class 12 with JEE and NEET coaching.</p><h4>' + t("Follow us") + '</h4><div class="v6so">' + soc("v6s") + '</div></div><div><h4>' + t("Quick links") + "</h4>" + qs.map(function (q) { return '<a href="' + q[1] + '">' + t(q[0]) + "</a>"; }).join("") + "</div><div><h4>" + t("Services") + "</h4>" + flat(NAV[3]).map(function (l) { return '<a href="' + l[1] + '">' + l[0] + "</a>"; }).join("") + '</div><div><h4>' + t("Contact") + '</h4><a href="tel:' + P + '"><i class="fa-solid fa-phone"></i> ' + P + "</a>" + (B.email ? '<a href="mailto:' + B.email + '"><i class="fa-solid fa-envelope"></i> ' + B.email + "</a>" : "") + '<a href="index.html#location"><i class="fa-solid fa-location-dot"></i> ' + (B.address || "Prasadpur, Dhanghata, Sant Kabir Nagar, UP") + '</a><a href="student-login.html"><i class="fa-solid fa-user"></i> Student login</a><a href="admin-login.html"><i class="fa-solid fa-lock"></i> Staff ERP login</a></div></div><div class="v6-fb"><span>&copy; 2026 Bal Vidyalaya Prasadpur Senior Secondary School. Affiliated: Bharatiya Shiksha Board.</span><span class="v6-fl">' + FLAG + " Made in India</span></div>";
    var old = $("body>footer"), anchor = $("#top") || null; if (old) old.parentNode.insertBefore(foot, old); else if (anchor) anchor.parentNode.insertBefore(foot, anchor); else document.body.appendChild(foot);

    var lock = function (on) { document.body.classList.toggle("v6-lock", on); dr.classList.toggle("on", on); bd.classList.toggle("on", on); dr.setAttribute("aria-hidden", on ? "false" : "true"); $(".v6-bu", h).setAttribute("aria-expanded", on ? "true" : "false"); };
    $(".v6-bu", h).onclick = function () { lock(true); $(".v6-dx", dr).focus(); }; $(".v6-dx", dr).onclick = bd.onclick = function () { lock(false); };
    $$(".row[aria-expanded]", dr).forEach(function (b) { b.onclick = function () { var o = b.getAttribute("aria-expanded") === "true"; $$(".row[aria-expanded]", dr).forEach(function (x) { x.setAttribute("aria-expanded", "false"); x.parentNode.classList.remove("open"); }); if (!o) { b.setAttribute("aria-expanded", "true"); b.parentNode.classList.add("open"); } }; });
    $$("a", dr).forEach(function (a) { a.addEventListener("click", function () { lock(false); }); });
    $$(".dd>button", h).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); var on = b.parentNode.classList.toggle("on"); $$(".dd", h).forEach(function (d) { if (d !== b.parentNode) d.classList.remove("on"); }); b.setAttribute("aria-expanded", on); }; });
    $$(".v6-lb").forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); var w = b.parentNode, on = w.classList.toggle("on"); b.setAttribute("aria-expanded", on); }; });
    $$("[data-lang]").forEach(function (b) { b.onclick = function () { LS.set("v6lang", b.dataset.lang); LS.set("v5lang", b.dataset.lang === "hi" ? "hi" : "en"); location.reload(); }; });
    $$(".v6-th").forEach(function (b) { b.onclick = function () { theme = theme === "dark" ? "light" : "dark";  document.documentElement.setAttribute("data-theme", theme); $$(".v6-th").forEach(function (x) { x.setAttribute("aria-checked", theme === "dark"); x.querySelector(".theme-caption").textContent=theme === "dark" ? "Dark" : "Light"; }); }; });
    $$(".v6-sb").forEach(function (b) { b.onclick = function () { lock(false); search(); }; });
    document.addEventListener("click", function () { $$(".dd.on,.v6-lw.on").forEach(function (e) { e.classList.remove("on"); }); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { lock(false); $$(".dd.on,.v6-lw.on").forEach(function (x) { x.classList.remove("on"); }); var s = $(".v6-sr"); if (s) s.classList.remove("on"); } });
    var cur = location.pathname.split("/").pop() || "index.html"; $$("nav a", h).forEach(function (a) { if (a.getAttribute("href").split("#")[0] === cur && !a.closest(".dd")) a.setAttribute("aria-current", "page"); });
  }

  // ---------------------------------------------------------------- search overlay (page index)
  var IDX = [["Admissions open, online form", "admissions.html"], ["Student login, attendance, fees", "student-login.html"], ["Teacher login", "teacher-login.html"], ["Classes LKG to Class 12", "academics.html#classes"], ["JEE and NEET coaching", "academics.html#jee-neet"], ["Syllabus and books", "academics.html#syllabus"], ["School bus routes and timings", "index.html#bus"], ["Gallery photos and videos", "gallery.html"], ["News and notices", "news.html"], ["Annual report", "annual-report.html"], ["Contact, address and map", "contact.html"], ["Admit card download", "#svc:admit"], ["Fee receipt download", "#svc:fee"], ["About the school and management", "about.html"]];
  function search() {
    var s = $(".v6-sr"); if (!s) { s = document.createElement("div"); s.className = "v6-sr"; s.innerHTML = '<div class="bx" role="dialog" aria-label="Search"><input type="search" placeholder="Search the website" aria-label="Search the website" autocomplete="off"><ul></ul></div>'; document.body.appendChild(s);
      var inp = $("input", s), ul = $("ul", s), fill = function () { var q = inp.value.trim().toLowerCase(); ul.innerHTML = IDX.filter(function (x) { return !q || x[0].toLowerCase().indexOf(q) > -1; }).map(function (x) { return '<li><a href="' + x[1] + '">' + x[0] + "</a></li>"; }).join("") || "<li class='no'>Nothing found. Try: admission, bus, fees.</li>"; };
      inp.addEventListener("input", fill); s.addEventListener("click", function (e) { if (e.target === s || e.target.closest("a")) s.classList.remove("on"); }); fill(); }
    s.classList.add("on"); $("input", s).focus();
  }

  // ---------------------------------------------------------------- bus routes (animated)
  var ROUTES = [
    { n: "Route 1 Dhanghata", s: [["Dhanghata Bazar", "6:45"], ["Semariyawan", "7:00"], ["Baghauli", "7:12"], ["Nath Nagar", "7:25"], ["Prasadpur", "7:35"], ["BVP School", "7:45"]] },
    { n: "Route 2 Khalilabad", s: [["Khalilabad", "6:30"], ["Mehdawal", "6:55"], ["Haisar Bazar", "7:10"], ["Bakhira", "7:28"], ["BVP School", "7:45"]] },
    { n: "Route 3 Bakhira", s: [["Bakhira", "6:50"], ["Semariyawan", "7:05"], ["Prasadpur Chauraha", "7:25"], ["BVP School", "7:40"]] }
  ]; // SAMPLE routes and times: replace with the real transport list from the school office
  var NS = "http://www.w3.org/2000/svg", raf = 0;
  function el(n, a, p) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  function smooth(pts) { var d = "M" + pts[0][0] + " " + pts[0][1]; for (var i = 0; i < pts.length - 1; i++) { var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2; d += "C" + (p1[0] + (p2[0] - p0[0]) / 6) + " " + (p1[1] + (p2[1] - p0[1]) / 6) + " " + (p2[0] - (p3[0] - p1[0]) / 6) + " " + (p2[1] - (p3[1] - p1[1]) / 6) + " " + p2[0] + " " + p2[1]; } return d; }
  function bus(g) {
    var b = el("g", {}, g);
    el("rect", { x: -34, y: -26, width: 68, height: 30, rx: 7, fill: "#f6b800" }, b); el("rect", { x: -34, y: -8, width: 68, height: 4, fill: "#d99700" }, b);
    for (var i = 0; i < 4; i++) el("rect", { x: -28 + i * 14, y: -22, width: 11, height: 10, rx: 2, fill: "#cfe9ff" }, b);
    el("path", { d: "M24 -22h8a4 4 0 0 1 4 4v10H24z", fill: "#cfe9ff" }, b);
    var tx = el("text", { x: -4, y: -1, "font-size": 6.5, "font-weight": 700, fill: "#222", "text-anchor": "middle" }, b); tx.textContent = "BVP SCHOOL BUS";
    [-20, 20].forEach(function (x) { el("circle", { cx: x, cy: 5, r: 7, fill: "#1c1c1c" }, b); el("circle", { cx: x, cy: 5, r: 3, fill: "#9aa0a6" }, b); });
    el("circle", { cx: 35, cy: -4, r: 2, fill: "#fff7b0" }, b); return b;
  }
  function drawRoute(root, ri) {
    cancelAnimationFrame(raf); var R = ROUTES[ri], wide = root.clientWidth > 640, W = wide ? 1100 : 420, H = wide ? 440 : 660, n = R.s.length, pts = [];
    for (var i = 0; i < n; i++) { var f = i / (n - 1); pts.push(wide ? [70 + f * 960, 360 - f * 230 + (i % 2 ? -62 : 34)] : [i % 2 ? 320 : 100, 590 - f * 500]); }
    var svg = $("svg", root); svg.innerHTML = ""; svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var d = smooth(pts), g = el("g", {}, svg);
    el("rect", { width: W, height: H, fill: "var(--v6-field)" }, g);
    for (var gx = 0; gx < 6; gx++) el("path", { d: "M0 " + (H - 30 - gx * 60) + "Q" + W / 2 + " " + (H - 70 - gx * 60) + " " + W + " " + (H - 30 - gx * 60), fill: "none", stroke: "var(--v6-grid)", "stroke-width": 1 }, g);
    el("path", { d: d, fill: "none", stroke: "#8a8a8a", "stroke-width": wide ? 34 : 30, "stroke-linecap": "round", "stroke-linejoin": "round" }, g);
    var road = el("path", { d: d, fill: "none", stroke: "#2a2a2a", "stroke-width": wide ? 28 : 24, "stroke-linecap": "round" }, g);
    el("path", { d: d, class: "v6-dash", fill: "none", stroke: "#fff", "stroke-width": 2.6, "stroke-dasharray": "12 12", "stroke-linecap": "butt" }, g);
    var L = road.getTotalLength(), marks = [], stopsAt = pts.map(function (p) { var bl = 0, bd = 1e9; for (var s = 0; s <= L; s += 3) { var q = road.getPointAtLength(s), dd = Math.hypot(q.x - p[0], q.y - p[1]); if (dd < bd) { bd = dd; bl = s; } } return bl; });
    R.s.forEach(function (s, i) {
      var p = pts[i], up = i % 2 === 1, last = i === n - 1, ox = wide ? 0 : (i % 2 ? 46 : -46), oy = wide ? (up ? 44 : -44) : 0;
      var hx = p[0] + (wide ? 36 : (i % 2 ? 48 : -48)), hy = p[1] + (wide ? (up ? -34 : 30) : -8);
      el("rect", { x: hx - 9, y: hy - 4, width: 18, height: 14, fill: last ? "#a100ff" : "#e9d9c2" }, g); el("path", { d: "M" + (hx - 12) + " " + (hy - 4) + "L" + hx + " " + (hy - 15) + "L" + (hx + 12) + " " + (hy - 4) + "z", fill: last ? "#4b0073" : "#b5523b" }, g);
      el("circle", { cx: hx + (wide ? -26 : (i % 2 ? 20 : -20)), cy: hy + 4, r: 8, fill: "#2f8f4e" }, g);
      var m = el("g", { class: "v6-stop", "data-i": i }, g); el("circle", { cx: p[0], cy: p[1], r: last ? 13 : 10, fill: "#fff", stroke: "#a100ff", "stroke-width": 4 }, m);
      var w = s[0].length * (wide ? 7.4 : 7.6) + 18, lx = wide ? p[0] - w / 2 : (i % 2 ? p[0] - w - 24 : p[0] + 24), ly = wide ? (up ? p[1] + 22 : p[1] - 62) : p[1] - 13;
      lx = Math.max(6, Math.min(W - w - 6, lx)); el("rect", { x: lx, y: ly, width: w, height: 26, rx: 4, fill: "var(--v6-lab)", stroke: "#a100ff", "stroke-width": 1 }, m);
      var tt = el("text", { x: lx + w / 2, y: ly + 17, "text-anchor": "middle", "font-size": wide ? 13 : 13.5, "font-weight": 600, fill: "var(--v6-ink)" }, m); tt.textContent = s[0]; marks.push(m);
    });
    var bg = el("g", {}, svg), bs = bus(bg); bg.setAttribute("transform", "translate(" + pts[0][0] + " " + pts[0][1] + ")");
    var info = $(".v6-now", root), list = $(".v6-rl", root); list.innerHTML = R.s.map(function (s, i) { return "<li data-i=" + i + "><b>" + s[1] + "</b><span>" + s[0] + "</span></li>"; }).join("");
    function mark(i) { marks.forEach(function (m, k) { m.classList.toggle("on", k === i); }); $$("li", list).forEach(function (li, k) { li.classList.toggle("on", k === i); }); info.textContent = i < 0 ? "On the road..." : (i === n - 1 ? "Reached " + R.s[i][0] + " at " + R.s[i][1] + " AM. Students are at school." : "Now at " + R.s[i][0] + ", pickup " + R.s[i][1] + " AM"); }
    function place(s) { var a = road.getPointAtLength(s), b = road.getPointAtLength(Math.min(L, s + 6)), dx = b.x - a.x, dy = b.y - a.y, sx = dx < 0 ? -1 : 1, ang = Math.atan2(dy, Math.abs(dx) || 1) * 180 / Math.PI; ang = Math.max(-25, Math.min(25, ang)); bg.setAttribute("transform", "translate(" + a.x + " " + (a.y - 4) + ") scale(" + (wide ? 1.3 : .95) + ") scale(" + sx + " 1) rotate(" + ang + ")"); }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { place(0); mark(0); svg.classList.add("still"); return; }
    var s = 0, last = performance.now(), wait = 900, ix = -1, speed = wide ? 120 : 100; mark(0);
    (function loop(now) { var dt = Math.min(.05, (now - last) / 1000); last = now;
      if (document.hidden) { raf = requestAnimationFrame(loop); return; }
      if (wait > 0) { wait -= dt * 1000; if (wait <= 0 && ix === n - 1) { s = 0; ix = -1; mark(-1); } }
      else { s += speed * dt; var nx = ix + 1; if (nx < n && s >= stopsAt[nx]) { s = stopsAt[nx]; ix = nx; wait = nx === n - 1 ? 2600 : 1300; mark(nx); } }
      place(Math.min(s, L)); raf = requestAnimationFrame(loop); })(last);
  }
  function busSection() {
    if (document.body.dataset.page !== "index" || $("#bus")) return;
    var s = document.createElement("section"); s.className = "v6-s v6-bus"; s.id = "bus";
    s.innerHTML = '<div class="v6-w"><h2>' + t("School bus routes") + '</h2><p class="lead">Safe pickup and drop from nearby villages, with a staff member on every bus. Pick a route and watch the bus reach the school.</p><div class="v6-rt" role="tablist">' + ROUTES.map(function (r, i) { return '<button type="button" role="tab" class="' + (i ? "" : "on") + '" data-r="' + i + '">' + r.n + "</button>"; }).join("") + '</div><div class="v6-mp"><div class="map"><svg role="img" aria-label="Animated school bus route map"></svg></div><div class="side"><div class="v6-now" aria-live="polite"></div><ol class="v6-rl"></ol><p class="v6-nt">Sample timings. Call ' + P + ' for the latest route list.</p></div></div></div>';
    var anchor = $("#features") || $("#classes"); anchor ? anchor.parentNode.insertBefore(s, anchor) : $("main").appendChild(s);
    var root = $(".v6-mp", s), cur = 0, wide = root.clientWidth > 640;
    s.addEventListener("click", function (e) { var b = e.target.closest("[data-r]"); if (!b) return; cur = +b.dataset.r; $$(".v6-rt button", s).forEach(function (x) { x.classList.toggle("on", x === b); }); drawRoute(root, cur); });
    var started = false, io = new IntersectionObserver(function (en) { en.forEach(function (x) { if (x.isIntersecting && !started) { started = true; drawRoute(root, cur); } }); }, { threshold: .15 }); io.observe(s);
    window.addEventListener("resize", function () { var w = root.clientWidth > 640; if (started && w !== wide) { wide = w; drawRoute(root, cur); } });
  }

  // ---------------------------------------------------------------- campus info (static images)
  function infoSection() {
    if (document.body.dataset.page !== "index" || $("#glance")) return;
    var s = document.createElement("section"); s.className = "v6-s v6-gl"; s.id = "glance";
    s.innerHTML = '<div class="v6-w"><div class="v6-gi"><div class="v6ph"><img class="a" src="images/gallery/assembly.jpg" alt="Morning assembly" loading="lazy"><img class="b" src="images/gallery/computer-lab.jpg" alt="Computer lab" loading="lazy"><img class="c" src="images/hero-culture.jpg" alt="Cultural programme" loading="lazy"></div><div class="tx"><h2>Campus at a glance</h2><p class="lead">Everything a parent asks before admission, in one place.</p><dl><div><dt>Classes</dt><dd>LKG to Class 12, Science, Commerce and Arts, JEE and NEET coaching</dd></div><div><dt>Board</dt><dd>Bharatiya Shiksha Board</dd></div><div><dt>School timing</dt><dd>8:00 AM to 2:00 PM (sample, confirm with office)</dd></div><div><dt>Transport</dt><dd>Bus routes from nearby villages, see the route map above</dd></div><div><dt>Facilities</dt><dd>Computer lab, library, science labs, playground</dd></div><div><dt>Office</dt><dd><a href="tel:' + P + '">' + P + "</a>, Prasadpur, Dhanghata, Sant Kabir Nagar</dd></div></dl></div></div></div>";
    var a = $("#bus"); a ? a.after(s) : null;
  }

  // ---------------------------------------------------------------- gallery: mixed tile sizes
  function tiles() {
    var g = $("#gal-grid"); if (!g) return; var P2 = g.dataset.limit ? ["b", "", "", "w"] : ["b", "", "t", "", "w", "", "", "t", "w", "", "b", ""];
    var run = function () { $$(".gt", g).forEach(function (f, i) { var c = P2[i % P2.length]; f.className = f.className.replace(/\bsz-\w\b/g, "").trim() + (c ? " sz-" + c : ""); }); };
    new MutationObserver(run).observe(g, { childList: true }); run();
  }

  // ---------------------------------------------------------------- facilities: 4 cards, rest behind "View more"
  function facilities() {
    var f = $("#features .fac"); if (!f || f.dataset.v6) return; f.dataset.v6 = "1"; var cards = $$(".fx", f); if (cards.length <= 4) return;
    cards.slice(4).forEach(function (c) { c.classList.add("v6-more"); c.hidden = true; });
    var w = document.createElement("p"); w.className = "v6-vm"; w.innerHTML = '<button type="button" aria-expanded="false"><span>View more facilities</span> <i class="fa-solid fa-chevron-down" aria-hidden="true"></i></button>'; f.after(w);
    var b = $("button", w); b.onclick = function () { var open = b.getAttribute("aria-expanded") !== "true"; cards.slice(4).forEach(function (c) { c.hidden = !open; c.classList.add("in"); }); b.setAttribute("aria-expanded", open); $("span", b).textContent = open ? "Show fewer" : "View more facilities"; $("i", b).style.transform = open ? "rotate(180deg)" : ""; };
  }

  function init() {
    document.documentElement.lang = lang === "sa" ? "sa" : lang; shell(); busSection(); infoSection(); tiles(); facilities();
    if (location.hash === "#bus" && $("#bus")) setTimeout(function () { $("#bus").scrollIntoView(); }, 300);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
