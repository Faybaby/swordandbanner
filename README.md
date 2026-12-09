# Sword and Banner Guide

Static mixed guide site for **swordandbannerguide.com**: Troop Pay and Payroll Reserve Calculator + Economy / Warband / Siege / Reference guides for Steam Demo 0.4.10.

## Commands

```bash
npm install
node scripts/use-profile.mjs sword-banner-mixed
npm run build
npm run preview
```

## Expansion

- Add a new English Markdown file with YAML frontmatter under `content/`, then rebuild.
- Update calculator / ledger numbers in `profiles/sword-banner-mixed/data.json` (or root `data.json` after use-profile).
- Site config and theme tokens live in `profiles/sword-banner-mixed/site.config.json`.
- Set `showTodoPlaceholders` to `false` before AdSense review when IMAGE_TODO markers are cleared.

## Deploy

Upload `dist/` to Cloudflare Pages, Vercel, or any static host. `_headers` is included for caching.
