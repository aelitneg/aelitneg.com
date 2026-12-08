# CLAUDE.md

IMPORANT: This project is "for humans, by humans." Do not edit code, only provide solutions to questions when asked.

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm dev          # start dev server
pnpm build        # production build
pnpm run deploy   # build and deploy; needs `run` because `pnpm deploy` is a pnpm built-in
pnpm fmt          # format with Prettier
```

No test framework is configured.

## Architecture

Astro 7 with the `@astrojs/cloudflare` adapter and no UI framework integrations. Every route is prerendered at build time and served as Workers Static Assets by the `aelitneg-com` Worker (`wrangler.jsonc`). The site stays **static**: a solution that runs a Worker, an SSR route or an endpoint on a request is off the table.

**Path alias:** `@/*` → `src/*` (e.g. `@/components/Header.astro`, `@/assets/images/andrew.webp`)

**Language:** use the terms in `GLOSSARY.md` (post, narration, length). Decisions and the alternatives they rejected are in `docs/adr/`. Read the relevant ADR before proposing a change to how narrations are served or how the site deploys.

### Routes

- `src/pages/index.astro`: intro and the post list (`PostList.astro`)
- `src/pages/blog/[id].astro`: one page per post in the `blog` collection
- `src/pages/rss.xml.ts`: RSS feed carrying each post's full content (markdown-it, then sanitize-html) and its narration as the enclosure
- `src/pages/404.astro`

### Posts

Markdown files in `src/content/blog/`. The post id is the filename. The frontmatter schema is the `blog` collection in `src/content.config.ts`: the optional `image` renders as a linked figure above the title, and the optional `audio` is the post's narration. Images go through `astro:assets` and are optimized at build time (`imageService: 'compile'`).

### Narrations

Narration MP3s live in the public R2 bucket `static`, served from `https://static.aelitneg.com/audio/`, and are kept out of the repo (ADR 0001; background in `docs/r2-audio-range-requests.md`). A post's `audio.url` is the narration's full URL, and `audio.length` is the published object's `content-length` in bytes; both feed the RSS enclosure. `pnpm dev` plays the production URL, so a narration has to be uploaded before its post can be previewed with audio. The README holds the upload and fix procedures.

### Deployment

Deploys run from the laptop (ADR 0002). `pnpm run deploy` runs `scripts/deploy.sh`, which refuses to run with uncommitted changes, then runs `astro build` and `wrangler deploy` tagged with the short commit SHA. Workers Builds is disconnected, so pushing to GitHub only backs up the source.

### Theming

Dark/light mode is class-based: `.dark` on `<html>`. `BaseLayout.astro` includes an inline `<script>` in `<head>` that reads `localStorage` (key: `theme`) and `prefers-color-scheme` before first paint to prevent flash. `ThemeToggle.astro` handles toggling and persisting the preference. CSS variables are defined in `src/styles/global.css` under `:root`, and dark styles hang off the `.dark` selector.

### Typography

Atkinson Hyperlegible Next is loaded from `src/assets/fonts/` via Astro's local font provider (configured in `astro.config.mjs`) and exposed as the CSS variable `--font-atkinson`.

### Accessibility

The README emphasizes: `aria-label` on icon-only links, descriptive `alt` text on images, and `" (opens in new tab)"` appended to `aria-label` for external links.
