# Design systems

Design systems for several organizations, published with GitHub Pages at
`https://msjessiemeghan.github.io/designsystem/`.

Each org has its own page (an unlisted link) with foundations, components, copy-ready HTML,
downloads, designed screens, a token audit and a changelog. The site root lists nothing.

| Org | Link |
| --- | --- |
| Unity Environmental University | `/orgs/unity-cv5qg6/` |

## How it works

One component library is shared by every org, and each org's design tokens restyle it.
Think of one set of recipes cooked from a different pantry at each org.

```
core/
  components.css     Shared components (HTML + CSS). Styled only through tokens.
  wireframe-kit.css  Grayscale kit with the same class names, for wireframes.
  registry.js        Component docs: description, markup, tokens used, accessibility notes.
  docs.js, docs.css  Renders each org's documentation page.
orgs/<slug>/
  org.json           Name, fonts, token file mapping, screens, changelog.
  tokens/source/     Figma variable exports (.tokens.json), unchanged.
  dist/              Generated: tokens.css, tokens.json, tailwind.preset.js, audit.json, zip.
  screens/           Original wireframes and their designed versions.
  index.html         Thin shell that loads the docs renderer.
scripts/
  build-tokens.mjs   Figma exports -> dist/ for every org (no dependencies, Node 18+).
  apply-design.mjs   Wireframe -> designed screen for an org.
```

### Token layers (mirrors the Figma collections)

| CSS prefix | Figma collection | Notes |
| --- | --- | --- |
| `--p-*` | Primitives | Palette and scales |
| `--ds-*` | Theme (Light, Dark) | Light/dark switch via OS or `data-theme` |
| `--aud-*` | Semantic (Applicant, Prospect, Student) | Switch via `data-audience` |
| `--c-*` | Component (Light, Dark) | Used by `components.css` |

## Common tasks

**Update an org's tokens.** Export each Figma mode as `.tokens.json`, replace the files in
`orgs/<slug>/tokens/source/` (names are mapped in `org.json`), bump `version` and add a
`changelog` entry in `org.json`, then:

```bash
node scripts/build-tokens.mjs
```

**Fix a token before Figma is updated.** Add an entry to `orgs/<slug>/tokens/overrides.json`
(hex value or `{alias/name}`, with a reason) and rebuild. It's applied on top of the Figma exports
and listed on the org page under *Proposed Figma updates*. After the change is made in Figma and
re-exported, delete the entry.

**Add an org.** Copy `orgs/unity-cv5qg6/` to `orgs/<name>-<random>/`, delete `dist/` and
`screens/`, drop in the new Figma exports, edit `org.json` (name, prefix, fonts, token
mapping, logos), put logo SVGs in `assets/`, update `index.html`'s font link, title and favicon,
then run the build. An org with no
Figma file yet can start from a hand-written set of token files in the same format.

**Turn a wireframe into a designed screen.** Put the wireframe in `orgs/<slug>/screens/`, then:

```bash
node scripts/apply-design.mjs <slug> screens/<name>-wireframe.html screens/<name>.html <audience>
```

Add it to `screens` in `org.json`. This works best when the wireframe uses the kit's class
names (see the prompt on each org's Getting started page). Components the kit doesn't have yet
get added to `components.css` and `registry.js` once, and every org gets them.

## Publishing

GitHub Pages: Settings → Pages → Deploy from a branch → `main` / `(root)`.

Privacy: pages are marked `noindex` and org URLs are hard to guess, but on a free plan this
repository is public, so anyone who finds the repo can see every org. For real access control,
move the site to a host with authentication (for example Cloudflare Pages with Access).
