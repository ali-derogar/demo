# Regression checks

Run `npm test` for navigation, scroll presentation, audio, geometry, bounded image loading and adaptive quality. Run `npm run build` for TypeScript, the production bundle and all registered static demo checks.

The gallery uses one native scroll coordinate. Every project opens over 0.3 stable viewport heights, holds for 0.2, returns over 0.3 and travels to its neighbor over 0.4. Reversing scroll retraces the same mesh transform; elapsed time cannot advance a presentation. Horizontal wheel and axis-locked drag gestures update the same coordinate without release snapping. Reduced motion retains the same navigation coordinates with immediate presentation changes.

Scrolling never adds history entries or steals focus. Click/Enter adds a project route and moves to its open point; Back/close restores the originating filter, position and focus. Direct project routes close to their corresponding collapsed cards. Info panels alone own the shared scroll lock. Tests cover partially open projects under panels, deep links, reload, Back/Forward, bfcache, single-project filters, toolbar changes and orientation.

The original GPU panes, gallery posters and project posters share projected bounds and a 3:2 image ratio. A poster retires immediately after its texture has been drawn, including during gallery entry, rather than overlapping the GPU card through a CSS fade. Materials are prepared before first scroll; browser toolbar changes do not reallocate the drawing buffer. Context recovery preserves the current project and progress. Geometry tests cover all registered projects at 390×844, 768×1024 and 1440×900, visibility, picking, depth order, screen framing, stopping and smooth reversal.

Portrait phones keep a persistent native project caption, direct demo link, previous/next controls and segmented scroll progress. The resting and expanded image share a bottom edge; `projectPresentation.ts` reserves the caption/navigation space defined in `orbit.css`, including the short viewport variants. Tests check the actual pane bounds throughout every transition, all registered direct navigation targets, single-project filters, the final progress segment, route-aware return and subpixel scroll rounding. The gallery excludes browser scroll anchoring so changes to the filtered track cannot compete with its explicit scroll coordinate. Browser checks should use viewport touch coordinates for pinned controls, since automation that first scrolls a sticky child into view can change the navigation's source position.

The authored covers use the real demos' copy, typography, palettes and credited imagery. Rebuild with `npm run generate:previews` (SVG rasterization uses a locally installed Vazirmatn or Arabic-capable fallback font). `public/images/previews/ATTRIBUTION.json` records their derivative sources; image synchronization preserves those records. Covers are designed compositions, not browser screenshots.

These tests use JSDOM, real React handlers/Three geometry, and a renderer stub. They do not measure browser paint, black frames, actual GPU performance or mobile FPS. Chrome Android and Safari iPhone checks, including refresh/first scroll, browser chrome, rotation, fast direction changes and all registered projects, remain required for device-level visual verification.

High-density mobile rendering uses up to 2× pixel density and retains 1.5× after a sustained performance downshift, bounded by the device's own density. Resolution tests cover the real Stage path, unchanged CSS card bounds, shader pixel coordinates, lower-density displays and the desktop quality levels. Browser image-quality checks must emulate device scale factors 2 and 3; a 1× mobile viewport alone cannot reveal this regression. The 1200×800 local preview images remain shared by the GPU and native fallbacks.

`npm run check:site` has five pre-existing GitHub-reference errors in ContactSection, SiteHeader, icons, profile and ContactView. The checker and existing contact information are preserved.

The first HTML paint includes the branded orbital loader, before the application bundle arrives. React reuses the same artwork. Loader tests cover actual scene readiness, the initial animation, font readiness/fallback, reduced motion, long-load entry, StrictMode, unmount cleanup and scroll ownership. Scene recovery must not replay the initial loader. No percentage or elapsed timer stands in for scene readiness.

On touch viewports the introduction occupies one stable viewport and scrolls naturally from the first swipe; desktop retains its pinned introduction. The loader releases its scroll lock and stops intercepting touches when its ready exit fade begins. The artwork can finish fading without consuming the first gesture. Browser checks must use actual touch input immediately after the loader, assert visible movement of the introduction as well as `scrollY`, and cover the transition into the gallery at high pixel density.


Roban coverage uses its actual static markup and store handlers to exercise Persian search, combined
filters/favorites, stock limits, corrupt or denied storage, cart editing, order validation/review/editing,
confirmation, and dialog focus return. Three tests verify finite geometry, mobile/desktop framing,
ray picking, lifecycle suspension, resize, context recovery, unavailable WebGL and cleanup. GPU drawing
is stubbed for lifecycle tests; they do not establish visual quality or real-device performance.

The Roban implementation session had no browser available through the browser tool. HTTP checks,
image inspection, automated tests, TypeScript and production checks were completed; actual browser
paint, touch, keyboard trapping and device-level visual/FPS verification remain to be performed.

Pizza is registered as project three, between Roban and Nabz. Its tests cover exact size/base/extras
pricing, quantity limits, forged and duplicate options, SVG and summary synchronization, Persian and
Arabic phone validation, review/edit/confirmation, focus return and the absence of persistence or
network requests. The authored preview reuses the demo SVG and pricing model. JSDOM does not establish
browser paint, native dialog trapping or mobile touch quality.

Aura is registered as project six. Its tests cover Tehran midnight and Persian dates, unavailable and
forged slots, selection changes, booking validation/review/edit/confirmation, focus return and the
mobile menu. Sculpture checks project every real vertex through desktop and phone cameras at the
rotation limits. Renderer-stub checks cover offscreen/background/dialog suspension, reduced-motion
on-demand drawing, context recovery, unavailable WebGL and cleanup. These tests do not establish
browser paint, native dialog trapping, mobile FPS or actual touch quality. The browser tool had no
available browser in that implementation session, so real-browser visual/device verification remains.
