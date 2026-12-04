// Every tuning number, colour and round definition in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size. Screenshots are
// taken at 1280x720, the same field the player sees.

export const FIELD = { width: 1280, height: 720 };

/** Seconds of play per round. */
export const ROUND_SECONDS = 90;

/** How many steps over par the round allows before it is lost. */
export const STEP_SLACK = 3;

/** Wild uses per round (one letter that may be anything, once). */
export const WILD_PER_ROUND = 1;

/** Points for a valid step: 100, then +25 per step of the running combo. */
export const STEP_BASE = 100;
export const STEP_COMBO = 25;
/** A wild step is worth less and breaks the combo. */
export const WILD_POINTS = 50;
/** Par bonus on completing a round: par, par+1, par+2, par+3. */
export const PAR_BONUS = [300, 200, 100, 50];
/** Time bonus on completing a round, per second left. */
export const TIME_BONUS_PER_SECOND = 5;

export const PALETTE = {
  backdrop: '#171310',
  panel: '#241c15',
  panelEdge: '#4a3a28',
  text: '#fdf6e3',
  muted: '#c9b896',
  faint: '#8a7a5f',
  accent: '#f2a33c',
  accentDeep: '#c97b1e',
  good: '#7bc96f',
  bad: '#e5534b',
  lock: '#f2c94c',
  wild: '#b388ff',
  tile: '#2e251b',
  tileEdge: '#5a4a33',
  tileCurrent: '#3a2f1d',
  tileChanged: '#f2a33c',
  tileLocked: '#4a3a10',
  tileTarget: '#1f3a24',
  bar: '#3a2f1d',
  barFill: '#f2a33c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best total is kept between visits (this browser only). */
export const BEST_KEY = 'ladder-rush.best';

/**
 * The three rounds. `locked` lists the positions (0-based) that may never
 * change in that round; the locked letter is the same in start and target.
 * `par` is the shortest path length (verified by words.js findPar).
 * `blurb` is the one-line flavour the round screen shows.
 */
export const ROUNDS = [
  {
    start: 'BAKE',
    target: 'BONE',
    locked: [0],
    par: 3,
    blurb: 'Warm up: change one letter at a time. The B is locked — find another way round.',
  },
  {
    start: 'SMART',
    target: 'STONE',
    locked: [0],
    par: 4,
    blurb: 'Think smart: the S is locked. Four steps is par — can you match it?',
  },
  {
    start: 'BETTER',
    target: 'MASTER',
    locked: [3],
    par: 4,
    blurb: 'Final climb: the T in the middle is locked. Get better — become the master.',
  },
];
