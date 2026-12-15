# Data Ops

[Play Data Ops](https://rupzsh.dev/data-ops) · [Watch the first repair](https://x.com/rupzsh/status/2132101776098918780) · [Contribute](CONTRIBUTING.md) · [Roadmap](ROADMAP.md)

![The entrance to Hall 01](preview.jpg)

A single-player, first-person data center training game. You are on call for nine incidents across 72 cabinets in a single hall. No imported meshes, photographs or sampled audio are used by the game.

## Help build the next shift

Have you solved a tricky outage? [Propose a fictional incident](https://github.com/rupzsh/data-ops/issues/new) with the symptoms, evidence, repair and verification. Code, playtesting and accessibility improvements are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) and the [roadmap](ROADMAP.md).

![Inspecting an eight-drive array after a mirror failure](diagnostics.jpg)

## Start a shift

[Play online](https://rupzsh.dev/data-ops) or build locally and open `dist/index.html` in a modern WebGL 2 browser with hardware acceleration. The game runs offline. The optional Follow on X link opens https://x.com/rupzsh in a new tab. For the best experience, use a keyboard, mouse and a landscape screen. The browser may pause audio until the first click.

On phones, use the left joystick to move and swipe the room to look around. Aim at a rack and tap the amber button showing its ID. The map and hint buttons are beside the pause button.

Walk across either end of the rows to switch between Storage, Compute and Exchange.

1. Choose **Start shift** and find the cabinet with the amber lamp. Click it, use the map, or choose **Go to rack**.
2. Read the ticket. Collect diagnostic readings, then select the affected component on the service panel. In narrow windows this panel sits under the readings.
3. Use **Log** to compare the original readings. Carry out the work order, then check the repair under service conditions. Time-consuming operations such as rebuilding a mirror use simulated time.
4. Complete nine incidents to review the shift. A new shift rotates locations and alternates the failed components and measurements. Replaying replaces the previous local save.

| Input | Action |
|---|---|
| WASD or joystick | Move |
| Tap Ctrl | Toggle mouse-look. Move the mouse freely, then tap Ctrl again to release the cursor. |
| Drag or arrow keys | Look around without pointer lock |
| E or click a rack | Inspect |
| M | Open the rack map |
| H | Ask dispatch for directions or reveal the next troubleshooting hint |
| P | Pause and change mouse sensitivity, resolution, adaptive rendering, frame counter or sound |
| Esc | Close a panel or pause in the aisle |

Each ticket starts at 100 points. New diagnostic hints cost 5 points each. Rejected repairs and incorrect component selections cost 10. Directions and reading tests are free. The clock is informational. The game saves completed decisions to browser storage when available. Moving the HTML, changing browsers, using private browsing or clearing site data may make the save unavailable. A resumed shift starts in the aisle.

## Simulation boundaries

Six equipment cases cover RAID 10, chassis cooling, optical links, redundant power, filesystem inode exhaustion and access VLAN drift. Three guided terminal exercises cover log filtering, disk usage and service status. Type `help` or click **Hint** for guidance. The readings, host names and repair outcomes belong to a scripted local simulation. The game cannot contact a server, execute system commands or change network configuration. The service panel depicts hardware schematically and uses simplified training assumptions. Actual maintenance requires a site's change procedures, qualified staff and equipment-specific documentation.

## Build and test

Use a recent Node.js release and npm. The build was tested on Node 26. The game itself needs neither.

```sh
npm ci
npm run build
node logic.mjs
npx playwright install chromium --only-shell
npm test
node phone-test.mjs
npm run capture
```

The build writes `dist/index.html`. The Playwright test runs both variants, including evidence gating, rejected repairs, hints, reloading a save, the map and final reports. It uses Chromium with SwiftShader for machines without a visible GPU. The capture command saves five fixed camera views under `checks/`.

For a six-second offline camera pass, run these commands with FFmpeg available. Use an empty frames directory for a fresh render. Existing frames are reused to allow a render to resume.

```sh
node capture.mjs --film
ffmpeg -framerate 60 -i frames/%d.jpg -c:v libx264 -preset veryfast -crf 17 -pix_fmt yuv420p -movflags +faststart tour.mp4
```

Add `?hud=0&tour=1` to the game URL for a live looping aisle view. Still presets use `?hud=0&cam=detail`, with hero, wide, reverse and motion also supported. The renderer reduces idle updates. When adaptive resolution is enabled it reduces 3D resolution during movement and restores it when stationary. UI text stays at screen resolution. The frame counter measures submitted frames, including idle throttling. An offline video frame rate does not predict gameplay performance.

## Deployment

Vercel builds the game from `main` with `npm ci` and `npm run build`, then serves only `dist/`. Test a branch preview before merging. The portfolio routes `/data-ops` to the production game. Routine game updates require no changes to the portfolio.

## Source map

- `room.js` builds the geometry, procedural equipment textures, lighting, reflections, activity LEDs and fault lamp.
- `main.js` manages the camera, controls, synthesized fan hum, event tones, session and scoring.
- `terminal.js` schedules the three aisles and simulates Linux commands.
- `incidents.js` defines the diagnostic evidence, ordered repairs, explanations and hints.
- `components.js` draws the service panels. `orders.js` validates replacement parts, load redistribution, headroom, expiry thresholds and port assignments.
- `style.css` controls layout for desktop and touch screens. `build.mjs` embeds all runtime dependencies and notices.

## Credits

Original room geometry, materials, wiring, controls, scenarios, interface and sound synthesis created in code for this project. Three.js is MIT licensed. Barlow and Barlow Condensed by Jeremy Tribby and IBM Plex Mono are distributed under the SIL Open Font License. Full license notices are embedded in the HTML and included in THIRD-PARTY.txt.

The visual review used the reference and camera workflow described by [Prasenjit Nayak's world-taste](https://github.com/StarKnightt/world-taste), adapted to an indoor hall and checked with a custom Playwright harness. The source list in REFERENCES.md links the original Wikimedia Commons photographs inspected for lighting, aisle dimensions, drive trays and cabling. These photographs are excluded from the game and the source archive.
