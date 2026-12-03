# Casino Wonders

A European single-zero roulette game with a 1,000-credit virtual bankroll. Casino Wonders runs in the browser and is built with React, TypeScript, and Vite.

[Play Casino Wonders](https://shivamkr-source.github.io/Casino/)

When handing a change to an AI agent, start with the [project handoff](AGENTS.md) for the code map, game rules, build steps, and a reusable prompt.

## Run locally

Use Node.js 22.18 or newer and npm.

```sh
git clone https://github.com/ShivamKr-source/Casino.git
cd Casino
npm ci
npm run dev
```

Open the local address printed by Vite.

## Build and test

| Command | Result |
| --- | --- |
| `npm test` | Runs the roulette rules and saved-round tests. |
| `npm run build` | Type-checks the app and writes the production site to `dist/`. |
| `npm run preview` | Serves an existing production build locally. |
| `npm run build:offline` | Creates a standalone file at `dist/Vesper Roulette.html`. Open it directly in a browser to play offline. |

To host the game on a static site, publish the contents of `dist/` from `npm run build`.

### Play on a phone or tablet

Serve the production build from the computer and open the network address printed by Vite on a phone or tablet connected to the same Wi-Fi.

```sh
npm run build
npm run preview -- --host 0.0.0.0
```

## Play

Select a chip, then hover or focus a table spot to preview the bet. On a touchscreen, tap once to preview and again to place. Use the shared edges for inside bets or open **Bet picker** to choose any wager with labeled controls. Arrow keys move between number cells and shared edges.

**Undo** refunds the most recent chip and **Clear** refunds the whole table. **Repeat** copies the previous round onto an empty table when you have enough credits. Your bankroll, open bets, and recent spins are saved in the browser. A refresh during a spin resolves the saved result. Use the reset button in the header to start over.

Open **Bet slip** to review active bets and remove a single group of chips. Use **Place bets** above the wheel on smaller screens to jump to the betting table.

The speaker button next to the wheel mutes the chip and ball sounds. The sparkle button pauses the ambient room and pointer effects. The game remembers both settings in the browser.

## Review spins

Open **Telemetry** to review up to 200 saved spins. Change the spin window to compare net credits and pocket frequencies over different ranges. Use **Round triage** to filter the log, then expand a round to review the outcome, wagers, payouts, and net result. The game carries forward earlier saved rounds when you upgrade.

## Backdrop artwork

The built-in ImageGen tool created the scene in `src/assets/vesper-room.webp`. The lights and pointer effects respect the browser’s reduced-motion preference.

### ImageGen prompt

Create a photorealistic 16:9 background plate for an original high-end Art Deco roulette lounge web app. An empty, private gaming salon at night, seen wide from the entrance in a centered one-point perspective. Dark ribbed walnut and brushed antique brass frames at the edges, wine-red velvet and a few warm sconces, deep green details in shadow, a restrained crimson wash and soft atmospheric haze. Keep the center and foreground dark and quiet for bright interface controls in a separate layer. Let architectural detail and velvet red lighting read primarily along the left and right edges and upper third. Cinematic low-key lighting, believable materials, deep charcoal blacks, polished, elegant and contemporary. No foreground furniture, people, gaming graphics, words, signs, logos, or watermark.
