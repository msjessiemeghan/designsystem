/* Usability research for designed screens (added by scripts/apply-design.mjs).
   Records which screens people visit and for how long, clicks (with position, for heatmaps),
   prototype controls and cross-links used, feedback, and task results in test mode.
   Never records anything typed. Off when the address has ?notrack (dashboards use that).
   Links: ?p=<code> names the person or group (remembered on this device); ?test=1 shows tasks.
   data-public on the script tag is for pages open to anyone: codes and test mode come only from the
   address (never remembered, never picked up from another set), and the Feedback button shows only
   to people on a ?p= link. */
(function () {
  "use strict";
  var CFG = window.DS_RESEARCH, me = document.currentScript;
  if (!CFG || !me) return;
  var q = new URLSearchParams(location.search);
  if (q.has("notrack")) return;
  var SET = me.getAttribute("data-set"), PUBLIC = me.hasAttribute("data-public");
  var store = {
    get: function (s, k) { try { return s.getItem(k); } catch (e) { return null; } },
    set: function (s, k, v) { try { s.setItem(k, v); } catch (e) {} }
  };
  var P = (q.get("p") || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 48);
  if (PUBLIC) P = P || null;
  else if (P) store.set(localStorage, "dsr-p", P); else P = store.get(localStorage, "dsr-p") || null;
  var TEST = q.get("test") === "1" || (!PUBLIC && store.get(sessionStorage, "dsr-test") === "1");
  if (q.get("test") === "1" && !PUBLIC) store.set(sessionStorage, "dsr-test", "1");
  var SID = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, function (c) { return (c ^ Math.random() * 16 >> c / 4).toString(16); });

  function post(table, rows, keepalive) {
    try {
      return fetch(CFG.url + "/rest/v1/" + table, {
        method: "POST", keepalive: !!keepalive,
        headers: { apikey: CFG.key, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify(rows)
      }).catch(function () {});
    } catch (e) { return null; }
  }
  var queue = [];
  function ev(type, data, screen) {
    queue.push({ session_id: SID, set_id: SET, participant: P, at: new Date().toISOString(), type: type, screen: screen || cur || null, data: data || {} });
    if (queue.length >= 25) flush();
  }
  function flush(keepalive) { if (!queue.length) return; var rows = queue.splice(0, 60); post("ux_events", rows, keepalive); if (queue.length) flush(keepalive); }
  setInterval(flush, 4000);

  post("ux_sessions", [{ id: SID, set_id: SET, participant: P, test_mode: TEST, viewport_w: innerWidth, viewport_h: innerHeight,
    theme: document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "os-dark" : "os-light") }]);

  /* ---- screens ---- */
  var cur = null, curAt = Date.now(), path = [];
  function sidText() { var s = document.getElementById("sid"); return s ? s.textContent.trim() : null; }
  function onScreen() {
    var id = sidText();
    if (!id || id === cur) return;
    var prev = cur, ms = Date.now() - curAt;
    cur = id; curAt = Date.now(); path.push(id);
    var t = document.getElementById("stitle");
    ev("screen", { title: t ? t.textContent.trim().slice(0, 120) : "", from: prev, prev_ms: prev ? ms : null }, id);
    task.onScreen(id);
  }

  /* ---- clicks ---- */
  var INTERACTIVE = "a,button,input,select,textarea,label,summary,[data-go],[data-set],[role=button],[role=tab],[role=radio],[onclick],[tabindex]:not([tabindex='-1'])";
  function area(el) {
    if (el.closest(".dsr-ui")) return "research";
    if (el.closest(".rail")) return "rail";
    if (el.closest(".foot")) return "nav";
    if (el.closest(".notes")) return "notes";
    if (el.closest(".bar")) return "bar";
    if (el.closest(".ctx, .statebar, [id$='ctl'], .ctl")) return "controls";
    return "screen";
  }
  function refEl() {
    var c = [".dev", "section[data-screen]:not([hidden])", "#screens", ".stage-inner"];
    for (var i = 0; i < c.length; i++) { var e = document.querySelector(c[i]); if (e && e.offsetParent !== null && e.getBoundingClientRect().height > 40) return { el: e, sel: c[i] }; }
    return { el: document.body, sel: "body" };
  }
  // A short, human label for what was clicked. Big containers (and the page itself) get none,
  // so a click on empty space never captures a whole region's text.
  function label(el) {
    if (!el || /^(HTML|BODY|MAIN|SECTION|ARTICLE)$/.test(el.tagName)) return "";
    var t = el.getAttribute("aria-label") || el.getAttribute("title") || "";
    if (!t && (el.closest(INTERACTIVE) === el || el.childElementCount <= 3)) t = el.textContent || "";
    return t.replace(/\s+/g, " ").trim().slice(0, 60);
  }
  document.addEventListener("click", function (e) {
    if (!e.isTrusted) return; // clicks made by the page's own scripts aren't people
    var el = e.target instanceof Element ? e.target : e.target.parentElement;
    if (!el) return;
    var a = area(el);
    if (a === "research" || a === "rail") return; // rail clicks show up as screen changes
    var hit = el.closest(INTERACTIVE);
    if ((a === "controls" || a === "bar") && hit) { ev("control", { label: label(hit), set: hit.getAttribute("data-set") || null, area: a }); return; }
    if (a === "controls" || a === "bar") return; // background of the controls strip
    var x = el.closest("a.xref");
    if (x) ev("xref", { href: x.getAttribute("href"), label: label(x) });
    if (a === "nav") return;
    var r = refEl(), b = r.el.getBoundingClientRect();
    ev("click", {
      x: +((e.clientX - b.left) / Math.max(1, b.width)).toFixed(4), y: +((e.clientY - b.top) / Math.max(1, b.height)).toFixed(4),
      ref: r.sel, rw: Math.round(b.width), rh: Math.round(b.height), area: a,
      tag: (hit || el).tagName.toLowerCase(), label: hit ? label(hit) : label(el), go: hit && hit.getAttribute("data-go") || null,
      dead: !hit
    });
  }, true);

  addEventListener("pagehide", function () { ev("leave", { ms_on_screen: Date.now() - curAt, screens_seen: path.length }); flush(true); });
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") flush(true); });

  /* ---- UI: feedback button and task panel ---- */
  var css = document.createElement("style");
  css.textContent = [
    ".dsr-ui{font-family:var(--ds-font-sans,system-ui);color:var(--ds-text-default,#111);}",
    ".dsr-fab{position:fixed;right:20px;bottom:86px;z-index:60;display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border-radius:999px;border:1px solid var(--ds-border-strong,#ccc);background:var(--ds-surface-raised,#fff);color:var(--ds-text-default,#111);font:600 13px var(--ds-font-sans,system-ui);cursor:pointer;box-shadow:var(--ds-shadow-overlay,0 6px 18px rgba(0,0,0,.18));}",
    ".dsr-fab:hover{border-color:var(--ds-border-focus,#333);}",
    ".dsr-card{position:fixed;right:20px;bottom:136px;z-index:61;width:min(340px,calc(100vw - 40px));padding:16px;border-radius:var(--ds-radius-container,12px);background:var(--ds-surface-raised,#fff);border:1px solid var(--ds-border-default,#ddd);box-shadow:var(--ds-shadow-overlay,0 12px 32px rgba(0,0,0,.2));display:flex;flex-direction:column;gap:10px;font-size:14px;}",
    ".dsr-ui h2{margin:0;font:600 15px/1.3 var(--ds-font-sans,system-ui);color:var(--ds-text-default,#111);}",
    ".dsr-task h2{white-space:pre-line;max-height:40vh;overflow:auto;}",
    ".dsr-task .dsr-hint{font-size:12.5px;line-height:1.45;padding:6px 10px;border-left:3px solid var(--ds-accent-base,var(--ds-border-focus,#333));background:var(--ds-surface-sunken,#f3f3f3);border-radius:4px;white-space:pre-line;}",
    ".dsr-ui p{margin:0;color:var(--ds-text-body,#333);font-size:13px;line-height:1.45;}",
    ".dsr-ui .k{font:600 11px var(--ds-font-sans,system-ui);letter-spacing:.06em;text-transform:uppercase;color:var(--ds-text-subtle,#666);}",
    ".dsr-rate{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;}",
    ".dsr-rate button{padding:8px 0;border-radius:8px;border:1px solid var(--ds-border-default,#ddd);background:var(--ds-surface-muted,#f4f4f4);color:var(--ds-text-default,#111);font:600 14px var(--ds-font-sans,system-ui);cursor:pointer;}",
    ".dsr-rate button[aria-pressed=true]{background:var(--ds-action-primary,#222);color:var(--ds-action-on-primary,#fff);border-color:transparent;}",
    ".dsr-scale{display:flex;justify-content:space-between;font-size:11.5px;color:var(--ds-text-subtle,#666);}",
    ".dsr-hint{margin:0;font-size:13px;color:var(--ds-text-subtle,#555);}",
    ".dsr-card textarea{font:14px/1.4 var(--ds-font-sans,system-ui);min-height:72px;resize:vertical;padding:8px 10px;border-radius:8px;border:1px solid var(--ds-border-input,var(--ds-border-strong,#999));background:var(--ds-surface-input,#fff);color:var(--ds-text-default,#111);}",
    ".dsr-row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;}",
    ".dsr-btn{padding:8px 14px;border-radius:var(--ds-radius-button,8px);border:1px solid var(--ds-border-strong,#ccc);background:transparent;color:var(--ds-text-default,#111);font:600 13px var(--ds-font-sans,system-ui);cursor:pointer;}",
    ".dsr-btn.pri{background:var(--ds-action-primary,#222);color:var(--ds-action-on-primary,#fff);border-color:transparent;}",
    ".dsr-task{position:fixed;left:50%;transform:translateX(-50%);bottom:86px;z-index:61;width:min(560px,calc(100vw - 32px));padding:14px 16px;border-radius:var(--ds-radius-container,12px);background:var(--ds-surface-raised,#fff);border:2px solid var(--ds-accent-base,var(--ds-border-focus,#333));box-shadow:var(--ds-shadow-overlay,0 12px 32px rgba(0,0,0,.2));display:flex;flex-direction:column;gap:8px;}",
    ".dsr-task .dsr-row{justify-content:flex-start;}",
    // While a task runs, hide the screen list and Back/Next so people use the screens themselves.
    ".dsr-tasking .rail,.dsr-tasking .foot{visibility:hidden;}",
    ".dsr-ok{color:var(--ds-status-success-text,green);font-weight:600;}"
  ].join("");
  document.head.appendChild(css);
  function h(html) { var d = document.createElement("div"); d.innerHTML = html; return d.firstElementChild; }

  // Feedback
  var fab = h('<button class="dsr-ui dsr-fab" type="button" aria-haspopup="dialog">Feedback</button>');
  var card = null;
  fab.onclick = function () {
    if (card) { card.remove(); card = null; return; }
    ev("feedback_open", {});
    var rating = null;
    card = h('<div class="dsr-ui dsr-card" role="dialog" aria-label="Feedback on this screen">' +
      '<span class="k">Screen ' + (cur || "") + '</span><h2>How easy is this screen to use?</h2>' +
      '<div class="dsr-rate" role="group" aria-label="Rating, 1 very hard to 5 very easy">' + [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" aria-pressed="false" data-r="' + n + '">' + n + "</button>"; }).join("") + "</div>" +
      '<div class="dsr-scale"><span>Very hard</span><span>Very easy</span></div>' +
      '<label class="k" for="dsr-c">Anything to add?</label><textarea id="dsr-c" maxlength="2000"></textarea>' +
      '<p class="dsr-hint">Rate the screen, add a comment, or both.</p><div class="dsr-row"><button type="button" class="dsr-btn" data-x>Cancel</button><button type="button" class="dsr-btn pri" data-send disabled>Send</button></div></div>');
    var ta = card.querySelector("textarea"), send = card.querySelector("[data-send]");
    function ready() { send.disabled = !(rating || ta.value.trim()); }
    card.querySelectorAll("[data-r]").forEach(function (b) {
      b.onclick = function () {
        rating = rating === +b.getAttribute("data-r") ? null : +b.getAttribute("data-r");
        card.querySelectorAll("[data-r]").forEach(function (x) { x.setAttribute("aria-pressed", x === b && rating !== null); });
        ready();
      };
    });
    ta.oninput = ready;
    card.querySelector("[data-x]").onclick = function () { card.remove(); card = null; };
    card.querySelector("[data-send]").onclick = function () {
      var c = ta.value.trim().slice(0, 2000);
      if (!rating && !c) return;
      post("ux_feedback", [{ session_id: SID, set_id: SET, participant: P, screen: cur, rating: rating, comment: c || null }]);
      card.innerHTML = '<h2>Thanks</h2><p>Your feedback on screen ' + (cur || "") + ' was sent.</p>';
      var c2 = card; card = null; setTimeout(function () { c2.remove(); }, 1800);
    };
    document.body.appendChild(card);
    card.querySelector("[data-r]").focus();
  };

  // Tasks (test mode only)
  var task = {
    list: [], i: 0, started: null, path: [], panel: null,
    key: "dsr-task-" + SET,
    load: function () {
      if (!TEST) return;
      // The link's own tasks if it has any (set on the dashboard), otherwise the set's active tasks.
      fetch(CFG.url + "/rest/v1/rpc/ux_tasks_for", { method: "POST", headers: { apikey: CFG.key, "Content-Type": "application/json" },
        body: JSON.stringify({ p_set: SET, p_code: P || "" }) }).then(function (r) { return r.ok ? r.json() : []; }).then(function (rows) {
        task.list = rows || []; task.i = Math.min(+(store.get(sessionStorage, task.key) || 0), task.list.length); task.render();
      }).catch(function () {});
    },
    render: function () {
      if (task.panel) task.panel.remove();
      if (!task.list.length) return;
      var t = task.list[task.i];
      if (!t) {
        task.panel = h('<div class="dsr-ui dsr-task" role="region" aria-label="Tasks"><span class="k">All tasks done</span><p>Thank you. You can keep exploring, or close this tab.</p>' +
          '<div class="dsr-row"><button type="button" class="dsr-btn" data-restart>Start over</button></div></div>');
        // Start over runs the same tasks again from the first one; earlier attempts stay recorded.
        task.panel.querySelector("[data-restart]").onclick = function () { task.i = 0; task.started = null; store.set(sessionStorage, task.key, "0"); task.render(); var b = task.panel && task.panel.querySelector("[data-start]"); if (b) b.focus(); };
        document.body.appendChild(task.panel); task.pad(); return;
      }
      var running = task.started !== null;
      // No success screen: the answer is on the start screen, so the person says when they've found it.
      var selfDone = !(t.success_screens || []).length;
      task.panel = h('<div class="dsr-ui dsr-task" role="region" aria-label="Task"><span class="k">Task ' + (task.i + 1) + " of " + task.list.length + "</span><h2></h2><p></p><p class=\"dsr-hint\"></p>" +
        '<div class="dsr-row">' + (running ? (selfDone ? '<button type="button" class="dsr-btn pri" data-done>I found it</button>' : "") + '<button type="button" class="dsr-btn" data-give>I\'m stuck, skip it</button>'
          : '<button type="button" class="dsr-btn pri" data-start>Start task</button><button type="button" class="dsr-btn" data-skip>Skip</button>') + "</div></div>");
      task.panel.querySelector("h2").textContent = t.title;
      task.panel.querySelector("p").textContent = running ? (selfDone ? "Look around this screen. Press I found it when you have the answer." : "Use the screens as you normally would. This moves on by itself when you get there.")
        : (task.i ? "You’re on the screen where it starts. Press Start task, or just begin." : "");
      // The task's own context (for example how to get there) stays visible while it runs.
      var hint = task.panel.querySelector(".dsr-hint"); if (t.details) hint.textContent = t.details; else hint.remove();
      var s = task.panel.querySelector("[data-start]"), g = task.panel.querySelector("[data-give]"), k = task.panel.querySelector("[data-skip]");
      if (s) s.onclick = function () { task.begin(t, false); task.go(t.start_screen); task.render(); };
      if (g) g.onclick = function () { task.finish("gave_up"); };
      var d = task.panel.querySelector("[data-done]"); if (d) d.onclick = function () { task.finish("success"); };
      if (k) k.onclick = function () { task.started = Date.now(); task.finish("skipped"); };
      document.body.appendChild(task.panel);
      task.ready = !running;
      task.pad();
    },
    // Extra room at the bottom of the screens, so the task panel never covers the last buttons on a screen.
    pad: function () {
      var h = task.panel && task.panel.isConnected ? task.panel.offsetHeight + 110 : 0;
      var els = [].slice.call(document.querySelectorAll(".stage, #stage")); if (!els.length) els = [document.body];
      els.forEach(function (el) {
        if (el.getAttribute("data-dsr-pad0") === null) el.setAttribute("data-dsr-pad0", getComputedStyle(el).paddingBottom || "0px");
        el.style.paddingBottom = h ? "calc(" + el.getAttribute("data-dsr-pad0") + " + " + h + "px)" : "";
      });
    },
    begin: function (t, implicit) {
      task.started = Date.now(); task.path = []; task.ready = false; document.documentElement.classList.add("dsr-tasking");
      ev("task_start", implicit ? { task: t.id, implicit: true } : { task: t.id });
    },
    // Open a screen through the address (#ID), even when the address already names it.
    go: function (id) {
      if (!id || id === cur) return;
      if (location.hash.slice(1) === id) { try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {} }
      location.hash = id;
    },
    onScreen: function (id) {
      // Moving on from a waiting task's start screen starts it, so the person doesn't have to press Start first.
      if (task.started === null) {
        var w = task.list[task.i];
        if (!task.ready || !w || id === w.start_screen) return;
        task.begin(w, true); task.render();
      }
      task.path.push(id);
      var t = task.list[task.i];
      if (t && t.success_screens.indexOf(id) >= 0 && id !== t.start_screen) task.finish("success");
      else if (t && t.success_screens.indexOf(id) >= 0 && task.path.length > 1) task.finish("success");
    },
    finish: function (outcome) {
      var t = task.list[task.i]; if (!t) return;
      var secs = task.started ? (Date.now() - task.started) / 1000 : 0;
      post("ux_task_attempts", [{ session_id: SID, set_id: SET, participant: P, task_id: t.id, outcome: outcome, seconds: +secs.toFixed(1), path: task.path.slice(0, 200) }]);
      ev("task_end", { task: t.id, outcome: outcome, seconds: +secs.toFixed(1) });
      task.started = null; task.i++; document.documentElement.classList.remove("dsr-tasking"); store.set(sessionStorage, task.key, String(task.i));
      task.ready = false;
      if (outcome === "success" && task.panel) {
        task.panel.innerHTML = '<span class="k">Task ' + task.i + ' of ' + task.list.length + '</span><p class="dsr-ok">Done. Nice work.</p>';
        setTimeout(task.next, 1400);
      } else task.next();
    },
    // Show the next task and take the person to its start screen.
    next: function () {
      task.render();
      var n = task.list[task.i]; if (n) task.go(n.start_screen);
    }
  };

  function start() {
    if (!PUBLIC || P) document.body.appendChild(fab);
    onScreen();
    var s = document.getElementById("sid");
    if (s) new MutationObserver(onScreen).observe(s, { childList: true, characterData: true, subtree: true });
    task.load();
  }
  if (document.readyState === "complete") start(); else addEventListener("load", start);
})();
