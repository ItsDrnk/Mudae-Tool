# Mudae Toolkit

A local-first, static browser workspace for planning Mudae collection changes. This is the review build of the toolkit, based on the repository's existing implementation. It does not authenticate to Discord, send messages, or change your Mudae account.

## Try it locally

1. Download the review branch as a ZIP and extract **all** files together.
2. Open `index.html` in a modern browser, or run `node serve.cjs` (Node.js 20+) and open `http://127.0.0.1:4173/`. No npm install/build required.
3. Export your current profiles from the old site before testing. A local file or localhost has a different browser storage origin than GitHub Pages; use Backups & data → Import All to test a copy.
4. Paste `$mmsaty+ri-c+x+ko` (preferred) or `$mmasi-` output into Sorter. Review the recognized/skipped lines and choose Replace or Add New Only.

## Workspaces

| Tool | What it does |
| --- | --- |
| **Sorter** | Shared character pool, tile sizing, drag/block reorder, touch/keyboard selection and move controls, visual groups, image index selection, undo/redo, `$sortmarry` and `$ci` previews, PNG snapshots and scrolling animated GIF banners. |
| **Noter** | Group by series, note, color, keys, kakera, gender, roulette or owner. Filter, include/exclude, sort groups, assign ranks, bulk or individual note/color edits, owner compass stats, PNG snapshot and `$n` / `$ec` commands. |
| **Wishlist** | Import `$wishlist` / `$wl`; reorder, add by searching or manual name, star, mark owned, set sphere boost, calculate neighbor boosts, preview add/remove/star/unstar/reposition commands, and force an explicit `$wishi` position/reference. |
| **Colors** | Import `$mmysi-c-` output. Sample six Vibrant palette modes; manually override failed or unwanted samples and copy `$ec` commands. |
| **Cropper** | Load a URL or image file, reposition with pointer, buttons or arrow keys, export static PNG or animated GIF at 225 × 350. |
| **Commands / $oc** | Search original command/flag reference; use the five-click, 5×5 treasure-location solver with keyboard-friendly cells. |

Quick notes and profile controls are available throughout the application.

## Your data

- Storage uses the existing `mudaeToolkit_v1` localStorage key and original profile/all-profile JSON shape. Unknown fields and the older `mudae-autosave` and gallery cache keys are retained. The first successful save attempts to preserve the original raw profile data at `mudaeToolkit_v1_pre_overhaul`, also exportable from Backups & data.
- Invalid backups are rejected, and corrupted local storage enters a read/export-only recovery mode for the original storage. Work in memory can still be exported. Browser quota/storage errors are visible.
- Restore imports profiles as additional copies rather than replacing all existing profiles. Delete confirms and downloads a recovery copy. A per-profile in-memory undo/redo history covers the latest 30 saved edits, including collection imports, order, notes, colors, filters, wishlist and visual groups. Export backups for durable recovery.
- Import All is compatible with previous JSON exports. Single-profile imports accept the previous wrapper or loose profile format. Legacy single-profile autosave migration retains the original fields. Importing on a different origin does not read your old site's storage automatically.
- Generating or copying wishlist steps **never** claims Discord is synced. After manually executing and checking all steps, choose **Mark current list synced**. After manually clearing the Discord wishlist, choose **Confirm Discord wishlist is empty** if it actually is.

## Command previews

Use command previews manually. The original repository's `$sortmarry name$name$`, `$ci name $index`, `$n names $ note`, and `$ec names $ #hex` conventions are preserved. Wishlist diff steps follow the original `$wishremove`, `$swr`, `$wish`, `$sw`, `$wishi position $ name` order.

Most multi-name batches are limited to 1,900 characters. For a long `$sortmarry`, the app warns rather than guessing whether multiple partial sort commands are safe. AHK exports use AutoHotkey v2 as **manual clipboard queues**: Ctrl+Alt+N copies the next command, Ctrl+Alt+Q exits. No focus changes, keyboard typing, Enter, or Discord sending. This is an intentional safety change from the old scripts.

## Image requests and optional proxy

Character image URLs and searches can make ordinary requests to their destination hosts. Profile JSON, notes, and command lists stay local. The existing pinned CDN scripts (html2canvas, Vibrant.js, gifuct-js, omggif) are required for the corresponding advanced image workflows; if unavailable, those features may fail gracefully rather than corrupt the collection.

Some hosts reject canvas/CORS access. For Mudae URLs only, you can run the optional Python 3 helper in a separate terminal:

```sh
python mudae_proxy.py
```

The proxy binds only to loopback, permits HTTPS Mudae character/upload URLs, validates redirects, limits response sizes, and does not log character URLs. It does not relay arbitrary destinations. Public third-party proxy fallbacks are removed. Some browsers may block HTTPS-to-localhost requests; use manual image selection or download an image and open it in Cropper instead. Gallery `$ci` requires the true image number; if the site fails to disclose it, enter it explicitly.

## Development and tests

```sh
node --test tests/*.test.cjs
node serve.cjs
```

No dependencies are required for the Node tests. `src/core.js` contains pure data validation/migration, command batching and AHK queue helpers. Feature modules contain the existing domain algorithms and UI. `src/enhancements.js` is the workspace controller wiring validation, history, imports, local storage, trusted image lookups, accessibility, and user feedback. `src/base.css` retains feature-specific rules; `src/workspace.css` provides the responsive visual system. The scripts use classic browser loading deliberately to preserve local-file compatibility.

See [AUDIT.md](AUDIT.md) for findings, limitations, and the manual release checklist.

## Deployment after review

All files can be served directly by GitHub Pages. No build output is required. Keep the HTML and `src/` paths together. Test the review branch locally and export real profile backups **before** merging. When maintainers have approved the changes, merge the review branch and let the existing Pages configuration publish the repository root as usual. The Python helper and Node development server are optional local tools, not deployed backend services.

Original toolkit and Noter concept credit are retained from the existing project.
