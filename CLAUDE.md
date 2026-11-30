# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this project is

A Firefox browser extension (Manifest V3) that adds private notes and colour ratings to restaurants and dishes on pyszne.pl. All data is stored locally in `browser.storage.local` — nothing leaves the browser.

## Installation / development

There is no build step. Load the extension directly in Firefox:

1. Go to `about:debugging#/runtime/this-firefox`
2. Click **"Wczytaj tymczasowy dodatek…"**
3. Select `src/manifest.json` from this directory

After editing any file, click **Reload** on the debugging page for the extension to pick up changes. The content script is re-injected automatically.

There is no bundler. `npm run lint:ext` runs `web-ext lint`.

### Release builds

`npm run build:firefox` / `npm run build:chrome` (or `npm run build` for both) copy `src/` to `dist/<browser>/`, adjust it and pack `dist/smakometr-<browser>-<version>.zip`. Shared logic is in `scripts/build-utils.js`. `src/` stays the Firefox source of truth; the Chrome build drops `browser_specific_settings` and swaps the SVG icons for `icons/icon-128.png` (Chrome doesn't accept SVG icons).

Publishing a GitHub release tagged `v<manifest version>` runs `.github/workflows/publish-amo.yml` (Firefox Add-ons) and `publish-cws.yml` (Chrome Web Store). Bump `version` in `src/manifest.json` before every release — both stores reject a version number they already have.

## Architecture

### Storage key schema

All keys share the prefix `pysznepl_notes` and use `::` as a separator:

| Key pattern | Stores |
|---|---|
| `pysznepl_notes::restaurant::<slug>` | Restaurant note text |
| `pysznepl_notes::restaurant::<slug>::meta` | `{type, restaurantId, restaurantName, url, updatedAt}` |
| `pysznepl_notes::dish::<slug>::<dishNameLower>` | Dish note text |
| `pysznepl_notes::dish::<slug>::<dishNameLower>::meta` | `{type, restaurantId, dishName, url, updatedAt}` |
| `pysznepl_notes::rating::<slug>` | `"red"` / `"orange"` / `"green"` |
| `pysznepl_notes::rating::<slug>::meta` | `{type, restaurantId, restaurantName, url, updatedAt}` |

Restaurant ID (`slug`) = lowercase URL segment from `/menu/<slug>`.  
Dish ID = lowercase dish name text (heuristic — no stable public ID exists).

### Content script (`src/content/content.js`)

Runs on all `*.pyszne.pl` pages at `document_idle`. Main responsibilities:

- **`attachRestaurantWidget()`** — on `/menu/*` pages, locates the restaurant `<h1>` heading, builds a full toolbar (note + rating), and inserts it below the header flex row. Its width comes purely from CSS (`width:100%` + `contain: inline-size` in `content.css`) — never size it from JS: the header column is a content-sized flex item, so setting the toolbar to the parent's width inside that parent causes an infinite resize loop.
- **`attachDishWidgets()`** — on `/menu/*` pages, iterates dish containers found via `DISH_CONTAINER_SELECTORS`, injects thumb rating buttons (👍/👎) and a 📝 note button next to each dish name. Clicking the note button opens a native `window.prompt()` dialog.
- **`attachListingCards()`** — on listing pages, finds restaurant cards via `[data-qa="restaurant-card"]` (with class-based fallback), injects a collapsible toolbar and wires up a hover tooltip showing the existing note.
- **`refresh()`** — calls all three attach functions plus `syncBodyRating()`. Always runs sequentially via a `refreshChain` promise to prevent duplicate injections from overlapping SPA renders.

SPA navigation is handled by a `MutationObserver` (debounced via `requestAnimationFrame`) plus a 750 ms `setInterval` URL-change poll.

Injected elements are marked with `data-pysznepl-note-attached="1"` to prevent double-attachment. Toolbars also store `data-pysznepl-restaurant-id` for deduplication across re-renders.

Rating CSS classes (`pysznepl-rated--red/orange/green`) are tracked via the `RATING_TARGETS` map (`restaurantId → Set<HTMLElement>`) so all visible instances update immediately when a rating changes.

**Styles** all live in `content/content.css` (injected on every pyszne.pl page). Don't add URL-scoped CSS entries to the manifest: restaurant URLs can be `/menu/<slug>` or `/en/menu/<slug>`, and manifest CSS is not re-injected on SPA navigation.

**HTML templates** (`toolbar-card.html`, `toolbar-restaurant.html`) are loaded once via `browser.runtime.getURL` + `fetch`, cached in module-scope `Map`s, and cloned per toolbar instance. Notes use native `window.prompt()` — there is no note textarea template.

### Popup (`src/popup/popup.js` + `src/popup/popup.html`)

Reads all `pysznepl_notes::*` keys, groups them by restaurant, and renders a filterable list. Supports:

- Full-text search across restaurant names, IDs, notes, and dish names
- Delete individual notes
- Export all notes as a timestamped JSON file
- Import notes from a previously exported JSON file

Re-renders automatically when `browser.storage.onChanged` fires.

### Selector resilience

`RESTAURANT_NAME_SELECTORS`, `DISH_CONTAINER_SELECTORS`, and `DISH_NAME_SELECTORS` in `src/content/content.js` are ordered lists of CSS selectors tried in sequence. If pyszne.pl changes its DOM structure, **add a new selector at the front** of the relevant array — do not remove existing ones, as they may still match older page variants.

## Changelog requests

When asked for a changelog, output Markdown: a short, simplified, non-technical list of user-visible changes in English, Keep a Changelog style (`# Changelog`, `## [Unreleased]` or `## [x.y.z] - YYYY-MM-DD`, then `### Added` / `### Changed` / `### Fixed` / `### Removed`). One short line per change — no file names, selectors or implementation details. Include only changes since the previous release: the latest `vX.Y.Z` tag (`git describe --tags --abbrev=0`), i.e. `git log <tag>..HEAD` plus uncommitted changes.
