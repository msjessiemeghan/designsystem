#!/usr/bin/env node
// Builds every org in /orgs from its Figma variable exports (W3C design-token JSON).
//   node scripts/build-tokens.mjs            -> all orgs
//   node scripts/build-tokens.mjs unity-xxxx -> one org
// Output: orgs/<slug>/dist/{tokens.css, tokens.json, tailwind.preset.js, audit.json, <prefix>-design-system.zip}
// No dependencies; needs Node 18+ and the `zip` command for the bundle.

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const only = process.argv[2];

// ---------- parsing ----------
function flatten(node, trail = [], out = []) {
  for (const [k, v] of Object.entries(node)) {
    if (k.startsWith("$") || v === null || typeof v !== "object") continue;
    if ("$value" in v) {
      const ad = v.$extensions?.["com.figma.aliasData"];
      out.push({
        path: [...trail, k],
        type: v.$type,
        value: v.$value,
        alias: ad ? { name: ad.targetVariableName, set: ad.targetVariableSetName } : null,
        scopes: v.$extensions?.["com.figma.scopes"] || [],
      });
    } else flatten(v, [...trail, k], out);
  }
  return out;
}
const load = (dir, f) => flatten(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const cssName = (p) => slug(Array.isArray(p) ? p.join("-") : p.replace(/[/.]/g, "-"));

// ---------- values ----------
const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function colorStr(v) {
  const a = v.alpha ?? 1;
  if (a >= 0.999) return v.hex.toUpperCase();
  const [r, g, b] = hexToRgb(v.hex);
  return `rgba(${r}, ${g}, ${b}, ${+a.toFixed(2)})`;
}
const NOTES = []; // value normalisations, surfaced in the audit
const note = (n) => { if (!NOTES.some((x) => x.token === n.token)) NOTES.push(n); };
function numberStr(p, n) {
  const name = p.join("/");
  if (/duration/.test(name)) return `${n}ms`;
  if (/weight|opacity/.test(name)) return `${+n.toFixed(3)}`;
  if (/line-height/.test(name)) {
    if (n > 4) {
      note({ token: name, figma: n, css: "1.5", why: "Other line-heights are unitless ratios (1.3, 1.6); 30 reads as a pixel value. Emitted as 1.5 until confirmed." });
      return "1.5";
    }
    return `${+n.toFixed(3)}`;
  }
  if (/letter-spacing/.test(name)) {
    const css = `${+(n / 100).toFixed(4)}em`;
    note({ token: name, figma: n, css, why: "Figma letter spacing is usually a percent of font size; emitted as em (value / 100)." });
    return css;
  }
  return `${+n.toFixed(3)}px`;
}
function literal(t) {
  if (t.type === "color") return colorStr(t.value);
  if (t.type === "number") return numberStr(t.path, t.value);
  const s = String(t.value);
  return /family/.test(t.path.join("/")) && !s.includes(",") ? `"${s}", sans-serif` : s;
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
  const base = parseColor(baseS).rgb;
  const bgC = parseColor(bgS), fgC = parseColor(fgS);
  if (!bgC || !fgC) return null;
  const bg = over(bgC, base), fg = over(fgC, bg);
  const [L1, L2] = [lum(fg), lum(bg)].sort((a, b) => b - a);
  return +((L1 + 0.05) / (L2 + 0.05)).toFixed(2);
}

// ---------- build one org ----------
function buildOrg(slugDir) {
  const dir = path.join(ROOT, "orgs", slugDir);
  const org = JSON.parse(fs.readFileSync(path.join(dir, "org.json"), "utf8"));
  const src = path.join(dir, "tokens", "source");
  const out = path.join(dir, "dist");
  fs.mkdirSync(out, { recursive: true });
  NOTES.length = 0;
  const cfg = org.tokens;

  const prim = load(src, cfg.primitives);
  const theme = { light: load(src, cfg.theme.light), dark: load(src, cfg.theme.dark) };
  const aud = Object.fromEntries(Object.entries(cfg.audiences || {}).map(([k, f]) => [k, load(src, f)]));
  const comp = { light: load(src, cfg.components.light), dark: load(src, cfg.components.dark) };

  const primNames = new Set(prim.map((t) => t.path.join("/")));
  const themeNames = new Set(theme.light.map((t) => t.path.join("/")));
  const before = structuredClone({ prim, theme, comp, aud });

  // ---------- overrides ----------
  // tokens/overrides.json: proposed fixes applied on top of the Figma exports until they're made in Figma.
  // Each change: { collection: Primitives|Theme|Component, token, modes: { all|light|dark: "#hex" | "{alias/name}" }, why, new? }
  const applied = [];
  const ovPath = cfg.overrides ? path.join(dir, "tokens", cfg.overrides) : null;
  const overrides = ovPath && fs.existsSync(ovPath) ? JSON.parse(fs.readFileSync(ovPath, "utf8")).changes || [] : [];
  const show = (t) => (t ? (t.alias ? `{${t.alias.name}}` : typeof t.value === "string" && /^\{/.test(t.value) ? t.value.replace(/\./g, "/") : literal(t)) : "(new)");
  function target(name, coll, mode) {
    const inTheme = theme[mode].find((x) => x.path.join("/") === name);
    const inPrim = prim.find((x) => x.path.join("/") === name);
    if (coll === "Theme") return inPrim ? [inPrim, "Primitives"] : inTheme ? [inTheme, "Theme"] : [null];
    return inTheme ? [inTheme, "Theme"] : inPrim ? [inPrim, "Primitives"] : [null];
  }
  function applyOne(list, ch, mode, spec) {
    let t = list.find((x) => x.path.join("/") === ch.token);
    if (typeof spec === "number") {
      const was = show(t);
      if (!t) { t = { path: ch.token.split("/"), type: "number", value: 0, alias: null, scopes: [] }; list.push(t); }
      t.alias = null; t.value = spec; t.type = "number";
      if (was !== show(t)) applied.push({ group: ch.group, collection: ch.collection, token: ch.token, mode, figma: was, proposed: show(t), why: ch.why, isNew: was === "(new)" });
      return;
    }
    const was = show(t);
    if (!t) { t = { path: ch.token.split("/"), type: "color", value: null, alias: null, scopes: [] }; list.push(t); }
    if (/^\{.+\}$/.test(spec)) {
      const name = spec.slice(1, -1);
      const [tg, set] = target(name, ch.collection, mode);
      if (!tg) throw new Error(`override ${ch.token}: unknown alias ${name}`);
      t.alias = { name, set }; t.value = structuredClone(tg.value); t.type = tg.type;
    } else {
      t.alias = null; t.value = { colorSpace: "srgb", hex: spec.toUpperCase(), alpha: 1 }; t.type = "color";
    }
    if (was !== show(t)) applied.push({ group: ch.group, collection: ch.collection, token: ch.token, mode, figma: was, proposed: show(t), why: ch.why, isNew: was === "(new)" });
  }
  // Remove variables; "group/*" matches a whole group.
  function removeFrom(list, ch) {
    const pre = ch.token.endsWith("/*") ? ch.token.slice(0, -1) : null;
    const hit = (t) => (pre ? t.path.join("/").startsWith(pre) : t.path.join("/") === ch.token);
    const gone = list.filter(hit);
    for (const t of gone) list.splice(list.indexOf(t), 1);
    return gone;
  }
  const collOrder = { Primitives: 0, Semantic: 1, Theme: 2, Component: 3 };
  for (const ch of [...overrides].sort((a, b) => collOrder[a.collection] - collOrder[b.collection])) {
    if (ch.action === "remove") {
      const lists = ch.collection === "Semantic" ? Object.values(aud) : ch.collection === "Theme" ? [theme.light, theme.dark] : ch.collection === "Component" ? [comp.light, comp.dark] : [prim];
      const names = new Set();
      for (const l of lists) for (const t of removeFrom(l, ch)) names.add(t.path.join("/"));
      if (names.size) applied.push({ group: ch.group, collection: ch.collection, token: ch.token, mode: "all", figma: `${names.size} variable${names.size === 1 ? "" : "s"}`, proposed: "(removed)", why: ch.why, removed: [...names] });
      continue;
    }
    for (const [m, spec] of Object.entries(ch.modes)) {
      const modes = m === "all" ? ["light", "dark"] : [m];
      if (ch.collection === "Primitives") { applyOne(prim, ch, "light", spec); continue; }
      for (const mode of modes) applyOne(ch.collection === "Theme" ? theme[mode] : comp[mode], ch, mode, spec);
    }
  }
  // Re-resolve aliases whose target changed (e.g. a primitive was adjusted)
  for (const mode of ["light", "dark"]) for (const list of [theme[mode], comp[mode]]) for (const t of list) if (t.alias) {
    const [tg] = target(t.alias.name, t.alias.set === "Primitives" ? "Theme" : "Component", mode);
    if (tg && tg.type === t.type && typeof tg.value !== "string") t.value = structuredClone(tg.value);
  }
  for (const name of new Set(applied.filter((a) => a.isNew && a.collection === "Theme").map((a) => a.token))) themeNames.add(name);

  // A reference -> CSS var. Figma alias data names the collection; "{a.b}" strings are same-collection refs.
  function refVar(name, set) {
    if (set === "Primitives" || (!set && primNames.has(name) && !themeNames.has(name))) return `var(--p-${cssName(name)})`;
    return `var(--ds-${cssName(name)})`;
  }
  function cssValue(t) {
    if (typeof t.value === "string" && /^\{.+\}$/.test(t.value)) return refVar(t.value.slice(1, -1).replace(/\./g, "/"), null);
    if (t.alias) return refVar(t.alias.name, t.alias.set);
    return literal(t);
  }

  // Resolved maps (for JSON, Tailwind fallbacks and contrast)
  function resolveModes(P, TH, CO) {
    const out = { light: {}, dark: {} };
    for (const mode of ["light", "dark"]) {
      const R = out[mode];
      for (const t of P) R[`--p-${cssName(t.path)}`] = literal(t);
      const pending = [];
      for (const t of TH[mode]) {
        const k = `--ds-${cssName(t.path)}`;
        if (typeof t.value === "string" && /^\{.+\}$/.test(t.value)) pending.push([k, `--ds-${cssName(t.value.slice(1, -1).replace(/\./g, "/"))}`]);
        else { const m = cssValue(t).match(/^var\((--p-[a-z0-9-]+)\)$/); R[k] = m && R[m[1]] ? R[m[1]] : literal(t); }
      }
      for (let i = 0; i < 3; i++) for (const [k, r] of pending) if (R[r]) R[k] = R[r];
      for (const t of CO[mode]) {
        const m = cssValue(t).match(/^var\((--[a-z0-9-]+)\)$/);
        R[`--c-${cssName(t.path)}`] = m && R[m[1]] ? R[m[1]] : literal(t);
      }
    }
    return out;
  }
  const resolvedBefore = resolveModes(before.prim, before.theme, before.comp);
  NOTES.length = 0; // unit notes should describe the values actually shipped
  const resolved = resolveModes(prim, theme, comp);
  const audResolved = {};
  for (const [a, list] of Object.entries(aud)) {
    audResolved[a] = {};
    for (const t of list) audResolved[a][`--aud-${cssName(t.path)}`] = literal(t);
  }

  // ---------- tokens.css ----------
  const L = [];
  const block = (sel, list, val, prefix, indent = "  ") =>
    `${sel} {\n${list.map((t) => `${indent}--${prefix}-${cssName(t.path)}: ${val(t)};`).join("\n")}\n${indent.slice(2)}}`;
  L.push(`/* ${org.fullName || org.name} design tokens v${org.version}. Generated by scripts/build-tokens.mjs from the Figma variable exports; do not edit by hand.
   Layers: --p-*   primitives (raw palette and scales)
           --ds-*  theme (Light / Dark): use these in product code
           --aud-* audience (${Object.keys(aud).join(", ")}): set data-audience on <html> or any container
           --c-*   component tokens (reference --ds-*)
   Theme: follows the OS setting; force with <html data-theme="light|dark">. */`);
  L.push(block(":root", prim, literal, "p"));
  // light theme + components
  const lightBody = [...theme.light.map((t) => `  --ds-${cssName(t.path)}: ${cssValue(t)};`), ...comp.light.map((t) => `  --c-${cssName(t.path)}: ${cssValue(t)};`)];
  L.push(`:root,\n:root[data-theme="light"],\n[data-theme="light"] {\n  color-scheme: light;\n${lightBody.join("\n")}\n}`);
  // dark: only tokens whose value differs from light
  const lightTheme = Object.fromEntries(theme.light.map((t) => [t.path.join("/"), cssValue(t)]));
  const lightComp = Object.fromEntries(comp.light.map((t) => [t.path.join("/"), cssValue(t)]));
  const darkBody = [
    ...theme.dark.filter((t) => lightTheme[t.path.join("/")] !== cssValue(t)).map((t) => `--ds-${cssName(t.path)}: ${cssValue(t)};`),
    ...comp.dark.filter((t) => lightComp[t.path.join("/")] !== cssValue(t)).map((t) => `--c-${cssName(t.path)}: ${cssValue(t)};`),
  ];
  const darkDecl = (ind) => `${ind}color-scheme: dark;\n${darkBody.map((d) => ind + d).join("\n")}`;
  L.push(`@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {\n${darkDecl("    ")}\n  }\n}`);
  L.push(`:root[data-theme="dark"],\n[data-theme="dark"] {\n${darkDecl("  ")}\n}`);
  // audiences: first one is the default
  const audKeys = Object.keys(aud);
  audKeys.forEach((a, i) => {
    const sel = i === 0 ? `:root,\n[data-audience="${a}"]` : `[data-audience="${a}"]`;
    L.push(block(sel, aud[a], cssValue, "aud"));
  });
  // Convenience aliases the component CSS relies on, so every org exposes the same contract.
  L.push(`:root {
  --ds-font-sans: var(--p-font-family-sans);
  --ds-font-display: var(--p-font-family-display);
  --ds-radius-control: var(--p-radius-md);
  --ds-radius-container: var(--aud-radius-container, var(--p-radius-xl));
  --ds-heading-font: var(--aud-text-h1-font-family, var(--p-font-family-display));
  --ds-heading-weight: var(--aud-text-h1-font-weight, var(--p-font-weight-display));
  --ds-duration: var(--p-motion-duration-fast);
  --ds-ease: var(--p-motion-easing-standard);
  --ds-shadow-raised: 0 1px 2px rgba(16, 24, 16, 0.06), 0 1px 3px rgba(16, 24, 16, 0.08);
  --ds-shadow-overlay: 0 12px 32px rgba(16, 24, 16, 0.18);
}`);
  const tokensCss = L.join("\n\n") + "\n";
  fs.writeFileSync(path.join(out, "tokens.css"), tokensCss);

  // ---------- tokens.json ----------
  const tokensJson = {
    org: org.name, version: org.version,
    note: "Resolved values. --ds-* are theme tokens (light/dark), --c-* component tokens, --p-* primitives, --aud-* audience tokens.",
    light: resolved.light, dark: Object.fromEntries(Object.entries(resolved.dark).filter(([k, v]) => !k.startsWith("--p-") && resolved.light[k] !== v)),
    audiences: audResolved,
    references: {
      theme: Object.fromEntries(theme.light.map((t) => [`--ds-${cssName(t.path)}`, cssValue(t)])),
      components: Object.fromEntries(comp.light.map((t) => [`--c-${cssName(t.path)}`, cssValue(t)])),
    },
  };
  fs.writeFileSync(path.join(out, "tokens.json"), JSON.stringify(tokensJson, null, 2));

  // ---------- tailwind.preset.js ----------
  const tw = { colors: {}, spacing: {}, borderRadius: {}, fontFamily: {}, fontSize: {}, screens: {} };
  for (const t of theme.light) if (t.type === "color" || /^\{/.test(t.value)) {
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
  const R = resolved;
  // contrast pairs: [label, fg, bg, kind]
  const pairs = [
    ["Default text on raised surface", "--ds-text-default", "--ds-surface-raised", "text"],
    ["Body text on raised surface", "--ds-text-body", "--ds-surface-raised", "text"],
    ["Subtle text on raised surface", "--ds-text-subtle", "--ds-surface-raised", "text"],
    ["Muted text (disabled only) on raised surface", "--ds-text-muted", "--ds-surface-raised", "disabled"],
    ["Input placeholder", "--c-input-placeholder", "--c-input-bg", "text"],
    ["Upcoming step label", "--c-stepper-label-upcoming", "--ds-surface-raised", "text"],
    ["Upload file details", "--c-upload-file-meta", "--ds-surface-raised", "text"],
    ["Subtle text on page", "--ds-text-subtle", "--ds-surface-page", "text"],
    ["Heading on raised surface", "--ds-text-heading", "--ds-surface-raised", "text"],
    ["Link on raised surface", "--ds-text-link", "--ds-surface-raised", "text"],
    ["Text on chrome (header, nav)", "--ds-text-on-chrome", "--ds-surface-chrome", "text"],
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
    ["Focus ring on raised surface", "--ds-border-focus", "--ds-surface-raised", "ui"],
    ["Input border on input background", "--c-input-border", "--c-input-bg", "ui"],
    ["Search and accordion icons", "--c-search-icon", "--ds-surface-raised", "ui"],
    ["Error icon on raised surface", "--ds-status-error-base", "--ds-surface-raised", "ui"],
  ];
  const contrastRows = pairs.map(([label, fg, bg, kind]) => {
    const row = { label, fg, bg, kind, need: kind === "text" ? 4.5 : kind === "ui" ? 3 : 0 };
    for (const m of ["light", "dark"]) {
      row[m] = contrast(R[m][fg], R[m][bg], R[m]["--ds-surface-raised"]);
      const B = resolvedBefore[m];
      row[m + "Figma"] = contrast(B[fg], B[bg], B["--ds-surface-raised"]);
    }
    return row;
  });
  for (const r of contrastRows) for (const m of ["light", "dark"]) {
    if (!r.need) continue;
    if (r[m] != null && r[m] < r.need) issues.push({
      severity: r.kind === "text" && r[m] < 3 ? "high" : "medium", area: "Contrast",
      title: `${r.label} (${m}): ${r[m]}:1`,
      detail: `${r.fg} on ${r.bg}. WCAG AA needs ${r.need}:1 for ${r.kind === "text" ? "body text" : "UI parts"}.`,
    });
  }
  // semantic vs theme collisions
  for (const [a, list] of Object.entries(aud)) for (const t of list) {
    const name = t.path.join("/");
    const th = theme.light.find((x) => x.path.join("/") === name);
    if (th && literal(th) !== literal(t)) issues.push({
      severity: "medium", area: "Structure", once: name,
      title: `"${name}" means two different colors`,
      detail: `Theme has ${literal(th)}, Semantic (${a}) has ${literal(t)}. Component tokens alias by name, so it isn't obvious which one a component gets. In Figma, the table header resolves to the Semantic value and the upload zone to the Theme value.`,
    });
  }
  // audiences that are (almost) identical
  if (audKeys.length > 1) {
    const diffs = new Set();
    for (const k of Object.keys(audResolved[audKeys[0]])) for (const a of audKeys) if (audResolved[a][k] !== audResolved[audKeys[0]][k]) diffs.add(k);
    issues.push({ severity: "info", area: "Structure", title: `Audience modes differ in ${diffs.size} token${diffs.size === 1 ? "" : "s"}`,
      detail: `${audKeys.join(", ")} only differ in: ${[...diffs].join(", ") || "nothing"}. A decision for you rather than a fix: keep three modes if the audiences will diverge further (for example different heading styles or accent colors); otherwise one mode is easier to keep in sync.` });
    const dup = aud[audKeys[0]].filter((t) => /^status\//.test(t.path.join("/"))).length;
    if (dup) issues.push({ severity: "low", area: "Structure", title: `${dup} Semantic status tokens repeat Theme status tokens`,
      detail: `e.g. Semantic "status/review-surface" vs Theme "status/review/surface": same values, different names. Semantic tokens only switch by audience, so they won't follow dark mode. Consider removing them and using the Theme ones.` });
  }
  // hard-coded theme values
  const hard = ["light", "dark"].flatMap((m) => theme[m].filter((t) => t.type === "color" && !t.alias && !/^\{/.test(t.value)).map((t) => `${t.path.join("/")} (${m}) ${literal(t)}`));
  if (hard.length) issues.push({ severity: "low", area: "Structure", title: `${hard.length} Theme color values aren't linked to a primitive`,
    detail: hard.join(", ") + ". They'll drift if the palette changes." });
  const offPalette = [["border/brand-subtle", "indigo in both modes"], ["surface/doc-status", "violet-tinted in dark mode"]];
  for (const [name, why] of offPalette) {
    const l = theme.light.find((t) => t.path.join("/") === name), d = theme.dark.find((t) => t.path.join("/") === name);
    if (l && [l, d].some((t) => t && !t.alias)) issues.push({ severity: "low", area: "Palette", title: `${name} is off-palette`, detail: `Light ${literal(l)}, Dark ${d ? literal(d) : "-"}: ${why}, in an otherwise green and neutral system. Possibly left over from a starter kit.` });
  }
  const cd = comp.light.filter((t) => cssValue(t) !== cssValue(comp.dark.find((x) => x.path.join("/") === t.path.join("/"))));
  issues.push(cd.length
    ? { severity: "info", area: "Structure", title: `Component Light and Dark modes differ in ${cd.length} token${cd.length === 1 ? "" : "s"}`,
        detail: `${cd.map((t) => t.path.join("/")).join(", ")}. Component tokens already point at Theme tokens, which switch for dark mode, so the Component collection may only need one mode.` }
    : { severity: "info", area: "Structure", title: "Component Light and Dark modes are now identical",
        detail: "Every Component variable points at a Theme variable, and Theme handles dark mode. In Figma, the Component collection can be reduced to a single mode." });
  if (!theme.light.some((t) => /^action\/primary/.test(t.path.join("/")))) issues.push({ severity: "low", area: "Structure", title: "No primary button token",
    detail: "Primary buttons use surface/chrome, which is near-black in dark mode. components.css adds --ds-action-primary (brand/600 in dark) until an action/primary token exists in Figma." });
  const ls = NOTES.filter((n) => /letter-spacing/.test(n.token));
  if (ls.length) issues.push({ severity: "info", area: "Units", title: "Letter spacing is read as percent",
    detail: `${ls.map((n) => `${n.token} = ${n.figma} -> ${n.css}`).join(", ")}. As pixels these would be far too wide, so they're treated as a percent of font size. Suggest adding "% of font size" to each variable's description in Figma so developers read them the same way.` });
  for (const n of NOTES.filter((n) => !/letter-spacing/.test(n.token))) issues.push({ severity: "low", area: "Units", title: `${n.token} = ${n.figma}`, detail: `${n.why} CSS: ${n.css}.` });
  const seen = new Set();
  const finalIssues = issues.filter((i) => !i.once || (!seen.has(i.once) && seen.add(i.once)));
  const order = { high: 0, medium: 1, low: 2, info: 3 };
  finalIssues.sort((a, b) => order[a.severity] - order[b.severity]);
  if (applied.length) finalIssues.unshift({ severity: "info", area: "Overrides", title: `${new Set(applied.map((x) => x.collection + x.token)).size} proposed Figma updates are applied in this build`,
    detail: "See Proposed Figma updates. Once they're made in Figma and re-exported, the matching overrides become no-ops and can be deleted." });
  fs.writeFileSync(path.join(out, "audit.json"), JSON.stringify({ contrast: contrastRows, issues: finalIssues, overrides: applied }, null, 2));

  // ---------- bundle ----------
  const bundle = path.join(out, "_bundle");
  fs.rmSync(bundle, { recursive: true, force: true });
  fs.mkdirSync(path.join(bundle, "figma-source"), { recursive: true });
  for (const f of ["tokens.css", "tokens.json", "tailwind.preset.js"]) fs.copyFileSync(path.join(out, f), path.join(bundle, f));
  fs.copyFileSync(path.join(ROOT, "core", "components.css"), path.join(bundle, "components.css"));
  for (const f of fs.readdirSync(src)) fs.copyFileSync(path.join(src, f), path.join(bundle, "figma-source", f));
  if (ovPath && fs.existsSync(ovPath)) fs.copyFileSync(ovPath, path.join(bundle, "figma-source", "proposed-updates.json"));
  const assets = path.join(dir, "assets");
  if (fs.existsSync(assets)) { fs.mkdirSync(path.join(bundle, "logos")); for (const f of fs.readdirSync(assets)) fs.copyFileSync(path.join(assets, f), path.join(bundle, "logos", f)); }
  fs.writeFileSync(path.join(bundle, "README.txt"),
`${org.fullName || org.name} design system v${org.version}

1. Fonts: <link rel="stylesheet" href="${org.fonts.googleFontsHref}">
2. <link rel="stylesheet" href="tokens.css">
3. <link rel="stylesheet" href="components.css">
4. Copy component markup from the documentation site.

Dark mode follows the OS; force it with <html data-theme="dark">.
Audience: <html data-audience="${audKeys.join("|")}"> (default ${audKeys[0]}).
figma-source/ holds the original Figma variable exports, plus proposed-updates.json:
fixes applied in this build that still need to be made in Figma.
logos/ holds the logo files.
`);
  const zipName = `${org.prefix}-design-system.zip`;
  fs.rmSync(path.join(out, zipName), { force: true });
  try { execFileSync("zip", ["-qr", path.join("..", zipName), "."], { cwd: bundle }); }
  catch (e) { console.warn("zip failed; bundle not created", e.message); }
  fs.rmSync(bundle, { recursive: true, force: true });

  const counts = { primitives: prim.length, theme: theme.light.length, audience: Object.values(aud)[0]?.length || 0, components: comp.light.length };
  fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify({ built: new Date().toISOString().slice(0, 10), counts, zip: zipName, issues: finalIssues.length }, null, 2));
  console.log(`${slugDir}: ${JSON.stringify(counts)}, ${finalIssues.length} audit notes`);
}

const orgs = fs.readdirSync(path.join(ROOT, "orgs")).filter((d) => fs.existsSync(path.join(ROOT, "orgs", d, "org.json")));
for (const o of orgs) if (!only || o === only) buildOrg(o);
