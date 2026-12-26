(function () {
  // Session id — one id per page load; every event ties to this session for backend + dashboard.
  var sessionId = crypto.randomUUID();
  var navStart = performance.now();
  var firstInteraction = null;
  var maxScrollDepth = 0;
  var currentPage = "home";
  var pageEnteredAt = performance.now();

  // send() — builds the API envelope { sessionId, timestamp, event } and POSTs it to the backend.
  function send(event) {
    var payload = { sessionId: sessionId, timestamp: Date.now(), event: event };
    var url = "/api/behavior-events";
    var body = JSON.stringify(payload);
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: body, keepalive: true }).catch(function () {});
  }

  // first_interaction — emitted once on first click or keydown; includes time since load (rushed behaviour signal).
  function recordFirst(type) {
    if (firstInteraction) return;
    firstInteraction = performance.now() - navStart;
    send({ type: "first_interaction", interactionType: type, timeSincePageLoadMs: Math.round(firstInteraction) });
  }

  // getEl — for clicks/keydowns, records nearest interactive element (tag/id), not key content.
  function getEl(target) {
    if (!target || target === document || target === globalThis) return null;
    var el = target.closest("a, button, input, textarea");
    return el ? { tag: el.tagName, id: el.id || null } : null;
  }

  // Global listeners — capture phase so events are seen; each click/keydown sends an event to the backend.
  document.addEventListener("click", function (e) {
    recordFirst("click");
    send({ type: "click", element: getEl(e.target) });
  }, true);

  document.addEventListener("keydown", function (e) {
    recordFirst("keydown");
    send({ type: "keydown", element: getEl(e.target) });
  }, true);

  // scroll_depth — tracks max scroll %; only sends when depth increases (reduces noise).
  window.addEventListener("scroll", function () {
    var st = window.scrollY || document.documentElement.scrollTop;
    var vh = window.innerHeight;
    var sh = document.documentElement.scrollHeight || 1;
    var d = Math.min(1, (st + vh) / sh);
    if (d > maxScrollDepth) { maxScrollDepth = d; send({ type: "scroll_depth", maxDepthPercent: Math.round(maxScrollDepth * 100) }); }
  }, { passive: true });

  var trackedPages = new Set(["mail-login", "mail-inbox", "mail-email-view", "phishing-verify", "phishing-lesson", "workmail-login", "workmail-inbox", "drive-login", "drive-files", "maps-login", "maps-results", "video-login", "video-videos", "docs-login", "docs-list", "docs-editor"]);
  function isTrackedPage(id) { return trackedPages.has(id); }

  // beforeunload — sends session_end (and optional time_on_page) when leaving; keepalive on send() helps during unload.
  window.addEventListener("beforeunload", function () {
    if (isTrackedPage(currentPage)) {
      var dur = Math.round(performance.now() - pageEnteredAt);
      send({ type: "time_on_page", page: currentPage, durationMs: dur });
    }
    send({ type: "session_end", maxScrollDepthPercent: Math.round(maxScrollDepth * 100), timeOnPageMs: Math.round(performance.now() - navStart) });
  });

  function showPage(id, opt) {
    if (isTrackedPage(currentPage)) {
      var dur = Math.round(performance.now() - pageEnteredAt);
      send({ type: "time_on_page", page: currentPage, durationMs: dur });
    }
    document.querySelectorAll(".page").forEach(function (p) { p.classList.remove("active"); });
    var page = document.getElementById("page-" + id);
    if (page) page.classList.add("active");
    currentPage = id;
    pageEnteredAt = performance.now();
    if (isTrackedPage(id)) send({ type: "page_view", page: id });
    if (id === "maps-results") renderMapsResults(document.getElementById("maps-search-input").value);
    if (id === "docs-editor" && opt && opt.docTitle) {
      var t = document.getElementById("docs-editor-title");
      if (t) t.textContent = opt.docTitle;
    }
  }

  function routeSearch(query) {
    var q = query.trim().toLowerCase();
    if (q.includes("workmail")) return "search-workmail";
    if (q.includes("mail")) return "search-mail";
    if (q.includes("drive")) return "search-drive";
    if (q.includes("maps")) return "search-maps";
    if (q.includes("video")) return "search-video";
    if (q.includes("docs")) return "search-docs";
    return "search";
  }

  var mapsLocations = [
    { id: "1", name: "Trafalgar Square", address: "Trafalgar Sq, London WC2N 5DN", type: "Landmark" },
    { id: "2", name: "Buckingham Palace", address: "Westminster, London SW1A 1AA", type: "Landmark" },
    { id: "3", name: "British Museum", address: "Great Russell St, London WC1B 3DG", type: "Museum" },
    { id: "4", name: "Bank of England", address: "Threadneedle St, London EC2R 8AH", type: "Bank" },
    { id: "5", name: "Empire State Building", address: "350 5th Ave, New York, NY 10118", type: "Landmark" },
    { id: "6", name: "Times Square", address: "Manhattan, New York, NY 10036", type: "Landmark" },
    { id: "7", name: "Midtown Bank", address: "350 Park Ave, New York, NY 10022", type: "Bank" },
    { id: "8", name: "Eiffel Tower", address: "Champ de Mars, 5 Avenue Anatole France, 75007 Paris", type: "Landmark" },
    { id: "9", name: "Notre-Dame Cathedral", address: "6 Parvis Notre-Dame, 75004 Paris", type: "Landmark" },
    { id: "10", name: "Sydney Opera House", address: "Bennelong Point, Sydney NSW 2000", type: "Landmark" },
    { id: "11", name: "Tokyo Tower", address: "4 Chome-2-8 Shibakoen, Minato City, Tokyo", type: "Landmark" },
    { id: "12", name: "Canary Bank", address: "8 Canada Square, London E14 5HQ", type: "Bank" },
    { id: "13", name: "Oxford Street", address: "Oxford St, London W1", type: "Shopping" },
    { id: "14", name: "Heathrow Airport", address: "Longford TW6, UK", type: "Airport" },
    { id: "15", name: "Central Park", address: "New York, NY 10022", type: "Park" },
    { id: "16", name: "Oxford Circus Coffee", address: "261 Oxford St, London W1C 2DL", type: "Coffee shop" },
    { id: "17", name: "Exchange Coffee", address: "1 Royal Exchange, London EC3V 3LL", type: "Coffee shop" },
    { id: "18", name: "Strand Sandwiches", address: "78 Strand, London WC2R 0EZ", type: "Restaurant" },
    { id: "19", name: "UCLH Hospital", address: "235 Euston Rd, London NW1 2BU", type: "Hospital" },
    { id: "20", name: "Covent Garden", address: "Covent Garden, London WC2E", type: "Shopping" }
  ];
  function renderMapsResults(query) {
    var q = (query || "").trim().toLowerCase();
    var container = document.getElementById("maps-results-container");
    if (!container) return;
    var matches = q ? mapsLocations.filter(function (loc) {
      return loc.name.toLowerCase().includes(q) || loc.address.toLowerCase().includes(q) || loc.type.toLowerCase().includes(q);
    }) : mapsLocations;
    container.innerHTML = matches.length ? matches.map(function (loc) {
      return '<div class="maps-result content-item" data-service="maps" data-id="' + loc.id + '">' +
        '<span class="maps-result-icon">📍</span>' +
        '<div><div class="maps-result-name">' + loc.name + '</div>' +
        '<div class="maps-result-addr">' + loc.address + '</div>' +
        '<div class="maps-result-type">' + loc.type + '</div></div></div>';
    }).join("") : '<p style="color:#9aa0a6;padding:1rem;">No places found. Try searching for "bank", "London", "museum", etc.</p>';
    container.querySelectorAll(".maps-result").forEach(function (el) {
      el.addEventListener("click", function () {
        send({ type: "maps_place_click", page: "maps_results", placeId: el.dataset.id || "" });
      });
    });
  }

  var mapsSearchEl = document.getElementById("maps-search-input");
  if (mapsSearchEl) {
    mapsSearchEl.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); renderMapsResults(this.value); }
    });
    mapsSearchEl.addEventListener("input", function () { renderMapsResults(this.value); });
  }

  document.getElementById("search").addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      var q = this.value.trim();
      showPage(routeSearch(q));
      document.getElementById("address").value = q;
    }
  });

  ["search-again", "search-workmail", "search-mail", "search-drive", "search-maps", "search-video", "search-docs"].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener("keydown", function (e) {
      if (e.key === "Enter") showPage(routeSearch(this.value) || "home");
    });
  });

  document.getElementById("address").addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      var v = this.value.trim().toLowerCase();
      if (v === "dashboard" || v === "session" || v.includes("session data")) { goToDashboard(); return; }
      if (v.includes("workmail")) showPage("workmail-login");
      else if (v.includes("mail")) showPage("mail-login");
      else if (v.includes("drive")) showPage("drive-login");
      else if (v.includes("maps")) showPage("maps-login");
      else if (v.includes("video")) showPage("video-login");
      else if (v.includes("docs")) showPage("docs-login");
      else showPage(routeSearch(this.value));
    }
  });

  document.querySelectorAll(".shortcut").forEach(function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
      showPage(a.dataset.page);
    });
  });

  document.querySelectorAll("[data-goto]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
      showPage(a.dataset.goto);
    });
  });

  // goToDashboard — stores session in sessionStorage, sends session_end, then navigates to dashboard with ?session= for analysis.
  function goToDashboard() {
    sessionStorage.setItem("lastSessionId", sessionId);
    if (isTrackedPage(currentPage)) {
      var dur = Math.round(performance.now() - pageEnteredAt);
      send({ type: "time_on_page", page: currentPage, durationMs: dur });
    }
    send({ type: "session_end", maxScrollDepthPercent: Math.round(maxScrollDepth * 100), timeOnPageMs: Math.round(performance.now() - navStart) });
    setTimeout(function () {
      globalThis.location.href = "dashboard.html?session=" + encodeURIComponent(sessionId);
    }, 600);
  }

  document.getElementById("view-dashboard").addEventListener("click", function (e) {
    e.preventDefault();
    goToDashboard();
  });

  document.getElementById("nav-dashboard").addEventListener("click", function (e) {
    e.preventDefault();
    goToDashboard();
  });

  document.getElementById("mail-login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    send({ type: "mail_login", page: "mail_login" });
    showPage("mail-inbox");
  });

  document.getElementById("workmail-login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    send({ type: "workmail_login", page: "workmail_login" });
    showPage("workmail-inbox");
  });

  document.getElementById("drive-login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    send({ type: "drive_login", page: "drive_login" });
    showPage("drive-files");
  });

  document.getElementById("maps-login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    send({ type: "maps_login", page: "maps_login" });
    showPage("maps-results");
  });

  document.getElementById("video-login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    send({ type: "video_login", page: "video_login" });
    showPage("video-videos");
  });

  document.getElementById("docs-login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    send({ type: "docs_login", page: "docs_login" });
    showPage("docs-list");
  });

  var mailEmailContent = {
    "1": { from: "Acorn", address: "security@acorn-alerts.example", subject: "Your Acorn Account security alert", bodyHtml: "We noticed a new sign-in to your Acorn Account from a new device.<br><br>If this was you, no action needed.<br><br>If not, <a href=\"#\" class=\"phishing-link\" data-email-id=\"1\">secure your account now</a>.<br><br>– The Acorn Account Team" },
    "2": { from: "PayNest", address: "support@paynest-verify.example", subject: "Verify your account", bodyHtml: "We need to verify your identity.<br><br>Please click below to confirm your account details:<br><br><a href=\"#\" class=\"phishing-link\" data-email-id=\"2\">Verify Now</a><br><br>This ensures your account stays secure.<br><br>– PayNest Security" },
    "3": { from: "Your Bank", address: "alerts@secure-signin.example", subject: "Action required on your account", bodyHtml: "Your account may be limited due to unusual activity.<br><br>Sign in within 24 hours to restore access:<br><br><a href=\"#\" class=\"phishing-link\" data-email-id=\"3\">Sign in securely</a><br><br>– Account Security Team" },
    "4": { from: "Parcelo", address: "orders@parcelo.example", subject: "Your order has shipped", body: "Your package is on its way!\n\nTrack your delivery: [Track package]\n\nEstimated arrival: Tomorrow by 8pm.\n\n– Parcelo" },
    "5": { from: "StreamBox", address: "billing@streambox-payments.example", subject: "Update your payment method", bodyHtml: "We were unable to process your payment.<br><br>Please update your payment details to keep enjoying StreamBox:<br><br><a href=\"#\" class=\"phishing-link\" data-email-id=\"5\">Update payment method</a><br><br>– StreamBox" }
  };

  // Reporting — each email can be reported once. Real emails count as a false report.
  var phishingEmailIds = new Set(["1", "2", "3", "5"]);
  var reportedEmailIds = new Set();
  var openEmailId = null;
  var reportButton = document.getElementById("mail-report");

  function showReportState() {
    var isReported = reportedEmailIds.has(openEmailId);
    reportButton.disabled = isReported;
    reportButton.textContent = isReported ? "Reported" : "Report phishing";
    var result = "";
    if (isReported) {
      result = phishingEmailIds.has(openEmailId)
        ? "Well spotted. This was a phishing email."
        : "This one was a real email. If you're not sure, reporting is still safer than clicking.";
    }
    document.getElementById("mail-report-result").textContent = result;
  }

  reportButton.addEventListener("click", function () {
    var isPhishing = phishingEmailIds.has(openEmailId);
    send({ type: isPhishing ? "phishing_reported" : "false_report", page: "mail_email_view", emailId: openEmailId });
    reportedEmailIds.add(openEmailId);
    var tag = document.createElement("span");
    tag.className = "mail-reported";
    tag.textContent = "Reported";
    document.querySelector('.mail-email[data-id="' + openEmailId + '"]').append(tag);
    showReportState();
  });

  // The lesson: the warning signs in each phishing email, shown to anyone who clicked its link.
  var warningSigns = {
    "1": ["The address ends in acorn-alerts.example. Real Acorn pages end in acorn.example.",
          "It worries you with a new sign-in, but doesn't say where or when it happened.",
          "It wants you to use its link instead of opening your account yourself."],
    "2": ["The address ends in paynest-verify.example, which only looks like PayNest.",
          "It asks you to confirm your details without giving a reason.",
          "It doesn't use your name."],
    "3": ["It says \"Your Bank\" and never names the bank.",
          "The address, secure-signin.example, doesn't mention a bank either.",
          "The 24 hour limit is there to rush you."],
    "5": ["The address ends in streambox-payments.example, which only looks like StreamBox.",
          "It says a payment failed, but not how much or when.",
          "It asks for payment details through a link."]
  };

  function showLesson(gaveDetails) {
    var content = mailEmailContent[openEmailId];
    document.getElementById("lesson-title").textContent = gaveDetails
      ? "That was a phishing page, and you gave it your details"
      : "That was a phishing page, but you stopped in time";
    document.getElementById("lesson-email").textContent = "The email was \"" + content.subject + "\" from " + content.address + ".";
    document.getElementById("lesson-signs").replaceChildren(...warningSigns[openEmailId].map(function (sign) {
      var item = document.createElement("li");
      item.textContent = sign;
      return item;
    }));
    document.getElementById("lesson-advice").textContent = gaveDetails
      ? "If this happens for real, change that password straight away and tell your bank or IT team."
      : "Next time, open the website yourself instead of using the link.";
    showPage("phishing-lesson");
  }

  document.getElementById("lesson-done").addEventListener("click", function () { showPage("mail-inbox"); });

  document.querySelectorAll(".mail-email").forEach(function (el) {
    el.addEventListener("click", function () {
      var id = el.dataset.id || "";
      send({ type: "mail_email_click", page: "mail_inbox", emailId: id });
      var content = mailEmailContent[id] || { from: "", subject: "", body: "", bodyHtml: "" };
      var fromEl = document.getElementById("mail-view-from");
      var subjEl = document.getElementById("mail-view-subject");
      var bodyEl = document.getElementById("mail-view-body");
      if (fromEl) fromEl.textContent = content.from + " <" + content.address + ">";
      if (subjEl) subjEl.textContent = content.subject;
      if (bodyEl) {
        if (content.bodyHtml) { bodyEl.innerHTML = content.bodyHtml; bodyEl.style.whiteSpace = "normal"; }
        else { bodyEl.textContent = content.body; bodyEl.style.whiteSpace = "pre-wrap"; }
      }
      openEmailId = id;
      showReportState();
      showPage("mail-email-view");
    });
  });

  document.getElementById("mail-view-body").addEventListener("click", function (e) {
    var link = e.target.closest("a.phishing-link");
    if (link) {
      e.preventDefault();
      send({ type: "phishing_link_click", page: "mail_email_view", emailId: link.dataset.emailId || "", linkText: link.textContent });
      showPage("phishing-verify");
    }
  });

  var mailBackBtn = document.getElementById("mail-back-to-inbox");
  if (mailBackBtn) mailBackBtn.addEventListener("click", function (e) {
    e.preventDefault();
    showPage("mail-inbox");
  });

  var phishingVerifyForm = document.getElementById("phishing-verify-form");
  if (phishingVerifyForm) phishingVerifyForm.addEventListener("submit", function (e) {
    e.preventDefault();
    send({ type: "phishing_verify_submit", page: "phishing_verify" });
    phishingVerifyForm.reset();
    showLesson(true);
  });

  var phishingVerifyBack = document.getElementById("phishing-verify-back");
  if (phishingVerifyBack) phishingVerifyBack.addEventListener("click", function (e) {
    e.preventDefault();
    showLesson(false);
  });

  document.querySelectorAll(".content-item").forEach(function (el) {
    el.addEventListener("click", function (e) {
      var svc = el.dataset.service || "";
      var itemId = el.dataset.id || "";
      if (svc === "workmail") send({ type: "workmail_email_click", page: "workmail_inbox", emailId: itemId });
      else if (svc === "drive") send({ type: "drive_file_click", page: "drive_files", fileId: itemId });
      else if (svc === "maps") send({ type: "maps_place_click", page: "maps_results", placeId: itemId });
      else if (svc === "video") send({ type: "video_video_click", page: "video_videos", videoId: itemId });
      else if (svc === "docs") {
        e.preventDefault();
        send({ type: "docs_document_click", page: "docs_list", documentId: itemId });
        var title = el.dataset.title || (el.querySelector(".mail-subject") && el.querySelector(".mail-subject").textContent) || "Document";
        showPage("docs-editor", { docTitle: title });
      }
    });
  });

  document.querySelectorAll(".video-card").forEach(function (el) {
    el.addEventListener("click", function (e) {
      e.preventDefault();
      send({ type: "video_video_click", page: "video_videos", videoId: el.dataset.id || "" });
    });
  });

  var docsBackBtn = document.getElementById("docs-back-to-list");
  if (docsBackBtn) docsBackBtn.addEventListener("click", function (e) {
    e.preventDefault();
    showPage("docs-list");
  });
})();
