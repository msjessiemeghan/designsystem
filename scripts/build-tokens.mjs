#!/usr/bin/env node
// Builds every org in /orgs from its design-token files (W3C DTCG format).
//   node scripts/build-tokens.mjs                  all orgs
//   node scripts/build-tokens.mjs <slug>           one org
//   node scripts/build-tokens.mjs --strict [slug]  exit 1 if a contrast check fails (for CI)
// Output: orgs/<slug>/dist/{tokens.css, tokens.json, tailwind.preset.js, audit.json, manifest.json, <prefix>-design-system.zip}
// No dependencies; needs Node 18+ and the `zip` command for the bundle.
//
// Token files: { "group": { "name": { "$type": "color", "$value": "#2D5016" } } }
//   colors   "#RRGGBB" or "#RRGGBBAA"
//   numbers  plain numbers; units come from the name (see numberStr)
//   aliases  "{color.brand.600}" (dots between groups). Theme/component files may point at
//            primitives or theme tokens; the build stops with an error on an unknown name.
// Figma variable exports (with com.figma.aliasData) are also accepted, for importing a new org.

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const strict = args.includes("--strict");
const only = args.find((a) => !a.startsWith("--"));

// ---------- parsing ----------
const REF = /^\{([^{}]+)\}$/;
function flatten(node, file, trail = [], out = []) {
  for (const [k, v] of Object.entries(node)) {
    if (k.startsWith("$") || v === null || typeof v !== "object") continue;
    if ("$value" in v) {
      const ad = v.$extensions?.["com.figma.aliasData"];
      const ref = typeof v.$value === "string" && v.$value.match(REF);
      out.push({
        path: [...trail, k], file, type: v.$type, value: v.$value, description: v.$description,
        alias: ad ? { name: ad.targetVariableName, set: ad.targetVariableSetName === "Primitives" ? "p" : null }
             : ref ? { name: ref[1].replace(/\./g, "/"), set: null } : null,
      });
    } else flatten(v, file, [...trail, k], out);
  }
  return out;
}
const load = (dir, f) => flatten(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")), f);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const cssName = (p) => slug(Array.isArray(p) ? p.join("-") : p.replace(/[/.]/g, "-"));
const key = (t) => t.path.join("/");

// ---------- values ----------
const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function colorStr(v) {
  let hex, a;
  if (typeof v === "string") { hex = v.slice(0, 7); a = v.length === 9 ? parseInt(v.slice(7), 16) / 255 : 1; }
  else { hex = v.hex; a = v.alpha ?? 1; }
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) throw new Error(`bad color ${JSON.stringify(v)}`);
  if (a >= 0.999) return hex.toUpperCase();
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${+a.toFixed(2)})`;
}
function numberStr(p, n) {
  const name = p.join("/");
  if (/duration/.test(name)) return `${n}ms`;
  if (/weight|opacity|line-height|display\/width/.test(name)) return `${+n.toFixed(3)}`;
  if (/letter-spacing/.test(name)) return `${+(n / 100).toFixed(4)}em`; // percent of font size
  return `${+n.toFixed(3)}px`;
}
function literal(t) {
  if (t.type === "color") return colorStr(t.value);
  if (t.type === "number") return numberStr(t.path, t.value);
  const s = String(t.value);
  return /family/.test(key(t)) && !s.includes(",") ? `"${s}", sans-serif` : s;
}

// ---------- contrast ----------
const lum = ([r, g, b]) => {
  const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
function parseColor(s) {
  if (!s) return null;
  if (s.startsWith("#")) return { rgb: hexToRgb(s), a: 1 };
  const m = s.match(/rgba\(([\d.]+), ([\d.]+), ([\d.]+), ([\d.]+)\)/);
  return m ? { rgb: [+m[1], +m[2], +m[3]], a: +m[4] } : null;
}
const over = (fg, bg) => fg.rgb.map((c, i) => c * fg.a + bg[i] * (1 - fg.a));
function contrast(fgS, bgS, baseS) {
  const bgC = parseColor(bgS), fgC = parseColor(fgS), baseC = parseColor(baseS);
  if (!bgC || !fgC || !baseC) return null;
  const bg = over(bgC, baseC.rgb), fg = over(fgC, bg);
  const [L1, L2] = [lum(fg), lum(bg)].sort((a, b) => b - a);
  return +((L1 + 0.05) / (L2 + 0.05)).toFixed(2);
}
// [label, foreground, background, kind]; text needs 4.5:1, ui 3:1, disabled is reported only.
// Pairs whose tokens an org doesn't have are skipped.
const PAIRS = [
  ["Default text on raised surface", "--ds-text-default", "--ds-surface-raised", "text"],
  ["Body text on raised surface", "--ds-text-body", "--ds-surface-raised", "text"],
  ["Subtle text on raised surface", "--ds-text-subtle", "--ds-surface-raised", "text"],
  ["Subtle text on page", "--ds-text-subtle", "--ds-surface-page", "text"],
  ["Muted text (disabled only) on raised surface", "--ds-text-muted", "--ds-surface-raised", "disabled"],
  ["Input placeholder", "--c-input-placeholder", "--c-input-bg", "text"],
  ["Upcoming step label", "--c-stepper-label-upcoming", "--ds-surface-raised", "text"],
  ["Upload file details", "--c-upload-file-meta", "--ds-surface-raised", "text"],
  ["Heading on raised surface", "--ds-text-heading", "--ds-surface-raised", "text"],
  ["Link on raised surface", "--ds-text-link", "--ds-surface-raised", "text"],
  ["Text on chrome (header, nav)", "--ds-text-on-chrome", "--ds-surface-chrome", "text"],
  ["Text on primary button", "--ds-action-on-primary", "--ds-action-primary", "text"],
  ["Text on CTA button", "--ds-action-on-cta", "--ds-action-cta", "text"],
  ["Success text on success surface", "--ds-status-success-text", "--ds-status-success-surface", "text"],
  ["Warning text on warning surface", "--ds-status-warning-text", "--ds-status-warning-surface", "text"],
  ["Error text on error surface", "--ds-status-error-text", "--ds-status-error-surface", "text"],
  ["Info text on info surface", "--ds-status-info-text", "--ds-status-info-surface", "text"],
  ["Review chip", "--ds-status-review-text", "--ds-status-review-surface", "text"],
  ["Hold chip", "--ds-status-hold-text", "--ds-status-hold-surface", "text"],
  ["Pending chip", "--ds-status-pending-text", "--ds-status-pending-surface", "text"],
  ["Incomplete chip", "--ds-status-incomplete-text", "--ds-status-incomplete-surface", "text"],
  ["Gen ed tag", "--ds-category-gen-ed-text", "--ds-category-gen-ed-surface", "text"],
  ["Program core tag", "--ds-category-program-core-text", "--ds-category-program-core-surface", "text"],
  ["Electives tag", "--ds-category-electives-text", "--ds-category-electives-surface", "text"],
  ["Environmental tag", "--ds-category-environmental-text", "--ds-category-environmental-surface", "text"],
  ["Callout tag: info", "--c-callout-tag-text", "--ds-status-info-text", "text"],
  ["Callout tag: success", "--c-callout-tag-text", "--ds-status-success-text", "text"],
  ["Callout tag: warning", "--c-callout-tag-text", "--ds-status-warning-text", "text"],
  ["Callout tag: error", "--c-callout-tag-text", "--ds-status-error-text", "text"],
  ["Callout tag: note", "--c-callout-tag-text", "--ds-text-subtle", "text"],
  ["Callout link on info tint", "--c-callout-link", "--ds-status-info-surface", "text"],
  ["Callout link on success tint", "--c-callout-link", "--ds-status-success-subtle", "text"],
  ["Callout link on warning tint", "--c-callout-link", "--ds-status-hold-surface", "text"],
  ["Callout link on error tint", "--c-callout-link", "--ds-status-error-surface", "text"],
  ["Callout link on note tint", "--c-callout-link", "--ds-surface-muted", "text"],
  ["Text on accent", "--ds-accent-on", "--ds-accent-base", "text"],
  ["Accent text on raised surface", "--ds-accent-text", "--ds-surface-raised", "text"],
  ["Accent text on page", "--ds-accent-text", "--ds-surface-page", "text"],
  ["Accent outline on raised surface", "--ds-accent-line", "--ds-surface-raised", "ui"],
  ["Focus ring on raised surface", "--ds-border-focus", "--ds-surface-raised", "ui"],
  ["Input border on input background", "--c-input-border", "--c-input-bg", "ui"],
  ["Search and accordion icons", "--c-search-icon", "--ds-surface-raised", "ui"],
  ["Error icon on raised surface", "--ds-status-error-base", "--ds-surface-raised", "ui"],
];

// ---------- build one org ----------
function buildOrg(slugDir) {
  const dir = path.join(ROOT, "orgs", slugDir);
  const org = JSON.parse(fs.readFileSync(path.join(dir, "org.json"), "utf8"));
  const src = path.join(dir, "tokens");
  const out = path.join(dir, "dist");
  fs.mkdirSync(out, { recursive: true });
  const cfg = org.tokens;
  const compCfg = typeof cfg.components === "string" ? { light: cfg.components, dark: cfg.components } : cfg.components;

  const prim = load(src, cfg.primitives);
  // themes: light and dark are required (dark follows the OS). Others are extra named themes.
  // Each is "file" or { file, label, aliases: ["other-name"], media: "print" }.
  const themeCfg = Object.fromEntries(Object.entries(cfg.theme).map(([k, v]) => [k, typeof v === "string" ? { file: v } : v]));
  const extras = Object.keys(themeCfg).filter((k) => k !== "light" && k !== "dark");
  const modes = ["light", "dark", ...extras];
  const theme = Object.fromEntries(modes.map((m) => [m, load(src, themeCfg[m].file)]));
  const tNames = (m) => [m, ...(themeCfg[m].aliases || [])];
  const tLabel = (m) => themeCfg[m].label || m[0].toUpperCase() + m.slice(1);
  // audiences: { key: "file" } or { key: { file, label, aliases: ["old-name"] } }. Aliases keep old
  // data-audience values working after audiences are merged or renamed.
  const audCfg = Object.fromEntries(Object.entries(cfg.audiences || {}).map(([k, v]) => [k, typeof v === "string" ? { file: v } : v]));
  const aud = Object.fromEntries(Object.entries(audCfg).map(([k, v]) => [k, load(src, v.file)]));
  const comp = { light: load(src, compCfg.light), dark: load(src, compCfg.dark) };
  for (const m of extras) comp[m] = comp.light;

  const primNames = new Set(prim.map(key));
  const themeNames = new Set(modes.flatMap((m) => theme[m]).map(key));

  // Reference -> CSS var. Theme names win over primitive names; unknown names stop the build.
  function cssValue(t) {
    if (!t.alias) return literal(t);
    const { name, set } = t.alias;
    if (set !== "p" && themeNames.has(name) && t.file !== cfg.primitives) return `var(--ds-${cssName(name)})`;
    if (primNames.has(name)) return `var(--p-${cssName(name)})`;
    throw new Error(`${slugDir}/tokens/${t.file}: "${key(t)}" points at {${name.replace(/\//g, ".")}}, which doesn't exist.`);
  }
  for (const list of [prim, ...Object.values(theme), ...Object.values(aud), comp.light, comp.dark]) for (const t of list) cssValue(t);
  const modeDiff = (a, b) => a.filter((t) => { const o = b.find((x) => key(x) === key(t)); return !o || cssValue(t) !== cssValue(o); });
  const themeMissing = modes.filter((m) => m !== "light").flatMap((m) => [
    ...theme.light.filter((t) => !theme[m].some((x) => key(x) === key(t))).map((t) => `${key(t)} (no ${tLabel(m)} value)`),
    ...theme[m].filter((t) => !theme.light.some((x) => key(x) === key(t))).map((t) => `${key(t)} (in ${tLabel(m)} but not ${tLabel("light")})`)]);

  // Resolved values per mode, following var() chains
  const resolved = Object.fromEntries(modes.map((m) => [m, {}]));
  for (const mode of modes) {
    const raw = {};
    for (const t of prim) raw[`--p-${cssName(t.path)}`] = cssValue(t);
    for (const t of theme[mode]) raw[`--ds-${cssName(t.path)}`] = cssValue(t);
    for (const t of comp[mode]) raw[`--c-${cssName(t.path)}`] = cssValue(t);
    const R = resolved[mode];
    const res = (k, seen = new Set()) => {
      const v = raw[k];
      const m = v?.match(/^var\((--[a-z0-9-]+)\)$/);
      if (!m) return v;
      if (seen.has(k)) throw new Error(`${slugDir}: circular reference at ${k}`);
      seen.add(k); return res(m[1], seen);
    };
    for (const k of Object.keys(raw)) R[k] = res(k);
  }
  const audResolved = {};
  for (const [a, list] of Object.entries(aud)) {
    audResolved[a] = {};
    for (const t of list) { const v = cssValue(t), m = v.match(/^var\((--p-[a-z0-9-]+)\)$/); audResolved[a][`--aud-${cssName(t.path)}`] = m ? resolved.light[m[1]] : v; }
  }

  // ---------- tokens.css ----------
  const L = [];
  const block = (sel, list, prefix, indent = "  ") =>
    `${sel} {\n${list.map((t) => `${indent}--${prefix}-${cssName(t.path)}: ${cssValue(t)};`).join("\n")}\n${indent.slice(2)}}`;
  L.push(`/* ${org.fullName || org.name} design tokens v${org.version}. Generated by scripts/build-tokens.mjs from orgs/${slugDir}/tokens/; do not edit by hand.
   Layers: --p-*   primitives (raw palette and scales)
           --ds-*  theme (${modes.map(tLabel).join(" / ")}): use these in product code
           --aud-* audience (${Object.keys(aud).join(", ")}): set data-audience on <html> or any container
           --c-*   component tokens (reference --ds-*)
   Theme: follows the OS setting; force with <html data-theme="${modes.flatMap(tNames).join("|")}">. */`);
  L.push(block(":root", prim, "p"));
  const lightBody = [...theme.light.map((t) => `  --ds-${cssName(t.path)}: ${cssValue(t)};`), ...comp.light.map((t) => `  --c-${cssName(t.path)}: ${cssValue(t)};`)];
  const sel = (m, root) => tNames(m).flatMap((n) => (root ? [`:root[data-theme="${n}"]`] : []).concat(`[data-theme="${n}"]`)).join(",\n");
  L.push(`:root,\n${sel("light", true)} {\n  color-scheme: light;\n${lightBody.join("\n")}\n}`);
  const darkBody = [
    ...modeDiff(theme.dark, theme.light).map((t) => `--ds-${cssName(t.path)}: ${cssValue(t)};`),
    ...modeDiff(comp.dark, comp.light).map((t) => `--c-${cssName(t.path)}: ${cssValue(t)};`),
  ];
  const darkDecl = (ind) => `${ind}color-scheme: dark;\n${darkBody.map((d) => ind + d).join("\n")}`;
  const notLight = tNames("light").length === 1 ? `[data-theme="light"]` : `:is(${tNames("light").map((n) => `[data-theme="${n}"]`).join(", ")})`;
  if (cfg.defaultTheme === "dark") {
    // Dark-first: dark is the default whatever the OS says; light applies only when chosen.
    L.push(`:root,\n${sel("dark", true)} {\n${darkDecl("  ")}\n}`);
    const lightDecl = [...modeDiff(theme.light, theme.dark).map((t) => `  --ds-${cssName(t.path)}: ${cssValue(t)};`),
                       ...modeDiff(comp.light, comp.dark).map((t) => `  --c-${cssName(t.path)}: ${cssValue(t)};`)];
    L.push(`${sel("light", true)} {\n  color-scheme: light;\n${lightDecl.join("\n")}\n}`);
  } else {
    L.push(`@media (prefers-color-scheme: dark) {\n  :root:not(${notLight}) {\n${darkDecl("    ")}\n  }\n}`);
    L.push(`${sel("dark", true)} {\n${darkDecl("  ")}\n}`);
  }
  // Extra themes declare every token (they can differ from light anywhere) and come last, so they win.
  for (const m of extras) {
    const body = (ind) => `${ind}color-scheme: light;\n${theme[m].map((t) => `${ind}--ds-${cssName(t.path)}: ${cssValue(t)};`).join("\n")}`;
    L.push(`${sel(m, true)} {\n${body("  ")}\n}`);
    if (themeCfg[m].media) L.push(`@media ${themeCfg[m].media} {\n  :root,\n  [data-theme] {\n${body("    ")}\n  }\n}`);
  }
  const audKeys = Object.keys(aud);
  audKeys.forEach((a, i) => {
    const sel = [a, ...(audCfg[a].aliases || [])].map((n) => `[data-audience="${n}"]`);
    if (audCfg[a].aliases?.length) L.push(`/* data-audience="${audCfg[a].aliases.join('" and "')}" still work${audCfg[a].aliases.length === 1 ? "s" : ""} but ${audCfg[a].aliases.length === 1 ? "is" : "are"} deprecated: use "${a}". */`);
    L.push(block((i === 0 ? [":root", ...sel] : sel).join(",\n"), aud[a], "aud"));
  });
  // Contract the shared component CSS relies on, so every org exposes the same names.
  L.push(`:root {
  --ds-font-sans: var(--p-font-family-sans);
  --ds-font-display: var(--p-font-family-display);
  --ds-radius-control: var(--p-radius-control, var(--p-radius-md));
  --ds-radius-button: var(--p-radius-button, var(--ds-radius-control));
  --ds-radius-container: var(--aud-radius-container, var(--p-radius-xl));
  --ds-heading-font: var(--aud-text-h1-font-family, var(--p-font-family-display));
  --ds-heading-weight: var(--aud-text-h1-font-weight, var(--p-font-weight-display));
  --ds-duration: var(--p-motion-duration-fast);
  --ds-ease: var(--p-motion-easing-standard);
  --ds-shadow-raised: var(--p-shadow-raised, 0 1px 2px rgba(16, 24, 16, 0.06), 0 1px 3px rgba(16, 24, 16, 0.08));
  --ds-shadow-overlay: var(--p-shadow-overlay, 0 12px 32px rgba(16, 24, 16, 0.18));
}`);
  fs.writeFileSync(path.join(out, "tokens.css"), L.join("\n\n") + "\n");

  // ---------- tokens.json ----------
  const descriptions = {};
  for (const [p, list] of [["--p-", prim], ["--ds-", theme.light], ["--c-", comp.light]]) for (const t of list) if (t.description) descriptions[p + cssName(t.path)] = t.description;
  fs.writeFileSync(path.join(out, "tokens.json"), JSON.stringify({
    org: org.name, version: org.version,
    note: "Resolved values. --ds-* are theme tokens (light/dark), --c-* component tokens, --p-* primitives, --aud-* audience tokens.",
    light: resolved.light,
    dark: Object.fromEntries(Object.entries(resolved.dark).filter(([k, v]) => !k.startsWith("--p-") && resolved.light[k] !== v)),
    extraThemes: Object.fromEntries(extras.map((m) => [m, Object.fromEntries(Object.entries(resolved[m]).filter(([k, v]) => !k.startsWith("--p-") && resolved.light[k] !== v))])),
    themes: Object.fromEntries(modes.map((m) => [m, { label: tLabel(m), aliases: themeCfg[m].aliases || [], media: themeCfg[m].media || null }])),
    ...(cfg.defaultTheme ? { defaultTheme: cfg.defaultTheme } : {}),
    audiences: audResolved,
    audienceInfo: Object.fromEntries(audKeys.map((a) => [a, { label: audCfg[a].label || a[0].toUpperCase() + a.slice(1), aliases: audCfg[a].aliases || [] }])),
    references: {
      theme: Object.fromEntries(theme.light.map((t) => [`--ds-${cssName(t.path)}`, cssValue(t)])),
      components: Object.fromEntries(comp.light.map((t) => [`--c-${cssName(t.path)}`, cssValue(t)])),
    },
    descriptions,
  }, null, 2));

  // ---------- tailwind.preset.js ----------
  const tw = { colors: {}, spacing: {}, borderRadius: {}, fontFamily: {}, fontSize: {}, screens: {} };
  for (const t of theme.light) if (t.type === "color") {
    let o = tw.colors; const p = t.path.map(slug);
    p.slice(0, -1).forEach((k) => { if (typeof o[k] === "string") o[k] = { DEFAULT: o[k] }; o = o[k] ??= {}; });
    o[p.at(-1)] = `var(--ds-${cssName(t.path)})`;
  }
  for (const t of prim) {
    const [a, b, c] = t.path; const v = `var(--p-${cssName(t.path)})`;
    if (a === "space") tw.spacing[b] = v;
    if (a === "radius") tw.borderRadius[b] = v;
    if (a === "font" && b === "family") tw.fontFamily[c] = v;
    if (a === "font" && b === "size") tw.fontSize[c] = v;
    if (a === "breakpoint") tw.screens[b] = `${t.value}px`;
  }
  tw.borderRadius.container = "var(--ds-radius-container)";
  fs.writeFileSync(path.join(out, "tailwind.preset.js"),
    `// ${org.name} Tailwind preset v${org.version}. Load dist/tokens.css first; values are CSS variables so light/dark and audiences keep working.\n// tailwind.config.js -> presets: [require("./tailwind.preset.js")]\nmodule.exports = { theme: { extend: ${JSON.stringify(tw, null, 2)} } };\n`);

  // ---------- audit ----------
  const issues = [];
  const contrastRows = [];
  for (const [label, fg, bg, kind] of PAIRS) {
    if (!(fg in resolved.light) || !(bg in resolved.light)) continue;
    const row = { label, fg, bg, kind, need: kind === "text" ? 4.5 : kind === "ui" ? 3 : 0 };
    for (const m of modes) row[m] = contrast(resolved[m][fg], resolved[m][bg], resolved[m]["--ds-surface-raised"]);
    contrastRows.push(row);
    for (const m of modes) if (row.need && row[m] != null && row[m] < row.need) issues.push({
      severity: kind === "text" && row[m] < 3 ? "high" : "medium", area: "Contrast",
      title: `${label} (${tLabel(m)}): ${row[m]}:1`, detail: `${fg} on ${bg}. Needs ${row.need}:1 (WCAG AA ${kind === "text" ? "text" : "UI parts"}).`,
    });
  }
  for (const m of themeMissing) issues.push({ severity: "medium", area: "Structure", title: `Theme token missing a mode: ${m}`, detail: "Every theme token needs a value in both theme.light and theme.dark." });
  for (const [a, list] of Object.entries(aud)) for (const t of list) if (themeNames.has(key(t)))
    issues.push({ severity: "medium", area: "Structure", once: key(t), title: `"${key(t)}" is defined in both theme and audience files`,
      detail: `Audience tokens become --aud-* and don't switch for dark mode. Keep colors in the theme files; use audience files only for what differs by audience (${a}).` });
  const hard = ["light", "dark"].flatMap((m) => theme[m].filter((t) => t.type === "color" && !t.alias).map((t) => `${key(t)} (${m}) ${literal(t)}`));
  if (hard.length) issues.push({ severity: "low", area: "Structure", title: `${hard.length} theme color${hard.length === 1 ? " is" : "s are"} typed in instead of pointing at a primitive`,
    detail: hard.join(", ") + ". Add the color to primitives.tokens.json and reference it, so palette changes reach it." });
  for (const t of prim) if (/line-height/.test(key(t)) && t.value > 4)
    issues.push({ severity: "low", area: "Units", title: `${key(t)} = ${t.value}`, detail: "Line heights are unitless ratios (like 1.5); this looks like a pixel value." });
  if (audKeys.length > 1) {
    const diffs = new Set();
    for (const k of Object.keys(audResolved[audKeys[0]])) for (const a of audKeys) if (audResolved[a][k] !== audResolved[audKeys[0]][k]) diffs.add(k);
    issues.push({ severity: "info", area: "Structure", title: `Audiences differ in ${diffs.size} token${diffs.size === 1 ? "" : "s"}`,
      detail: `${audKeys.join(", ")} differ in: ${[...diffs].join(", ") || "nothing"}. Fine if they'll diverge further; otherwise fewer audiences are easier to keep in sync.` });
  }
  const seen = new Set();
  const order = { high: 0, medium: 1, low: 2, info: 3 };
  const finalIssues = issues.filter((i) => !i.once || (!seen.has(i.once) && seen.add(i.once))).sort((a, b) => order[a.severity] - order[b.severity]);
  fs.writeFileSync(path.join(out, "audit.json"), JSON.stringify({ contrast: contrastRows, issues: finalIssues }, null, 2));

  // ---------- bundle ----------
  const bundle = path.join(out, "_bundle");
  fs.rmSync(bundle, { recursive: true, force: true });
  fs.mkdirSync(path.join(bundle, "tokens"), { recursive: true });
  for (const f of ["tokens.css", "tokens.json", "tailwind.preset.js"]) fs.copyFileSync(path.join(out, f), path.join(bundle, f));
  fs.copyFileSync(path.join(ROOT, "core", "components.css"), path.join(bundle, "components.css"));
  for (const f of fs.readdirSync(src)) if (f.endsWith(".json")) fs.copyFileSync(path.join(src, f), path.join(bundle, "tokens", f));
  const assets = path.join(dir, "assets");
  if (fs.existsSync(assets)) { fs.mkdirSync(path.join(bundle, "logos")); for (const f of fs.readdirSync(assets)) fs.copyFileSync(path.join(assets, f), path.join(bundle, "logos", f)); }
  fs.writeFileSync(path.join(bundle, "README.txt"),
`${org.fullName || org.name} design system v${org.version}

1. Fonts: <link rel="stylesheet" href="${org.fonts.googleFontsHref}">
2. <link rel="stylesheet" href="tokens.css">
3. <link rel="stylesheet" href="components.css">
4. Copy component markup from the documentation site.

Dark mode follows the OS. Themes: ${modes.map((m) => `data-theme="${m}" (${tLabel(m)})`).join(", ")}.
${audKeys.length ? `Audience: <html data-audience="${audKeys.join("|")}"> (default ${audKeys[0]}).` : ""}
tokens/ holds the source token files (W3C design-token JSON); logos/ the logo files.
`);
  const zipName = `${org.prefix}-design-system.zip`;
  fs.rmSync(path.join(out, zipName), { force: true });
  try { execFileSync("zip", ["-qr", path.join("..", zipName), "."], { cwd: bundle }); }
  catch (e) { console.warn("zip failed; bundle not created", e.message); }
  fs.rmSync(bundle, { recursive: true, force: true });

  const failing = finalIssues.filter((i) => i.area === "Contrast");

  // ---------- versioned release ----------
  // dist/v<version>/ is a frozen copy that pinned links point at. It's written once and never
  // changed: if the files would differ from what's already published, bump the version instead.
  const RELEASED = ["tokens.css", "tokens.json", "tailwind.preset.js", "components.css"];
  const current = (f) => fs.readFileSync(f === "components.css" ? path.join(ROOT, "core", "components.css") : path.join(out, f), "utf8");
  const relDir = path.join(out, `v${org.version}`);
  let releaseNote, conflict = 0;
  if (fs.existsSync(relDir)) {
    const changed = RELEASED.filter((f) => !fs.existsSync(path.join(relDir, f)) || fs.readFileSync(path.join(relDir, f), "utf8") !== current(f));
    if (changed.length) {
      conflict = 1;
      releaseNote = `  ✖ v${org.version} is already published and these would change: ${changed.join(", ")}. Bump "version" in org.json (and add a changelog entry), then rebuild.`;
    } else releaseNote = `  release: v${org.version} unchanged`;
  } else if (failing.length) {
    releaseNote = `  release: v${org.version} not published (fix contrast first)`;
  } else {
    fs.mkdirSync(relDir);
    for (const f of RELEASED) fs.writeFileSync(path.join(relDir, f), current(f));
    fs.copyFileSync(path.join(out, zipName), path.join(relDir, zipName));
    releaseNote = `  release: published v${org.version}`;
  }
  const semver = (v) => v.split(".").map(Number);
  const releases = fs.readdirSync(out).filter((d) => /^v\d+\.\d+\.\d+$/.test(d)).map((d) => d.slice(1))
    .sort((a, b) => { const [x, y] = [semver(a), semver(b)]; return y[0] - x[0] || y[1] - x[1] || y[2] - x[2]; })
    .map((v) => ({ version: v, date: (org.changelog || []).find((c) => c.version === v)?.date || "", path: `dist/v${v}/` }));

  const checklistNote = org.buildChecklist ? buildChecklist(dir, org, out) : "";

  const counts = { primitives: prim.length, theme: theme.light.length, audience: Object.values(aud)[0]?.length || 0, components: comp.light.length };
  fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify({ built: new Date().toISOString().slice(0, 10), counts, zip: zipName, issues: finalIssues.length, releases }, null, 2));

  console.log(`${slugDir}: ${JSON.stringify(counts)}`);
  console.log(failing.length ? `  contrast: ${failing.length} failing\n${failing.map((i) => "    - " + i.title).join("\n")}` : `  contrast: all ${contrastRows.filter((r) => r.need).length} checks pass in ${modes.map(tLabel).join(", ")}`);
  console.log(releaseNote);
  if (checklistNote) console.log(checklistNote);
  for (const i of finalIssues.filter((i) => i.area !== "Contrast" && i.severity !== "info")) console.log(`  ${i.severity}: ${i.title}`);
  return failing.length + conflict;
}

