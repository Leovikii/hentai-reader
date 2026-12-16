# <img src="src/assets/icon.svg" width="48" height="48" align="top" /> Hentai Reader

[![Version](https://img.shields.io/github/package-json/v/Leovikii/hentai-reader?label=version&color=F596AA)](https://github.com/Leovikii/hentai-reader/releases/latest)
[![License](https://img.shields.io/badge/license-GPL--3.0--only-blue)](LICENSE)

A high-performance universal userscript reader for image galleries across desktop and touch devices.

**Supported sites:** E-Hentai / ExHentai · 18comic (JMComic) · 4KHD · [中文](README.zh-CN.md)

## Features

- **Infinite Scroll Mode** — Continuous vertical gallery scrolling with auto-pagination while preserving native metadata (tags, titles, comments).
- **Immersive Reader Mode** — Full-screen viewer with keyboard, wheel, tap, and swipe navigation plus a virtual-scrolling thumbnail panel.
- **Dynamic Two-page View** — Pairs adjacent portrait pages on wide screens with selectable LTR/RTL layout; safely falls back to single-page for landscape images or narrow viewports.
- **Gallery Hover Preview** — Hover over E-Hentai / ExHentai thumbnails (with Scroll Mode off) for 400 ms to preview clear images in Fit or Compact mode (uses site image quota).
- **Desktop & Touch** — Unified left/right page-turn zones, center UI toggle, drag/swipe navigation, vertical drag-to-close, zoom (toolbar / `Z` / pinch), and touch UI auto-hide.
- **Performance & Resilience** — Foreground-first scheduling, 5/2 directional prefetch, bounded shared caches, automatic node-switch retry, load-aware wheel gate, 18comic Canvas descrambling, and 4KHD mirror-domain matching.
- **Auto Play** — 1–60 s configurable interval (5 s default) with a single 5 s grace period for loading pages.

## Installation

1. Install the [Tampermonkey](https://www.tampermonkey.net/) browser extension
2. Install from [Sleazy Fork](https://sleazyfork.org/zh-CN/scripts/565718-hentai-reader) or [GitHub Release](https://github.com/Leovikii/hentai-reader/releases/latest/download/hentai-reader.user.js)

## Build from Source

Requires Node.js 26 or newer. The build writes to `dist/hentai-reader.user.js`.

```bash
npm ci
npm run dev    # Development (hot reload)
npm run build  # Production
npm test       # Regression tests
npm run check  # Typecheck, tests, and production build
```

## License

GNU General Public License v3.0 only (`GPL-3.0-only`). See [LICENSE](LICENSE).
