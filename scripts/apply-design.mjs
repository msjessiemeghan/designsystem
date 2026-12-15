#!/usr/bin/env node
// Turns a kit-based wireframe into a designed screen for one org by layering
// the org's tokens + the shared components over the wireframe's own CSS.
//   node scripts/apply-design.mjs <org-slug> <screens/x-wireframe.html> <screens/x.html> [audience]
// Paths for the wireframe and output are relative to orgs/<org-slug>/.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [slug, inRel, outRel, audience] = process.argv.slice(2);
if (!slug || !inRel || !outRel) {
  console.error("usage: node scripts/apply-design.mjs <org-slug> <wireframe.html> <out.html> [audience]");
  process.exit(1);
}
const orgDir = path.join(ROOT, "orgs", slug);
const org = JSON.parse(fs.readFileSync(path.join(orgDir, "org.json"), "utf8"));
const inPath = path.join(orgDir, inRel), outPath = path.join(orgDir, outRel);
let html = fs.readFileSync(inPath, "utf8");

const rel = (p) => path.relative(path.dirname(outPath), p).split(path.sep).join("/");
const tokens = rel(path.join(orgDir, "dist", "tokens.css"));
const comps = rel(path.join(ROOT, "core", "components.css"));
const wire = rel(inPath);
const docs = rel(path.join(orgDir, "index.html")).replace(/index\.html$/, "") || "./";
const logo = org.header?.logo ? rel(path.join(orgDir, org.header.logo)) : null;
const mark = org.header?.mark ? rel(path.join(orgDir, org.header.mark)) : null;
// header.markOnScroll: the portal header sticks, and the full lockup gives way to the logomark once its page scrolls.
const markOnScroll = !!(logo && mark && org.header?.markOnScroll);
// designedScreens.appBackground "page": the inside of each app frame (portal, screen card) takes the page color,
// so content cards stand out on it, as in the org's own product.
const appOnPage = org.designedScreens?.appBackground === "page";

const layer = `
<!-- ${org.name} design system v${org.version}: applied by scripts/apply-design.mjs. Everything above is the original wireframe. -->
<link rel="stylesheet" href="${org.fonts.googleFontsHref}">
<link rel="stylesheet" href="${tokens}">
<link rel="stylesheet" href="${comps}">
<style>
${logo ? `.p-logo{background-image:url("${logo}");}` : ""}${mark ? `.p-mark{background-image:url("${mark}");}` : ""}${appOnPage ? `.portal,.wf,.fajump{background:var(--ds-surface-page);}` : ""}${markOnScroll ? `.p-head.is-scrolled .p-logo{background-image:url("${mark}");}.p-head{position:sticky;top:0;z-index:20;}` : ""}
/* Viewer chrome (screen list, top bar, design notes): kept, restyled. */
.rail-head h1{font:var(--ds-heading-weight) 18px/1.25 var(--ds-heading-font);letter-spacing:0;}
.rail-group h2{font-family:var(--ds-font-sans);font-weight:600;}
.rail-item{font-size:13px;}
.rail-item code{font-family:var(--ds-font-sans);font-weight:600;}
.rail-item[aria-current="true"]{box-shadow:inset 3px 0 0 var(--ds-action-cta);}
.rail-item[aria-current="true"] code{color:var(--ds-action-cta);}
.ds-applied{display:flex;flex-direction:column;gap:6px;margin-top:10px;padding:10px;border-radius:8px;background:rgba(255,255,255,.08);font-size:11.5px;color:var(--chrome-dim);}
.ds-applied a{color:var(--ds-text-on-chrome);}
.bar .sid{font-family:var(--ds-font-sans);font-weight:600;color:var(--ds-text-link);border-color:var(--ds-border-default);}
.bar h2{font:var(--ds-heading-weight) 17px/1.3 var(--ds-heading-font);color:var(--ds-text-heading);}
.bar-btn{border-radius:var(--ds-radius-control);}
.bar-btn[aria-pressed="true"]{background:var(--ds-surface-brand-subtle);border-color:var(--ds-border-focus);color:var(--ds-text-link);}
.notes{background:var(--ds-status-info-surface);border:1px solid color-mix(in srgb,var(--ds-status-info-base) 30%,transparent);border-left:4px solid var(--ds-status-info-base);border-radius:var(--ds-radius-container);}
.notes h4{font-family:var(--ds-font-sans);font-weight:600;color:var(--ds-status-info-text);}
.foot .pos{font-family:var(--ds-font-sans);}
.portal{border:1px solid var(--ds-border-default);border-radius:var(--ds-radius-container);box-shadow:var(--ds-shadow-raised);}
.ctx{background:var(--ds-surface-raised);}
.chg{font-family:var(--ds-font-sans);border-radius:4px;}
</style>
${markOnScroll ? `<script>/* Lockup at the very top, logomark once scrolled. */
(function () {
  function sync() {
    document.querySelectorAll(".p-head").forEach(function (h) {
      var up = window.scrollY > 0;
      for (var s = h.parentElement; s && !up; s = s.parentElement) up = s.scrollTop > 0;
      h.classList.toggle("is-scrolled", up);
    });
  }
  var q = 0; function soon() { if (!q) q = requestAnimationFrame(function () { q = 0; sync(); }); }
  document.addEventListener("scroll", soon, true);
  document.addEventListener("click", function () { setTimeout(soon, 0); }, true);
})();
</script>` : ""}
`;
if (html.includes("apply-design.mjs")) throw new Error("Input already has the design layer applied: " + inRel);
const anchor = html.indexOf('<div class="app"');
if (anchor < 0) throw new Error('No <div class="app"> found; add the layer manually after the last <style>.');
html = html.slice(0, anchor) + layer + html.slice(anchor);

