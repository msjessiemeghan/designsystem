/* Private usability dashboards. Sign-in is a Supabase email link; the database only returns rows
   to emails listed in ux_admins, so this page is empty for anyone else. No org links are in the
   page itself: the list of screen sets comes from the database after sign-in. */
(function () {
  "use strict";
  var CFG = window.DS_RESEARCH;
  var app = document.getElementById("app"), who = document.getElementById("who");
  var KEY = "dsr-admin-session";
  var S = null;

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function store(v) { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch (e) {} }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  function median(a) { if (!a.length) return null; a = a.slice().sort(function (x, y) { return x - y; }); var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
  function secs(ms) { if (ms == null) return "–"; var s = ms / 1000; return s < 60 ? s.toFixed(s < 10 ? 1 : 0) + "s" : Math.floor(s / 60) + "m " + Math.round(s % 60) + "s"; }
  function pct(a, b) { return b ? Math.round(100 * a / b) + "%" : "–"; }
  function when(t) { var d = new Date(t); return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + " " + d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }); }
  function count(list, key) { var m = {}; list.forEach(function (x) { var k = key(x); if (k != null && k !== "") m[k] = (m[k] || 0) + 1; }); return Object.keys(m).map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1] - a[1]; }); }
  function barRows(rows, cols, max) {
    max = max || Math.max.apply(null, rows.map(function (r) { return r.n; }).concat(1));
    return rows.map(function (r) {
      return "<tr>" + cols(r) + '<td class="barcell"><div class="bar" style="width:' + (100 * r.n / max).toFixed(1) + '%" title="' + esc(r.n) + '"></div></td></tr>';
    }).join("");
  }
  function siteUrl(rel) { return new URL("../" + rel, location.href).href; }

  /* ---------- auth (Supabase Auth over plain fetch) ----------
     People sign in with their own email and password, or with the shared dashboard password (email left
     blank). Only emails in ux_admins see data. A new account made with a one-time password carries
     user_metadata.must_change, so its first sign-in asks for a password of the person's own. */
  var ACCOUNT = "dashboard@research.example";
  function fresh() {
    if (!S) return Promise.reject(new Error("signed out"));
    if (S.expires_at - Date.now() / 1000 > 60) return Promise.resolve();
    return fetch(CFG.url + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST", headers: { apikey: CFG.key, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: S.refresh_token })
    }).then(function (r) { if (!r.ok) throw new Error("expired"); return r.json(); }).then(function (j) {
      S = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Date.now() / 1000 + j.expires_in }; store(S);
    }).catch(function (e) { signOut(true); throw e; });
  }
  function signOut(quiet) {
    if (S && !quiet) fetch(CFG.url + "/auth/v1/logout", { method: "POST", headers: { apikey: CFG.key, Authorization: "Bearer " + S.access_token } }).catch(function () {});
    S = null; store(null); who.innerHTML = ""; signInView(quiet ? "Please enter the password again." : "");
  }
  function signInView(msg) {
    app.innerHTML = '<div class="card signin"><h1>Usability research</h1>' + (msg ? '<p class="err">' + esc(msg) + '</p>' : "") +
      '<form id="si"><label class="f" for="em">Email <span class="muted">(leave blank for the shared password)</span></label><input id="em" type="email" autocomplete="username">' +
      '<label class="f" for="pw">Password</label><input id="pw" type="password" required autocomplete="current-password"><button class="pri" type="submit">Open dashboards</button></form><p id="sim" class="small muted"></p></div>';
    var pw = document.getElementById("pw"), em = document.getElementById("em"); em.focus();
    document.getElementById("si").onsubmit = function (e) {
      e.preventDefault();
      var b = this.querySelector("button"), m = document.getElementById("sim"); b.disabled = true; m.textContent = "";
      fetch(CFG.url + "/auth/v1/token?grant_type=password", {
        method: "POST", headers: { apikey: CFG.key, "Content-Type": "application/json" },
        body: JSON.stringify({ email: em.value.trim().toLowerCase() || ACCOUNT, password: pw.value })
      }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { r: r, j: j }; }); }).then(function (x) {
        b.disabled = false;
        if (x.r.ok && x.j.access_token) {
          S = { access_token: x.j.access_token, refresh_token: x.j.refresh_token, expires_at: x.j.expires_at || Date.now() / 1000 + x.j.expires_in };
          store(S); start(); return;
        }
        m.textContent = x.r.status === 429 ? "Too many tries. Wait a few minutes." : em.value.trim() ? "That email and password didn’t work." : "That password didn’t work.";
        pw.select();
      }).catch(function () { b.disabled = false; m.textContent = "Couldn’t reach the server."; });
    };
  }

  /* ---------- data ---------- */
  function api(path, opt) {
    opt = opt || {};
    return fresh().then(function () {
      return fetch(CFG.url + "/rest/v1/" + path, {
        method: opt.method || "GET",
        headers: { apikey: CFG.key, Authorization: "Bearer " + S.access_token, "Content-Type": "application/json", Prefer: opt.prefer || "return=minimal" },
        body: opt.body ? JSON.stringify(opt.body) : undefined
      });
    }).then(function (r) {
      if (r.status === 401) { signOut(true); throw new Error("signed out"); }
      if (!r.ok) return r.text().then(function (t) { throw new Error(t || r.status); });
      return (r.headers.get("content-type") || "").indexOf("json") >= 0 ? r.json() : null;
    });
  }
  function all(table, q) {
    var out = [];
    function page(off) {
      return api(table + "?" + q + "&limit=1000&offset=" + off).then(function (rows) {
        out = out.concat(rows); return rows.length === 1000 ? page(off + 1000) : out;
      });
    }
    return page(0);
  }

  /* ---------- views ---------- */
  function start() {
    S = S || load();
    if (!S) return signInView("");
    function getUser(retry) {
      return fetch(CFG.url + "/auth/v1/user", { headers: { apikey: CFG.key, Authorization: "Bearer " + S.access_token } })
        .then(function (r) { if (r.ok) return r.json(); if (retry) throw new Error("signed out"); S.expires_at = 0; return fresh().then(function () { return getUser(true); }); });
    }
    getUser(false)
      .then(function (u) {
        var shared = (u.email || "") === ACCOUNT;
        who.innerHTML = (shared ? "" : '<span>' + esc(u.email || "") + '</span>') + '<button type="button" id="cpw">' + (shared ? "Change the shared password" : "Change password") + '</button><button type="button" id="so">Sign out</button>';
        document.getElementById("so").onclick = function () { signOut(); };
        document.getElementById("cpw").onclick = function () { passwordView(false, shared); };
        if (u.user_metadata && u.user_metadata.must_change) { passwordView(true, false); return null; }
        return api("ux_sets?select=*&order=org,title");
      })
      .then(function (sets) {
        if (sets === null) return;
        if (!sets.length) { app.innerHTML = '<div class="card"><h1>No access</h1><p>This account isn’t set up to see research data.</p></div>'; return; }
        var id = new URLSearchParams(location.search).get("set");
        var set = sets.filter(function (s) { return s.id === id; })[0];
        set ? setView(set, sets) : homeView(sets);
      })
      .catch(function (e) { if (S) app.innerHTML = '<p class="err">Couldn’t load: ' + esc(e.message) + '</p>'; });
  }

  /* Choose a new password. Forced on a first sign-in with a one-time password. */
  function passwordView(forced, shared) {
    app.innerHTML = '<div class="card signin"><h1>' + (forced ? "Choose your password" : shared ? "Change the shared password" : "Change your password") + '</h1>' +
      '<p class="muted">' + (forced ? "You signed in with a one-time password. Choose one of your own to continue." : shared ? "Everyone who uses the shared password will need the new one." : "") + '</p>' +
      '<form id="npf"><label class="f" for="np1">New password <span class="muted">(at least 12 characters)</span></label><input id="np1" type="password" required minlength="12" autocomplete="new-password">' +
      '<label class="f" for="np2">Type it again</label><input id="np2" type="password" required minlength="12" autocomplete="new-password">' +
      '<button class="pri" type="submit">Save password</button>' + (forced ? "" : ' <button type="button" id="npc">Cancel</button>') + '</form><p id="npm" class="small muted"></p></div>';
    document.getElementById("np1").focus();
    var c = document.getElementById("npc"); if (c) c.onclick = function () { start(); };
    document.getElementById("npf").onsubmit = function (e) {
      e.preventDefault();
      var a = document.getElementById("np1").value, b = document.getElementById("np2").value, m = document.getElementById("npm");
      if (a !== b) { m.textContent = "The two passwords don’t match."; return; }
      fresh().then(function () {
        return fetch(CFG.url + "/auth/v1/user", { method: "PUT", headers: { apikey: CFG.key, Authorization: "Bearer " + S.access_token, "Content-Type": "application/json" },
          body: JSON.stringify({ password: a, data: { must_change: false } }) });
      }).then(function (r) {
        if (r.ok) { m.textContent = "Saved."; start(); return; }
        return r.json().catch(function () { return {}; }).then(function (j) { m.textContent = "Couldn’t save: " + (j.msg || j.message || j.error_description || r.status); });
      }).catch(function () { m.textContent = "Couldn’t reach the server."; });
    };
  }

  function homeView(sets) {
    app.innerHTML = '<h1>Screen sets</h1><p class="muted">One dashboard per set of designed screens. Each set’s page has its own links and tasks.</p><div class="grid" id="sets"></div>';
    all("ux_sessions", "select=set_id,participant,started_at").then(function (ss) {
      document.getElementById("sets").innerHTML = sets.map(function (s) {
        var mine = ss.filter(function (x) { return x.set_id === s.id; });
        var people = count(mine, function (x) { return x.participant; }).length;
        var last = mine.reduce(function (m, x) { return x.started_at > m ? x.started_at : m; }, "");
        return '<a class="card setcard" href="?set=' + encodeURIComponent(s.id) + '"><span class="org">' + esc(s.org) + '</span><strong>' + esc(s.title) + '</strong>' +
          '<span class="small muted">' + mine.length + " session" + (mine.length === 1 ? "" : "s") + " · " + people + " " + (people === 1 ? "person" : "people") +
          (last ? " · last " + esc(when(last)) : "") + "</span></a>";
      }).join("");
    });
  }

  /* Links for one screen set. A link is a code (?p=code) on this set; each can have its own tasks. */
  function linksView(box, set, bank, onBank) {
    var q = "set_id=eq." + encodeURIComponent(set.id), links = [], lt = [], open = {}, scr = null;
    wirePickers(box, function () { return scr; });
    function base(code) { return siteUrl(set.url) + "?p=" + encodeURIComponent(code); }
    function tasksOf(code) { return lt.filter(function (x) { return x.code === code; }).sort(function (a, b) { return a.position - b.position; }); }
    function byId(id) { return bank.filter(function (t) { return t.id === id; })[0]; }
    function load() {
      return Promise.all([api("ux_links?select=code,created_at,ux_participants(label)&" + q + "&order=code"), all("ux_link_tasks", "select=*&" + q)])
        .then(function (r) { links = r[0]; lt = r[1]; return screensOf(set); }).then(function (list) { scr = list; draw(); });
    }
    function draw() {
      var active = bank.filter(function (t) { return t.active; }).length;
      box.innerHTML = '<h2>Links</h2><p class="muted small">Each link is a code for one person or group on <b>' + esc(set.title) + '</b>. Sessions record under that code. ' +
        'The task test link shows the link’s own tasks; a link with none shows this set’s active tasks. Mention the recording to people yourself: nothing on the screens says it, and typed text is never recorded.</p>' +
        '<form id="ladd" class="filters"><label class="f">Code<input type="text" id="lc" required pattern="[a-z0-9][a-z0-9-]{0,47}" placeholder="aid-office"></label>' +
        '<label class="f">Name<input type="text" id="ll" placeholder="Financial Aid office"></label><button class="pri" type="submit">Add a link</button></form>' +
        (links.length ? links.map(function (l) {
          var mine = tasksOf(l.code), u = base(l.code);
          var chip = mine.length ? mine.length + " task" + (mine.length > 1 ? "s" : "") + " of its own" : "Set’s active tasks (" + active + ")";
          return '<details class="link"' + (open[l.code] ? " open" : "") + ' data-code="' + esc(l.code) + '"><summary><span class="code">' + esc(l.code) + '</span><span>' + esc((l.ux_participants && l.ux_participants.label) || "") + '</span><span class="pill">' + esc(chip) + '</span></summary>' +
            '<div class="linkb">' +
            '<label class="f">Browse link<span class="copyrow"><input readonly class="lnk" value="' + esc(u) + '"><button type="button" data-copy>Copy</button></span></label>' +
            '<label class="f">Task test link<span class="copyrow"><input readonly class="lnk" value="' + esc(u + "&test=1") + '"><button type="button" data-copy>Copy</button></span></label>' +
            '<h3>Tasks for this link</h3>' +
            (mine.length ? '<ol class="ltasks">' + mine.map(function (x, i) { var t = byId(x.task_id); return '<li><span>' + esc(t ? t.title : x.task_id) + (t ? ' <span class="muted small">starts on ' + esc(t.start_screen || "?") + '</span>' : "") + '</span><span class="row"><button type="button" data-mv="-1" data-t="' + esc(x.task_id) + '"' + (i ? "" : " disabled") + ' aria-label="Move up">↑</button><button type="button" data-mv="1" data-t="' + esc(x.task_id) + '"' + (i < mine.length - 1 ? "" : " disabled") + ' aria-label="Move down">↓</button><button type="button" class="danger" data-rm="' + esc(x.task_id) + '">Remove</button></span></li>'; }).join("") + "</ol>"
              : '<p class="muted small">None yet, so this link shows the set’s ' + active + " active task" + (active === 1 ? "" : "s") + ".</p>") +
            (function () { var free = bank.filter(function (t) { return !mine.some(function (x) { return x.task_id === t.id; }); });
              return free.length ? '<div class="filters"><label class="f">Add a task<select class="addsel">' + free.map(function (t) { var one = t.title.replace(/\s+/g, " "); return '<option value="' + esc(t.id) + '">' + esc(one.length > 90 ? one.slice(0, 88) + "…" : one) + "</option>"; }).join("") + '</select></label><button type="button" data-add>Add</button></div>' : ""; })() +
            '<details class="newt"><summary>Write a new task for this link</summary><div class="filters"><label class="f">Task, as the person reads it<textarea class="nt-title" rows="3" maxlength="1000"></textarea></label></div><div class="row2">' + pickerHtml(scr, "", []) + '</div><div class="filters"><button type="button" data-new>Create and add</button></div></details>' +
            '<div class="row" style="margin-top:12px;gap:10px"><button type="button" class="danger" data-deldata title="Delete everything recorded under this code on this set">Delete this link’s data</button><button type="button" data-unlink>Remove the link</button></div>' +
            "</div></details>";
        }).join("") : '<p class="empty">No links yet.</p>');
    }
    function err(x) { alert("Couldn’t save: " + x.message); }
    box.addEventListener("toggle", function (e) { var d = e.target; if (d.matches && d.matches("details.link")) open[d.getAttribute("data-code")] = d.open; }, true);
    box.addEventListener("focusin", function (e) { if (e.target.matches(".lnk")) e.target.select(); });
    box.addEventListener("submit", function (e) {
      if (e.target.id !== "ladd") return; e.preventDefault();
      var code = document.getElementById("lc").value.trim().toLowerCase(), label = document.getElementById("ll").value.trim() || code;
      api("ux_participants?on_conflict=code", { method: "POST", prefer: "resolution=ignore-duplicates,return=minimal", body: [{ code: code, label: label }] })
        .then(function () { return api("ux_links?on_conflict=set_id,code", { method: "POST", prefer: "resolution=ignore-duplicates,return=minimal", body: [{ set_id: set.id, code: code }] }); })
        .then(function () { open[code] = true; return load(); }).catch(err);
    });
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      var d = b.closest("details.link"); var code = d && d.getAttribute("data-code"); if (!code) return;
      var mine = tasksOf(code), key = "set_id=eq." + encodeURIComponent(set.id) + "&code=eq." + encodeURIComponent(code);
      if (b.hasAttribute("data-copy")) { var inp = b.parentNode.querySelector("input"); inp.select(); try { navigator.clipboard.writeText(inp.value); b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy"; }, 1200); } catch (x) { document.execCommand("copy"); } return; }
      var p;
      if (b.hasAttribute("data-add")) {
        var id = d.querySelector(".addsel").value;
        p = api("ux_link_tasks", { method: "POST", body: [{ set_id: set.id, code: code, task_id: id, position: mine.length + 1 }] });
      } else if (b.hasAttribute("data-rm")) {
        p = api("ux_link_tasks?" + key + "&task_id=eq." + encodeURIComponent(b.getAttribute("data-rm")), { method: "DELETE" });
      } else if (b.hasAttribute("data-mv")) {
        var i = mine.map(function (x) { return x.task_id; }).indexOf(b.getAttribute("data-t")), j = i + (+b.getAttribute("data-mv"));
        var order = mine.slice(); var t = order[i]; order[i] = order[j]; order[j] = t;
        p = Promise.all(order.map(function (x, n) { return api("ux_link_tasks?" + key + "&task_id=eq." + encodeURIComponent(x.task_id), { method: "PATCH", body: { position: n + 1 } }); }));
      } else if (b.hasAttribute("data-new")) {
        var title = d.querySelector(".nt-title").value.trim(); if (!title) { alert("Write the task first."); return; }
        var n = bank.reduce(function (m, t) { var k = +String(t.id).split("#").pop(); return k > m ? k : m; }, 0) + 1;
        var nt = { id: set.id + "#" + n, set_id: set.id, position: bank.length + 1, title: title, details: null, start_screen: d.querySelector(".newt [name=start_screen]").value.trim(),
          success_screens: d.querySelector(".newt [name=success_screens]").value.split(",").map(function (x) { return x.trim(); }).filter(Boolean), active: false };
        p = api("ux_tasks", { method: "POST", body: [nt] }).then(function () { bank.push(nt); if (onBank) onBank(); return api("ux_link_tasks", { method: "POST", body: [{ set_id: set.id, code: code, task_id: nt.id, position: mine.length + 1 }] }); });
      } else if (b.hasAttribute("data-deldata")) {
        if (!confirm("Delete everything recorded under “" + code + "” on " + set.title + "? This can’t be undone.")) return;
        var dq = "?participant=eq." + encodeURIComponent(code) + "&set_id=eq." + encodeURIComponent(set.id);
        p = Promise.all(["ux_events", "ux_feedback", "ux_task_attempts"].map(function (t) { return api(t + dq, { method: "DELETE" }); }))
          .then(function () { return api("ux_sessions" + dq, { method: "DELETE" }); }).then(function () { alert("Deleted. Reload to see updated numbers."); });
      } else if (b.hasAttribute("data-unlink")) {
        if (!confirm("Remove the link “" + code + "” from " + set.title + "? Its recordings stay; its tasks list is cleared.")) return;
        p = api("ux_links?" + key, { method: "DELETE" });
      } else return;
      open[code] = true;
      p.then(load).catch(err);
    });
    load().catch(function (x) { box.innerHTML = '<p class="err">Couldn’t load links: ' + esc(x.message) + "</p>"; });
  }

  function setView(set, sets) {
    app.innerHTML = '<p class="small"><a href="./">All screen sets</a></p><h1>' + esc(set.title) + '</h1><p class="muted">' + esc(set.org) +
      ' · <a href="' + esc(siteUrl(set.url) + "?notrack") + '" target="_blank" rel="noopener">Open the screens</a> (not recorded)</p><p class="muted">Loading data…</p>';
    var q = "set_id=eq." + encodeURIComponent(set.id);
    Promise.all([
      all("ux_sessions", "select=*&" + q),
      all("ux_events", "select=session_id,participant,at,type,screen,data&" + q + "&order=at"),
      all("ux_feedback", "select=*&" + q + "&order=at.desc"),
      all("ux_tasks", "select=*&" + q + "&order=position"),
      all("ux_task_attempts", "select=*&" + q)
    ]).then(function (r) {
      var D = { sessions: r[0], events: r[1].sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; }), feedback: r[2], tasks: r[3], attempts: r[4] };
      render(set, sets, D);
    }).catch(function (e) { app.insertAdjacentHTML("beforeend", '<p class="err">Couldn’t load: ' + esc(e.message) + "</p>"); });
  }

  function render(set, sets, D) {
    var parts = count(D.sessions, function (s) { return s.participant || "(no code)"; }).map(function (x) { return x[0]; });
    app.innerHTML = '<p class="small"><a href="./">All screen sets</a></p><h1>' + esc(set.title) + '</h1><p class="muted">' + esc(set.org) +
      ' · <a href="' + esc(siteUrl(set.url) + "?notrack") + '" target="_blank" rel="noopener">Open the screens</a> (not recorded)</p>' +
      '<div class="filters"><label class="f">Person<select id="fp"><option value="">Everyone</option>' + parts.map(function (p) { return '<option>' + esc(p) + "</option>"; }).join("") + "</select></label>" +
      '<label class="f">Sessions<select id="fm"><option value="">All</option><option value="browse">Browsing</option><option value="test">Task tests</option></select></label>' +
      '<label class="f">When<select id="fd"><option value="">All time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select></label></div>' +
      '<section class="card" id="people" style="margin-top:16px"></section>' +
      '<div id="body"></div>';
    var f = { p: "", m: "", d: "" };
    ["fp", "fm", "fd"].forEach(function (id) { document.getElementById(id).onchange = function () { f[id[1]] = this.value; draw(); }; });
    function draw() {
      var since = f.d ? new Date(Date.now() - f.d * 864e5).toISOString() : "";
      var ok = {};
      D.sessions.forEach(function (s) {
        if (f.p && (s.participant || "(no code)") !== f.p) return;
        if (f.m === "test" && !s.test_mode) return;
        if (f.m === "browse" && s.test_mode) return;
        if (since && s.started_at < since) return;
        ok[s.id] = 1;
      });
      var V = {
        sessions: D.sessions.filter(function (s) { return ok[s.id]; }),
        events: D.events.filter(function (e) { return ok[e.session_id]; }),
        feedback: D.feedback.filter(function (e) { return ok[e.session_id]; }),
        attempts: D.attempts.filter(function (e) { return ok[e.session_id]; }),
        tasks: D.tasks
      };
      body(set, sets, V);
    }
    draw();
    linksView(document.getElementById("people"), set, D.tasks, draw);
  }

  function body(set, sets, V) {
    var el = document.getElementById("body");
    var scr = V.events.filter(function (e) { return e.type === "screen"; });
    var clicks = V.events.filter(function (e) { return e.type === "click"; });
    var titles = {}; scr.forEach(function (e) { if (e.data && e.data.title) titles[e.screen] = e.data.title; });
    var people = count(V.sessions, function (s) { return s.participant || "(no code)"; }).length;
    var ratings = V.feedback.map(function (f) { return f.rating; }).filter(function (r) { return r != null; });
    var avg = ratings.length ? (ratings.reduce(function (a, b) { return a + b; }, 0) / ratings.length).toFixed(1) : "–";
    var succ = V.attempts.filter(function (a) { return a.outcome === "success"; }).length;

    // Time on each screen: a screen event carries how long the person spent on the previous one.
    var stats = {};
    function st(id) { return stats[id] || (stats[id] = { id: id, n: 0, sess: {}, ms: [], exits: 0, clicks: 0, dead: 0, rate: [] }); }
    scr.forEach(function (e) { var s = st(e.screen); s.n++; s.sess[e.session_id] = 1; if (e.data && e.data.from && e.data.prev_ms != null) st(e.data.from).ms.push(e.data.prev_ms); });
    V.events.forEach(function (e) { if (e.type === "leave" && e.screen) { var s = st(e.screen); s.exits++; if (e.data && e.data.ms_on_screen != null) s.ms.push(e.data.ms_on_screen); } });
    clicks.forEach(function (e) { var s = st(e.screen); s.clicks++; if (e.data && e.data.dead) s.dead++; });
    V.feedback.forEach(function (f) { if (f.screen && f.rating != null) st(f.screen).rate.push(f.rating); });
    var srows = Object.keys(stats).map(function (k) { return stats[k]; }).filter(function (s) { return s.id && s.id !== "null"; }).sort(function (a, b) { return b.n - a.n; });

    // Transitions between screens, per session in order.
    var bySess = {}; scr.forEach(function (e) { (bySess[e.session_id] = bySess[e.session_id] || []).push(e.screen); });
    var trans = {}; Object.keys(bySess).forEach(function (k) { var p = bySess[k]; for (var i = 1; i < p.length; i++) if (p[i] !== p[i - 1]) { var t = p[i - 1] + " → " + p[i]; trans[t] = (trans[t] || 0) + 1; } });
    var trows = Object.keys(trans).map(function (k) { return { k: k, n: trans[k] }; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 15);
    var entry = count(Object.keys(bySess).map(function (k) { return bySess[k][0]; }), function (x) { return x; }).slice(0, 8);

    var ctl = count(V.events.filter(function (e) { return e.type === "control"; }), function (e) { return e.data && e.data.label; }).slice(0, 15);
    var xr = count(V.events.filter(function (e) { return e.type === "xref"; }), function (e) { return e.data && (e.data.label || e.data.href); }).slice(0, 15);
    var dead = count(clicks.filter(function (e) { return e.data && e.data.dead; }), function (e) { return e.screen + "\u0000" + (e.data.label || "(empty space)"); }).slice(0, 15);
    var hits = count(clicks.filter(function (e) { return e.data && !e.data.dead; }), function (e) { return e.screen + "\u0000" + (e.data.label || e.data.tag); }).slice(0, 15);
    function pair(k) { var p = k.split("\u0000"); return '<td class="code">' + esc(p[0]) + "</td><td>" + esc(p[1]) + "</td>"; }
    function sname(id) { return '<td class="code">' + esc(id) + '</td><td>' + esc(titles[id] || "") + "</td>"; }

    // First thing each person clicked after starting a task: where they expected the answer to be.
    var first = {}, open = {};
    V.events.forEach(function (e) {
      if (e.type === "task_start" && e.data) { open[e.session_id] = e.data.task; return; }
      var t = open[e.session_id]; if (!t) return;
      if (e.type === "task_end") { delete open[e.session_id]; return; }
      if (e.type === "click" || e.type === "control" || e.type === "xref") {
        (first[t] = first[t] || []).push(((e.data && e.data.label) || "(empty space)") + (e.data && e.data.dead ? ", nothing happened" : "") + " on " + e.screen);
        delete open[e.session_id];
      }
    });
    var h = "";
    h += '<div class="tiles">' +
      tile(V.sessions.length, "sessions") + tile(people, people === 1 ? "person" : "people") + tile(scr.length, "screen views") +
      tile(avg, "average rating (" + ratings.length + ")") + tile(V.attempts.length ? pct(succ, V.attempts.length) : "–", "tasks completed (" + succ + " of " + V.attempts.length + ")") + "</div>";
    h += '<nav class="jump" aria-label="Sections"><a href="#screens">Screens</a><a href="#paths">Paths</a><a href="#heatmap">Clicks</a><a href="#feedback">Feedback</a><a href="#tasks">Tasks</a><a href="#people">Links</a></nav>';
    if (!V.sessions.length) h += '<p class="note">Nothing recorded yet for these filters. Share a link from Links above.</p>';

    h += '<section class="card" id="screens"><h2>Screens</h2><p class="muted small">Views, people who saw it, median time spent, how often a visit ended there, clicks on nothing, and ratings.</p><div class="tw"><table><thead><tr><th>Screen</th><th>Title</th><th class="num">Views</th><th class="num">Sessions</th><th class="num">Median time</th><th class="num">Left here</th><th class="num">Dead clicks</th><th class="num">Rating</th><th>Views</th></tr></thead><tbody>' +
      (srows.length ? barRows(srows, function (s) {
        return sname(s.id) + '<td class="num">' + s.n + '</td><td class="num">' + Object.keys(s.sess).length + '</td><td class="num">' + secs(median(s.ms)) + '</td><td class="num">' + s.exits +
          '</td><td class="num">' + (s.clicks ? s.dead + " of " + s.clicks : "–") + '</td><td class="num">' + (s.rate.length ? (s.rate.reduce(function (a, b) { return a + b; }, 0) / s.rate.length).toFixed(1) + " (" + s.rate.length + ")" : "–") + "</td>";
      }) : '<tr><td colspan="9" class="empty">No screen views yet.</td></tr>') + "</tbody></table></div></section>";

    h += '<section class="card" id="paths"><h2>Paths</h2><div class="two"><div><h3>Most common moves</h3><table><tbody>' +
      (trows.length ? barRows(trows, function (r) { return '<td class="code">' + esc(r.k) + '</td><td class="num">' + r.n + "</td>"; }) : '<tr><td class="empty">None yet.</td></tr>') +
      '</tbody></table></div><div><h3>Where sessions started</h3><table><tbody>' +
      (entry.length ? barRows(entry.map(function (x) { return { k: x[0], n: x[1] }; }), function (r) { return sname(r.k) + '<td class="num">' + r.n + "</td>"; }) : '<tr><td class="empty">None yet.</td></tr>') +
      '</tbody></table></div></div><div class="two"><div><h3>Controls used (state switches, toolbars)</h3><table><tbody>' +
      (ctl.length ? barRows(ctl.map(function (x) { return { k: x[0], n: x[1] }; }), function (r) { return "<td>" + esc(r.k) + '</td><td class="num">' + r.n + "</td>"; }) : '<tr><td class="empty">None yet.</td></tr>') +
      '</tbody></table></div><div><h3>Links to other screen sets</h3><table><tbody>' +
      (xr.length ? barRows(xr.map(function (x) { return { k: x[0], n: x[1] }; }), function (r) { return "<td>" + esc(r.k) + '</td><td class="num">' + r.n + "</td>"; }) : '<tr><td class="empty">None yet.</td></tr>') +
      "</tbody></table></div></div></section>";

    var hs = srows.filter(function (s) { return s.clicks; });
    h += '<section class="card" id="heatmap"><h2>Clicks</h2>' +
      (hs.length ? '<div class="filters"><label class="f">Screen<select id="hsel">' + hs.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.id + " " + (titles[s.id] || "")) + " (" + s.clicks + ")</option>"; }).join("") + "</select></label>" +
        '<div class="legend"><span><span class="dot" style="background:var(--hit)"></span>Hit something clickable</span><span><span class="dot" style="background:var(--dead)"></span>Clicked nothing (dead click)</span></div></div>' +
        '<p class="small muted">Dots sit where people clicked, relative to the screen. Screens wider or narrower than theirs reflow, so treat positions as approximate.</p>' +
        '<div class="heat"><iframe id="hframe" title="Screen with click positions"></iframe></div>' : '<p class="empty">No clicks yet.</p>') +
      '<div class="two"><div><h3>Most clicked</h3><table><tbody>' + (hits.length ? barRows(hits.map(function (x) { return { k: x[0], n: x[1] }; }), function (r) { return pair(r.k) + '<td class="num">' + r.n + "</td>"; }) : '<tr><td class="empty">None yet.</td></tr>') +
      '</tbody></table></div><div><h3>Dead clicks</h3><p class="small muted">People expected these to do something.</p><table><tbody>' + (dead.length ? barRows(dead.map(function (x) { return { k: x[0], n: x[1] }; }), function (r) { return pair(r.k) + '<td class="num">' + r.n + "</td>"; }) : '<tr><td class="empty">None yet.</td></tr>') +
      "</tbody></table></div></div></section>";

    var dist = [5, 4, 3, 2, 1].map(function (n) { return { k: n, n: ratings.filter(function (r) { return r === n; }).length }; });
    h += '<section class="card" id="feedback"><h2>Feedback</h2><p class="muted small">“How easy is this screen to use?” 1 is very hard, 5 is very easy. The rating is optional, so some comments have none.</p><div class="two"><div><table><tbody>' +
      barRows(dist, function (r) { return '<td class="num">' + r.k + '</td><td class="num">' + r.n + "</td>"; }) + "</tbody></table></div><div>" +
      (V.feedback.length ? V.feedback.map(function (f) {
        return '<div class="fb"><div class="meta">' + (f.rating != null ? '<span class="rating">' + f.rating + '/5</span> · ' : '<span class="muted">No rating</span> · ') + 'screen <span class="code">' + esc(f.screen || "?") + "</span> " + esc(titles[f.screen] || "") +
          " · " + esc(f.participant || "(no code)") + " · " + esc(when(f.at)) + "</div>" + (f.comment ? "<p>" + esc(f.comment) + "</p>" : "") + "</div>";
      }).join("") : '<p class="empty">No feedback yet.</p>') + "</div></div></section>";

    h += '<section class="card" id="tasks"><h2>Tasks</h2><p class="muted small">Task tests show to anyone opening a test link (…&amp;test=1). Only active tasks show, in order.</p><div class="tw"><table><thead><tr><th>#</th><th>Task</th><th class="num">Tries</th><th class="num">Completed</th><th class="num">Stuck</th><th class="num">Skipped</th><th class="num">Median time</th><th>Most common first click</th><th>Common route to success</th></tr></thead><tbody>' +
      (V.tasks.length ? V.tasks.map(function (t) {
        var a = V.attempts.filter(function (x) { return x.task_id === t.id; });
        var ok = a.filter(function (x) { return x.outcome === "success"; });
        var route = count(ok, function (x) { return (x.path || []).join(" → "); })[0];
        var fc = count(first[t.id] || [], function (x) { return x; })[0];
        return '<tr><td class="num">' + t.position + "</td><td>" + esc(t.title) + (t.active ? "" : ' <span class="pill">off</span>') + '</td><td class="num">' + a.length + '</td><td class="num">' + (a.length ? ok.length + " (" + pct(ok.length, a.length) + ")" : "–") +
          '</td><td class="num">' + a.filter(function (x) { return x.outcome === "gave_up"; }).length + '</td><td class="num">' + a.filter(function (x) { return x.outcome === "skipped"; }).length +
          '</td><td class="num">' + secs(median(ok.map(function (x) { return x.seconds * 1000; }))) + '</td><td>' + (fc ? esc(fc[0]) + " (" + fc[1] + " of " + first[t.id].length + ")" : "–") + '</td><td class="code">' + (route ? esc(route[0]) + " (" + route[1] + ")" : "–") + "</td></tr>";
      }).join("") : '<tr><td colspan="9" class="empty">No tasks yet.</td></tr>') + '</tbody></table></div><h3>Edit tasks</h3><div id="tedit"></div></section>';
    el.innerHTML = h;

    taskEditor(document.getElementById("tedit"), set, V.tasks);
    if (hs.length) {
      var sel = document.getElementById("hsel");
      sel.onchange = function () { heat(set, sel.value, clicks); };
      heat(set, sel.value, clicks);
    }
  }
  function tile(n, l) { return '<div class="tile"><div class="n">' + esc(n) + '</div><div class="l">' + esc(l) + "</div></div>"; }

  /* Click map: the live designed screen in a frame (?notrack, so viewing it records nothing),
     with a dot for each click, placed relative to the same element the tracker measured against. */
  function heat(set, screen, clicks) {
    var fr = document.getElementById("hframe");
    var pts = clicks.filter(function (c) { return c.screen === screen && c.data && c.data.x != null; });
    fr.onload = function () {
      setTimeout(function () {
        var d; try { d = fr.contentDocument; } catch (e) { return; }
        if (!d) return;
        var old = d.querySelectorAll(".dsr-heat"); for (var i = 0; i < old.length; i++) old[i].remove();
        var groups = {}; pts.forEach(function (p) { (groups[p.data.ref || "body"] = groups[p.data.ref || "body"] || []).push(p); });
        var first;
        Object.keys(groups).forEach(function (ref) {
          var host = d.querySelector(ref) || d.body;
          if (getComputedStyle(host).position === "static") host.style.position = "relative";
          var layer = d.createElement("div");
          layer.className = "dsr-heat";
          layer.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:2147483000";
          groups[ref].forEach(function (p) {
            var dot = d.createElement("div");
            var c = p.data.dead ? "rgba(194,65,45,.55)" : "rgba(47,107,58,.5)";
            dot.style.cssText = "position:absolute;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:" + c + ";box-shadow:0 0 0 2px rgba(255,255,255,.8);left:" + (p.data.x * 100) + "%;top:" + (p.data.y * 100) + "%";
            layer.appendChild(dot);
          });
          host.appendChild(layer);
          first = first || host;
        });
        // Scroll only inside the frame; scrollIntoView would also scroll this page down to the map.
        if (first) { var w = fr.contentWindow, sc = first.parentElement;
          while (sc && sc !== d.body && !(sc.scrollHeight > sc.clientHeight && /auto|scroll/.test(w.getComputedStyle(sc).overflowY))) sc = sc.parentElement;
          if (sc && sc !== d.body) sc.scrollTop += first.getBoundingClientRect().top - sc.getBoundingClientRect().top - 8;
          else w.scrollTo(0, first.getBoundingClientRect().top + w.scrollY - 8); }
      }, 700);
    };
    fr.src = siteUrl(set.url) + "?notrack#" + encodeURIComponent(screen);
  }

  /* Tasks are written here (or drafted by Claude) and stay off until switched on. */
  /* Screen list for a set, read from its designed screens (a hidden, unrecorded frame). Cached per set. */
  var SCREENS = {};
  function screensOf(set) {
    if (SCREENS[set.id]) return SCREENS[set.id];
    SCREENS[set.id] = new Promise(function (resolve) {
      try { var c = JSON.parse(sessionStorage.getItem("dsr-scr-" + set.id)); if (c && c.length) return resolve(c); } catch (e) {}
      var fr = document.createElement("iframe"), done = false;
      fr.setAttribute("aria-hidden", "true"); fr.tabIndex = -1;
      fr.style.cssText = "position:absolute;left:-10000px;top:0;width:1200px;height:800px;border:0;visibility:hidden";
      function finish(list) { if (done) return; done = true; fr.remove(); if (list.length) { try { sessionStorage.setItem("dsr-scr-" + set.id, JSON.stringify(list)); } catch (e) {} } resolve(list); }
      fr.onload = function () { setTimeout(function () {
        var list = []; try {
          [].forEach.call(fr.contentDocument.querySelectorAll(".rail-item"), function (b) {
            var c = b.querySelector("code"), id = (c ? c.textContent : b.getAttribute("data-go") || b.getAttribute("data-goto") || "").trim();
            var t = ((b.querySelector("span") || b).textContent || "").replace(/\s+/g, " ").trim();
            if (id && !list.some(function (x) { return x.id === id; })) list.push({ id: id, t: t });
          });
        } catch (e) {}
        finish(list);
      }, 600); };
      setTimeout(function () { finish([]); }, 15000);
      fr.src = siteUrl(set.url) + "?notrack";
      document.body.appendChild(fr);
    });
    return SCREENS[set.id];
  }
  /* "Starts on" and "Done when they reach" as drop-downs. Done is a list of screens, picked one at a time
     once a start is chosen; none picked means the person presses "I found it". Falls back to text if the
     screen list can't be read. */
  function pickerHtml(screens, start, done) {
    done = done || [];
    if (!screens || !screens.length) return '<label class="f">Starts on<input type="text" name="start_screen" value="' + esc(start || "") + '"></label>' +
      '<label class="f">Done when they reach (comma-separated; empty = they say when)<input type="text" name="success_screens" value="' + esc(done.join(", ")) + '"></label>';
    function name(id) { var x = screens.filter(function (s) { return s.id === id; })[0]; return id + (x ? " · " + x.t : " (not in the screens)"); }
    var opts = screens.map(function (s) { return s.id; }); if (start && opts.indexOf(start) < 0) opts.unshift(start);
    var left = screens.filter(function (s) { return s.id !== start && done.indexOf(s.id) < 0; });
    return '<div class="pick">' +
      '<label class="f">Starts on<select name="start_screen" data-pick="start"><option value="">Choose a screen</option>' + opts.map(function (id) { return '<option value="' + esc(id) + '"' + (id === start ? " selected" : "") + ">" + esc(name(id)) + "</option>"; }).join("") + "</select></label>" +
      '<div class="f"><span>Done when they reach</span><input type="hidden" name="success_screens" value="' + esc(done.join(",")) + '">' +
      '<span class="chips">' + (done.length ? done.map(function (id) { return '<span class="pill chip">' + esc(name(id)) + ' <button type="button" data-pick="rm" data-s="' + esc(id) + '" aria-label="Remove ' + esc(id) + '">×</button></span>'; }).join("") : '<span class="muted small">' + (start ? "No screen yet: the person presses “I found it”." : "Choose where it starts first.") + "</span>") + "</span>" +
      '<select data-pick="add"' + (start ? "" : " disabled") + ' aria-label="Add a screen where the task is done"><option value="">' + (start ? "Add a screen…" : "Choose “Starts on” first") + "</option>" + left.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.id + " · " + s.t) + "</option>"; }).join("") + "</select></div></div>";
  }
  // One listener per container keeps the pickers working after they're redrawn.
  function wirePickers(root, getScreens) {
    if (root.__picks) return; root.__picks = true;
    function redraw(pick, start, done, focus) {
      var holder = document.createElement("div"); holder.innerHTML = pickerHtml(getScreens(), start, done);
      var fresh = holder.firstChild; pick.parentNode.replaceChild(fresh, pick);
      var f = fresh.querySelector(focus); if (f) f.focus();
    }
    function state(pick) { return { start: pick.querySelector("[name=start_screen]").value, done: pick.querySelector("[name=success_screens]").value.split(",").filter(Boolean) }; }
    root.addEventListener("change", function (e) {
      var k = e.target.getAttribute && e.target.getAttribute("data-pick"); if (!k) return;
      var pick = e.target.closest(".pick"), st = state(pick);
      if (k === "start") redraw(pick, e.target.value, st.done.filter(function (x) { return x !== e.target.value; }), '[data-pick="start"]');
      if (k === "add" && e.target.value) redraw(pick, st.start, st.done.concat(e.target.value), '[data-pick="add"]');
    });
    root.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest('[data-pick="rm"]'); if (!b) return;
      var pick = b.closest(".pick"), st = state(pick);
      redraw(pick, st.start, st.done.filter(function (x) { return x !== b.getAttribute("data-s"); }), '[data-pick="add"]');
    });
  }

  function taskEditor(box, set, tasks) {
    function row(t) {
      return '<div class="task" data-id="' + esc(t.id) + '"><div class="row">' +
        '<label class="f">Order<input type="text" name="position" value="' + esc(t.position) + '" inputmode="numeric"></label>' +
        '<label class="f">Task, as the person reads it<textarea name="title" rows="3" maxlength="1000">' + esc(t.title) + '</textarea></label>' +
        '<label class="f"><span>Active</span><input type="checkbox" name="active"' + (t.active ? " checked" : "") + "></label></div>" +
        '<div class="row2">' + pickerHtml(scr, t.start_screen, t.success_screens) + "</div>" +
        '<label class="f">Hint shown under the task while it runs, such as how to get there (optional)<textarea name="details">' + esc(t.details || "") + "</textarea></label>" +
        '<div><button type="button" class="pri" data-act="save">Save</button> <button type="button" class="danger" data-act="del">Delete</button> <span class="small muted" data-msg></span></div></div>';
    }
    var scr = null;
    wirePickers(box, function () { return scr; });
    box.innerHTML = '<p class="muted small">Loading the screen list…</p>';
    screensOf(set).then(function (list) { scr = list; box.innerHTML = tasks.map(row).join("") + '<button type="button" id="tadd">Add a task</button>'; wireAdd(); });
    function read(card) {
      var g = function (n) { return card.querySelector("[name=" + n + "]"); };
      return {
        position: parseInt(g("position").value, 10) || 1, title: g("title").value.trim(), details: g("details").value.trim() || null,
        start_screen: g("start_screen").value.trim(), success_screens: g("success_screens").value.split(",").map(function (s) { return s.trim(); }).filter(Boolean), active: g("active").checked
      };
    }
    box.onclick = function (e) {
      var act = e.target.getAttribute("data-act"); if (!act) return;
      var card = e.target.closest(".task"), id = card.getAttribute("data-id"), msg = card.querySelector("[data-msg]");
      var p = act === "del" ? (confirm("Delete this task? Results already recorded stay.") ? api("ux_tasks?id=eq." + encodeURIComponent(id), { method: "DELETE" }) : null)
        : api("ux_tasks?id=eq." + encodeURIComponent(id), { method: "PATCH", body: read(card) });
      if (!p) return;
      msg.textContent = "Saving…";
      p.then(function () { if (act === "del") card.remove(); else msg.textContent = "Saved."; }).catch(function (x) { msg.textContent = "Couldn’t save: " + x.message; });
    };
    function wireAdd() { document.getElementById("tadd").onclick = function () {
      var n = tasks.reduce(function (m, t) { var k = +String(t.id).split("#").pop(); return k > m ? k : m; }, 0) + 1;
      var t = { id: set.id + "#" + n, set_id: set.id, position: tasks.length + 1, title: "New task", details: null, start_screen: "", success_screens: [], active: false };
      api("ux_tasks", { method: "POST", body: [t] }).then(function () { tasks.push(t); this.insertAdjacentHTML("beforebegin", row(t)); }.bind(this))
        .catch(function (x) { alert("Couldn’t add: " + x.message); });
    }; }
  }

  start();
})();
