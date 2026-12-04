# LADDER RUSH — a word-ladder race

Change one letter at a time to climb from the START word to the TARGET word.
Each step must be a real word in the built-in dictionary.

## The twist

- **Locked letters (🔒):** 1–2 letters per round can never change. They force
  a detour instead of the obvious shortest path.
- **Wild (★, Space):** once per round, a step is accepted even if it is not in
  the dictionary — an escape hatch out of a dead end.
- **Clock and budget:** 90 seconds per round, and at most par + 3 steps.
- **Score:** fewer steps is worth more; the clock pays a bonus; valid steps in
  a row build a combo (+25 per step of the streak).

## Rounds

1. BAKE → BONE (4 letters, par 3, B locked)
2. SMART → STONE (5 letters, par 4, S locked)
3. BETTER → MASTER (6 letters, par 4, the middle T locked)

## Controls

- Type letters to fill the next word, Backspace to erase, Enter to submit.
- Space arms the wild. P pauses. Click the ★ WILD button to arm it too.

## Run it

Serve `game/` locally (`node serve.ts`, then http://localhost:8080) or hand
the entry in with `MAKEFUN_OUTPUT_DIR=out node main.ts`.

## Files

- `game/src/config.js` — tuning, palette, rounds, scoring.
- `game/src/words.js` — the built-in dictionary, validation, BFS par finder.
- `game/src/state.js` — rules, ladder, timer, combo, score.
- `game/src/render.js` — canvas drawing.
- `game/src/input.js` — keyboard and pointer input.
- `game/src/shots.js` — the screenshot scenes (par-path autopilot).
- `game/src/main.js` — boot and the game loop.
- `game/src/random.js` — seeded random (repeatable shots).
