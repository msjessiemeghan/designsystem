# Design systems

Design systems for several organizations, published with GitHub Pages at
`https://msjessiemeghan.github.io/designsystem/`.

Each org has its own page (an unlisted link) with logos, foundations, components with copy-ready
HTML, designed screens, downloads, accessibility checks and a changelog. The site root lists nothing.

## How it works

One component library is shared by every org, and each org's design tokens restyle it.
Think of one set of recipes cooked from a different pantry at each org.

The token files in `orgs/<slug>/tokens/` are the source of truth. Only the repo owner edits them,
through Claude Code; `CLAUDE.md` holds the rules it follows (token layers, contrast checks,
backward compatibility, versioning, components, wireframes, new orgs). Each org's designers and
developers only use the published page: copying markup and values, or downloading files.

```bash
node scripts/build-tokens.mjs --strict    # rebuild every org; fails if a contrast check fails
node scripts/apply-design.mjs <slug> screens/<name>-wireframe.html screens/<name>.html <audience>
```

No dependencies beyond Node 18+ and `zip`.

## Token layers

| CSS prefix | File | Use |
| --- | --- | --- |
| `--p-*` | `primitives.tokens.json` | Palette and scales |
| `--ds-*` | one file per theme | Colors in product code; switch via OS or `data-theme` |
| `--aud-*` | `audience.<name>` | What differs by audience; switch via `data-audience` |
| `--c-*` | `components.tokens.json` | Per-component decisions used by `components.css` |

## Versions

Each org release is frozen in `orgs/<slug>/dist/v<version>/` and never changes, so teams can pin
links to it. `orgs/<slug>/dist/` (no version) always holds the latest. The build refuses to
change a published version; bump `version` in `org.json` instead.

## Usability research

Designed screens (not the wireframes) record how people use them: screens visited and time on
each, clicks (including clicks on things that aren't clickable), feedback ratings and comments,
and task tests. Typed text is never recorded. Data goes to a Supabase project; browsers can only
add records, and only emails listed in its `ux_admins` table can read them.

- Share a screen set with `?p=<code>` (one code per person or group) so sessions are named;
  add `&test=1` to show the task list. `?notrack` turns recording off.
- Dashboards: `https://msjessiemeghan.github.io/designsystem/research/` (sign in with an email
  link). One per screen set: screens, paths, click map, feedback, tasks, and people and links.
- Code: `core/research/` (`track.js` in the screens, `dashboard.js` for the dashboards,
  `config.js` with the project URL and its public key).

## Publishing

GitHub Pages: Settings → Pages → Deploy from a branch → `main` / `(root)`. Every push to `main` redeploys.

Privacy: pages are marked `noindex` and org URLs are hard to guess, but on a free plan this
repository is public, so anyone who finds the repo can see every org. For real access control,
move the site to a host with authentication (for example Cloudflare Pages with Access).

## History

Unity's tokens started as Figma variable exports (see commit `3c337e5`). Since v0.4.0 the files in
this repo are the source, with the accessibility and structure fixes from v0.2.0–v0.3.0 built in.
