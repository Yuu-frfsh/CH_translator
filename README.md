# عربي ⇄ 中文 — Phrasebook (offline-first PWA)

A personal, offline-first Arabic ⇄ Chinese phrasebook for a business trip to China
(furniture factories + medical devices). Pinyin with tone marks on every Chinese line,
tap-to-speak (Chinese **and** Arabic), search across Arabic / Chinese / Pinyin / tags,
category & type filters, favorites, big-display mode, dark mode, and an in-app
"add phrase" form.

**Bilingual interface** — tap the **ع / 中** button (top of the screen) to flip the whole
UI between Arabic (right-to-left) and Chinese (left-to-right), so both sides of the table
can use it. Each card has two speaker buttons: 🔊中 reads the Chinese (female Mandarin
voice) and 🔊ع reads the Arabic.

**Live translator** — at the very top there's a free-text translator (Arabic / English /
Chinese, with a swap button, pinyin for Chinese results, speak + copy). It uses an online
translation service, so it needs internet. ⚠️ In mainland China, Google services are
blocked, so the translator needs a VPN there — but the **phrasebook below works fully
offline regardless**. When the translator can't reach the network it falls back to looking
the text up in your local phrase bank (Arabic ⇄ Chinese).

## Quick start

```bash
npm install      # one time
npm run dev      # local dev server (compiles TSV → JSON first)
```

Open the printed URL on your laptop, or open it on your phone using your laptop's LAN IP
(`vite` prints a "Network" URL). To get an installable, fully-offline build:

```bash
npm run build    # outputs to dist/
npm run preview  # serve the production build (also prints a Network URL)
```

Then on your phone: open the URL → browser menu → **Add to Home screen**. After the first
load it works with **no internet**.

> Tip for the trip: deploy `dist/` to any static host (Netlify drop, GitHub Pages,
> Cloudflare Pages) so the app lives at a stable HTTPS URL you can install once and keep.

## Adding phrases (no coding)

The **source of truth** is the tab-separated files in `data/source/` — one file per
category. Each file has a header then one entry per line:

```
type	arabic	chinese	english	pinyin	tags
question	كم الحد الأدنى للطلب؟	最小起订量是多少？	What is the minimum order quantity?	zuìxiǎo qǐdìngliàng shì duōshǎo?	moq,order
```

- `type` = `word` | `phrase` | `question` | `answer`
- Columns are separated by **TAB** (not commas — so Arabic/Chinese commas are safe).
- Columns are matched **by name** from the header row, so the order is flexible and
  you can add/leave-out columns without breaking older files.
- `english` was machine-seeded from the Chinese (run `npm run seed:en` to fill any new
  rows that are missing it) — feel free to correct the wording, then `npm run data`.
- `tags` are comma-separated and are searchable (so is the English text).

To add phrases: open the right `.tsv`, add a line, save, then:

```bash
npm run data     # recompiles data/source/*.tsv → src/phrases.json
```

(`npm run dev` and `npm run build` do this automatically.)

**New category?** Just drop a new `data/source/<name>.tsv` file. To give it a nice Arabic
label and icon, add an entry in `src/categories.js` (otherwise it shows the raw name).

### Adding phrases on the road (no rebuild, no files)

In the app, tap the floating **＋** button, fill in the fields (category, type, Arabic,
Chinese, Pinyin, tags) and tap save. The phrase is stored on the device and is searchable
immediately. Anyone using the app on their phone can do this — the editable `.tsv` files
are only for seeding the backend bank.

Tap **⬇️ تصدير / 导出** to download your phone additions as a `.tsv` backup. To make those
additions part of the permanent bank for everyone, paste the exported rows into the right
file in `data/source/` and run `npm run build`.

## Project layout

```
data/source/*.tsv     ← edit these to add phrases (version-controlled)
scripts/build-data.js ← compiles TSV → src/phrases.json
scripts/gen-icons.js  ← generates PWA icons (no external tools needed)
src/                  ← app code (main.js, style.css, categories.js)
src/phrases.json      ← build artifact (git-ignored, do not edit by hand)
```

## Notes

- **Text-to-speech** uses the browser's built-in `zh-CN` voice. On some phones this needs
  network the first time; treat it as a bonus, not a dependency.
- UI and Arabic are right-to-left; Chinese and Pinyin stay left-to-right.
