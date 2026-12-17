/* Renders an org's documentation page from org.json + dist/*.json + core/registry.js.
   The org's index.html only needs <div id="app"></div> and these scripts. */
(function () {
  "use strict";
  var BASE = "https://msjessiemeghan.github.io/designsystem/";
  var app = document.getElementById("app");
  var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
                set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  function j(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(u + " " + r.status); return r.json(); }); }

  j("org.json").then(function (org) {
    return Promise.all([org, j("dist/tokens.json"), j("dist/audit.json"), j("dist/manifest.json"), org.buildChecklist ? j("dist/build-checklist.json").catch(function () { return null; }) : null]);
  })
    .then(function (d) { render(d[0], d[1], d[2], d[3], d[4]); })
    .catch(function (e) { app.innerHTML = '<p style="padding:24px">Could not load this design system: ' + esc(e.message) + "</p>"; });

  function code(src, lang) {
    return '<div class="s-code"><button class="s-copy" data-copy="' + esc(src) + '">Copy</button><pre><code>' + esc(src) + "</code></pre></div>";
  }
  function toast(msg) {
    var t = document.querySelector(".s-toast"); t.textContent = msg; t.classList.add("on");
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove("on"); }, 1400);
  }

  function render(org, T, audit, man, CL) {
    var R = window.DS_REGISTRY;
    var orgText = function (html) { return html.replace(/\{ORG\}/g, esc(org.wordmark || org.name.toUpperCase())).replace(/\{ORG_NAME\}/g, esc(org.name)); };
    var withOrg = function (c) { var o = {}; for (var k in c) o[k] = c[k]; o.html = orgText(c.html); return o; };
    var comps = R.components.map(withOrg), pats = R.patterns.map(withOrg);
    var hasScreens = (org.screens || []).length > 0;
    var hasProjects = (org.projects || []).length > 0;
    var audiences = Object.keys(T.audiences || {});
    var themeKeys = Object.keys(T.themes || { light: 0, dark: 0 });
    var themeLabel = function (m) { return (T.themes && T.themes[m] && T.themes[m].label) || m[0].toUpperCase() + m.slice(1); };
    var audLabel = function (a) { return (T.audienceInfo && T.audienceInfo[a] && T.audienceInfo[a].label) || (a ? a[0].toUpperCase() + a.slice(1) : ""); };
    var light = T.light, dark = T.dark;
    var refs = Object.assign({}, T.references.theme, T.references.components);
    var dv = function (k) { return dark[k] || light[k]; };
    var cats = []; comps.forEach(function (c) { if (cats.indexOf(c.cat) < 0) cats.push(c.cat); });
    var orgUrl = BASE + "orgs/" + org.slug + "/";
    var abs = function (p) { return new URL(p, location.href).href; };
    // Load the org's fonts from org.json, so a stale <link> in index.html can't leave the page on fallback fonts.
    if (org.fonts && org.fonts.googleFontsHref && ![].some.call(document.querySelectorAll('link[rel="stylesheet"]'), function (l) { return l.href === org.fonts.googleFontsHref; })) {
      var fl = document.createElement("link"); fl.rel = "stylesheet"; fl.href = org.fonts.googleFontsHref; document.head.appendChild(fl);
    }
    var hdr = org.header || {};
    if (hdr.logo || hdr.mark) {
      var st = document.createElement("style");
      st.textContent = (hdr.logo ? '.p-logo{background-image:url("' + abs(hdr.logo) + '")}' : "") + (hdr.mark ? '.p-mark{background-image:url("' + abs(hdr.mark) + '")}' : "");
      document.head.appendChild(st);
      if (hdr.logo) document.documentElement.setAttribute("data-has-logo", "");
      if (hdr.mark) { var ic = document.querySelector("link[rel=icon]") || document.head.appendChild(document.createElement("link")); ic.rel = "icon"; ic.href = hdr.mark; }
    }

    // ---------- shell ----------
    var nav = [
      ["Start", [["overview", "Overview"]].concat(hasScreens ? [["screens", "Screens"]] : []).concat(hasProjects ? [["projects", "Projects"]] : []).concat(CL ? [["checklist", "Build checklist"]] : []).concat([["start", "Getting started"], ["downloads", "Downloads and versions"]])],
      ["Foundations", (org.logos && org.logos.length ? [["brand", "Logos"]] : []).concat([["color", "Color"], ["palette", "Palette"], ["type", "Typography"]]).concat(org.iconSet && org.iconSet.length ? [["icons", "Icons"]] : []).concat([ ["space", "Spacing and radius"], ["motion", "Motion and breakpoints"]])],
      ["Components", cats.map(function (c) { return ["cat-" + c.toLowerCase().replace(/\s+/g, "-"), c]; })],
      ["Patterns", pats.map(function (p) { return [p.id, p.name]; })],
      ["Reference", [["tokens", "All tokens"], ["audit", "Token audit"], ["changelog", "Changelog"]]]
    ];
    var h = [];
    h.push('<header class="s-top"><button class="s-ctl s-menu" aria-label="Sections" aria-expanded="false" style="all:unset;cursor:pointer;padding:6px;color:inherit">&#9776;</button>' +
      '<a class="s-brand" href="#overview">' + (hdr.logo ? '<img src="' + esc(hdr.logo) + '" alt="' + esc(org.fullName || org.name) + '" height="40">' : "<b>" + esc(org.wordmark || org.name.toUpperCase()) + (org.wordmarkMark ? '<i class="s-mark" aria-hidden="true"></i>' : "") + "</b>") + '<span>Design system</span></a><span class="s-ver">v' + esc(org.version) + '</span><span class="s-sp"></span>' +
      (audiences.length ? '<span class="s-ctl s-aud"><label for="audSel">Audience</label><select id="audSel">' + audiences.map(function (a) { return '<option value="' + a + '">' + esc(audLabel(a)) + "</option>"; }).join("") + "</select></span>" : "") +
      '<span class="s-ctl"><label for="themeSel">Theme</label><select id="themeSel"><option value="auto">Auto</option>' + themeKeys.map(function (m) { return '<option value="' + esc(m) + '">' + esc(themeLabel(m)) + "</option>"; }).join("") + '</select></span>' +
      '<a class="s-dl" href="dist/' + esc(man.zip) + '" download>Download</a></header>');
    h.push('<div class="s-wrap"><nav class="s-nav" aria-label="Sections">' + nav.map(function (g) {
      return "<h4>" + g[0] + "</h4>" + g[1].map(function (i) { return '<a href="#' + i[0] + '">' + esc(i[1]) + "</a>"; }).join("");
    }).join("") + '</nav><main class="s-main">');

    // ---------- overview ----------
    h.push('<section class="s-sec" id="overview"><div class="s-hero"' + (org.docs && org.docs.hero ? ' style="background:' + esc(org.docs.hero) + '"' : "") + '><h1>' + esc(org.fullName || org.name) + '</h1><p>' + esc(org.summary) + '</p><div class="s-meta"><span>Version ' + esc(org.version) + "</span><span>Updated " + esc(org.updated) + "</span><span>" +
      man.counts.primitives + " primitives &middot; " + man.counts.theme + " theme &middot; " + man.counts.components + " component tokens</span><span>" + comps.length + " components &middot; " + pats.length + " patterns</span></div></div></section>");
    var quick = '<div class="s-sec"><div class="s-cards">' +
      '<a class="s-card" href="#components"><b>Components</b><span>Live examples with copy-ready HTML, tokens used and accessibility notes.</span><span class="s-go">Browse &rarr;</span></a>' +
      '<a class="s-card" href="#downloads"><b>Downloads</b><span>CSS variables, JSON, Tailwind preset, token source files and logos, in one zip.</span><span class="s-go">Get files &rarr;</span></a>' +
      '<a class="s-card" href="#audit"><b>Accessibility checks</b><span>' + (function () { var f = audit.issues.filter(function (i) { return i.area === "Contrast"; }).length, n = audit.contrast.filter(function (r) { return r.need; }).length; return f ? f + " contrast checks failing." : "All " + n + " contrast checks pass in " + themeKeys.map(themeLabel).join(", ") + "."; })() + '</span><span class="s-go">Review &rarr;</span></a>' +
      "</div></div>";

    // ---------- screens ----------
    // Lucide "external-link" (ISC). Each screen-set button opens in a new tab.
    var EXT = '<svg class="s-ext" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h6v6" /><path d="M10 14 21 3" /><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></svg>';
    // The research button shows only in a browser signed in to the research dashboard (same site, so it can see that sign-in).
    var researcher = false; try { var rs = JSON.parse(localStorage.getItem("dsr-admin-session")); researcher = !!(rs && rs.refresh_token); } catch (e) {}
    function newTab(href, label, cls) { return '<a class="' + cls + '" href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(label) + EXT + '<span class="s-sr"> (opens in a new tab)</span></a>'; }
    if (hasScreens) h.push('<section class="s-sec" id="screens"><h2>Screens</h2><p class="s-lede">Wireframes shown in this design system. The designed version keeps the wireframe\'s screens and prototype controls; only the stylesheet changes. Design notes start hidden: use the Design notes button to show them.</p><div class="s-cards">' +
      org.screens.map(function (s) {
        return '<div class="s-card"><b>' + esc(s.title) + '</b><span>' + s.count + " screens &middot; " + (s.audience ? esc(audLabel(s.audience)) + " &middot; " : "") + "updated " + esc(s.updated) + '</span><span>' + esc(s.summary) + '</span><span class="row" style="margin-top:8px;gap:12px;flex-wrap:wrap">' +
          newTab(s.file, "Open designed", "btn btn--pri btn--sm") + newTab(s.wireframe, "Original wireframe", "btn btn--sm") +
          (researcher ? newTab(BASE + "research/?set=" + encodeURIComponent(org.slug + "/" + s.file.split("/").pop().replace(/\.html$/, "")), "Usability research", "btn btn--sm") : "") + "</span></div>";
      }).join("") + "</div></section>");

    // ---------- projects: live pages hosted outside this org's folder (org.projects) ----------
    if (hasProjects) h.push('<section class="s-sec" id="projects"><h2>Projects</h2><p class="s-lede">Live pages made outside this design system.</p><div class="s-cards">' +
      org.projects.map(function (p) {
        return '<div class="s-card"><b>' + esc(p.title) + '</b><span>updated ' + esc(p.updated) + '</span><span>' + esc(p.summary) + '</span><span class="row" style="margin-top:8px;gap:12px;flex-wrap:wrap">' +
          newTab(p.url, "Open " + p.title, "btn btn--pri btn--sm") +
          (researcher && p.research ? newTab(BASE + "research/?set=" + encodeURIComponent(p.research), "Usability research", "btn btn--sm") : "") + "</span></div>";
      }).join("") + "</div></section>");

    h.push(quick);

    // ---------- getting started ----------
    var releases = man.releases || [];
    var pinned = releases[0] ? releases[0].version : null;
    var linkTo = function (base) { return '<link rel="stylesheet" href="' + org.fonts.googleFontsHref + '">\n<link rel="stylesheet" href="' + base + 'tokens.css">\n<link rel="stylesheet" href="' + (base.indexOf("/dist/v") > 0 ? base : BASE + "core/") + 'components.css">'; };
    var link = pinned ? linkTo(orgUrl + "dist/v" + pinned + "/") : linkTo(orgUrl + "dist/");
    var latestLink = linkTo(orgUrl + "dist/");
    // ---------- build checklist ----------
    if (CL) {
      var pct = CL.total ? Math.round(CL.done / CL.total * 100) : 0;
      h.push('<section class="s-sec" id="checklist"><h2>' + esc(CL.title) + '</h2><p class="s-lede">What the current portal has that the design doesn\'t cover yet, from ' + esc(CL.source) + '. Items tick themselves when a screen or component that covers them is added to this design system, and show where. Checked with each release; last checked ' + esc(CL.checked) + '.</p>' +
        '<div class="s-cl-sum"><b>' + CL.done + ' of ' + CL.total + ' done</b><div class="bar-track progress-thick" role="progressbar" aria-label="Build checklist" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><div class="bar-fill" style="width:' + pct + '%"></div></div>' +
        '<span class="s-cl-key"><span class="s-tag">Design</span> needs a screen <span class="s-tag s-cl-decide">Decide</span> needs a decision first</span></div>' +
        '<div class="s-filter s-cl-filter" role="group" aria-label="Show">' + [["all", "All"], ["todo", "To do"], ["done", "Done"]].map(function (f, i) { return '<button type="button" class="s-cl-f" data-clf="' + f[0] + '" aria-pressed="' + (i ? "false" : "true") + '">' + f[1] + "</button>"; }).join("") + "</div>" +
        CL.groups.map(function (g) {
          var gd = g.items.filter(function (i) { return i.done; }).length;
          return '<div class="s-cl-group"><h3>' + esc(g.title) + ' <span class="s-cl-n">' + gd + " of " + g.items.length + "</span></h3>" + (g.note ? '<p class="s-cl-note">' + esc(g.note) + "</p>" : "") + '<ul class="s-cl">' +
            g.items.map(function (i) {
              return '<li class="' + (i.done ? "done" : "todo") + '"><span class="s-cl-box" role="img" aria-label="' + (i.done ? "Done" : "To do") + '">' + (i.done ? "&#10003;" : "") + '</span><div><b>' + esc(i.title) + "</b>" + (i.type === "decide" ? ' <span class="s-tag s-cl-decide">Decide</span>' : ' <span class="s-tag">Design</span>') +
                (i.detail ? "<p>" + esc(i.detail) + "</p>" : "") +
                '<p class="s-cl-meta"><span>Portal today: ' + esc(i.prod) + "</span>" + (i.done && i.evidence.length ? "<span>Covered in " + esc(i.evidence.join("; ")) + "</span>" : "") + "</p></div></li>";
            }).join("") + "</ul></div>";
        }).join("") + "</section>");
    }

    h.push('<section class="s-sec" id="start"><h2>Getting started</h2><p class="s-lede">Copy code from this page or download the files. This page always shows the latest version (v' + esc(org.version) + '); the Changelog says what changed in each one.</p>' +
      "<h3>For developers</h3><ol class=\"s-steps\">" +
      "<li><div><b>Add the fonts, tokens and components</b>" + code(link) + (pinned
        ? "<span>These links are pinned to v" + esc(pinned) + " and will never change. To upgrade, read the Changelog, then change the version number in both links. Versions lists every release.</span>" +
          '<details class="more" style="margin-top:4px"><summary>Always-latest links instead</summary><p>These update whenever a new version is published, including changes you didn\'t plan for. Fine for prototypes; for production, pin a version.</p>' + code(latestLink) + "</details>"
        : "") + "</div></li>" +
      "<li><div><b>Copy component markup</b><span>Every component below has its HTML. Classes are plain CSS; no framework required.</span></div></li>" +
      "<li><div><b>Use tokens for anything custom</b>" + code(".my-banner {\n  background: var(--ds-surface-brand-subtle);\n  color: var(--ds-text-heading);\n  border-radius: var(--ds-radius-container);\n  padding: var(--p-space-300);\n}") + "</div></li>" +
      "<li><div><b>Theme and audience</b>" + code('<html data-theme="dark">                 <!-- force dark; omit to follow the OS -->\n<html data-audience="' + (audiences[1] || audiences[0] || "") + '">            <!-- ' + audiences.join(" | ") + " -->") + "</div></li></ol>" +
      "<h3>Token layers</h3><div class=\"s-table-wrap\"><table class=\"s-table\"><thead><tr><th>Prefix</th><th>Use it for</th></tr></thead><tbody>" +
      "<tr><td><code>--ds-*</code></td><td>Colors in your code: surfaces, text, borders, status, categories, actions. These switch for dark mode.</td></tr>" +
      "<tr><td><code>--p-*</code></td><td>Spacing, radius and type scales. The raw palette is here too, but use <code>--ds-*</code> for color so dark mode works.</td></tr>" +
      "<tr><td><code>--aud-*</code></td><td>Values that change by audience (" + audiences.map(audLabel).join(", ") + "), such as container radius and heading type.</td></tr>" +
      "<tr><td><code>--c-*</code></td><td>Per-component values used by components.css.</td></tr></tbody></table></div>" +
      "<h3>For designers</h3><ol class=\"s-steps\">" +
      "<li><div><b>Colors and values</b><span>Click any swatch or token on this page to copy it. Color lists every color with its value in each theme; All tokens has everything else.</span></div></li>" +
      "<li><div><b>Logos, type and screens</b><span>Logos download as SVG from Logos. Fonts are " + esc(org.fonts.display) + " and " + esc(org.fonts.sans) + " (Google Fonts). Screens shows the designed versions of the wireframes.</span></div></li>" +
      "<li><div><b>Everything at once</b><span>The Download button at the top gets the zip: tokens in every format, components, and logos.</span></div></li></ol></section>");

    // ---------- downloads ----------
    var dls = [
      ["dist/" + man.zip, "Everything (zip)", "Tokens in every format, components.css, logos and a README."],
      ["dist/tokens.css", "tokens.css", "CSS custom properties, light/dark and audiences."],
      [BASE + "core/components.css", "components.css", "Component styles (shared by all orgs, styled by tokens)."],
      ["dist/tokens.json", "tokens.json", "Resolved values for light, dark and each audience, plus references."],
      ["dist/tailwind.preset.js", "tailwind.preset.js", "Tailwind theme preset that points at the CSS variables."],
      ["dist/audit.json", "audit.json", "Contrast checks for every color pairing, in every theme."]
    ];
    function verTable(list, start) {
      return '<div class="s-table-wrap"><table class="s-table"><thead><tr><th>Version</th><th>Released</th><th>Files</th><th>Links to paste</th></tr></thead><tbody>' +
        list.map(function (r, n) {
          var b = "dist/v" + r.version + "/";
          return '<tr id="ver-' + esc(r.version) + '"><td><b>v' + esc(r.version) + "</b>" + (start + n === 0 ? ' <span class="s-tag wf">Latest</span>' : "") + "</td><td>" + esc(r.date) + '</td><td><a href="' + b + 'tokens.css" download>tokens.css</a> &middot; <a href="' + b + 'components.css" download>components.css</a> &middot; <a href="' + b + 'tokens.json" download>tokens.json</a> &middot; <a href="' + b + 'tailwind.preset.js" download>tailwind</a> &middot; <a href="' + b + esc(man.zip) + '" download>zip</a></td><td><button class="btn btn--sm" data-copy="' + esc(linkTo(orgUrl + b)) + '">Copy links</button></td></tr>';
        }).join("") + "</tbody></table></div>";
    }
    h.push('<section class="s-sec" id="downloads"><h2>Downloads</h2><p class="s-lede">The latest version (v' + esc(org.version) + '). For a specific version, use Versions below.</p><div class="s-cards">' +
      dls.map(function (d) { return '<a class="s-card" href="' + esc(d[0]) + '" download><b>' + esc(d[1]) + "</b><span>" + esc(d[2]) + '</span><span class="s-go">Download</span></a>'; }).join("") + "</div>" +
      (releases.length ? '<h3 id="versions">Versions</h3><p style="margin:-6px 0 12px;color:var(--ds-text-body)">Each version is frozen once published: its links and files never change.' + (releases.length > 5 ? " The latest five are listed; older ones are under Older versions." : "") + '</p>' +
        verTable(releases.slice(0, 5), 0) +
        (releases.length > 5 ? '<details class="more s-older"><summary>Older versions (' + (releases.length - 5) + ')</summary>' + verTable(releases.slice(5), 5) + "</details>" : "") : "") + "</section>");

    // ---------- logos ----------
    if (org.logos && org.logos.length) {
      h.push('<section class="s-sec" id="brand"><h2>Logos</h2><p class="s-lede">Use the files as supplied; don\'t recolor, stretch or rebuild the lockup. Click a card to download the SVG.</p><div class="s-logos">' +
        org.logos.map(function (l) {
          var darkOnly = /dark backgrounds only|for headers/i.test(l.use);
          return '<a class="s-card s-logo" href="' + esc(l.file) + '" download><span class="s-logo-stage' + (darkOnly ? " on-dark" : "") + '"><img src="' + esc(l.file) + '" alt=""></span>' +
            (darkOnly ? "" : '<span class="s-logo-stage on-dark small"><img src="' + esc(l.file) + '" alt=""></span>') +
            "<b>" + esc(l.name) + "</b><span>" + esc(l.use) + '</span><span class="s-go">Download SVG</span></a>';
        }).join("") + '</div><div class="callout info" style="margin-top:16px"><h4>Missing: a lockup for light backgrounds</h4><p>The full lockup is white and green, so it only works on dark green or dark mode. A version with dark lettering is needed for white pages, documents and email. Until then, use the logomark on light backgrounds.</p></div></section>');
    }

    // ---------- color ----------
    var groups = {};
    Object.keys(T.references.theme).forEach(function (k) {
      if (/^--ds-stepper/.test(k) || !/^(#|rgba)/.test(light[k] || "")) return;
      var g = k.replace("--ds-", "").split("-")[0];
      (groups[g] = groups[g] || []).push(k);
    });
    function sw(k) {
      return '<button class="s-sw" data-copy="var(' + k + ')" title="Copy var(' + k + ')"><i style="--c:var(' + k + ')"></i><div><b>' + esc(k.replace(/^--ds-/, "")) + "</b><span>" + esc(light[k] || "") + " / " + esc(dv(k) || "") + "</span><span>" + esc((refs[k] || "").replace(/var\((--[^)]+)\)/, "$1")) + "</span></div></button>";
    }
    h.push('<section class="s-sec" id="color"><h2>Color</h2><p class="s-lede">Theme tokens. Swatches follow the theme switch at the top. Values show ' + themeKeys.slice(0, 2).map(themeLabel).join(" / ") + '; the third line is the primitive each one points to. Click to copy.</p>' +
      Object.keys(groups).map(function (g) { return "<h3>" + g[0].toUpperCase() + g.slice(1) + '</h3><div class="s-swatches">' + groups[g].map(sw).join("") + "</div>"; }).join("") + "</section>");

    // ---------- palette ----------
    var ramps = {};
    Object.keys(light).forEach(function (k) {
      var m = k.match(/^--p-color-([a-z]+(?:-dark)?)-(.+)$/);
      if (!m) return;
      var r = m[1];
      if (r === "category") r = "category " + m[2].replace(/-\d+$/, "");
      (ramps[r] = ramps[r] || []).push(k);
    });
    var shadeNum = function (k) { var n = k.match(/-(\d+)$/); return n ? +n[1] : 1e6; };
    Object.keys(ramps).forEach(function (r) { ramps[r].sort(function (a, b) { return shadeNum(a) - shadeNum(b); }); });
    var shadeLabel = function (r, k) {
      if (r.indexOf("category ") === 0) { var fam = r.slice(9), rest = k.replace("--p-color-category-" + fam, "").replace(/^-/, ""); return rest || "base"; }
      return k.replace("--p-color-" + r + "-", "");
    };
    function ink(hex) { if (!/^#/.test(hex)) return "#000"; var n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255; return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#111" : "#fff"; }
    h.push('<section class="s-sec" id="palette"><h2>Palette</h2><p class="s-lede">Primitives. Product code should normally use the theme tokens above; these are here for reference and for building new theme tokens.</p>' +
      Object.keys(ramps).map(function (r) {
        return '<div class="s-ramp"><b>' + esc(r) + "</b>" + ramps[r].map(function (k) {
          return '<button data-copy="var(' + k + ')" title="var(' + k + ')" style="background:' + light[k] + ";color:" + ink(light[k]) + '"><span>' + esc(shadeLabel(r, k)) + "</span><span>" + esc(light[k]) + "</span></button>";
        }).join("") + "</div>";
      }).join("") + "</section>");

    // ---------- typography ----------
    var sizes = Object.keys(light).filter(function (k) { return /^--p-font-size-/.test(k); });
    h.push('<section class="s-sec" id="type"><h2>Typography</h2><p class="s-lede">' + esc(org.fonts.display) + " for headings and big numbers, " + esc(org.fonts.sans) + " for everything else. Headings take their family and weight from the audience tokens.</p>" +
      (org.docs && org.docs.headingCase === "initial-caps" ?
        "<h3>Heading capitalization</h3><p>Every heading in this org&rsquo;s products uses <b>Initial Caps</b>: capitalize the first letter of each word, including short verbs and pronouns such as <i>Is</i>, <i>It</i>, <i>Your</i> and <i>With</i>. Keep these small words lowercase unless they come first or last: <i>a, an, the, and, but, or, for, nor, of, in, on, at, to, by, as</i>. Capitalize each part of a hyphenated word (<i>Self-Paced</i>), capitalize the word after a colon or a dash, and leave acronyms and names as they are (<i>FAFSA</i>, <i>iPad</i>).</p>" +
        '<div class="s-type"><small>Example</small><div style="font:var(--ds-heading-weight) 24px/1.25 var(--ds-heading-font);color:var(--ds-text-heading)">Before You Register for Your First Course</div></div>' : "") +
      '<div class="s-type"><small>Display</small><div style="font:var(--ds-heading-weight) 40px/1.15 var(--ds-heading-font);color:var(--ds-text-heading)">' + (org.docs && org.docs.headingCase === "initial-caps" ? "Your Path to Graduation" : "Your path to graduation") + '</div></div>' +
      '<div class="s-type"><small>Sans</small><div style="font:400 16px/1.6 var(--ds-font-sans)">Post in your course by Saturday to stay enrolled. Terms are five weeks, usually one course at a time.</div></div>' +
      sizes.slice().reverse().map(function (k) {
        var big = parseInt(light[k], 10) >= 20;
        return '<div class="s-type"><small><code>' + k + "</code><br>" + light[k] + '</small><div style="font-size:var(' + k + ");line-height:1.3;" + (big ? "font-family:var(--ds-heading-font);font-weight:var(--ds-heading-weight);color:var(--ds-text-heading)" : "") + '">Degree Progress and ' + (org.docs && org.docs.headingCase === "initial-caps" ? "Registration" : "registration") + '</div></div>';
      }).join("") +
      "<h3>Weights</h3>" + code(Object.keys(light).filter(function (k) { return /^--p-font-weight/.test(k); }).map(function (k) { return k + ": " + light[k] + ";"; }).join("\n")) + "</section>");

    // ---------- icons ----------
    // org.iconSet: the org's icon list (Lucide name, label, where it's used). The SVGs load from core/icons/lucide.json.
    if (org.iconSet && org.iconSet.length) {
      h.push('<section class="s-sec" id="icons"><h2>Icons</h2><p class="s-lede">Line icons from Lucide (ISC license), drawn at 24px with a 2px stroke. Use them next to text, never alone; the text carries the meaning. Click an icon to copy its SVG, ready to paste with class="icon".</p><div class="s-icons">' +
        org.iconSet.map(function (x) { return '<button class="s-ico" data-icon="' + esc(x.icon) + '" title="Copy the ' + esc(x.icon) + ' SVG"><span class="s-ico-g" aria-hidden="true"></span><b>' + esc(x.name) + "</b><span>" + esc(x.use) + "</span><code>" + esc(x.icon) + "</code></button>"; }).join("") + "</div></section>");
    }

    // ---------- space & radius ----------
    var space = Object.keys(light).filter(function (k) { return /^--p-space-/.test(k); });
    var radii = Object.keys(light).filter(function (k) { return /^--p-radius-/.test(k); });
    h.push('<section class="s-sec" id="space"><h2>Spacing and radius</h2><p class="s-lede">Spacing uses a 4px base with a few in-between steps. Controls use <code>--ds-radius-control</code>; cards and panels use <code>--ds-radius-container</code>, which changes by audience.</p><div class="s-scale">' +
      space.map(function (k) { return '<div><code>' + k + "</code><span>" + light[k] + '</span><i style="width:' + light[k] + '"></i></div>'; }).join("") +
      '</div><h3>Radius</h3><div class="s-radii">' + radii.map(function (k) { return '<div><i style="border-radius:min(var(' + k + '),36px)"></i><code>' + k.replace("--p-radius-", "") + "</code>" + light[k] + "</div>"; }).join("") +
      '<div><i style="border-radius:var(--ds-radius-container)"></i><code>container</code>audience</div></div></section>');

    // ---------- motion ----------
    var mot = Object.keys(light).filter(function (k) { return /^--p-(motion|breakpoint|layout|line-height|letter-spacing|opacity|progress)/.test(k); });
    h.push('<section class="s-sec" id="motion"><h2>Motion, breakpoints and other scales</h2>' + code(mot.map(function (k) { return k + ": " + light[k] + ";"; }).join("\n")) + "</section>");

    // ---------- components ----------
    function compCard(c, isPat) {
      var tid = "t-" + c.id;
      var tabs = '<div class="s-comp-tabs" role="tablist"><button role="tab" aria-selected="true" data-tab="html">HTML</button>' +
        (c.tokens && c.tokens.length ? '<button role="tab" aria-selected="false" data-tab="tokens">Tokens</button>' : "") +
        (c.a11y && c.a11y.length ? '<button role="tab" aria-selected="false" data-tab="a11y">Accessibility</button>' : "") + "</div>";
      var body = '<div class="s-comp-b" data-pane="html">' + code(c.html) + "</div>" +
        (c.tokens && c.tokens.length ? '<div class="s-comp-b" data-pane="tokens" hidden><div class="s-tok">' + c.tokens.map(function (k) {
          var v = light[k] || ""; var col = /^#|^rgba/.test(v);
          return '<button data-copy="var(' + k + ')" title="' + esc(v) + '">' + (col ? '<i style="--c:var(' + k + ')"></i>' : "") + esc(k) + "</button>";
        }).join("") + "</div></div>" : "") +
        (c.a11y && c.a11y.length ? '<div class="s-comp-b" data-pane="a11y" hidden><ul>' + c.a11y.map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul></div>" : "");
      return '<article class="s-comp" id="' + c.id + '" data-name="' + esc((c.name + " " + c.cat + " " + c.desc).toLowerCase()) + '" data-cat="' + esc(c.cat) + '"><div class="s-comp-h"><div><h3>' + esc(c.name) + "</h3><p>" + esc(c.desc) + "</p></div>" +
        (c.replay ? '<button class="s-replay" data-replay>Replay animation</button>' : "") +
        (isPat || !hasScreens ? "" : '<span class="s-tag' + (c.from === "wireframe" ? " wf" : "") + '">' + (c.from === "wireframe" ? "From wireframes" : "Core") + "</span>") +
        '</div><div class="s-preview portal">' + c.html + "</div>" + tabs + body + "</article>";
    }
    h.push('<section class="s-sec" id="components"><h2>Components</h2><p class="s-lede">' + comps.length + ' components.' + (hasScreens ? ' "From wireframes" means it appears in this org\'s wireframes; "Core" components are standard for every org.' : "") + '</p>' +
      '<div class="s-filter"><input type="search" id="cq" placeholder="Filter components" aria-label="Filter components"><button class="s-pill" data-cat="" aria-pressed="true">All</button>' +
      cats.map(function (c) { return '<button class="s-pill" data-cat="' + esc(c) + '" aria-pressed="false">' + esc(c) + "</button>"; }).join("") + "</div>" +
      cats.map(function (c) { return '<div id="cat-' + c.toLowerCase().replace(/\s+/g, "-") + '" class="s-catgrp">' + comps.filter(function (x) { return x.cat === c; }).map(function (x) { return compCard(x); }).join("") + "</div>"; }).join("") +
      "</section>");
    h.push('<section class="s-sec" id="patterns"><h2>Patterns</h2><p class="s-lede">Common page layouts built from the components.</p>' + pats.map(function (p) { return compCard(p, true); }).join("") + "</section>");

    // ---------- tokens ----------
    var all = Object.keys(light).filter(function (k) { return !/^--p-/.test(k); }).concat(Object.keys(light).filter(function (k) { return /^--p-/.test(k); }));
    h.push('<section class="s-sec" id="tokens"><h2>All tokens</h2><p class="s-lede">' + all.length + ' tokens. Click a row to copy its variable.</p><div class="s-filter"><input type="search" id="tq" placeholder="Filter tokens, e.g. surface or #2D5016" aria-label="Filter tokens"></div><div class="s-table-wrap s-scroll"><table class="s-table" id="ttab"><thead><tr><th>Token</th><th>Light</th><th>Dark</th><th>References</th></tr></thead><tbody>' +
      all.map(function (k) {
        var v = light[k], d = dark[k] && dark[k] !== v ? dark[k] : "", col = /^#|^rgba/.test(v);
        return '<tr data-copy="var(' + k + ')" style="cursor:pointer"><td><code>' + esc(k) + "</code>" + (T.descriptions && T.descriptions[k] ? '<br><span style="font-size:12px;color:var(--ds-text-subtle)">' + esc(T.descriptions[k]) + "</span>" : "") + "</td><td>" + (col ? '<span class="s-chipc"><i style="--c:' + esc(v) + '"></i>' + esc(v) + "</span>" : esc(v)) + "</td><td>" +
          (d ? '<span class="s-chipc"><i style="--c:' + esc(d) + '"></i>' + esc(d) + "</span>" : '<span style="color:var(--ds-text-subtle)">same</span>') + "</td><td><code>" + esc((refs[k] || "").replace(/var\((--[^)]+)\)/, "$1")) + "</code></td></tr>";
      }).join("") + "</tbody></table></div></section>");

    // ---------- audit ----------
    h.push('<section class="s-sec" id="audit"><h2>Token audit</h2><p class="s-lede">Generated on every build. Contrast uses WCAG 2.2 AA: 4.5:1 for text, 3:1 for UI parts such as borders and focus rings. Semi-transparent colors are blended onto the raised surface first. Disabled text is exempt from contrast rules, so text/muted is reserved for it. The build reports these checks every time it runs, and <code>--strict</code> fails it when one doesn\'t pass.</p>' +
      '<div class="s-table-wrap" style="margin-bottom:24px">' + audit.issues.map(function (i) {
        return '<div class="s-issue"><span class="s-sev ' + i.severity + '">' + i.severity + "</span><b>" + esc(i.title) + "</b><p>" + esc(i.detail) + "</p></div>";
      }).join("") + "</div><h3>Contrast checks</h3>" +
      '<div class="s-table-wrap"><table class="s-table"><thead><tr><th>Pair</th><th>Need</th>' + themeKeys.map(function (m) { return "<th>" + esc(themeLabel(m)) + "</th>"; }).join("") + '</tr></thead><tbody>' +
      audit.contrast.map(function (r) {
        var one = function (v) { return v == null ? "-" : !r.need ? v + ":1" : '<span class="' + (v >= r.need ? "s-pass" : "s-fail") + '">' + v + ":1</span>"; };
        var cell = function (now) { return one(now); };
        return "<tr><td>" + esc(r.label) + '<br><code style="font-size:11px;color:var(--ds-text-subtle)">' + esc(r.fg) + " on " + esc(r.bg) + "</code></td><td>" + (r.need ? r.need + ":1" : "n/a") + "</td>" + themeKeys.map(function (m) { return "<td>" + cell(r[m]) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table></div></section>");

    // ---------- changelog ----------
    h.push('<section class="s-sec" id="changelog"><h2>Changelog</h2>' + org.changelog.map(function (c) {
      var has = releases.some(function (r) { return r.version === c.version; });
      return "<h3>" + esc(c.version) + ' <span style="font-weight:400;color:var(--ds-text-subtle);font-size:14px">' + esc(c.date) + "</span>" + (has ? ' <a href="#ver-' + esc(c.version) + '" style="font-size:13px;font-weight:500">Files</a>' : "") + "</h3><ul>" + c.notes.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("") + "</ul>";
    }).join("") + "</section>");

    h.push('</main></div><div class="s-toast" role="status"></div>');
    app.innerHTML = h.join("");
    if (org.iconSet && org.iconSet.length) j("../../core/icons/lucide.json").then(function (L) {
      document.querySelectorAll(".s-ico[data-icon]").forEach(function (b) {
        var body = L.icons[b.getAttribute("data-icon")]; if (!body) return;
        var svg = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + body + "</svg>";
        b.querySelector(".s-ico-g").innerHTML = svg; b.setAttribute("data-copy", svg);
      });
    }).catch(function () {});
    document.title = (org.name) + " Design System";
    wire(audiences);
  }

  function wire(audiences) {
    var root = document.documentElement;
    var themeSel = document.getElementById("themeSel"), audSel = document.getElementById("audSel");
    function setTheme(v) { if (v === "auto") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", v); store.set("ds-theme", v); }
    themeSel.value = store.get("ds-theme") || "auto"; setTheme(themeSel.value);
    themeSel.onchange = function () { setTheme(themeSel.value); };
    if (audSel) {
      var a = store.get("ds-aud"); if (a && audiences.indexOf(a) >= 0) audSel.value = a;
      root.setAttribute("data-audience", audSel.value);
      audSel.onchange = function () { root.setAttribute("data-audience", audSel.value); store.set("ds-aud", audSel.value); };
    }
    document.querySelectorAll(".s-cl-f").forEach(function (b) {
      b.onclick = function () {
        var f = b.getAttribute("data-clf");
        document.querySelectorAll(".s-cl-f").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        document.querySelectorAll(".s-cl li").forEach(function (li) { li.hidden = f !== "all" && !li.classList.contains(f); });
        document.querySelectorAll(".s-cl-group").forEach(function (g) { g.hidden = !g.querySelector("li:not([hidden])"); });
      };
    });
    // A link to an older version opens the Older versions accordion first.
    function openVer(hash) { var row = /^#ver-/.test(hash || "") && document.getElementById(hash.slice(1)); var d = row && row.closest("details"); if (d) d.open = true; }
    window.addEventListener("hashchange", function () { openVer(location.hash); });
    openVer(location.hash);
    document.addEventListener("click", function (e) {
      var va = e.target.closest('a[href^="#ver-"]'); if (va) openVer(va.getAttribute("href"));
      var c = e.target.closest("[data-copy]");
      if (c && !e.target.closest(".s-preview")) {
        var txt = c.getAttribute("data-copy");
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast(c.classList.contains("s-copy") ? "Copied" : "Copied " + txt); }, function () { toast("Copy failed: select and copy manually"); });
        return;
      }
      var tab = e.target.closest(".s-comp-tabs button");
      if (tab) {
        var card = tab.closest(".s-comp");
        card.querySelectorAll(".s-comp-tabs button").forEach(function (b) { b.setAttribute("aria-selected", b === tab); });
        card.querySelectorAll("[data-pane]").forEach(function (p) { p.hidden = p.getAttribute("data-pane") !== tab.getAttribute("data-tab"); });
        return;
      }
      var pill = e.target.closest(".s-pill");
      if (pill) { document.querySelectorAll(".s-pill").forEach(function (p) { p.setAttribute("aria-pressed", p === pill); }); filterComps(); return; }
      var rp = e.target.closest("[data-replay]");
      if (rp) {
        rp.closest(".s-comp").querySelectorAll(".s-preview .steps, .s-preview .hsteps").forEach(function (list) {
          var done = list.querySelectorAll(":scope > .done"), on = list.querySelector(":scope > .on");
          var last = done[done.length - 1];
          [last, on].forEach(function (el) { if (el) el.classList.remove("just-done", "just-on"); });
          void list.offsetWidth;
          if (last) last.classList.add("just-done");
          if (on) on.classList.add("just-on");
        });
        rp.closest(".s-comp").querySelectorAll(".s-preview .toast").forEach(function (t) { t.style.animation = "none"; void t.offsetWidth; t.style.animation = ""; });
        return;
      }
      // previews: demo interactivity for toggles inside previews only
      var pv = e.target.closest(".s-preview");
      if (pv) {
        if (e.target.closest("a[href='#']")) e.preventDefault();
        var o = e.target.closest(".opt[role=radio], .switcher button, .tabs button, .s-preview .opt[aria-pressed]");
        if (o) {
          var grp = o.parentElement;
          grp.querySelectorAll(":scope > " + o.tagName.toLowerCase()).forEach(function (b) {
            var on = b === o;
            if (b.hasAttribute("aria-checked")) b.setAttribute("aria-checked", on);
            if (b.hasAttribute("aria-pressed")) b.setAttribute("aria-pressed", on);
            if (b.hasAttribute("aria-selected")) b.setAttribute("aria-selected", on);
          });
        }
        var ck = e.target.closest(".ackl input");
        if (ck) ck.closest("label").classList.toggle("on", ck.checked);
      }
      var menu = e.target.closest(".s-menu"), navEl = document.querySelector(".s-nav");
      if (menu) { var open = navEl.classList.toggle("open"); menu.setAttribute("aria-expanded", open); return; }
      if (e.target.closest(".s-nav a")) navEl.classList.remove("open");
    });
    function filterComps() {
      var q = (document.getElementById("cq").value || "").toLowerCase().trim();
      var cat = (document.querySelector(".s-pill[aria-pressed=true]") || {}).dataset;
      cat = cat ? cat.cat : "";
      document.querySelectorAll("#components .s-comp").forEach(function (c) {
        c.hidden = !((!cat || c.dataset.cat === cat) && (!q || c.dataset.name.indexOf(q) >= 0));
      });
    }
    document.getElementById("cq").addEventListener("input", filterComps);
    document.getElementById("tq").addEventListener("input", function () {
      var q = this.value.toLowerCase().trim();
      document.querySelectorAll("#ttab tbody tr").forEach(function (r) { r.hidden = q && r.textContent.toLowerCase().indexOf(q) < 0; });
    });
    // scroll spy
    var links = Array.prototype.slice.call(document.querySelectorAll(".s-nav a"));
    var targets = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        if (en.isIntersecting) { var i = targets.indexOf(en.target); links.forEach(function (l, n) { l.classList.toggle("on", n === i); }); }
      });
    }, { rootMargin: "-70px 0px -70% 0px" });
    targets.forEach(function (t) { if (t) io.observe(t); });
    if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
  }
})();
