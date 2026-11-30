# Design systems

Design systems for several organizations, published with GitHub Pages at
`https://msjessiemeghan.github.io/designsystem/`.

Each org has its own page (an unlisted link) with logos, foundations, components with copy-ready
HTML, designed screens, downloads, accessibility checks and a changelog. The site root lists nothing.

| Org | Link |
| --- | --- |
| Unity Environmental University | `/orgs/unity-cv5qg6/` |

## How it works

One component library is shared by every org, and each org's design tokens restyle it.
Think of one set of recipes cooked from a different pantry at each org.

The token files in `orgs/<slug>/tokens/` are the source of truth. Designers and developers make
changes by asking Claude Code in this repository; `CLAUDE.md` holds the rules and steps it follows
(token layers, contrast checks, versioning, adding components, converting wireframes, adding orgs).

```bash
node scripts/build-tokens.mjs --strict    # rebuild every org; fails if a contrast check fails
node scripts/apply-design.mjs <slug> screens/<name>-wireframe.html screens/<name>.html <audience>
```

No dependencies beyond Node 18+ and `zip`.

## Token layers

| CSS prefix | File | Use |
| --- | --- | --- |
| `--p-*` | `primitives.tokens.json` | Palette and scales |
| `--ds-*` | `theme.light` / `theme.dark` | Colors in product code; switch via OS or `data-theme` |
| `--aud-*` | `audience.<name>` | What differs by audience; switch via `data-audience` |
| `--c-*` | `components.tokens.json` | Per-component decisions used by `components.css` |

## Publishing

GitHub Pages: Settings → Pages → Deploy from a branch → `main` / `(root)`. Every push to `main` redeploys.

Privacy: pages are marked `noindex` and org URLs are hard to guess, but on a free plan this
repository is public, so anyone who finds the repo can see every org. For real access control,
move the site to a host with authentication (for example Cloudflare Pages with Access).

## History

Unity's tokens started as Figma variable exports (see commit `3c337e5`). Since v0.4.0 the files in
this repo are the source, with the accessibility and structure fixes from v0.2.0–v0.3.0 built in.
