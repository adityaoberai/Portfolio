# Portfolio maintenance log

## Working agreement

- Make changes on a topic branch and open a pull request into `main`.
- Update this log with implementation changes, verification results, and outstanding work.
- Keep the room's architecture and physical-device checks in [docs/room.md](docs/room.md), analytics conventions in [docs/analytics.md](docs/analytics.md), and dependency follow-up in [docs/maintenance.md](docs/maintenance.md).

## Current state

- The portfolio on `main` uses SvelteKit 3, Svelte 5, Vite 8, TypeScript 6, Three.js, and adapter-node 6, hosted on Appwrite Sites. `/` chooses My room or On paper from the server-side mode cookie. First-time visitors get the welcome over the loading room: Enter, links that walk to six stations (`page.welcome.places`), and a quiet On paper link. Entering stays on `/` and saves the room preference; `/world` and `/index` also set it. Short links are listed in `src/lib/data/shortlinks.ts` and redirect at runtime with a 301 or 302. Other content pages remain available directly.
- Content lives under `src/lib/data/`. Room state, history, and dialogs belong to `WorldView.svelte`; the room menu and music controls have their own components. The scene loads only when the room is mounted.
- Appwrite Analytics replaces Google Analytics and runs only on the two production hostnames, respecting Do Not Track.
- Node 24 is the development and CI default. The minimum supported version is 22.18.

## 1 January 2027 – Restore room content and refresh the share image

- Recovered the 15-book shelf, the third Switch case (Pokémon Legends: Arceus), the Collectr link beneath the cards, and the private note attached to the door and the Contact page. The table-rotation commit on 28 December had inadvertently removed these changes; the rotated table and the current welcome, camera and Last Light remain intact.
- Restored the original private-note endpoint and its privacy and browser tests. Confirmed that the existing Appwrite Notes table is enabled with create-only public permission. No note contents were accessed or submitted to production.
- Regenerated the daytime room still and 1200 × 630 share image using the complete room, without seasonal decor; updated the OG image cache version.

## 1 January 2027 – Last Light ending

- Kept the final Toronto photograph, then added a dedicated thank-you screen with the final score, a primary Back to room button and a secondary Play again action. Returning to the room restores keyboard focus and normal movement.
- Added a browser regression that plays all six walks using deterministic input and checks the score, finish screen, small-screen layout and return to the room.

## 1 January 2027 – Camera-only wall notes

- Centered both handwritten Easter eggs on their cutaway walls, including a new note on the right wall. Both are visible only through the in-room camera and its photographs. Moved the two prints above the photography cabinet together away from the corner, keeping the print, frame and picking geometry aligned.

## 18 December 2026 – Switch cases and desk lighting

- Replaced the standalone PC edition of Assassin’s Creed II with Assassin’s Creed: The Ezio Collection for Switch. Both Switch covers face out on the right. Verified the full cover and reverse in a 390 px mobile viewport.
- Raised the desk lamp and spread the warm light over both notebook pages. Compared the desk in daylight and at night in Chromium. Verified the production build, Svelte checks and 44 unit tests.

## 17 December 2026 – A visit to the room

- Connected the window to current Bengaluru precipitation via a shared Open-Meteo lookup. Verified a live response in the production build. Tested simulated rain changes, offline recovery, manual override and opt-in sound.
- Matched the JPEG to the bright frame in the finder, leaving the dim margins outside the shot. Compared the pixels on emulated phones in both orientations. Aligned the door and frame to a shared opening.
- Replaced the 13 illustrated game fronts with local PC and Switch box scans. Recorded the source of each edition in [game-covers.md](docs/game-covers.md).
- Hid the name during mobile follow and the return zoom. The header keeps its height so the room and controls stay in place. Added checks for automatic and manual follow, Overview and reduced motion.
- Made the welcome share the screen with the room. Added portrait follow and overview controls and touch actions that change with the nearby object. On paper retains its own route and loading path.
- Added an in-room X-T30 II viewfinder with the 18–55 mm zoom and fixed 35 mm lens. Visitors can save a JPEG or pin one photo to the 3D corkboard for this tab.
- Made Shoot open the full-screen camera in one tap. Added a Gallery shortcut and 360-degree panning with a camera-only ceiling and two walls. Rebuilt the shelf joints to remove overlapping faces and moved the backing clear of the skirting.
- Added three mobile reader heights with header swipes and accessible resize buttons. Verified the sofa, shelf and reading position with touch emulation. Added geometry checks for the shelf and interior.
- Connected the laptop screen to the project list, added page turns for essays, close inspection for cards and game cases, and four luggage tags with existing photos and talks. Case notes describe the games without attributing memories to Aditya.
- Added simulated rain, independently controlled rain audio, shifting curtains, occasional glances and a laptop cursor. Reduced motion and low power suppress these visual effects.
- Verified a production build in Chromium with touch emulation, including short-screen framing, keyboard controls, pin persistence and removals, desk switching, and opt-in audio controls. Physical phone performance and audio quality remain unverified.

