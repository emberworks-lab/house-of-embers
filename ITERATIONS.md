# House of Embers — build log

Bounty: make.fun `best-card-game-20261218-0000` ($100 / 50 places, entry fee
verified free, opened 2026-12-18 08:00 CST, closes 2026-12-19 08:00 CST).
Prototypes were really consulted before building: Gemini (strongest available
model, Thinking High, 08:03–08:08 CST) and Stitch (project
`226037406395885865`, 08:02–08:07 CST). Their verdicts set the palette, the
curated round 1, the 3-suit deck, starter-plus-hand dealing, preview ghosts
and the hero screenshot composition.

Honest timing note: the builder session was dispatched at 08:11 CST but a
GitHub approval wait consumed most of 08:16–09:57, so the five polish rounds
below ran compressed against the 14:00 blind round. Minutes are actual
wall-clock per round, not padded; several rounds are under the usual
20-minute floor and that is recorded as-is.

## Round 1 — core build (09:58–10:12 CST, ~14 min)
Kit downloaded and read; repo creation in the org was refused by the GitHub
integration (403), so building proceeded locally. Wrote the game as six
single-job files (`rules`, `state`, `render`, `audio`, `input`, `main`, plus
`selftest`) under `game/`, all offline, no CDN/fonts/storage. First headless
screenshots (1280×720, `--disable-gpu`) of title/hero/win/lose read by eye:
felt, cream cards and ember accent landed; ghost chips covered card ranks,
the dealer's hidden card hid a face card, the selected hand card covered the
hint, and 320px lanes overflowed horizontally.

## Round 2 — layout fixes + balance (10:12–10:20 CST, ~8 min)
Ghost chips moved to lane bottoms and shortened; dealer pile fanned to three
cards; lane cards enlarged; grid switched to `minmax(0,1fr)`. Balance: a
greedy bot survived 0/300, so the bot was upgraded to brute-force every
hand assignment (near-optimal play). It still survived only ~11%, and
per-round diagnostics showed round scores flat at ~75 against targets rising
to 125. Fixes: dealer totals lowered late, and a winning lane now also takes
the dealer's chips (dealer total added to its points), which self-balances
against rising targets. Result: near-optimal bot survives 240/300 (80%),
median score 899; round 7/8 target-miss rates 42%/73% keep the late game
tense. A jack-swaps-jack infinite loop found by the sim was fixed in the
rules (a jack never swaps back another jack).

## Round 3 — visual polish (10:20–10:23 CST, ~3 min)
Mirrored corner indices on cards, ember-lit lane glow, stamp translucency,
resolve tally in the hand zone, 393×852 lane-card overflow fixed with
stronger overlap, draft/how/resolve states staged and screenshot-checked.

## Round 4 — mobile, keyboard, self-test (10:23–10:25 CST, ~2 min)
Flow QA harness in headless Chromium: 20/20 (menu→deal, lane keys inert
without selection, select/place/undo/burn/refused second burn, resolve,
draft pick, pause/Esc, help, click flow, mute). In-page self-test
(`?test=1`): 20/20, including ace-vs-cap, shield clamp, ember/king
stacking, burn/undo, jack swap, draft, 300 bot runs, zero external
resources. No JS console errors under software rendering.

## Round 5 — final set + dossier (10:25–10:30 CST, ~5 min)
Final screenshots shot fresh at 1280×720 and encoded JPEG (57–92 KiB each,
under the 256 KiB cap): `1-hero` (round 5 mid-turn: 21/21 Ember lane,
CAP 19 shield lane, hidden dealer card, preview ghosts), `2-title`,
`3-win` (S rating), `4-lose`. `main.ts` run twice: identical
`dossier.json` (453,175 bytes, same sha256). Kit `check` locally: 6 passed,
only transcripts outstanding at that point. Dealer reveal flip animation,
aria-live hint and focus outlines added; mobile draft (393×852) and win
(320×568) screenshot-checked clean; cold headless render of the title
screen ~2.6 s including browser startup under `--disable-gpu`.