// ---------- build checklist ----------
// org.buildChecklist names a JSON file of items, each with a check that is evaluated against the
// org's wireframes and core/registry.js on every build. dist/build-checklist.json gets the result.
// Checks: { screen: "Set title:ID" }, { text: "regex", in: "Set title" | "any", at: "screen IDs for the evidence" },
// { component: "id" } (a component or pattern in the registry), { marker: "id" } (data-build="id"
// anywhere in a wireframe), { all: [...] }, { any: [...] }.
function buildChecklist(dir, org, out) {
  const spec = JSON.parse(fs.readFileSync(path.join(dir, org.buildChecklist), "utf8"));
  const sets = (org.screens || []).map((s) => {
    const src = fs.readFileSync(path.join(dir, s.wireframe), "utf8");
    const ids = new Set([...src.matchAll(/<section data-screen="([A-Z0-9]+)"/g), ...src.matchAll(/\["([A-Z]{1,2}[0-9]{1,2})","[A-Z]{1,2}","/g), ...src.matchAll(/"([A-Z]{1,2}[0-9]{1,2})": "/g)].map((m) => m[1]));
    return { title: s.title, src, ids };
  });
  const registry = fs.readFileSync(path.join(ROOT, "core", "registry.js"), "utf8");
  const regIds = new Set([...registry.matchAll(/\bid: ?"([a-z0-9-]+)"/g)].map((m) => m[1]));
  const setOf = (t) => { const s = sets.find((x) => x.title === t); if (!s) throw new Error(`build checklist: no screen set titled "${t}"`); return s; };
  const pick = (t) => (!t || t === "any" ? sets : [setOf(t)]);
  const ev = (c) => {
    if (c.all) { const r = c.all.map(ev); return { done: r.every((x) => x.done), evidence: r.flatMap((x) => x.evidence) }; }
    if (c.any) { const r = c.any.map(ev); return { done: r.some((x) => x.done), evidence: r.filter((x) => x.done).flatMap((x) => x.evidence) }; }
    if (c.screen) { const [t, id] = c.screen.split(":"); const ok = setOf(t).ids.has(id); return { done: ok, evidence: ok ? [`${t} ${id}`] : [] }; }
    if (c.text) { const re = new RegExp(c.text); const hit = pick(c.in).filter((s) => re.test(s.src)); return { done: hit.length > 0, evidence: hit.map((s) => s.title + (c.at ? " " + c.at : "")) }; }
    if (c.component) { const ok = regIds.has(c.component); return { done: ok, evidence: ok ? ["Components"] : [] }; }
    if (c.marker) {
      const re = new RegExp(String.raw`data-build=\\?["']${c.marker.replace(/[-]/g, "\\-")}\\?["']`);
      const hit = sets.filter((s) => re.test(s.src));
      return { done: hit.length > 0, evidence: hit.map((s) => s.title) };
    }
    throw new Error(`build checklist: unknown check ${JSON.stringify(c)}`);
  };
  let done = 0, total = 0;
  const groups = spec.groups.map((g) => ({ ...g, items: g.items.map((i) => {
    const r = ev(i.check); total++; if (r.done) done++;
    const { check, ...rest } = i;
    return { ...rest, done: r.done, evidence: [...new Set(r.evidence)] };
  }) }));
  fs.writeFileSync(path.join(out, "build-checklist.json"), JSON.stringify({ title: spec.title, source: spec.source, checked: new Date().toISOString().slice(0, 10), done, total, groups }, null, 2));
  return `  build checklist: ${done} of ${total} done`;
}

const orgs = fs.readdirSync(path.join(ROOT, "orgs")).filter((d) => fs.existsSync(path.join(ROOT, "orgs", d, "org.json")));
let fails = 0;
for (const o of orgs) if (!only || o === only) {
  try { fails += buildOrg(o); }
  catch (e) { console.error(`✖ ${e.message}`); process.exit(1); }
}
if (strict && fails) { console.error(`\n${fails} problem(s): see above.`); process.exit(1); }
