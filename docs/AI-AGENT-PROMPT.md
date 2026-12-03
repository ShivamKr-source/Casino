# Copy-paste prompt for AI agents

Replace the two bracketed fields and copy the entire block into your AI agent.

````markdown
# Continue building Casino Wonders

**Requested change**
[Describe what you want to add, fix, or change.]

**Delivery scope**
[Choose one — local changes, push to `main`, or push to `main` and deploy to GitHub Pages.]

Work in the existing Casino Wonders project. Check the current branch, working tree, and latest `main` before editing. Read `AGENTS.md` and `README.md`, then use the existing code and conventions for the requested change.

## Project links

- [GitHub repository](https://github.com/ShivamKr-source/Casino)
- [AI handoff and code map](https://github.com/ShivamKr-source/Casino/blob/main/AGENTS.md)
- [README and setup guide](https://github.com/ShivamKr-source/Casino/blob/main/README.md)
- [Original build context in GitHub comments](https://github.com/ShivamKr-source/Casino/commit/6feeb4f03e6ff6cb8f32076f7e488d81eb94326c#commitcomment-213042375)
- [Live game](https://shivamkr-source.github.io/Casino/)
- [Publishing branch](https://github.com/ShivamKr-source/Casino/tree/gh-pages)
- [Deployment runs](https://github.com/ShivamKr-source/Casino/actions)

## Current app

Casino Wonders is a browser-based European single-zero roulette game built with React, TypeScript, Vite, and a Canvas wheel. Players start with 1,000 virtual credits and can place chips worth 1, 5, 25, or 100.

- **Play** has an animated wheel, an interactive betting table, a bet picker, and a bet slip for removing individual wagers. Undo, Clear, and Repeat are available.
- **Telemetry** shows recent outcomes, pocket frequencies, net credits over time, and expandable round details with per-bet payouts.
- **Design** uses a dark Art Deco casino backdrop, animated lighting, a warm desktop cursor spotlight, and chip and wheel sounds. Audio and visual effects have separate controls.
- **Touch and keyboard** are supported. On touchscreens, tap once to preview a bet and again to place it. Keep play usable on phones and tablets in portrait and landscape.

## Code map

| File | Responsibility |
| --- | --- |
| `src/roulette.ts` | Wheel order, pocket colors, chip values, bet IDs, standard odds, and uniform random outcomes |
| `src/game.ts` | Game reducer, wagers, refunds, payouts, spin locking, and saved-round recovery |
| `src/App.tsx` | Play and Telemetry navigation, persistence, wheel callbacks, preferences, and layout |
| `src/Wheel.tsx` | Canvas wheel and ball animation, spin timing, and winning-pocket highlight |
| `src/BettingTable.tsx`, `src/BetSlip.tsx` | Bet placement, previews, keyboard and touch interaction, and wager removal |
| `src/Telemetry.tsx` | History, charts, filters, and payout breakdowns |
| `src/Atmosphere.tsx`, `src/atmosphere.css`, `src/roulette-audio.ts` | Background lighting, cursor effects, and sounds |
| `tests/roulette.test.ts` | Game rules, payouts, bankroll actions, and saved-round recovery tests |

## Game behavior to preserve

- Choose one uniform outcome before animation. Save the pending spin before the wheel moves, lock wagers until settlement, and settle that round exactly once even if the page reloads.
- Use standard European roulette payouts. A winning bet returns the original stake plus the profit. Even pays 1:1, straight-up zero pays 35:1, and zero loses every outside bet. Keep settlement and Telemetry aligned through `wagerPayout`.
- Browser saves use `roulette.game.v1`. Keep existing saves readable and bet IDs stable. The app keeps up to 200 settled rounds and shows the latest 12 on the play screen.
- Keep the `#play` and `#telemetry` routes and Vite’s relative base `./` working under the GitHub Pages path `/Casino/`.

## Set up and verify locally

Use Node.js 22.18 or newer.

```bash
git clone https://github.com/ShivamKr-source/Casino.git
cd Casino
npm ci
npm run dev
```

Open the URL printed by Vite. Run `npm test` and `npm run build` after making changes. Open the production build with `npm run preview`. Use `npm run build:offline` if a standalone file is needed. It creates `dist/Vesper Roulette.html`.

For gameplay or UI changes, play through the affected flow in a browser. For responsive changes, verify touch interaction and layout at phone and tablet sizes in both orientations.

## Publish to GitHub Pages when requested

Commit and push the approved source changes to `main`. The live site serves the root of `gh-pages`, so publishing source changes and updating the live build are two separate steps. [GitHub Pages branch publishing](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

From a clean `main` checkout in the repo root, build the release and open a separate Pages worktree. Use an unused path for the worktree.

```bash
git pull --ff-only origin main
npm ci
npm test
npm run build

git fetch origin refs/heads/gh-pages:refs/remotes/origin/gh-pages
git worktree add --detach ../Casino-pages origin/gh-pages
```

Copy the production `index.html`, `vesper.svg`, and generated `assets/` from `dist/` into the Pages worktree. Keep the root `.nojekyll` file. Replace stale generated bundles and preserve unrelated files. Once confirmed that `../Casino-pages/assets/` contains only generated bundles, use:

```bash
mkdir -p ../Casino-pages/assets
rsync -a --delete dist/assets/ ../Casino-pages/assets/
cp dist/index.html dist/vesper.svg ../Casino-pages/
touch ../Casino-pages/.nojekyll

git -C ../Casino-pages add -- .nojekyll index.html vesper.svg assets/
git -C ../Casino-pages diff --cached --check
git -C ../Casino-pages diff --cached --stat
```

If there are staged changes, commit and push the generated build using a normal fast-forward push.

```bash
git -C ../Casino-pages commit -m "Deploy Casino Wonders"
git -C ../Casino-pages push origin HEAD:refs/heads/gh-pages
```

Wait for the Pages deployment run to succeed. Open the live link over HTTPS, confirm the game and its assets load under `/Casino/`, then test a touch bet, a spin, and Telemetry on the deployed site.

Report what changed, which tests and browser checks passed, and the commit or live link if you published anything.
````
