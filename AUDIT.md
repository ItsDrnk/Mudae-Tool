# Mudae Toolkit review audit

## Source and observation

- Repository: [ItsDrnk/Mudae-Tool](https://github.com/ItsDrnk/Mudae-Tool), main at `54202d7536ff250058abf7d383fe4ba7cd91a8c4`.
- Read the actual README, 5,427-line index and Python proxy through the connected GitHub plugin. Root has only those three files. The README's feature list was not treated as authoritative where code differed.
- Inspected the live [GitHub Pages app](https://itsdrnk.github.io/Mudae-Tool/) at desktop width: initial Sorter empty screen, Wishlist, Noter, and $oc solver. The live UI was consistent with the source. No real Discord commands were sent or user profile data changed in that inspection.

## Findings and changes

| Finding | Review build |
| --- | --- |
| Dense top bar, low contrast helper text, icon-only interactions and clipped character names | Reorganized backup actions, prominent contextual workspace titles, readable import guidance, contrast, wrapping names, responsive grid and visibly labeled buttons. |
| Sorter visual groups described by README but absent from actual tile menu | Added named color-coded groups with selection assignment, rename, recolor and removal. Existing sorter order remains independent of visual tags. |
| Replace called renderEverything() which erased the undo history; undo was sorter-only | Per-profile, 30-checkpoint history for saved dataset edits; storage failure visible, replace preview and confirmation. |
| Legacy and partial profile data were shallow-merged; invalid active IDs and corrupted JSON could break or overwrite data | Deep default filling, ID repair, shape validation, preserved unknown fields and raw backup/recovery. Import All now adds copies. |
| Wishlist generation incorrectly advanced the baseline before Discord execution; clear preview emptied the baseline | Generate/copy stays read-only; explicit confirmed sync or clear only. Retain exact original diff steps and force moves. |
| Invalid/repeated imports silently dropped data | Review counts, skipped-line examples, explicit confirmation, duplicate detection. Existing data is not removed without a replace action. |
| Drag-only reorder, right-click-only/reset controls and tiny note fields | Individual and block arrow buttons, selection buttons, wishlist move buttons, accessible crop controls and OC buttons. Explicit per-card color/inclusion and editable rank/note. |
| Gallery approximated manual image index, compacted extracted indexes, tried many public proxies | Only explicitly indexed images produce automatic selection indexes. Verified index cache, manual official URL/index fallback, direct and loopback-only lookups. |
| Image sampling generated `#ffffff` on failures and copied it as if valid | Clearly mark failed samples, exclude them from output until overridden. Timed fetch, job isolation, and status. |
| Command rendering interpolated imported note/name text into executable inline handlers | Construct text nodes and closures for generated note/color commands. Validate delimiter fields and restrict image/color interpolation. |
| Image/canvas/GIF failures and memory use | Guard oversized files/GIF work, fix previous-frame disposal and GIF delay units, pointer/touch crop and static export error handling. Snapshot avoids tainted canvas. |
| Proxy accepted arbitrary HTTP targets, unbounded bytes and permissive redirects | Loopback-only, restricted Mudae HTTPS paths/hosts, redirect checks, 30 MB limit, origin-specific CORS. |
| AHK scripts automatically pressed Enter in Discord | Retained downloadable AHK v2 format, but manual clipboard queue only. |

## Actual validation performed

- Node syntax checks on all JavaScript modules.
- Automated Node tests cover rich/flat parser behavior, wishlist parsing, chunking, baseline diff order and syntax, legacy migration, invalid input, image and color validation, AHK manual export, OC candidate logic, full script initialization, imports, history, profile isolation and recovery.
- Live deployed original inspected through browser. **A real rendered smoke test of this candidate was blocked**: the in-app browser timed out connecting to the local HTTP server, and the desktop Chrome window was minimized and unavailable through computer-use. The automated DOM-contract harness exercises actual JavaScript but does not render CSS or run Canvas/CDN code. Do not treat the candidate as fully browser-certified yet.
- Python proxy source was reviewed, but Python was not available as a working interpreter in this environment. Verify it locally before depending on it.

## Manual release checklist (use a test profile)

1. Export the current live site's profile and all-profile backup. Locally import both (including a pre-baseline backup). Verify counts, notes, colors, character order, selected images, sphere values and current wishlist baseline. Reload the local page. Verify malformed JSON rejects and data stays intact.
2. In Sorter paste an actual multi-page rich export; compare parsed metadata with Discord. Mix in malformed and duplicate rows. Verify preview, merge, canceled replace, confirmed replace, undo/redo and cross-profile isolation. Try a long character name at 320, 768, and 1280 px widths. Select multiple tiles with check buttons, drag, arrows and bulk arrows; create/assign/recolor/remove groups; undo.
3. Verify $sortmarry order and $ci numbers manually against Mudae; do not send overly long commands. Test gallery direct CORS failure, exact manual number, verified cache and clear cache. Try broken image URLs. Test PNG snapshot and small scrolling banner GIF.
4. Use Noter with group/filter/sort options, repeated filters (including max zero), revert, bulk selection, quick notes, rank, individual note/color, bulk edits, and stats. Compare generated $n/$ec batches with reference syntax. Use names with quotes, backticks and angle brackets; they must appear only as text. Tab through all controls and test the filter/edit modals.
5. Import a test wishlist, toggle stars/ownership/spheres, reorder via drag and arrows, add manual/search results, remove and undo. Verify exact pending diff and $wishi position/reference. Generate repeatedly without marking synced; pending changes should remain. Test explicit sync only after manual Discord verification. Clear preview must keep current baseline until explicitly marked empty.
6. Sample an accessible image in each Colors mode, fail an inaccessible image, override manually, and verify failed colors never appear in copy/AHK output. Run two sample jobs or switch profiles during one; stale results must not cross profiles.
7. Crop a local JPEG, PNG and a multi-frame GIF with offset patches/disposal. Confirm downloaded dimensions, playback duration and animation, keyboard/touch positioning, and invalid file/URL behavior. Compare colors, transparency and looping against the original image.
8. Check command search and copy, OC candidate narrowing and clear through Delete/right-click. Test all controls with keyboard, focus visibility, mobile touch and a screen reader. Confirm generated AHK contains clipboard assignment only, no Send or WinActivate.
9. Compare production data backup before and after a local migration. Use the same Pages origin only after approval. Verify storage quota failures show visible warnings and export remains available.

## Limitations and review decisions

- Live Discord command semantics were not independently tested by sending messages; syntax is based on the repository's existing reference and implementation. Large $sortmarry messages are warned about, not automatically divided.
- The old version may already have falsely advanced a wishlist baseline; the true Discord state cannot be recovered from that baseline alone. Re-import $wl before relying on diffs.
- GIF encoding, transparency, large-image handling, palette sampling, CDN loads and PNG snapshots require real-browser/manual verification. GIF animation fidelity is not guaranteed for unusual disposal/transparency cases and browser memory limits. Snapshot may omit images with CORS restrictions.
- Mudae's public site or browser CORS policy may block searches, galleries, palette extraction or URL crop even with the optional proxy. Manual add/image index and local file crop are deliberate fallbacks.
- Teal clue classification in the original $oc code is explicitly unconfirmed; solver recommendations are heuristic, not guaranteed.
- AHK behavior and restore-as-copy are intentional deviations from the original automatic-send and replace-all behavior. Visual groups are stored additively; older builds won't display them. The app remains browser-local, not a Discord client.
- No deployment, merge or main-branch update is part of this review.

## Studio visual iteration

A second review commit adds a distinct art-first dark workspace inspired by the supplied angular gallery and split-image character detail references. It preserves the audited feature modules, uses the existing local profile as the single source of truth, and does not add a new image service or expose Discord data. Filters are view-only; explicit reorder controls remain available. Details are drafts until saved. A per-profile gallery/list preference is additive; no new migration or storage key is required.

Automated results: 20 tests pass, including Studio search/filter/selection, per-profile view preferences and the edit/discard/save/undo detail workflow. These are Node and minimal-DOM tests, not actual layout/accessibility certification. A direct isolated Chrome headless preview exited before producing a screenshot, and the in-app browser could not reach the local development server. The responsive CSS, live images, keyboard focus, animation, and full feature interactions still need manual browser review. See the Studio checklist in README.
