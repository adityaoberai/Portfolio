# The room

How the 3D room (`/world`, and `/` for most visitors) is built, the rules that keep it fast and usable, and the phone test it still has to pass. For what the room says and shows, see the header of `src/lib/data/world.ts`.

## Principles

- The thesis is "Come spend a minute in my world." Visitors should remember the site because they understood Aditya better, not because it used 3D. When cleverness and usability pull apart, choose usability.
- It's one room, not an engine. The scene uses Three.js directly: one module, explicit disposal, direct raycasting, and a render loop that sleeps between changes. Svelte owns all the semantic UI. Threlte was considered and set aside; revisit it only if composing the scene becomes the main maintenance cost.
- Only the room loads Three.js. On paper (`/index`) and the deep pages never import the scene, even indirectly.

## Where things live

- `src/lib/data/world.ts`: everything the room says: stations, panels, hints, curiosities, the poem, and the playlist. Facts stay in their own data files; `world.ts` only selects and frames them.
- `src/lib/world/layout.ts`: positions, hitboxes, approach points, and furniture footprints. It has no Three.js import, so it's unit-tested.
- `src/lib/world/build.ts`: builds the furniture from primitives, placed from their footprints so a model and its footprint can't drift apart.
- `src/lib/world/surfaces.ts` paints a seeded 1024 × 1024 texture atlas for the room, plus two small textures for window light and contact shadows. The wood grain, carpet pattern and wall shading are generated once per room.
- `src/lib/world/scene.ts` manages the renderer, lighting, camera, input, movement and mirror.
- `src/lib/components/world/WorldView.svelte`: room state, navigation history, dialogs, and scene lifecycle. `RoomMenu.svelte` owns the guide and settings UI; `MusicDock.svelte` owns the music controls and their responsive layout. `RecordPlayer.svelte` loads SoundCloud's hosted playlist widget only on request. The API has a ten-second readiness limit; the playlist gets thirty seconds, with a loading message, retry, and fallback link. Errors on an individual track keep the loaded playlist available so the visitor can choose another. Audio is hosted by SoundCloud; the site does not store music files or implement its own audio player.
- `src/lib/world/time.ts`: the window's Bengaluru time of day.
- Games occupy the bottom row below the books. The first PC case in `src/lib/data/games.ts` faces out on the left and both Switch cases face out on the right. The middle spines share the room texture. Each case uses a [local WebP of its front cover](game-covers.md) at `static/games/<id>.webp`. The Games and Books buttons in Collectibles reach the same sections as tapping the corresponding row.
- Cards: the favourite Pokémon cards are listed in `src/lib/data/collection.ts`, with originals in `assets/cards/<id>.png`. `npm run images` derives the 400px WebPs and the shelf's texture atlas. List order is shelf order, and a unit test fails if an image is missing or the atlas is stale.
- Flag: `npm run images` also renders `static/room/flag.webp` from `assets/flag/manutd-crest.png`; its size and position are `FLAG` in `layout.ts`.

## Rendering budget

| Measure                     | Budget    | Last measured                                                       |
| --------------------------- | --------- | ------------------------------------------------------------------- |
| Draw calls                  | < 150     | 31 in the daytime overview, plus a separate mirror pass when needed |
| Triangles                   | < 15k     | 14,790 in the daytime overview                                      |
| Lazy scene JavaScript, gzip | < 200 KB  | 158 KB                                                              |
| Textures                    | As needed | 10 downloaded and 5 generated locally, plus an optional print       |

`npm run perf` measures a proxy: headless Chromium, software WebGL, and a phone-sized viewport with a 4× CPU throttle. It can't measure GPU cost or heat, so it doesn't replace the phone test below.

To stay inside the budget:

