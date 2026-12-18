# Holy Chow Website

Static multi-page website for **Holy Chow**.

## Structure

The live site is the redesign (formerly `v3/`), served from the repository root:

- `index.html` – home page; other pages are flat files at the root: `menu.html`, `catering.html`, `delivery.html`, `gallery.html`, `about.html`, `news.html`, `faq.html`, `visit.html`, `PrivacyPolicy.html`, `TermsOfService.html`
- `styles.css` – the one stylesheet (bump the `?v=` query in every page when it changes)
- `script.js`, `swing.js`, `testimonials.js`, `photos.js`, `gallery.js` – page scripts
- `servepoint-live.js` – fills in live hours, special hours and menu from ServePoint's public API; the static HTML is the fallback
- `images/` – site images; `holy-chow-menu.pdf` – printable menu
- `holy_chow_old/` – backup of the previous site, kept as it was (not maintained; tag `backup/old-root-2026-12-18` has it at its original paths)

## Run locally

This is a plain HTML/CSS/JS site. You can open `index.html` directly in a browser, but for best results (and to avoid any browser restrictions around relative paths), use a local web server.

### Option A: VS Code Live Server

1. Install the **Live Server** extension.
2. Right-click `index.html` → **Open with Live Server**.

### Option B: Python built-in server

From the repository root:

- Python 3:
  - `python3 -m http.server 8000`

Then open: `http://localhost:8000/`

## Notes

- This repo is intentionally simple: no build step, package manager, or framework.
- Vendor scripts are checked into `bundles/`.

## License

If you intend this project to be open-sourced, add a `LICENSE` file and update this section accordingly.
