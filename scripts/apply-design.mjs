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

const layer = `
<!-- ${org.name} design system v${org.version}: applied by scripts/apply-design.mjs. Everything above is the original wireframe. -->
<link rel="stylesheet" href="${org.fonts.googleFontsHref}">
<link rel="stylesheet" href="${tokens}">
<link rel="stylesheet" href="${comps}">
<style>
${logo ? `.p-logo{background-image:url("${logo}");}` : ""}${mark ? `.p-mark{background-image:url("${mark}");}` : ""}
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
`;
if (html.includes("apply-design.mjs")) throw new Error("Input already has the design layer applied: " + inRel);
const anchor = html.indexOf('<div class="app"');
if (anchor < 0) throw new Error('No <div class="app"> found; add the layer manually after the last <style>.');
html = html.slice(0, anchor) + layer + html.slice(anchor);

// Page metadata, audience, and a pointer back to the docs + original wireframe
html = html.replace(/<html([^>]*)>/i, (m, a) => `<html${a.replace(/\s*data-audience="[^"]*"/, "")} lang="en" data-audience="${audience || ""}"${logo ? " data-has-logo" : ""}>`);
if (mark) html = html.replace(/<head>/i, `<head><link rel="icon" href="${mark}">`);
html = html.replace(/<head>/i, '<head><meta name="robots" content="noindex,nofollow">');
html = html.replace(/<title>([^<]*)<\/title>/i, (m, t) => `<title>${t.replace(/\s*Wireframes?\s*$/i, "")} · ${org.name}</title>`);
html = html.replace(/(<div class="rail-head">[\s\S]*?<\/p>)/, `$1<div class="ds-applied"><span>Designed with the ${org.name} design system v${org.version}.</span><span><a href="${docs}">Design system</a> &middot; <a href="${wire}">Original wireframe</a></span></div>`);

fs.writeFileSync(outPath, html);
console.log(`wrote ${path.relative(ROOT, outPath)}`);