- The room uses an orthographic camera. Portrait walking can follow the character. Overview resets the framing and disables follow until the visitor chooses Follow or resets the view. Reduced motion skips camera easing and disables follow. Low power also disables follow.
- The mobile Shoot action goes straight into the full-screen viewfinder. Close and Back return to the room. Gallery replaces the viewfinder in the same history entry. The cabinet, menu and shared camera links open the photography gallery with an optional viewfinder. `camera.ts` renders the same scene from a perspective camera at eye level with a 15.6 mm sensor height. Pan through 360 degrees by dragging or using the direction buttons, zoom from 18 to 55 mm, or switch to the fixed 35 mm lens. This models the field of view only. The preview renders on changes at 720 × 480, the outline marks the central 600 × 400 pixels, the shutter renders just that field of view at 1440 × 960 and closing releases the render target. No device camera access or uploads are involved.
- `visit.svelte.ts` keeps one pinned JPEG, camera settings, current essay, project, tag, last inspected case and card, and any manual rain override in session storage. Storage failures leave them usable in memory. The corkboard reader offers Download and Unpin. Rain audio starts only by explicit request at the window, pauses when the page is hidden and ends when leaving the room.
- The room and static furniture share a single lit mesh. The first frame also renders that mesh into a 1024 × 1024 shadow map. The table above measures subsequent frames, which reuse that map. Low power skips this extra pass. A soft contact shadow follows the character and disappears when seated.
- The rain follows Bengaluru by default. The room calls `/world/weather` after the scene is ready. The server queries [Open-Meteo](https://open-meteo.com/en/docs) for current modelled precipitation and weather code at fixed city coordinates. Concurrent requests share one lookup. Results refresh at the next 15-minute interval. A missing or stale reading leaves the glass dry and retries in two minutes. Manual changes pause updates until Use Bengaluru weather is selected. Browser tests supply a dry forecast to keep idle rendering deterministic.
- The window, shelf and desk lights follow Bengaluru time. The desk lamp aims its shade and spotlight at the open notebook, with both positions defined relative to the pages in `build.ts`. They update on entry, on return to the tab and as local time crosses phase boundaries. The character's stride follows distance travelled, with a maximum of two 50 ms collision steps per frame. Reduced motion disables the walking animation.
- The main render loop sleeps between changes. A timer briefly wakes it for an occasional glance and curtain movement. The laptop cursor blinks near the desk. The gramophone and optional rain can run continuously at about 30 fps when the character is stationary. The page stops drawing in the background. Low power and reduced motion suppress the glance, cursor blink, moving curtains and falling rain.
- Render at the screen's real pixel density, with antialiasing, capped at 6 million drawing-buffer pixels. Low power renders at 1×.
- The card, flag and print images load after the room is up, with a plain stand-in until then.
- Add instanced meshes, optimized GLB models, compressed textures, or lazy downloads only when real assets need them.

## Layout

- Every screen uses the same 7 × 6.2 room and furniture positions. Portrait screens can use a different camera angle; responsive framing scales and centres the view around the available space. It never stretches the floor plan or moves the furniture. Rotating a phone preserves the character's position and the room's proportions. Movement, taps, hitboxes, camera focus, the mirror, and saved positions all use the same coordinates.
- The scene frames the room in the space the overlays leave (`setInsets`), so the header, hint, controls, and reading sheets never cover it.
- The photography cabinet sits in the far right corner. The six frames hang above the cabinet, desk, door and mirror. Selecting a frame opens that photograph directly. Selecting the cabinet opens the kit and gallery. `WALL_PRINTS` in `layout.ts` supplies the frame positions, hit targets and gallery order. Keep each 400px JPEG in `static/room/prints/<id>.jpg` and its original link in `pexels-photos.json`. The viewer requests the large image first and falls back to the local print if the CDN fails.
- Only the perspective camera sees layer 2, which completes the cutaway with the two other walls, skirting, ceiling, wood trim and reflected daylight. The shelf clears the back skirting. Its boards fit inside the uprights to avoid overlapping faces during zooms.
- The mirror reflects only the character. A second fixed orthographic camera looks along the room camera's view reflected in the glass and renders the character's meshes (layer 1) into a small 4× multisampled texture. It runs only on frames where the character could show in the mirror. The mirror sits halfway between the shelf and the photography cabinet. The glass turns towards the room camera so the floor marker and walk target can sit directly in front of the mirror. Tests check the spacing and the reflection from both camera angles.
- The wall cutout, trim, threshold, door slab and stencil all use `DOORWAY` in `layout.ts`. The hallway behind the door is separate from the room's static geometry and drawn through a stencil of the doorway. Its passes run only while the door is open, so a closed door shows nothing outside and an open one never reveals the back of the set.

## Input and accessibility

- Keyboard movement belongs to a focused room. The room takes focus on arrival unless the visitor has already focused something or a `/world#station` link opened a station. Behind the welcome dialog, it ignores movement keys and takes focus once the visitor enters. Tab always leaves the room, so it never traps the keyboard.
- WASD and the arrow keys move relative to the screen, with diagonals normalized. E or Enter opens the nearest station within a generous radius, and E closes it again (key repeat is ignored). Escape also closes. An open sheet takes focus, so Space, the arrows, Page Up/Down, and the mouse wheel scroll it. Closing the menu, a station, or the poem gives the keyboard back to the room.
- Tapping or clicking the floor walks there; tapping an object walks to its approach point and opens it. Furniture is solid: keyboard movement slides along the nearest edge, and a click walks around it by the shortest route.
- The bed and reading stations open directly into their readers. On mobile, swipe the header or use its arrows to choose among three heights. The room reframes without opening another history entry. On phones the reader usually takes the lower 75% of the screen. Community & speaking, Collectibles and Now use up to 66% so the sitter, shelf or window stays visible. The Laptop and Notebook shortcuts share a single history entry. Close returns to the room. Forward restores the station and its scroll position.
- On touch and narrow screens, a joystick sits at the bottom left, with the nearby action above Menu at the bottom right. At rest Explore opens the room guide. Tap-to-walk still works. Movement stops on release, cancellation, blur, resize, a hidden tab, menus, and reading sheets.
- Switching music on opens its player on every screen size. Playback starts, pauses, and track changes leave that choice unchanged. The visible Hide button uses a minus icon; Show player reopens it without reloading the iframe or interrupting the music. On phones and touch screens the widget is 166px tall, leaving more of the room visible; the hidden player becomes the gramophone button between the movement controls. Other room readers temporarily cover the music card, which returns in its previous state when they close.
- The room menu is a native `popover` in the server-rendered HTML. Every station is a link in it, so it works without JavaScript. It also lists the curiosities with their notes, and the room settings.
- Without WebGL, or after a context loss or failed scene load, the page shows a still of the room, a link to On paper, and the same menu, which opens the same content.
- Native dialogs handle focus containment and Escape. Closing returns focus to whatever opened the station.
- Reduced motion turns off the walking bounce, camera easing, the door swing, and sheet slide-ins, and makes moves immediate.

## Choosing My room or On paper

`/` is rendered on the server from a `mode` cookie (`src/lib/server/mode.ts`), with `Vary: Cookie` and `Cache-Control: private, no-cache`. Visitors without a saved view get the welcome dialog beside or below the room, which starts loading behind it. The dialog replaces the loading card: its controls line matches the room's (keys on desktop, touch where the joystick appears), and choosing Enter before the room is ready keeps it up as "Opening the room…" until the room opens or fails. Its places (`page.welcome.places` in `world.ts`) link to `/world#station`; with JavaScript they enter the room and walk to that station, which opens on arrival. Entering stays on `/` and saves the room preference through `POST /mode`, so the loaded room is kept. Its links work without JavaScript. Below them, “Or read it on paper” (`page.welcome.paper`) links to `/index` and replaces the history entry; the room's header behind the welcome also links there. Visiting `/world` or `/index` opens that view and stores it as the preference for a year; those visits and a saved room view still show the loading card. Shared room links can go straight to `/world#station`. An older `/#station` link opens the same panel after hydration and preserves the visitor's saved view. The homepage forwards to the room with `keep-mode=1` when needed.

## Real-phone test (not yet passed)

Automated browser tests and resized screenshots don't count. Run this on a modern mid-range physical phone, against the live site or a branch preview, and record the results in `WORKLOG.md`: device, OS, browser, connection, Low power setting, cold and warm load, and frame time while moving.

1. Portrait: the whole room is legible, controls are at least 44px, and nothing scrolls sideways.
2. Tap several floor points, then the desk. The character gets there quickly and reliably.
3. Open and close a station, scroll its content, and confirm On paper is always reachable.
4. Rotate to landscape and back. The room fits without stretching or disappearing.
5. Try Low power, reduced motion, backgrounding and resuming, and five minutes of use.
6. Check for idle rendering, stalls, and heat. Target a p95 frame time of 33 ms or less (30 fps) while moving.
7. Disable WebGL 2 or force a context loss, and a failed scene load. On paper stays usable.
8. On an iPhone, put the record on. If Safari blocks playback from starting, the player card should ask the visitor to press play.

## Holiday decorations and room debug

The 3D room follows the civil date in Bengaluru wherever the visitor is. Republic Day (26 January), Independence Day (15 August), Halloween (29–31 October), Christmas (20–26 December), Aditya's birthday (23 December, with priority over Christmas), and New Year (1–2 January) repeat every year. Easter uses the Gregorian calculation for Saturday and Sunday. Holi, Onam, Ganesh Chaturthi and Diwali cover the festival date and its adjacent days; Dussehra appears on its festival date only. Holi, Onam and Diwali temporarily remove the central rug and its baked contact shadow so their floor decorations sit on bare wood. Holi scatters irregular, diffuse pink, yellow, green, purple and orange gulal patches directly over the wood rather than confetti on the carpet. Diwali also shows distant fireworks and rising skyshots behind the Bengaluru skyline, with colours following the current sky; reduced-motion and low-power visitors see a still display. Indian movable festival dates are listed for 2026–2030 in `holidays.ts`; review the table annually. Unsupported years do not reuse the previous year's dates.

The decorations use the existing walls and the rear ledge; the Christmas tree stands fully in front of the windowsill, with a Christmas-only collision footprint. The theme changes on tab focus, visibility changes and the idle timer.

Type `roomdebug` while exploring the room to open or close the hidden debug panel. On a phone use `/world?debug=roomdebug`. The panel is intentionally extensible: choose the holiday, sky phase or weather independently and enable rendering diagnostics. Reset all overrides restores the calendar, Bengaluru sky and current room weather. Nothing is saved across reloads. The keyboard sequence ignores text entry, and the panel can be closed without removing the preview. The existing diagnostics URL accepts `/world?diagnostics=1&holiday=christmas` (or `none` for the undecorated room).

These are client-side visual testing controls, not an authentication or administrative interface. Every holiday should stay under 15,000 triangles; tests check the schedule, tree clearance, debug overrides, rollover and browser performance budget.
