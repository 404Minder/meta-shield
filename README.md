# META-SHIELD // Privacy Engine

**A 100% client-side metadata sanitizer for photos and PDFs.**
Strip hidden GPS coordinates, camera/device IDs, author names and document
revision history — entirely inside your browser. No uploads, no backend,
no accounts.

<!-- EDIT ME: replace with your own badges/shields.io links once the repo is public -->
![License: MIT](https://img.shields.io/badge/license-MIT-22D3EE)
![No Backend](https://img.shields.io/badge/backend-none-8B87FF)
![Made with](https://img.shields.io/badge/stack-HTML%20%2F%20CSS%20%2F%20JS-F9FAFB)

<!-- EDIT ME: add a real screenshot. Take one of the deployed page (e.g. via
     your browser's screenshot tool), save it as assets/screenshot.png, and
     this line will render it automatically on GitHub. -->
![META-SHIELD screenshot](assets/screenshot.png)

<!-- EDIT ME: once deployed with GitHub Pages (see below), put the live URL here -->
**Live demo:** https://YOUR_USERNAME.github.io/meta-shield/

---

## Why this exists

Every photo your phone takes can carry the exact GPS coordinates of where
it was shot. Every PDF exported from Word can carry your name, your
company, and a history of edits. Most "metadata remover" tools ask you to
*upload* the file to a server first — which defeats the purpose. META-SHIELD
never does that: the file never leaves the tab it was opened in.

## Features

- **Real metadata reading** — parses actual EXIF/GPS tags from JPG/PNG/WEBP
  via [`exifr`](https://github.com/MikeKovarik/exifr), and the PDF Info
  dictionary via [`pdf-lib`](https://github.com/Hopding/pdf-lib). Nothing
  shown in the inspector is mocked.
- **Real stripping** — images are re-encoded through an in-memory
  `<canvas>` (which structurally cannot carry EXIF/IPTC/XMP data), and PDFs
  have their Title/Author/Subject/Keywords/Creator/Producer/Dates cleared.
- **Self-verifying** — after stripping, META-SHIELD re-scans its own output
  and shows you the real result, not an assumed one.
- **Live dashboard** — a threat-profile chart, a privacy-score telemetry
  chart, a before/after inspector toggle and a real-time process log, all
  built with [Chart.js](https://www.chartjs.org/).
- **Zero network calls at runtime** — open the DevTools Network tab while
  using the tool: the only requests are the initial page load (Google
  Fonts + the three CDN libraries below). No file ever appears in a
  request.
- **Zero backend, zero build step** — it's a static site. Open `index.html`
  or host it anywhere that serves static files.

## Supported formats & known limitations

| Format | Reading | Stripping | Notes |
|---|---|---|---|
| JPG / JPEG | ✅ Full EXIF + GPS | ✅ Full (canvas re-encode) | JPEG re-encodes at quality 0.95 (visually lossless, but not byte-identical) |
| PNG | ✅ Full EXIF | ✅ Full (canvas re-encode), lossless | |
| WEBP | ✅ Full EXIF | ✅ Full (canvas re-encode), lossless | |
| PDF | ✅ Info dictionary (Author, Title, Producer, dates, etc.) | ✅ Info dictionary cleared | Some PDFs also embed a separate XMP metadata stream, which this version does not scrub yet — contributions welcome |
| HEIC / HEIF | ⚠️ Detected only | ❌ Not supported | Most desktop browsers cannot decode HEIC natively. Convert to JPEG first |

This is an honest limitations table on purpose — a privacy tool that
overstates what it does is worse than one that's upfront about the edges.

## Tech stack

- Vanilla HTML / CSS / JavaScript — no framework, no bundler, no build step
- [Tailwind CSS](https://tailwindcss.com/) (via CDN, layout utilities only)
- [Chart.js](https://www.chartjs.org/) — threat-profile and privacy-score charts
- [`exifr`](https://github.com/MikeKovarik/exifr) — MIT-licensed EXIF/GPS reader
- [`pdf-lib`](https://github.com/Hopding/pdf-lib) — MIT-licensed PDF reader/writer
- [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk) / [Inter](https://fonts.google.com/specimen/Inter) / [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) via Google Fonts

## Project structure

```
meta-shield/
├── index.html              # markup + CDN script includes
├── css/
│   └── style.css            # the entire dark deep-tech theme
├── js/
│   ├── metadata-engine.js   # real EXIF/PDF reading & stripping logic
│   └── app.js                # UI wiring: dropzone, charts, console log, diagram
├── assets/
│   ├── favicon.svg
│   └── screenshot.png        # ← add this yourself, see above
├── README.md
├── LICENSE
└── .gitignore
```

## Running it locally

No install, no build. Two options:

**Option A — just open it**
Double-click `index.html`. It works directly from the filesystem in most
browsers (some browsers restrict `file://` access to the Fonts CDN, which
only affects typography, not functionality).

**Option B — local static server (recommended)**
```bash
# from inside the meta-shield/ folder
python3 -m http.server 8080
# then open http://localhost:8080
```

## Deploying with GitHub Pages

1. Push this repository to GitHub (see the step-by-step below if you
   haven't done that yet).
2. In your repository, go to **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **Deploy from a branch**.
4. Pick the `main` branch and the `/ (root)` folder, then **Save**.
5. GitHub will publish the site at `https://YOUR_USERNAME.github.io/meta-shield/`
   within a minute or two. Put that URL in the "Live demo" line at the top
   of this README.

## How it works

1. **Input File** — the browser's File API reads the selected file into
   memory. No upload request is ever created.
2. **In-Browser Parsing** — the file becomes an `ArrayBuffer`, walked
   directly by `exifr` or `pdf-lib` inside the page's own memory.
3. **Tree Stripping** — images are redrawn onto a `<canvas>` and
   re-exported; PDFs have their Info dictionary fields cleared.
4. **Clean Output** — the sanitized bytes become a new `Blob`, exposed as a
   local download link via `URL.createObjectURL()` — then re-scanned to
   verify the result.

## Roadmap / ideas for contributions

- [ ] Strip embedded XMP metadata streams in PDFs (beyond the Info dictionary)
- [ ] Batch processing (multiple files at once)
- [ ] WebAssembly-based HEIC decoding for full HEIC support
- [ ] IPTC metadata support for JPEGs (photojournalism workflows)
- [ ] Optional drag-out of the cleaned file directly to another app

Pull requests welcome — see `CONTRIBUTING.md`.

## License

MIT — see [`LICENSE`](LICENSE). Free for personal and commercial use.

<!-- EDIT ME: swap in your name/handle -->
Built by **[Your Name](https://github.com/YOUR_USERNAME)**.
