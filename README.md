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

## Search checks

Sword mixed builds run offline search checks after the original build audit. Run `node seo/run.mjs ci` for mapping and regression tests. See the [search runbook](seo/README.md).

## Deploy

[Review historical URLs in a preview](seo/reports/recommendations/hosting.md) before changing the deployed version. A host may start honoring existing redirect rules when the artifact or hosting settings change.

Upload `dist/` to Cloudflare Pages, Vercel, or any static host. `_headers` is included for caching.

## AdSense ad slots

Slots are controlled by the `ADSENSE_PUB_ID` environment variable (or `"adsensePubId"` in `site.config.json`).

- **Empty (default, before approval):** each slot outputs only an HTML comment such as `<!-- Ad Slot: article-after-faq -->`. Nothing is rendered and no height is reserved.
- **Set to `ca-pub-XXXXXXXXXXXXXXXX`:** each slot renders an AdSense `<ins class="adsbygoogle">` unit inside a wrapper with a fixed `min-height` (280px in content, 250px in the sidebar) to limit CLS, the AdSense loader is added to `<head>`, and `ads.txt` is written to `dist/`.

Slot positions:

| Page | Slot name | Position |
|---|---|---|
| Home | `home-after-tool` | Directly below the wage planner |
| Home | `home-after-starter-guides` | Below the Starter Guides grid, above the footer |
| Guide (standard) | `article-after-hero-image` | Below Quick Answer and the first image |
| Guide (standard) | `article-after-faq` | After the FAQ section, before the in-body Related Guides |
| Guide (standard) | `article-sidebar-below-toc` | Below the "On this page" card, inside the sticky sidebar |
| Reading mode `/read/` | none | All slots removed at build time |

Example: `ADSENSE_PUB_ID=ca-pub-XXXXXXXXXXXXXXXX npm run build`