// Page metadata, audience, and a pointer back to the docs + original wireframe
html = html.replace(/<html([^>]*)>/i, (m, a) => `<html${a.replace(/\s*data-audience="[^"]*"/, "")} lang="en" data-audience="${audience || ""}"${logo ? " data-has-logo" : ""}>`);
if (mark) html = html.replace(/<head>/i, `<head><link rel="icon" href="${mark}">`);
if (!/name="robots"/.test(html)) html = html.replace(/<head>/i, '<head><meta name="robots" content="noindex,nofollow">');
html = html.replace(/<title>([^<]*)<\/title>/i, (m, t) => `<title>${t.replace(/\s*Wireframes?\s*$/i, "")} · ${org.name}</title>`);
html = html.replace(/(<div class="rail-head">[\s\S]*?<\/p>)/, `$1<div class="ds-applied"><span>Designed with the ${org.name} design system.</span><span><a href="${docs}">Design system</a> &middot; <a href="${wire}">Original wireframe</a></span></div>`);

// Cross-file links. Every screen set listed in org.json (including this one) is a link target:
// "Financial Aid file B1" or "Student Portal DP4" become links to that screen, and #ID in the
// address opens a screen directly. Only codes that exist in the target file are linked.
const sets = (org.screens || []).map((sc) => {
  const wf = path.join(orgDir, sc.wireframe);
  // Screens are <section data-screen="ID"> in most wireframes; script-drawn ones list them as ["ID","G","Title"].
  const src = fs.existsSync(wf) ? fs.readFileSync(wf, "utf8") : "";
  const ids = [...new Set([...src.matchAll(/<section data-screen="([A-Z0-9]+)"/g), ...src.matchAll(/\["([A-Z]{1,2}[0-9]{1,2})","[A-Z]{1,2}","/g)].map((m) => m[1]))];
  return { title: sc.title, href: path.basename(sc.file) === path.basename(outRel) ? "" : rel(path.join(orgDir, sc.file)), ids };
}).filter((x) => x.ids.length).sort((a, b) => b.title.length - a.title.length);
const reEsc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Group 1-3: another set's title (+ "file"/"wireframes") (+ code). Group 4: a bare code from this file.
const own = sets.find((x) => !x.href);
const xrefSource = String.raw`\b(` + sets.map((x) => reEsc(x.title)).join("|") + String.raw`)(\s+(?:wireframe file|wireframes?|file))?(?:\s*\(?\s*([A-Z]{1,2}[0-9]{1,2})\b)?`
  + (own ? String.raw`|\b(` + [...own.ids].sort((a, b) => b.length - a.length).join("|") + String.raw`)\b` : "");
const xref = `
<style>
a.xref{color:var(--ds-text-link);text-decoration:underline;text-decoration-style:dotted;text-underline-offset:3px;font-weight:var(--p-font-weight-medium);}
a.xref:hover{text-decoration-style:solid;}
</style>
<script>
/* Added by scripts/apply-design.mjs: deep links (#ID) and links between screen sets. */
(function () {
  var SETS = ${JSON.stringify(sets)};
  var re = new RegExp(${JSON.stringify(xrefSource)}, "g");
  function code(el) { return ((el.querySelector("code") || el).textContent || "").trim(); }
  function openScreen(id) {
    var b = [].slice.call(document.querySelectorAll(".rail-item")).filter(function (x) { return code(x) === id; })[0];
    if (b) { b.click(); return true; }
    return false;
  }
  function target(m) {
    if (m[4]) { // same-file code; a screen's mention of itself stays plain text
      var cur = document.getElementById("sid");
      if (cur && cur.textContent.trim() === m[4]) return null;
      return { href: "#" + m[4], title: "Go to " + m[4], self: true, id: m[4] };
    }
    var set = SETS.filter(function (s) { return s.title === m[1]; })[0];
    if (!set) return null;
    if (m[3] && set.ids.indexOf(m[3]) >= 0) return { href: (set.href || "") + "#" + m[3], title: "Open " + set.title + " " + m[3], self: !set.href, id: m[3] };
    if (m[2] && set.href) return { href: set.href, title: "Open the " + set.title + " screens" };
    return null;
  }
  var busy = false;
  function linkify(root) {
    if (busy || !root) return;
    busy = true;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function (n) {
      for (var p = n.parentNode; p && p !== root; p = p.parentNode) if (/^(A|BUTTON|SCRIPT|STYLE|LABEL|SELECT|TEXTAREA|SUMMARY)$/.test(p.nodeName)) return NodeFilter.FILTER_REJECT;
      re.lastIndex = 0; return re.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    } });
    var nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (n) {
      var text = n.nodeValue, frag = document.createDocumentFragment(), last = 0, m, did = false;
      re.lastIndex = 0;
      while ((m = re.exec(text))) {
        var t = target(m); if (!t) continue;
        frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        var a = document.createElement("a"); a.className = "xref"; a.href = t.href; a.title = t.title; a.textContent = m[0];
        if (t.self) a.addEventListener("click", function (id) { return function (e) { e.preventDefault(); openScreen(id); history.replaceState(null, "", "#" + id); window.scrollTo(0, 0); var st = document.querySelector(".stage"); if (st) st.scrollTop = 0; }; }(t.id));
        frag.appendChild(a); last = m.index + m[0].length; did = true;
      }
      if (did) { frag.appendChild(document.createTextNode(text.slice(last))); n.parentNode.replaceChild(frag, n); }
    });
    busy = false;
  }
  function start() {
    var stage = document.querySelector(".stage") || document.body;
    if (location.hash.length > 1) openScreen(decodeURIComponent(location.hash.slice(1)));
    var enhance = window.__dsEnhance || function () {};
    enhance(document); linkify(stage);
    var queued = false;
    new MutationObserver(function () { if (queued || busy) return; queued = true; requestAnimationFrame(function () { queued = false; busy = true; try { enhance(document); } finally { busy = false; } linkify(stage); }); })
      .observe(stage, { childList: true, subtree: true, characterData: true });
    var sid = document.getElementById("sid");
    if (sid) new MutationObserver(function () { var id = sid.textContent.trim(); if (id && location.hash.slice(1) !== id) history.replaceState(null, "", "#" + id); })
      .observe(sid, { childList: true, characterData: true, subtree: true });
    window.addEventListener("hashchange", function () { openScreen(decodeURIComponent(location.hash.slice(1))); });
  }
  if (document.readyState === "complete") start(); else window.addEventListener("load", start);
})();
</script>
`;
// Org-specific enhancements (org.json "enhance"): Lucide icons by label, photo cards, and images by subject.
const enh = org.enhance || null;
let enhanceBlock = "";
if (enh) {
  const lucide = JSON.parse(fs.readFileSync(path.join(ROOT, "core", "icons", "lucide.json"), "utf8")).icons;
  const names = new Set([...(enh.icons || []).flatMap((r) => Object.values(r.map)), "image"]);
  const svgs = Object.fromEntries([...names].map((n) => { if (!lucide[n]) throw new Error(`unknown Lucide icon "${n}"`); return [n, lucide[n]]; }));
  const images = Object.fromEntries(Object.entries(enh.images || {}).map(([k, f]) => [k, rel(path.join(orgDir, f))]));
  enhanceBlock = `
<style>
/* Image slots from the wireframe (.img): a branded stand-in until a photo is mapped. */
.img{position:relative;overflow:hidden;border:0 !important;border-radius:var(--ds-radius-container);color:var(--ds-text-subtle) !important;font-family:var(--ds-font-sans) !important;
  background:radial-gradient(120% 140% at 100% 0%,color-mix(in srgb,var(--ds-accent-base,var(--ds-text-link)) 22%,transparent),transparent 60%),var(--ds-surface-sunken) !important;}
.img .icon{width:22px;height:22px;opacity:.7;display:block;margin:0 auto 4px;}
.img.has-photo{background:var(--photo) center/cover no-repeat !important;color:transparent !important;}
.img.has-photo>*{display:none;}
.photo-card>.panel-b{padding:0;gap:6px;background:none;}
.photo-card>.panel-b>.img{display:none;}
.photo-card .big{color:var(--ds-accent-base,var(--ds-text-on-chrome)) !important;}
.photo-card .bar-p{background:color-mix(in srgb,var(--ds-text-on-chrome) 20%,transparent);}
.photo-card .bar-p i{background:var(--ds-action-primary,var(--ds-accent-base));}
/* Floating assistant button from the wireframe (.una): branded until the mascot image is mapped. */
.una{background:var(--ds-surface-brand-subtle) !important;color:var(--ds-accent-text,var(--ds-text-link)) !important;box-shadow:0 0 0 2px var(--ds-accent-base,var(--ds-border-focus)),var(--ds-shadow-overlay);font-family:var(--ds-heading-font);}
.una.has-photo{background:var(--photo) center/cover no-repeat,var(--ds-surface-brand-subtle) !important;color:transparent !important;}
</style>
<script>
/* Added by scripts/apply-design.mjs from org.json "enhance". */
window.__dsEnhance = (function () {
  var CFG = ${JSON.stringify({ icons: enh.icons || [], photoCards: enh.photoCards || null })};
  var SVG = ${JSON.stringify(svgs)};
  var IMG = ${JSON.stringify(images)};
  function svg(n) { return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + SVG[n] + "</svg>"; }
  function slug(t) { return (t || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function subject(label) { return slug(label.replace(/\\b(hero art|hero photo|art|illustration|photo)\\b/gi, "")); }
  function lookup(key) { return key && (IMG[key] || null); }
  function text(el) { return (el.textContent || "").replace(/\\s+/g, " ").trim(); }
  function find(map, t, mode) {
    var k = Object.keys(map).filter(function (k) { return mode === "startsWith" ? t.toLowerCase().indexOf(k.toLowerCase()) === 0 : t.toLowerCase() === k.toLowerCase(); })[0];
    return k ? map[k] : null;
  }
  return function run(root) {
    CFG.icons.forEach(function (r) {
      root.querySelectorAll(r.selector).forEach(function (el) {
        if (el.hasAttribute("data-ds-icon")) return;
        var n = find(r.map, text(el), r.match); el.setAttribute("data-ds-icon", n || "");
        if (!n) return;
        if (r.into === "i" && el.querySelector("i")) el.querySelector("i").outerHTML = svg(n);
        else { el.insertAdjacentHTML("afterbegin", svg(n)); if (r.class) el.classList.add(r.class); }
      });
    });
    var pc = CFG.photoCards;
    root.querySelectorAll(".img:not([data-ds-img])").forEach(function (im) {
      im.setAttribute("data-ds-img", "");
      var label = text(im), card = pc ? im.closest(pc.selector) : null, generic = pc && pc.labels.indexOf(label) >= 0;
      var head = card && card.querySelector("h3, h4");
      var key = generic && head ? slug(text(head)) : subject(label), src = lookup(key);
      if (generic && card) {
        card.classList.add("photo-card"); card.style.background = "";
        if (src) card.style.setProperty("--photo", 'url("' + src + '")');
        card.setAttribute("data-ds-subject", key);
      } else if (src) { im.classList.add("has-photo"); im.style.setProperty("--photo", 'url("' + src + '")'); im.setAttribute("role", "img"); im.setAttribute("aria-label", label); }
      else { im.insertAdjacentHTML("afterbegin", svg("image")); im.setAttribute("data-ds-subject", key); }
    });
  };
})();
</script>
`;
}
// Usability research: records how stakeholders use the designed screens (see core/research/).
const setId = `${slug}/${path.basename(outRel, ".html")}`;
// Design notes start hidden in designed screens; the wireframe's own Design notes button shows them.
// Clicking it once uses each wireframe's own toggle logic, whatever its state is called.
const notesOff = `
<script>(function () {
  function off() { var b = document.getElementById("notesBtn"); if (b && b.getAttribute("aria-pressed") === "true") b.click(); }
  off(); document.addEventListener("DOMContentLoaded", off);
})();</script>
`;
const research = `
<script src="${rel(path.join(ROOT, "core", "research", "config.js"))}"></script>
<script src="${rel(path.join(ROOT, "core", "research", "track.js"))}" data-set="${setId}" defer></script>
`;
html = /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, enhanceBlock + xref + notesOff + research + "</body>") : html + enhanceBlock + xref + notesOff + research;

fs.writeFileSync(outPath, html);
console.log(`wrote ${path.relative(ROOT, outPath)}`);
