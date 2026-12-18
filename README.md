# house-of-embers

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/emberworks-lab/house-of-embers/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/emberworks-lab/house-of-embers/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**House of Embers** — three hands of blackjack at once, against the dealer's three totals.
Each of the three lanes (Ember, Ash, Hearth) starts with a card; you feed one five-card hand
into them, trying to beat the dealer's shown total in every lane without passing the cap.
Winning lanes score their total and take the dealer's chips. Three cards of one suit ignite an **Ember ×2**, kings double their lane, queens shield a bust
by clamping it to the cap, jacks swap a placed card back to your hand, and aces stretch
between 1 and 11. One card a round may be burned. Eight rounds, three flames: a bust or a
missed round target costs a flame, a clean sweep earns one back, and between rounds you
draft a new card — Wild Ember, Ash, Shield Queen, Ember King, Spark or Swap Jack — into your
deck while the house lowers caps and hides dealer cards. Every placement previews its result
as a ghost chip before you commit. Synthesized WebAudio card sounds, full keyboard play
(1–5, Q/W/E, B, U, Enter), responsive down to small phones, and completely offline:
no CDN, no fonts, no network, no storage.

## Run it

```sh
# Play it: open the game in any desktop or mobile browser
open game/index.html        # or serve the folder: python3 -m http.server
# Then visit http://localhost:8000/game/

# Build the entry output (game/ + screenshots/ + dossier.json) with Node 22+
MAKEFUN_OUTPUT_DIR=out node main.ts

# Rules self-test and balance bot, in the browser
open "game/index.html?test=1"
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=binaryking&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
