# Casino Wonders project handoff

## Product and setup

Casino Wonders is a browser game built with React, TypeScript, Vite, and Canvas. It uses a European single-zero wheel with standard roulette payouts and a 1,000-credit virtual bankroll. Game state and preferences are stored in the browser.

Use Node.js 22.18 or newer and run `npm ci` in the repository root. Use `npm run dev` for development, `npm test` for the game tests, and `npm run build` for the production site in `dist/`. Serve a production build with `npm run preview`.

Use `npm run build:offline` to generate `dist/Vesper Roulette.html` for offline play. The bundler in `scripts/build-offline.mjs` embeds JavaScript, CSS, and the favicon. Vite inlines the room backdrop in CSS.

## Where to make changes

| File | Responsibility |
| --- | --- |
| `src/roulette.ts` | Wheel order, pocket colors, chip denominations, bet IDs, base odds, and uniform random pocket selection |
| `src/game.ts` | Wagers, refunds, bankroll, payout calculation, spin locking, settlement, and saved-round recovery |
| `src/App.tsx` | Play and Telemetry hash navigation, browser persistence, wheel callbacks, audio and effects preferences, and game layout |
| `src/Wheel.tsx` | Canvas wheel and ball animation, winning-pocket highlight, and spin timing shared with sound |
| `src/BettingTable.tsx`, `src/BetSlip.tsx` | Bet previews and placement, accessible bet picker, and review or removal of active wagers |
| `src/Telemetry.tsx` | Spin range and outcome filters, net chart, pocket frequencies, and round-level payout breakdowns |
| `src/Atmosphere.tsx`, `src/atmosphere.css`, `src/roulette-audio.ts` | Room lighting, pointer effects, and procedural chip and ball sounds |
| `tests/roulette.test.ts` | Game rules, payout coverage, bankroll actions, and recovery tests |

## Behavior to preserve

- The game chooses one uniform pocket before animation. The wheel animates to that result. Wagers are locked until the matching round settles.
- Stakes are deducted when chips are placed. A winning bet returns its stake once plus its standard profit. Even pays 1:1, straight-up zero pays 35:1, and all outside bets lose on zero. Use `wagerPayout` for both settlement and Telemetry.
- The pending spin is saved before animation under `roulette.game.v1`. Reloading settles it once. Keep old saves readable when changing the state shape. The game keeps up to 200 settled rounds and displays the last 12 on the play screen.
- Saved rounds are restored using the current bet definitions, and older rounds can lack a timestamp. Keep bet IDs stable. If a change modifies bet IDs or odds, account for historical payouts during migration.
- Touch users tap once to preview and again to place. Keep the bet picker usable with touch and keyboard. Preserve portrait and landscape layouts, reduced-motion support, and the separate controls for audio and visual effects.

Run `npm test` and `npm run build` after a code change. For game or UI changes, play a round in a browser and check the affected flow. For responsive changes, check phone and tablet sizes in both orientations.

## GitHub Pages

`main` contains the app source. GitHub Pages serves the root of `gh-pages`. Vite uses the relative base `./` and the app uses `#play` and `#telemetry` so both work under `/Casino/`. [Live game](https://shivamkr-source.github.io/Casino/)

For a requested release, build the current `main`, then update `index.html`, `assets/`, and `vesper.svg` from `dist/` in a separate checkout of `gh-pages`. Keep the root `.nojekyll` file and replace stale generated bundles. Commit and push the build on `gh-pages`, then verify the public URL and play a round on the deployed site.

## Prompt for your next change

For a single block with the app context, repo links, and release commands, use the [full copy-paste prompt](docs/AI-AGENT-PROMPT.md).

> Read `AGENTS.md` and `README.md` in the Casino Wonders repository. Implement [describe the change]. Keep the existing rules and saved sessions compatible unless my request changes them. Run `npm test` and `npm run build`, and verify the affected flow in a browser. If I ask for a release, follow the GitHub Pages steps.