## 17 December 2026 – Games on the bottom shelf

- Kept the six books on the third row. Replaced the decorative boxes below them with 12 PC cases and one Nintendo Switch case. Vice City and Breath of the Wild face outwards. The spines use the room’s existing surface texture.
- Added original vector covers and titles to Collectibles. Selecting the game or book row goes straight to that section. The sticky header also provides shortcuts for touch and keyboard use.
- Moved the character to one side when visiting the shelf and adjusted phone framing to keep the bottom row visible. Refreshed the room still and link preview.
- Checked the games and books in Chromium at 320 × 568, 390 × 844 and 1440 × 1000. Unit tests check local artwork, platform labels and row order. Physical phone performance remains unverified.

## 15 December 2026 – Mirror spacing and desk lighting

- Moved the shelf closer to the window and shifted the window and desk prints slightly left. Centred the mirror between the shelf and photography cabinet and lined up the print above it.
- Turned the mirror towards the room camera. The floor ring and walk target now sit directly in front of the glass. The mobile About view fits the character and reflection above the reader.
- Moved the lamp beside the notebook. The shade and warm spotlight aim at the pages. Refreshed the loading image and share preview.
- Checked the reflection, floor marker and desk lighting in Chromium at 384 × 686 and 1440 × 1000. Added tests for mirror spacing and reflection at both camera angles. The production build and nine targeted browser tests passed. Physical phone checks remain open.

## 14 December 2026 – Room lighting, surfaces, character and mobile navigation

