"use strict";
// v5: new navbar/footer on every page, theme + language toggle, services, syllabus, teachers, director, video band, JS captcha.
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var LS = { get: function (k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var lang = LS.get("v5lang", "en"), theme = "light";
  var H = function (en, hi) { return lang === "hi" ? hi : en; };
  document.documentElement.setAttribute("data-theme", theme);
  var P = (window.BVP && BVP.phone) || "9794377052";

  // ------------------------------------------------ menus  [title, [[column, [[label, hindi, href]...]]...]]
  var MENU = [
    ["About BVP", "बीवीपी के बारे में", [["Our school", "हमारा विद्यालय", [["Overview", "परिचय", "about.html#overview"], ["Management", "प्रबंधन", "about.html#management"], ["Director's message", "निदेशक संदेश", "index.html#management"], ["Annual report", "वार्षिक रिपोर्ट", "annual-report.html"]]], ["People", "लोग", [["Our teachers", "हमारे शिक्षक", "index.html#teachers"], ["Achievements", "उपलब्धियाँ", "index.html#achievements"], ["Testimonials", "अभिभावक राय", "index.html#testimonials"]]], ["Campus", "परिसर", [["Facilities", "सुविधाएँ", "index.html#features"], ["Gallery", "गैलरी", "gallery.html"], ["Find us", "हमें खोजें", "index.html#location"]]], ["Media", "मीडिया", [["News", "समाचार", "news.html"], ["Notices", "सूचनाएँ", "index.html#notices5"], ["Events", "कार्यक्रम", "index.html#events"]]]]],
    ["Academics", "शैक्षणिक", [["Classes", "कक्षाएँ", [["Pre-Primary", "प्री-प्राइमरी", "academics.html#classes"], ["Class 1 to 5", "कक्षा 1 से 5", "academics.html#classes"], ["Class 6 to 8", "कक्षा 6 से 8", "academics.html#classes"], ["Class 9 and 10", "कक्षा 9 और 10", "academics.html#classes"]]], ["Senior", "वरिष्ठ", [["Science", "विज्ञान", "academics.html#classes"], ["Commerce", "वाणिज्य", "academics.html#classes"], ["Arts", "कला", "academics.html#classes"]]], ["Coaching", "कोचिंग", [["JEE", "जेईई", "academics.html#jee-neet"], ["NEET", "नीट", "academics.html#jee-neet"]]], ["Resources", "संसाधन", [["Syllabus", "पाठ्यक्रम", "academics.html#syllabus"], ["Admit card", "प्रवेश पत्र", "#svc:admit"], ["Student portal", "छात्र पोर्टल", "student-login.html"]]]]],
    ["Admissions", "प्रवेश", [["Apply", "आवेदन", [["Online form", "ऑनलाइन फॉर्म", "admissions.html"], ["Admission process", "प्रक्रिया", "index.html#admission-process"], ["FAQ", "सामान्य प्रश्न", "index.html#faq"]]], ["Support", "सहायता", [["Send enquiry", "पूछताछ भेजें", "contact.html"], ["Call " + P, "कॉल " + P, "tel:" + P]]], ["Portals", "पोर्टल", [["Student login", "छात्र लॉगिन", "student-login.html"], ["Teacher login", "शिक्षक लॉगिन", "teacher-login.html"], ["Teacher dashboard", "शिक्षक डैशबोर्ड", "teacher-dashboard.html"]]]]]
  ];
  var DIRECT = [["Gallery", "गैलरी", "gallery.html"], ["News", "समाचार", "news.html"], ["Contact", "संपर्क", "contact.html"]];
  var SVC = [["Admit card download", "प्रवेश पत्र डाउनलोड", "admit", "fa-id-badge"], ["ID card download", "आईडी कार्ड डाउनलोड", "id", "fa-address-card"], ["Fee receipt", "फीस रसीद", "fee", "fa-receipt"], ["Syllabus and books", "पाठ्यक्रम और पुस्तकें", "syl", "fa-book"]];

  // ------------------------------------------------ shell
  function build() {
    $$(".v5-h,.v5-ft").forEach(function (e) { e.remove(); });
    var nav = MENU.map(function (m) {
      var cols = m[2].map(function (c) { return "<div><h4>" + H(c[0], c[1]) + "</h4>" + c[2].map(function (l) { return '<a href="' + l[2] + '">' + H(l[0], l[1]) + "</a>"; }).join("") + "</div>"; }).join("");
      return '<li class="mg"><button type="button" aria-haspopup="true">' + H(m[0], m[1]) + ' <i class="fa-solid fa-chevron-down" data-sx="font-size:10px"></i></button><div class="v5-mega"><div class="v5-mi"><h3>' + H(m[0], m[1]) + ' <i class="fa-solid fa-chevron-right"></i></h3><div class="v5-cols">' + cols + "</div></div></div></li>";
    }).join("") + DIRECT.map(function (d) { return '<li><a href="' + d[2] + '">' + H(d[0], d[1]) + "</a></li>"; }).join("");
    var h = document.createElement("header"); h.className = "v5-h";
    h.innerHTML = '<div class="v5-hi"><a class="v5-brand" href="index.html" aria-label="BVP home"><span class="v5-swap"><span class="a"><span class="lt"><b>B<i>V</i>P</b><small></small></span></span><span class="b"><img src="images/logo-sm.png" alt="BVP school logo"></span></span><span class="v5-bt"><b>BAL VIDYALAYA PRASADPUR</b><small>' + H("Senior Secondary School", "वरिष्ठ माध्यमिक विद्यालय") + '</small></span></a><ul class="v5-nav">' + nav + '</ul><div class="v5-tools"><div class="v5-svcw"><button type="button" id="v5sv"><i class="fa-solid fa-table-cells-large"></i> <span class="tx">' + H("Services", "सेवाएँ") + '</span> <i class="fa-solid fa-chevron-down" data-sx="font-size:10px"></i></button><div class="v5-svcm">' + SVC.map(function (s) { return '<button type="button" data-svc="' + s[2] + '"><i class="fa-solid ' + s[3] + '"></i> ' + H(s[0], s[1]) + "</button>"; }).join("") + '</div></div><button type="button" id="v5th" aria-label="Toggle theme"><i class="fa-solid ' + (theme === "dark" ? "fa-sun" : "fa-moon") + '"></i></button><button type="button" id="v5lg" aria-label="Language">' + (lang === "en" ? "हिन्दी" : "EN") + '</button><a class="ap" href="admissions.html"><span class="tx">' + H("Apply", "आवेदन") + '</span><i class="fa-solid fa-arrow-right"></i></a><button class="v5-bur" id="v5bu" aria-label="Menu"><i class="fa-solid fa-bars"></i></button></div></div>';
    document.body.insertBefore(h, document.body.firstChild);
    var fcols = MENU.concat([["Services", "सेवाएँ", [["Services", "सेवाएँ", SVC.map(function (s) { return [s[0], s[1], "#svc:" + s[2]]; })]]]]);
    var f = document.createElement("footer"); f.className = "v5-ft";
    f.innerHTML = '<div class="top"></div><div class="v5-mi"><h3>' + H("About BVP", "बीवीपी के बारे में") + ' <i class="fa-solid fa-chevron-right"></i></h3><div class="v5-cols">' + MENU[0][2].map(function (c) { return "<div><h4>" + H(c[0], c[1]) + "</h4>" + c[2].map(function (l) { return '<a href="' + l[2] + '">' + H(l[0], l[1]) + "</a>"; }).join("") + "</div>"; }).join("") + '</div><div class="v5-cols" data-sx="margin-top:36px"><div><h4>' + H("Contact", "संपर्क") + '</h4><a href="tel:' + P + '">' + P + '</a><a href="contact.html">' + H("Prasadpur, Dhanghata, Sant Kabir Nagar, UP", "प्रसादपुर, धनघटा, संत कबीर नगर, उ.प्र.") + '</a></div><div><h4>' + H("Services", "सेवाएँ") + "</h4>" + SVC.map(function (s) { return '<a href="#svc:' + s[2] + '">' + H(s[0], s[1]) + "</a>"; }).join("") + '</div><div><h4>' + H("Portals", "पोर्टल") + '</h4><a href="student-login.html">' + H("Student login", "छात्र लॉगिन") + '</a><a href="teacher-login.html">' + H("Teacher login", "शिक्षक लॉगिन") + '</a></div><div><h4>' + H("Admissions", "प्रवेश") + '</h4><a href="admissions.html">' + H("Apply online", "ऑनलाइन आवेदन") + '</a><a href="contact.html">' + H("Enquiry", "पूछताछ") + '</a></div></div></div><div class="bot">&copy; 2026 Bal Vidyalaya Prasadpur Senior Secondary School. Affiliated: Bharatiya Shiksha Board.</div>';
    var old = $("body>footer"); (old || $("#top") || document.body.lastChild).parentNode.insertBefore(f, old ? old : $("#top"));
    h.addEventListener("click", function (e) {
      var b = e.target.closest("button,a"); if (!b) return;
      if (b.id === "v5th") { theme = theme === "dark" ? "light" : "dark";  document.documentElement.setAttribute("data-theme", theme); b.firstChild.className = "fa-solid " + (theme === "dark" ? "fa-sun" : "fa-moon"); }
      else if (b.id === "v5lg") { lang = lang === "en" ? "hi" : "en"; LS.set("v5lang", lang); document.documentElement.lang = lang; build(); translate(); }
      else if (b.id === "v5bu") h.classList.toggle("open");
      else if (b.id === "v5sv") b.parentNode.classList.toggle("on");
      else if (b.dataset.svc) { b.closest(".v5-svcw").classList.remove("on"); svc(b.dataset.svc); }
      else if (b.parentNode.classList.contains("mg") && innerWidth <= 1100) b.parentNode.classList.toggle("on");
    });
  }
  document.addEventListener("click", function (e) { var a = e.target.closest('a[href^="#svc:"]'); if (a) { e.preventDefault(); svc(a.getAttribute("href").slice(5)); } });

  // ------------------------------------------------ language for page content (nav/footer are built in both languages)
  var T = { "About our school": "हमारे विद्यालय के बारे में", "Classes": "कक्षाएँ", "Campus facilities": "परिसर सुविधाएँ", "Our faculty": "हमारे शिक्षक", "Achievements": "उपलब्धियाँ", "Campus gallery": "कैम्पस गैलरी", "Latest news": "ताज़ा समाचार", "Events": "कार्यक्रम", "Admission process": "प्रवेश प्रक्रिया", "Parent testimonials": "अभिभावकों की राय", "FAQ": "सामान्य प्रश्न", "Find us": "हमें खोजें", "Announcements": "सूचनाएँ", "Apply online": "ऑनलाइन आवेदन", "Start your application": "आवेदन शुरू करें", "Ask a question": "प्रश्न पूछें", "Our management": "हमारा प्रबंधन", "Admissions open": "प्रवेश जारी हैं", "Where every child learns, grows and leads": "जहाँ हर बच्चा सीखता, बढ़ता और नेतृत्व करता है", "Life at our school": "हमारे विद्यालय का जीवन", "Visit our campus": "हमारे परिसर आएँ", "Frequently asked questions": "अक्सर पूछे जाने वाले प्रश्न", "Services": "सेवाएँ", "Syllabus and books": "पाठ्यक्रम और पुस्तकें", "Meet our teachers": "हमारे शिक्षकों से मिलें", "Message from the Director": "निदेशक का संदेश", "Notice board": "सूचना पट", "Admission announcement": "प्रवेश घोषणा" };
  function translate() {
    $$("h1,h2,h3,.k,.btn,.v5k,.v5b,summary,.sh").forEach(function (e) {
      if (e.closest(".v5-h,.v5-ft") || e.children.length > 2) return;
      var en = e.dataset.en || e.textContent.trim(); if (!T[en]) return; e.dataset.en = en;
      if (e.children.length === 0 || e.dataset.en) { var tn = [].slice.call(e.childNodes).filter(function (n) { return n.nodeType === 3 && n.textContent.trim(); })[0]; if (tn) tn.textContent = lang === "hi" ? T[en] : en; }
    });
  }

  // ------------------------------------------------ modal
  function modal(html, cls) { var m = $("#v5m"); if (!m) { m = document.createElement("div"); m.id = "v5m"; m.className = "v5-m"; m.innerHTML = '<div class="v5-mb"><button class="v5-x" aria-label="Close">&times;</button><div id="v5mc"></div></div>'; document.body.appendChild(m); m.addEventListener("click", function (e) { if (e.target === m || e.target.closest(".v5-x")) m.classList.remove("on"); }); document.addEventListener("keydown", function (e) { if (e.key === "Escape") m.classList.remove("on"); }); }
    $("#v5mc").innerHTML = html; m.classList.add("on"); return $("#v5mc"); }

  // ------------------------------------------------ services (admit card / ID card / fee receipt) drawn on canvas, downloaded as PNG
  function svc(kind) {
    if (!/^(admit|id|fee|syl)$/.test(String(kind))) return;
    if (kind === "syl") { var s = $("#syllabus"); if (s) { s.scrollIntoView({ behavior: "smooth" }); return; } location.href = "academics.html#syllabus"; return; }
    var names = { admit: H("Admit card", "प्रवेश पत्र"), id: H("ID card", "आईडी कार्ड"), fee: H("Fee receipt", "फीस रसीद") };
    var c = modal('<div class="v5-sv"><h3>' + names[kind] + '</h3><div class="tabs">' + ["admit", "id", "fee"].map(function (k) { return '<button type="button" data-k="' + k + '" class="' + (k === kind ? "on" : "") + '">' + names[k] + "</button>"; }).join("") + '</div><p>' + H("Enter the student ID and date of birth to download the PDF.", "PDF डाउनलोड करने के लिए छात्र ID और जन्म तिथि भरें।") + '</p><label class="v5-lb">' + H("Student ID", "छात्र ID") + '<input id="v5id" placeholder="BVP26-0001" autocomplete="off" maxlength="20"></label><label class="v5-lb">' + H("Date of birth", "जन्म तिथि") + '<input id="v5dob" type="date"></label><div id="v5cap"></div><div class="v5-er" id="v5er"></div><button class="v5b" id="v5go" type="button">' + H("Download PDF", "PDF डाउनलोड करें") + '</button></div>');
    c.addEventListener("click", function (e) { var t = e.target.closest("[data-k]"); if (t) svc(t.dataset.k); });
    var cap = window.bvpCaptcha($("#v5cap")), busy = false, er = $("#v5er");
    $("#v5go").onclick = go; $("#v5id").addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
    function go() {
      var id = $("#v5id").value.trim().toUpperCase(), dob = $("#v5dob").value, cv = cap.value();
      if (!/^[A-Z0-9-]{4,20}$/.test(id)) { er.textContent = H("Enter a valid student ID, for example BVP26-0001.", "सही छात्र ID भरें, जैसे BVP26-0001।"); return; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) { er.textContent = H("Select the date of birth.", "जन्म तिथि चुनें।"); return; }
      if (!/^[A-Za-z0-9]{5}$/.test(cv.captchaAnswer)) { er.textContent = H("Type the 5 character security code.", "5 अक्षर का सुरक्षा कोड भरें।"); return; }
      if (busy) return; busy = true; er.textContent = H("Preparing your PDF...", "आपका PDF तैयार हो रहा है...");
      window.bvpDownload("POST", "/documents/" + kind, { studentId: id, dob: dob, captchaToken: cv.captchaToken, captchaAnswer: cv.captchaAnswer }, "BVP-" + kind + ".pdf").then(function (r) {
        busy = false; cap.reload();
        er.textContent = r.ok ? H("Downloaded. Document number: ", "डाउनलोड हो गया। दस्तावेज़ नंबर: ") + (r.docNo || "") : r.error;
      });
    }
  }

  // ------------------------------------------------ syllabus
  var SUB = { "Nursery - UKG": [["English Rhymes", "Pre-primary", "#0ea5e9"], ["Hindi Varnamala", "Pre-primary", "#f97316"], ["Number Fun", "Maths", "#22c55e"], ["Drawing and Colours", "Art", "#ec4899"]], "Class 1 to 5": [["Marigold English", "NCERT", "#2563eb"], ["Rimjhim Hindi", "NCERT", "#dc2626"], ["Math Magic", "NCERT", "#16a34a"], ["Looking Around (EVS)", "NCERT", "#ca8a04"], ["General Knowledge", "Reference", "#7c3aed"]], "Class 6 to 8": [["Honeydew English", "NCERT", "#1d4ed8"], ["Vasant Hindi", "NCERT", "#b91c1c"], ["Mathematics", "NCERT", "#15803d"], ["Science", "NCERT", "#0e7490"], ["Social Science", "NCERT", "#92400e"], ["Sanskrit Ruchira", "NCERT", "#6d28d9"]], "Class 9 and 10": [["Beehive English", "NCERT", "#1e40af"], ["Kshitij Hindi", "NCERT", "#991b1b"], ["Mathematics", "NCERT", "#166534"], ["Science", "NCERT", "#155e75"], ["Social Science", "NCERT", "#78350f"], ["Information Technology", "Board", "#4c1d95"]], "Class 11 and 12": [["Physics Part 1 and 2", "NCERT", "#0f172a"], ["Chemistry Part 1 and 2", "NCERT", "#7f1d1d"], ["Mathematics", "NCERT", "#14532d"], ["Biology", "NCERT", "#365314"], ["English Core", "NCERT", "#1e3a8a"], ["Accountancy", "NCERT", "#581c87"]] };
  var CH = ["Unit 1: Foundations", "Unit 2: Core concepts", "Unit 3: Practice and applications", "Unit 4: Revision and project work"];
  function syllabus() {
    var s = document.createElement("section"); s.className = "v5s"; s.id = "syllabus"; var keys = Object.keys(SUB);
    s.innerHTML = '<div class="v5w"><div class="v5k">Academics</div><h2 class="t">Syllabus and books</h2><div class="v5-tabs">' + keys.map(function (k, i) { return '<button type="button" class="' + (i ? "" : "on") + '">' + k + "</button>"; }).join("") + '</div><div class="v5-bk"></div></div>';
    function show(k) { $(".v5-bk", s).innerHTML = SUB[k].map(function (b, i) { return '<button class="v5-bc" data-i="' + i + '"><div class="v5-cv" data-sx="background:' + b[2] + '"><small>' + b[1] + "</small><b>" + b[0] + "</b><small>BVP | " + k + '</small></div><span class="n">' + b[0] + "</span></button>"; }).join(""); }
    show(keys[0]); var cur = keys[0];
    fetch("data/syllabus.json", { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || typeof d !== "object") return; var ks = Object.keys(d).filter(function (k) { return Array.isArray(d[k]) && d[k].length; }); if (!ks.length) return;
      SUB = d; keys = ks; cur = ks[0]; $(".v5-tabs", s).innerHTML = ks.map(function (k, i) { return '<button type="button" class="' + (i ? "" : "on") + '">' + k + "</button>"; }).join(""); show(cur);
    }).catch(function () { /* keep the built-in list */ });
    s.addEventListener("click", function (e) { var t = e.target.closest(".v5-tabs button"), b = e.target.closest(".v5-bc"); if (t) { $$(".v5-tabs button", s).forEach(function (x) { x.classList.remove("on"); }); t.classList.add("on"); cur = t.textContent; show(cur); }
      if (b) { var d = SUB[cur][b.dataset.i]; modal('<div class="v5-bd"><div class="v5-cv" data-sx="background:' + d[2] + '"><small>' + d[1] + "</small><b>" + d[0] + '</b><small>Class: ' + cur + '</small></div><div><h3 data-sx="margin:0 0 6px">' + d[0] + "</h3><p><b>Publisher:</b> " + d[1] + "<br><b>Class:</b> " + cur + "<br><b>Session:</b> 2026-27</p><h4>Chapters (sample)</h4><ul>" + CH.map(function (c) { return "<li>" + c + "</li>"; }).join("") + '</ul><p data-sx="color:#666;font-size:13px">Dummy details. Replace with the real book list from the school office.</p></div></div>'); } });
    return s;
  }

  // ------------------------------------------------ teachers (dummy data)
  var TEACH = [["Mr. Rakesh Verma", "t1", "Principal", "fa-user-tie", "Academic head with 18 years of school leadership.", "M.A., B.Ed. Principal, BVP (2015 to now). Earlier: Senior Teacher, Khalilabad.", "Leadership, Hindi, Curriculum planning", "Dhanghata, Sant Kabir Nagar"], ["Ms. Sunita Yadav", "t2", "Mathematics Teacher", "fa-square-root-variable", "Makes algebra and geometry simple with daily practice.", "M.Sc. Maths, B.Ed. PGT Mathematics, Class 9 to 12 (2012 to now).", "Mathematics, JEE foundation", "Prasadpur"], ["Mr. Anil Maurya", "t3", "Physics Teacher", "fa-atom", "JEE and NEET faculty with a love for experiments.", "M.Sc. Physics, B.Ed. Physics faculty and lab in-charge (2014 to now).", "Physics, JEE, NEET", "Dhanghata"], ["Mrs. Kavita Singh", "t4", "English Teacher", "fa-language", "Builds confident speakers and readers from Class 1.", "M.A. English, B.Ed. English teacher (2016 to now).", "English, Spoken English", "Khalilabad"], ["Mr. Deepak Pandey", "t5", "Computer Teacher", "fa-laptop-code", "Hands-on computer lab classes and coding basics.", "MCA, B.Ed. Computer science teacher (2018 to now).", "Computer Science, Python, MS Office", "Basti"]];
  var ICONS = [[/math/i, "fa-square-root-variable"], [/physic/i, "fa-atom"], [/chem/i, "fa-flask"], [/bio/i, "fa-dna"], [/english/i, "fa-book-open-reader"], [/hindi/i, "fa-feather"], [/comput/i, "fa-laptop-code"], [/social|history|civic/i, "fa-earth-asia"], [/commerce|account/i, "fa-chart-line"], [/sport|yoga|physical/i, "fa-person-running"], [/art|draw|craft/i, "fa-palette"], [/principal/i, "fa-user-tie"]];
  function safeFacultyText(val) {
    var node=document.createElement("span");
    node.textContent=String(val || "");
    return node.innerHTML;
  }
  function loadTeach(cb) {
    fetch("data/faculty.json", { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (d && Array.isArray(d.teachers) && d.teachers.length) TEACH = d.teachers.map(function (t, i) {
        var key = String(t.role || "") + " " + String(t.subject || ""), ic = "fa-chalkboard-user"; ICONS.some(function (x) { if (x[0].test(key)) { ic = x[1]; return true; } return false; });
        return [t.name, "", t.role, ic, t.bio || "Teacher at Bal Vidyalaya Prasadpur.", t.qualification || "Qualified teacher", [t.subject, t.classes].filter(Boolean).join(", ") || "Teaching", "Dhanghata, Sant Kabir Nagar"].map(safeFacultyText);
      });
    }).catch(function () { /* keep the built-in list */ }).then(cb);
  }
  function teachers() {
    var wrap = document.createElement("div"); wrap.className = "v5w";
    wrap.innerHTML = '<div class="v5k" data-sx="text-align:center">OUR FACULTY</div><h2 class="t" data-sx="text-align:center;max-width:760px;margin:8px auto 36px">Teachers who care about every child</h2><div class="v5-tw"><button class="v5-ar l" aria-label="Previous"><i class="fa-solid fa-chevron-left"></i></button><div class="v5-tr">' + TEACH.map(function (t, i) { return '<article class="v5-tc"><div class="faculty-picture"><img src="images/profile.svg" alt="" width="52" height="52"></div><div class="in"><h3>' + t[0] + "</h3><p>" + t[4] + '</p><button class="v5b gt" data-t="' + i + '">View profile <i class="fa-solid fa-arrow-right"></i></button></div><div class="rl"><i class="fa-solid ' + t[3] + '"></i>' + t[2] + "</div></article>"; }).join("") + '</div><button class="v5-ar r" aria-label="Next"><i class="fa-solid fa-chevron-right"></i></button></div><div class="v5-tg">' + TEACH.map(function (_, i) { return '<span class="' + (i ? "" : "on") + '"></span>'; }).join("") + "</div>";
    var tr = $(".v5-tr", wrap), step = function () { return ($(".v5-tc", wrap).offsetWidth || 300) + 20; }, auto;
    function go(d) { if (d > 0 && tr.scrollLeft + tr.clientWidth >= tr.scrollWidth - 8) tr.scrollTo({ left: 0, behavior: "smooth" }); else tr.scrollBy({ left: d * step(), behavior: "smooth" }); }
    wrap.addEventListener("click", function (e) { if (e.target.closest(".v5-ar.l")) go(-1); if (e.target.closest(".v5-ar.r")) go(1); var b = e.target.closest("[data-t]"); if (b) { var t = TEACH[b.dataset.t];
      modal('<div class="v5-pb"></div><img class="v5-av" src="images/profile.svg" alt=""><div class="v5-pi"><h3>' + t[0] + '</h3><div class="hl">' + t[2] + ", Bal Vidyalaya Prasadpur</div><small data-sx=\"color:#777\"><i class=\"fa-solid fa-location-dot\"></i> " + t[7] + '</small><h4>About</h4><p>' + t[4] + "</p><h4>Experience and education</h4><ul><li>" + t[5].split(". ").join("</li><li>") + '</li></ul><h4>Subjects and skills</h4><div class="ch">' + t[6].split(", ").map(function (s) { return "<span>" + s + "</span>"; }).join("") + '</div><h4>Contact</h4><a class="v5b" href="tel:' + P + '"><i class="fa-solid fa-phone"></i> School office</a> <a class="v5b o" href="contact.html">Send message</a></div>'); } });
    tr.addEventListener("scroll", function () { var i = Math.round(tr.scrollLeft / step()); $$(".v5-tg span", wrap).forEach(function (d, j) { d.classList.toggle("on", j === i); }); });
    auto = setInterval(function () { if (!document.hidden && !$("#v5m.on") && !wrap.matches(":hover,:focus-within") && !matchMedia("(prefers-reduced-motion: reduce)").matches) go(1); }, 4500); return wrap;
  }

  // ------------------------------------------------ director, video band, services band
  var NOTICES = [["Admission open for session 2027-28", "Forms available at the office and online"], ["Winter vacation notice", "School closed from 25 Dec to 1 Jan"], ["Parent teacher meeting", "Saturday, 10:00 AM, Class 1 to 8"], ["Half yearly result", "Result will be shared on the student portal"]];
  function videoBand() {
    var s = document.createElement("section"); s.className = "v5-vid"; s.id = "notices5";
    s.innerHTML = '<video autoplay muted loop playsinline poster="videos/campus.jpg" aria-hidden="true"><source src="videos/campus.mp4" type="video/mp4"></video><div class="v5w v5-vg"><div><div class="v5k" data-sx="color:#ddd">Welcome to BVP</div><h2>Where learning feels like home</h2><p>A caring campus from LKG to Class 12 with science labs, computer lab, sports and JEE NEET coaching.</p><a class="v5b" href="admissions.html">Apply online <i class="fa-solid fa-arrow-right"></i></a> <a class="v5b o" href="gallery.html">View gallery</a><div class="v5-vimg"><img src="images/gallery/staff.jpg" alt="Staff"><img src="images/hero-lab.jpg" alt="Computer lab"><img src="images/hero-culture.jpg" alt="Cultural programme"></div></div><div class="v5-ac"><div class="adm"><b>Admission announcement</b>Admissions open for session 2027-28, LKG to Class 12. Last date for early registration: 31 January.</div><h3>Notice board</h3><ul id="v5nl"></ul></div></div>';
    function fill(items) { $("#v5nl", s).innerHTML = items.slice(0, 6).map(function (n) { return "<li><b>" + n[0] + "</b><small>" + n[1] + "</small></li>"; }).join(""); }
    fill(NOTICES); try { fetch("data/news.json").then(function (r) { return r.json(); }).then(function (d) { var l = (d.notices || []).map(function (n) { return [n.title, n.date || n.text || ""]; }); if (l.length) fill(l); }).catch(function () {}); } catch (e) {}
    return s;
  }
  function servicesBand() {
    var s = document.createElement("section"); s.className = "v5s"; s.id = "services5"; s.style.background = "#f2f2f2";
    s.innerHTML = '<div class="v5w"><div class="v5k">Student services</div><h2 class="t">Services</h2><div class="v5-sg">' + SVC.map(function (x) { return '<button class="v5-sc" data-svc="' + x[2] + '"><i class="fa-solid ' + x[3] + '"></i><b>' + x[0] + "</b><small>" + (x[2] === "syl" ? "Class wise books and chapters" : "Enter your ID number and download") + "</small></button>"; }).join("") + "</div></div>";
    s.addEventListener("click", function (e) { var b = e.target.closest("[data-svc]"); if (b) svc(b.dataset.svc); }); return s;
  }

  // ------------------------------------------------ JS captcha for login forms
  function captcha() {
    var f = $("#lf"); if (!f || $(".cap6", f)) return;
    var box = document.createElement("div"), sub = $('[type="submit"]', f); box.className = "cap6";
    sub ? sub.parentNode.insertBefore(box, sub) : f.appendChild(box);
    window.bvpLoginCaptcha = window.bvpCaptcha(box);
  }

  // ------------------------------------------------ init
  function init() {
    document.documentElement.lang = lang; build();
    if (document.body.dataset.page === "academics" && $("#classes") && !$("#syllabus")) $("#classes").after(syllabus());
    if (document.body.dataset.page === "index") {
      var q = $(".quick"), cls = $("#classes"), th = $("#teachers");
      if (q) { q.after(videoBand()); } if (cls) { cls.parentNode.insertBefore(servicesBand(), cls); }
      if (th) loadTeach(function () { var w = $(".wrap", th); w ? w.replaceWith(teachers()) : th.appendChild(teachers()); });
    }
    captcha(); translate();
    if (location.hash.indexOf("#svc:") === 0) svc(location.hash.slice(5));
    window.addEventListener("hashchange", function () { if (location.hash.indexOf("#svc:") === 0) svc(location.hash.slice(5)); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
