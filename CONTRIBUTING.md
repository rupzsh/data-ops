# Contributing to Data Ops

**Have an incident idea?** [Open an issue](https://github.com/rupzsh/data-ops/issues/new) with the first symptom, two or three readings a technician would see, one tempting mistake, a safe resolution and a check that proves the service recovered. Use fictional equipment IDs and readings. Leave out credentials, customer data and production logs.

**Found a bug?** Include your browser, device, steps to reproduce, expected result and actual result. For a rendering issue, include a screenshot and tell us whether adaptive resolution was on.

## Submit a patch

1. Fork the repo, clone your fork and create a branch from `main`.
2. Run `npm ci` and `npm run build`. Open `dist/index.html` in a WebGL 2 browser.
3. Edit the source files. Rebuild after each change. Keep the game playable offline.
4. Run `npx playwright install chromium --only-shell` once, then `npm test` after rebuilding. The tests use a fresh browser context and exercise two shifts. For UI changes check a narrow screen, keyboard controls, mouse-look, and the return from a rack to the aisle.
5. Open a pull request describing the player-facing change and how you tested it. Include before and after screenshots for visual changes. Keep generated builds, captures and local settings out of the commit.

## Working on incidents

Start in `incidents.js` for measurements and recovery steps, `components.js` for hardware, and `orders.js` for repair inputs. Cases currently share an index across these files. If you add a case, update the shift totals and descriptions in `main.js` and assertions in `qa.mjs` as well. Check both variants and a reload partway through a repair.

The game simulates operations locally. Keep all actions inside the simulation. Use only assets you can share and document any new dependency or asset license.