- Added wood grain, woven textiles, rounded upholstery, curtains and new furniture details. Shifted the main rug left and towards the window so the floor shows between it and the bed on both desktop and mobile.
- Swapped the mirror and cabinet. The far right corner now holds the X-T30 II with its XF zoom mounted and the upright Viltrox prime. Both lenses are listed in the camera reader and on the photography page.
- Hung six photographs on both walls. The two Toronto prints sit above the camera, Hawa Mahal above the door and the three Bengaluru photographs above the desk and mirror. Selecting a print opens its photo directly. Back returns to the same spot in the room.
- Clear the photo selection with the history entry. A late close event can no longer empty a photo reopened with Forward.
- Separated overlapping surfaces on the hairline, camera plates and cabinet top. The camera now interpolates the pan in screen space and uses the final reader position throughout the zoom.
- Changed the joystick test to move back to clear floor before checking keyboard movement. A long drag on GitHub Actions had already reached the right wall. The mobile desk test now waits for the desk to return to its original screen position after closing Photography.
- Separated the mobile music test for cancelling a pending camera visit from the playback and layout test. Their combined run on GitHub Actions timed out during the last layout measurement.
- Timed the short walk to the bed with the browser clock so a slow runner cannot hold the key past the bed. Room tests retain DOM traces and a failure screenshot without capturing every frame during playback.
- The early-entry test now waits for the welcome to become a modal while the scene script stays blocked. The desktop playback walkthrough repeatedly reached the 30-second test deadline during its final station visit on GitHub. A smaller viewport did not resolve it. Only this full walkthrough gets 60 seconds, with the original viewport and individual assertion timeouts.
- Added soft shadows, projected daylight, and local lighting for the desk, display shelf and window. The room reuses its static shadow map after the first frame and skips it in Low power.
- Gave the character a clean-shaven face and a small smile. Updated the loading and social images.
- Mobile visitors now tap a station or press Enter nearby to open its reader directly. The bed opens the poem the same way. Removed the intermediate cards and their saved state, framed each object above its reader and kept the live clock in Now.
- Framed the seated character above the Community & speaking reader on mobile. The touch test checks the view after Enter and after resizing between portrait and landscape.
- Matched the character's stride and arm swing to distance travelled. Slower frames can take two collision steps, each capped at 50 ms. Tests cover walking at 10, 15, 30 and 60 fps and the steady-state triangle budget.
- Verification passed for the production build, type checks, lint, sitemap and 38 unit tests. Chromium coverage includes direct touch and Enter interactions, scroll restoration at 320, 390 and 430px, screen rotation, keyboard focus, accessibility and analytics.
- Counted actual static mesh shadow draws during movement. The browser test passed with one draw and caught 29 draws when caching was disabled in a separate build.
- Physical phone performance and heat remain unverified. See [the phone checklist](docs/room.md#real-phone-test-not-yet-passed).

## 5 December 2026 – SvelteKit 3

- Upgraded to SvelteKit 3.5.0 to clear the four SvelteKit 2 audit exceptions and the `cookie` override. Peers, checked with `npm view`: Svelte 5.60.2, Vite 8.4.1, `@sveltejs/vite-plugin-svelte` 7.3.3, TypeScript 6.0.3, and svelte-check 4.7.9. adapter-node 6.0.6 is still pinned exactly. TypeScript stays on 6.0: SvelteKit accepts 7.1, but svelte-check and typescript-eslint don't support it yet. With a fresh npm cache, `npm run audit` reports no advisories, so `scripts/audit.mjs` has no exceptions. [maintenance.md](docs/maintenance.md#framework-migration) has the details.
- Followed the official SvelteKit 3 migration guide and ran `sv migrate sveltekit-3` for the mechanical changes. The configuration moved from `svelte.config.js` into `sveltekit()` in `vite.config.js`. `$lib` imports became `#lib/….ts` through `package.json` `imports`, and `$app/environment` became `$app/env`. `ClientInit` now comes from `@sveltejs/kit/hooks`, and the short-link matcher moved from `src/params/shortlink.ts` to `src/params.ts`. `data-sveltekit-preload-data="off"` became `"false"`, `text()` became `new Response()`, and `goto`'s `replaceState` option became `replace`. `tsconfig.json` extends `$app/tsconfig` and keeps SvelteKit 2's type-check scope, so the `.mjs` unit tests are still not type-checked. The tool also reprinted Svelte markup, which changed whitespace inside buttons, so that part was reverted and only its import rewrite kept.
- Fixes the migration forced:
  - Short links: SvelteKit 3 throws on a redirect to another origin unless it is allowed, so the route passes `{ external: true }` for the profile, meeting, newsletter, and sponsor links in the fixed table.
  - The build imports `src/params.ts` with Node instead of Vite, so `shortlinks.ts` imports `./site.ts` and `./links.ts` with extensions. Without them the build failed. The Appwrite Sites build needs Node 22.18 or later, which is the repository's existing minimum.
  - Shallow routing: `pushState`/`replaceState` are deprecated in favour of `goto(url, { shallow: true })`, which runs `beforeNavigate`, `onNavigate`, and `afterNavigate`. The layout, the home page, and the room ignore shallow `goto` navigations, as they did before. Otherwise opening a panel on `/` would forward the welcome page to `/world`, and a photo on On paper would pull focus to the section heading.
  - SvelteKit 3 applies shallow history entries asynchronously, through the deprecated functions as well as `goto`. The room's panel effect read the previous `page.state` and cancelled the visit it had just started, and a second `selectStation` call pushed a duplicate entry. Close, Escape, and E then left panels open: 8 browser tests failed. `WorldView.svelte` now remembers the newest requested entry until SvelteKit applies it, and the effect waits for it.
- Behaviour unchanged, compared with a SvelteKit 2 build of the previous commit on the same port: short-link status codes and locations, 404s, mode cookie attributes (`Max-Age=31536000; Path=/; HttpOnly; SameSite=Lax`, plus `Secure` when `ORIGIN` is HTTPS), `Vary` and `Cache-Control` on `/`, `POST /mode` (204, 400 on a bad body, 403 for a cross-origin form post), and the text exports. One expected difference: adapter-node 6 answers non-GET requests for static files with 405.
- Validation: clean `npm ci`, lint, type checking (0 errors, 0 warnings), 34 unit tests, the build (17 prerendered pages and the two text exports, no short link prerendered), and sitemap freshness pass, and the audit passes with a fresh cache. All 79 browser tests pass on the final build. The 8 that failed before the panel fix pass, and an earlier full run passed 78 of 79. Its one failure was the bed test's floor click, which landed at x 1.249 instead of 1.250. That flake predates the upgrade: a SvelteKit 2 build of the previous commit failed it in 3 of 8 repeats, against 2 of 8 for the new build. Port 4173 was held by another local server, so the runs used a scratch config on 4175, with a temporary port-adjusted copy of the analytics spec.
- Merged the PR #26 tip (48201dd: welcome places, the On paper link, and the room menu sections) and carried the migration into the rewritten welcome: `#lib/….ts` imports and `data-sveltekit-preload-data="false"`. SvelteKit 3 keeps `data-sveltekit-replacestate` unchanged. A welcome place goes through the room's handling of delayed panel state: it walks to its station and opens it on `/#station`, Close returns to `/`, and a place picked before the room loads waits and then opens. Enter stays on `/`. Corrected README and room.md, which still described the welcome with a role line and without an On paper link.
- Validation after the merge: lint, type checking (0 errors, 0 warnings), 35 unit tests, the build (no short link prerendered), sitemap freshness, and the fresh-cache audit pass, and all 81 browser tests pass. Temporary checks of the welcome places at full motion, an early place pick, and Enter passed 15 of 15 runs.
- Not verified: the Appwrite Sites preview deployment (build runtime, the mode cookie over HTTPS, redirects, WebGL fallback) and the physical-device checks in [room.md](docs/room.md#real-phone-test-not-yet-passed). Both are listed under Outstanding work.

## 5 December 2026 – On paper link in the welcome, and room settings layout

- The Appwrite review on PR #26 asked for an index link in the welcome again: the modal covers the header's On paper link, and without JavaScript the shade blocks it. Aditya chose a quiet text link, "Or read it on paper" (`page.welcome.paper`), below the places. It replaces the history entry, as the old link did. The area links stay the main choice.
- Room settings wrapped "Less motion" onto its own line once the settings became a padded box. Low power and Less motion now share a row, with Reset view below, so the controls have room to spare.
- Validation: lint, type checking, 35 unit tests, the build, and 57 mode, discovery, accessibility, room, and UX browser tests pass. The no-JavaScript check uses the welcome's link to `/index` again, and a new check confirms the link saves the index preference.

## 5 December 2026 – Room menu sections

- Following Aditya's review, "Little things in the room" and "Room settings" no longer continue the station list's dividers. The list now ends with a bottom rule, and each section is its own rounded, lightly tinted box, 20px below the list and 8px apart (`RoomMenu.svelte`).
- Validation: lint, the build, and 41 accessibility, room, and UX browser tests pass. Checked desktop and phone menus with both sections closed and open.

## 5 December 2026 – Welcome links into the room

- Following Aditya's review, the welcome swaps "See it on paper" for links to six places in the room: Work & build, Writing, Community & speaking, Photography, About, and Elsewhere & contact. Each links to `/world#station`. A plain click enters the room and walks to that station, which opens on arrival. An early click waits in the welcome like Enter does. The list is `page.welcome.places` in `world.ts`, labelled with each station's area; a unit test keeps it to visible stations.
- Rewrote the copy. The title is now "Hi, I'm Aditya. Welcome to my world :)" (`page.title`, used only by the welcome), set smaller than the page title scale, at 28–40px. The role line and bio sentence are gone; the role stays in the homepage's `<title>` and description. The controls line became one paragraph: "Everything I do lives somewhere in this room." plus the keyboard or touch instructions. On paper stays in the room's header, which remains in the initial HTML behind the welcome.
- Validation: lint, type checking, 35 unit tests, and the build pass, plus the 31 mode, discovery, accessibility, and UX browser tests, including a new check that a place link walks to the camera and opens it. The no-JavaScript check now reaches the index through the room's fallback link. Desktop and 390 × 844 screenshots checked. PR CI passed on the previous push (run 47437034260), the first full browser run in CI since 31 October.

## 5 December 2026 – Dependency audit back to passing

- PR CI had failed at `npm run audit` since 31 October, which stopped each run before the build and browser tests. Updates within the current version ranges fix the minimatch, cross-spawn (one critical, two high), ws, and most SvelteKit findings: SvelteKit 2.70.4, adapter-node 5.5.8 (pinned exactly, as before), typescript-eslint 8.74.0, cross-spawn 7.1.2, and ws 8.23.1.
- Removed the `deepmerge` exception: GitHub withdrew that advisory on 16 November. Added exceptions for two SvelteKit 2 advisories with no 2.x fix (one high, one moderate). Both affect only remote functions, which the site does not use. [maintenance.md](docs/maintenance.md) records the exposure notes; SvelteKit 3 after 3.1.0 clears all four SvelteKit exceptions.
- Validation: `npm run audit` passes with a fresh npm cache, and type checking, lint, 34 unit tests, the build, and all 79 browser tests pass on the updated tree.

## 5 December 2026 – Welcome over the loading room, and short links

- The welcome now opens over the room, which starts loading behind it, and replaces the separate loading card for first-time visitors. Entering closes it and keeps the loaded room on `/`; `POST /mode` saves the room preference instead of navigating to `/world`. Entering before the room is ready keeps the welcome up as "Opening the room…" until the room opens or fails. A saved room view and direct `/world` visits have no welcome, so they keep the loading card. Visitors who choose On paper from the welcome now download the room's scene code too.
- The welcome says the world is a room you can walk around, with one controls line: WASD, arrows, and E on desktop; tap, the stick, and tap-to-open where the room shows its joystick (`max-width: 820px` or a coarse pointer). A CSS media query picks the line, so it is right before hydration. The copy is `page.welcome` in `world.ts`.
- Short links live in `src/lib/data/shortlinks.ts`, served by one `[...path=shortlink]` route. Added `/cv`, `/email`, `/mail`, `/linkedin`, `/github`, `/x`, `/twitter`, `/instagram`, `/newsletter`, `/sponsor`, `/blog`, `/talks`, and `/photos`. `/resume`, `/resume/docx`, `/pic`, and `/meet` moved into the table with unchanged status codes. Matching ignores case and a trailing slash; other paths still 404. A unit test rejects short links that shadow a page or file or point to a missing local destination.
- Validation: type checking, lint, 34 unit tests, the production build (no short link prerendered), and all 79 browser tests across the eight specs pass. New browser checks cover the room loading behind the welcome, an early entry with a held scene script, the touch controls line, and the new redirects and 404s. Port 4173 was held by another local server, so the run used a scratch config on 4174, with a temporary port-adjusted copy of the analytics spec. Desktop and 390 × 844 touch screenshots checked.

## 19 November 2026 – Pikachu V

- Replaced the featured Pikachu with Pikachu V TG16/TG30 from Lost Origin Trainer Gallery using Aditya's supplied artwork. Regenerated the card image, shelf texture, and room still.
- Verified the card and its metadata on `/collection` with JavaScript disabled and in the room's shelf panel. The room loaded the updated shelf texture. All 33 unit tests and six focused browser tests passed.

## 18 November 2026 – Portfolio discovery

- Review follow-up: preserve the saved view when opening legacy station links, use native modal semantics after hydration, and check HTTP responses before running accessibility audits.
- Bring the discovery branch up to date with the November essay and resume edits. Serve the introduction in a welcome dialog before the room loads. Save the visitor's choice to enter the room or open the index.
- Add project pages for Relief ATL, Offline Journal, and CodeCapture, plus talk pages for RenderATL, MCP Dev Summit Bengaluru, and All Things Open. Include project contributions and outcomes, talk takeaways and co-speakers, and links to primary sources.
- Connect the profile, project, talk, and writing metadata to one Person ID. Use the recorded Appwrite career dates and the award organiser's CMX title across the relevant pages.
- Prerender the portfolio directory and full text export from the shared content. Include the six detail URLs in the 18-page sitemap and verify that their listing pages link to them.
- Verify the production HTML and text responses, including every sitemap entry and the local destinations in both exports. The build, lint, type check, and 33 unit tests pass. Browser coverage includes the welcome with and without JavaScript, the saved view, shared links, discovery, and the room layout.
- The dependency audit also fails on `main` with the same lockfile and audit rules. The audit findings require a dependency maintenance change.

## 14 November 2026 – Latest personal essay

- Added “The Unsubtly Intrusive Art Of Street Photography” as the newest essay and refreshed the Now page's update date.
- Lint, type checking, all 33 unit tests, the production build, and sitemap freshness pass. Verified the listing on Writing, Now, and On paper, plus the notebook's resolved essay order. The dependency audit reports the same three advisories on this branch and `main`.

## 31 October 2026 — Search and answer discovery

- Follow Google's SEO Starter Guide for descriptive titles, concise summaries, canonical URLs, crawlable links, and useful source material. Add the Appwrite role to the homepage title and description, and make the work, speaking, and writing titles more descriptive. Keep the room's introduction in the mirror, which shares its text with `/about`.
- Link introductory pages through one stable Person identity and WebSite graph. Use ProfilePage on `/about`, referencing the same Person, and include the verified Appwrite author, Microsoft MVP, and Sessionize profiles.
- Canonicalize `/world` to `/` without redirecting the mode-setting route. Exclude the alias from the generated sitemap; independently verify its listed canonical target in the browser check. The sitemap now contains 12 canonical pages.
- Prerender `/llms.txt` from the existing profile, section, and selected-writing records. Advertise it through `rel="describedby"`; check its plain-text response, Unicode content, and local destinations.
- Curate four existing Appwrite articles with verified author, date, and URL. Share their records and analytics IDs across `/writing`, the notebook reader, and `/llms.txt`.
- Document old-domain page, file, and short-link mappings in [redirects.md](docs/redirects.md). Domain forwarding remains an external setup task for Aditya.
- Validation: clean installation, type checking (0 errors/0 warnings), lint, all 33 unit tests, the production build, sitemap freshness, and all 12 focused discovery/sitemap/mode/page browser checks pass. The expanded article-click analytics check and existing native contact-window check both pass in isolation. The full 70-test browser run encountered a timeout in that native contact-window check before its successful rerun. Desktop and phone writing views are visually checked.
- The unchanged dependency tree reports a newly published moderate minimatch advisory. Record it in [maintenance.md](docs/maintenance.md#31-october-audit-follow-up); no audit exception or dependency override is added.

## 29 October 2026 — Strict dependency audit

- CI runs `npm run audit` instead of `npm audit --audit-level=moderate`. `scripts/audit.mjs` fails on an advisory of any severity, including low and informational ones, unless it is a documented exception in [docs/maintenance.md](docs/maintenance.md). An exception holds only at the severity it was triaged at, and an exception that is no longer reported also fails CI, so the list cannot go stale.
- CI runs the audit with an empty npm cache under the runner's temporary directory, following review. npm 11 reuses an advisory's cached severity while its affected range is unchanged, so the cache `setup-node` restores could hide a re-score. Confirmed by editing a cached `deepmerge` entry to moderate: a warm cache reported moderate, and a fresh cache reported the registry's low.
- Fixed the `cookie` advisory (GHSA-pxg6-pf52-xh8x) without waiting for SvelteKit 3: a `cookie@<0.7.0` override installs 0.7.2 under SvelteKit 2. The mode cookie passes its stricter validation, and the override stops matching once SvelteKit 3 brings `cookie` 2.
- Three exceptions remain: two SvelteKit 2 advisories, fixed only in SvelteKit 3, and `deepmerge` 4.3.1, which has no patched release and is still required by the latest Svelte Vite plugin (7.3.1). Rechecked each exposure note against the code; `deepmerge` is absent from the build output.
- Reviewed the maintenance doc: recorded the audit policy, the override, and SvelteKit 3.1.0's peer requirements, and noted that `npm audit fix --force` would not resolve `deepmerge`.
- Validation on Node 24: lint, type checking (0 errors/0 warnings), all 34 unit tests, `npm run audit`, the production build, and all 66 browser tests pass, including the mode-cookie tests against the 0.7.2 server bundle. The audit check also fails, as intended, on edited reports with a new advisory (including an informational one), a re-scored exception, a stale exception, an npm error, and empty output. Locally, `npm ci` could not replace a native module held open by another process, so the tree was restored with `npm install` and checked against the lockfile; CI runs the clean install.
- After merging the consistent-room change from `main`, the mobile object-card test in `ux.spec.ts` failed intermittently on a loaded local machine at all three phone widths: it measured the card during its 220ms, 20px reveal animation (831–837px against the settled 824px). It and the two other tests that measure a freshly opened mobile sheet (the shelf/mirror previews and the bed's poem card) now wait for the sheet's animations to finish, as the accessibility audit already does. The object-card test went from 6 failures in 9 runs to 15 passes in 15, and the other two passed 12 of 12 repeats.
- Validation after the merge and fix: lint, type checking, 33 unit tests, `npm run audit`, the build, and all 67 browser tests pass.

## 30 October 2026 — Sitemap freshness in CI

- Confirm the live sitemap lists all 13 current public pages and robots.txt advertises it. Replace its manually maintained route list with generated `static/sitemap.xml`; `npm run sitemap:update` discovers current page routes and runs before every build. Preserve the public `/sitemap.xml` URL.
- Check the committed sitemap before CI builds with `npm run sitemap:check`. Replace the fixed-list browser assertion with independent route discovery so a missing new route, stale URL, duplicate, or wrong hostname fails CI.
- Validate XML, canonical page responses, redirects, noindex directives, and the explicit noindex fallback exclusion. Parameterized routes fail with a request for concrete URL coverage.
- Add `npm run test:sitemap` and a named CI step. Exclude its tag from the remaining browser step so the check runs once per CI build. Document how public route changes update the sitemap.
- Validation: the live sitemap and robots.txt return HTTP 200 and list all 13 public pages. Adding and removing a route correctly fails freshness checks until regeneration; route groups produce clean URLs and repeated updates are unchanged. Lint, type checking (0 errors/0 warnings), 33 unit tests, the production build with its automatic update hook, and the focused sitemap browser check pass.

## 29 October 2026 — Consistent room across screen sizes

- Use the desktop room geometry and furniture positions on every screen. Remove the portrait-only 40% floor-depth increase, along with duplicate geometry, inverse model scaling, hitbox remapping, and movement compensation. Keep a portrait-specific camera angle without changing the layout.
- Keep responsive camera fitting around the header, touch controls, music player, and reading sheets. Retarget an active focus animation when the available space changes.
- Fit the narrower shared room more closely on phones so removing the depth stretch does not leave unnecessary space at its sides.
- Add browser coverage comparing room corners, wall height, and furniture landmarks against the same floor plan at each camera angle across desktop, phone portrait, landscape, and rotation back. Resizing must preserve the character's saved position.
- Validation: lint, type checking (0 errors/0 warnings), 33 unit tests, and a clean production build pass. The new browser regression reproduces the original 40% depth stretch and passes after removing it. Visually checked the room and bed views at desktop, 390 × 844, 320 × 740, and 844 × 390 with no page overflow. Full browser validation also runs in PR CI.

## 29 October 2026 — SoundCloud playlist and explicit player visibility

- Replaced Spotify with SoundCloud's hosted player for Aditya's supplied public playlist, `https://soundcloud.com/user-298651421/sets/adis-world`. SoundCloud's oEmbed endpoint confirms the playlist title as "adi's world". No audio files or custom audio player were added.
- Keep the player expanded whenever music is switched on, including on phones. Remove automatic collapse after playback begins and preserve the visitor's visibility choice across room readers and playback changes.
- Replace chevrons with a minus icon and a visible Hide label. Show player uses a player-window icon, and the compact mobile control names the same action. Hiding keeps the existing iframe and playback session mounted.
- Reduce the widget from up to 300px to 166px on phones and touch screens so the open player leaves more of the room visible.
- Preserve lazy loading, retry/fallback behavior, playback-driven record animation, and existing analytics event names. Allow ten seconds for the API and thirty seconds for the playlist, with a loading message. Track-level errors keep SoundCloud's native controls available. Use its documented widget events and encrypted-media permission.
- Replace provider-specific test doubles with a shared SoundCloud fixture and cover the supplied playlist, loading failure recovery, manual hide/show, stopping/restarting, focus, mobile geometry, and analytics deduplication.
- Validation: lint, type checking (0 errors/0 warnings), all 34 unit tests, the production build, and all 66 browser tests pass. Visually checked the expanded and hidden mobile controls at 390px; responsive browser coverage includes portrait and landscape with no horizontal overflow. SoundCloud's real Widget API resolves the 39-track playlist. In a separate signed-out Chrome session, its public embedded player kept the first track playing beyond thirty seconds (the visible progress indicator passed 21% of the 4:20 track). Browser regression tests stub SoundCloud playback; live provider availability is checked separately.
- Compact-height follow-up: lint, type checking, production build, and the two existing desktop/mobile music browser tests pass. Measured a 166px iframe and 228px popup at 320 × 844, 390 × 844, and 844 × 390; the popup stays within the viewport.

## 28 October 2026 — Repository cleanup

- Added Spotify API and player readiness timeouts, retry controls, and cleanup for failed or late loading attempts.
- Aligned asset/performance script defaults with the production server's port 3000; documented `BASE` for other ports.
- Removed seven unused artifact exports. Shared links and saved journeys now follow station visibility in `world.ts`, including stations that are re-enabled later.
- Extracted `RoomMenu.svelte` and `MusicDock.svelte`, preserving the room's focus handling, analytics, and responsive controls.
- Added GitHub Actions for formatting/lint, type checking, unit tests, dependency auditing, production build, and browser tests. Action versions are pinned to commit SHAs; browser failure artifacts are retained for seven days.
- Archived the V3 implementation history and replaced obsolete launch instructions with the current maintenance state.
- Validation: clean `npm ci`, lint, type checking (0 errors/0 warnings), all 34 unit tests, the production build, and all 65 browser tests pass. Browser coverage includes Spotify API/player timeouts and retry, mobile controls, accessibility, analytics, mode persistence, and WebGL fallback. Visually checked the desktop room menu and mobile music fallback at 390px, with no horizontal overflow. The audit threshold passes with seven low-severity affected packages and no moderate/high/critical findings.

## 28 October 2026 — Native contact-window CI coverage

- The failed CI trace shows middle-click and Ctrl-click reaching `/contact`, but the Shift-click window never committing its navigation after the local server returned HTTP 200. CI used Playwright's default headless shell while the earlier local validation used full Chromium.
- Select the `chromium` channel explicitly so CI and local tests use full Chromium's headless mode, including native new-window behavior. Keep every native activation and analytics assertion; additionally require the contact heading to render and the source room to stay unchanged with no panel open.
- The first full-Chromium CI run passed the native-window regression and exposed a second test isolation bug: its late bubbling `preventDefault` ran after SvelteKit had handled the resume link, opening the PDF viewer. Cancel in capture phase without stopping propagation, preserving all analytics assertions.
- Validation: clean dependency installation, lint, type checking, 34 unit tests, and the production build pass. Local browser execution is blocked by the cloud sandbox's socket restrictions; the matching PR CI run must validate the browser suite before this fix is considered verified.

## Outstanding work

- Run the physical iPhone/Android, screen-reader, Safari playback, and sustained GPU/thermal checks in [docs/room.md](docs/room.md#real-phone-test-not-yet-passed), then record device, browser, connection, and results here. Automated Chromium checks do not replace those checks.
- `src/lib/data/now.ts`: Reading and Thinking about need Aditya's input. Keep the manual `now.updated` date in sync with content edits.
- Before merging the SvelteKit 3 change, deploy an Appwrite Sites preview. Check that it builds on the Sites Node runtime (22.18 or later), that the mode cookie is `Secure` over HTTPS and is saved from the welcome, the short-link status codes, and the WebGL fallback. Record the results here.

## Historical record

The full V3 implementation log through 28 October 2026 is archived in [docs/archive/v3-worklog-2026-10-28.md](docs/archive/v3-worklog-2026-10-28.md). It records past decisions and validation; it is not the current launch checklist.
