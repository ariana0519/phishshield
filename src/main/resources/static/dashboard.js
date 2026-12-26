// Security note: event data comes from an unauthenticated API, so it is untrusted.
// Everything is added to the page with textContent, never innerHTML, to prevent stored XSS.
(function () {
  const API = "/api/behavior-events";
  let allEvents = [];

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function getJson(url) {
    return fetch(url).then(function (response) {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    });
  }

  // The session comes from ?session= first, then from the last simulation in this tab.
  function getSelectedSession() {
    return new URLSearchParams(location.search).get("session") || sessionStorage.getItem("lastSessionId");
  }

  // Groups events by session, most recent session first.
  function getSessions(events) {
    const sessions = new Map();
    events.forEach(function (event) {
      const session = sessions.get(event.sessionId) || { id: event.sessionId, count: 0, lastAt: "" };
      session.count++;
      if (event.receivedAt > session.lastAt) session.lastAt = event.receivedAt;
      sessions.set(event.sessionId, session);
    });
    return Array.from(sessions.values()).sort(function (a, b) { return b.lastAt.localeCompare(a.lastAt); });
  }

  function parseEvent(row) {
    try {
      return JSON.parse(row.payloadJson).event || {};
    } catch (error) {
      return {};
    }
  }

  function describe(row) {
    const event = parseEvent(row);
    if (row.eventType === "scroll_depth") return "Scroll: " + event.maxDepthPercent + "%";
    if (row.eventType === "click" && event.element) return "Element: " + event.element.tag;
    if (row.eventType === "keydown") return "Key press (key not recorded)";
    if (event.page) return "Page: " + event.page;
    return "";
  }

  function renderPicker(sessions, selected) {
    document.getElementById("session-selector").hidden = sessions.length <= 1;
    document.getElementById("session-picker").replaceChildren(...sessions.map(function (session) {
      const label = session.id.slice(0, 8) + " — " + session.count + " events — " + new Date(session.lastAt).toLocaleTimeString();
      return new Option(label, session.id, false, session.id === selected);
    }));
  }

  function renderRisk(analysis) {
    const level = { "High risk": "suspicious", "Moderate risk": "moderate" }[analysis.classification] || "normal";
    const card = el("div", "risk-card " + level);
    card.append(
      el("h2", "", "Post-session risk analysis"),
      el("div", "risk-score", analysis.riskScore + "/100"),
      el("div", "", analysis.classification)
    );
    if (analysis.factors.length) {
      const list = el("ul", "risk-factors");
      analysis.factors.forEach(function (factor) { list.append(el("li", "", factor)); });
      card.append(list);
    }
    document.getElementById("risk-section").replaceChildren(card);
  }

  function renderStats(events) {
    function count(type) { return events.filter(function (e) { return e.eventType === type; }).length; }
    const stats = [
      [events.length, "Total events"],
      [count("click"), "Clicks"],
      [count("keydown"), "Key presses"],
      [count("scroll_depth"), "Scroll updates"],
      [count("phishing_reported"), "Phishing emails reported"],
    ];
    const first = events.find(function (e) { return e.eventType === "first_interaction"; });
    if (first) stats.push([parseEvent(first).timeSincePageLoadMs + "ms", "Time to first interaction"]);
    document.getElementById("stats").replaceChildren(...stats.map(function (stat) {
      const box = el("div", "stat");
      box.append(el("strong", "", stat[0]), el("span", "", stat[1]));
      return box;
    }));
  }

  function renderTimeline(events) {
    document.getElementById("events").replaceChildren(...events.slice().reverse().map(function (event) {
      const row = el("div", "event-row");
      row.append(
        el("span", "event-type", event.eventType),
        el("span", "event-time", new Date(event.receivedAt).toLocaleTimeString()),
        el("span", "event-detail", describe(event))
      );
      return row;
    }));
  }

  function render() {
    const sessions = getSessions(allEvents);
    if (sessions.length === 0) {
      document.getElementById("stats").replaceChildren(el("div", "stat", "No sessions yet. Try the simulation first."));
      return;
    }
    const wanted = getSelectedSession();
    const selected = sessions.some(function (s) { return s.id === wanted; }) ? wanted : sessions[0].id;
    const events = allEvents.filter(function (e) { return e.sessionId === selected; });

    renderPicker(sessions, selected);
    renderStats(events);
    renderTimeline(events);
    getJson(API + "/sessions/" + encodeURIComponent(selected) + "/analysis")
      .then(renderRisk)
      .catch(function () {
        document.getElementById("risk-section").replaceChildren(el("div", "risk-card", "Could not load the risk analysis."));
      });
  }

  document.getElementById("session-picker").addEventListener("change", function () {
    const url = new URL(location.href);
    url.searchParams.set("session", this.value);
    history.replaceState({}, "", url);
    render();
  });

  getJson(API)
    .then(function (events) { allEvents = events; render(); })
    .catch(function () {
      document.getElementById("stats").replaceChildren(el("div", "stat", "Failed to load events. Is the backend running?"));
    });
})();
