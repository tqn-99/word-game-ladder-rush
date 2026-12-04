// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward with the verified par paths, so the frame is what a real game
// looks like and the same seed always gives the same frame. The three scenes
// are deliberately different states: the cover is round 1 at its start (the
// ladder, the lock, the rules and the score all visible), the play scene is
// round 2 three rungs in with a live combo, and the end scene is the win
// screen after all three ladders are climbed.
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

// The verified par paths (words.js findPar proves these are shortest).
const PAR_PATHS = [
  ['BARE', 'BORE', 'BONE'],
  ['START', 'STARE', 'STORE', 'STONE'],
  ['LETTER', 'LATTER', 'MATTER', 'MASTER'],
];

function typeWord(game, word) {
  const r = game.state.round;
  for (let i = 0; i < word.length; i += 1) {
    if (r.round.locked.includes(i)) continue;
    game.typeLetter(word[i]);
  }
}

function playPath(game, path) {
  for (const word of path) {
    typeWord(game, word);
    const events = game.submit();
    if (events === 0) throw new Error(`autopilot could not play ${word}`);
  }
}

/**
 * Set `game` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, game) {
  game.start();
  if (name !== 'play' && name !== 'end') {
    // Cover: round 1 at its start, the next word already typed in, so the
    // input row, the lock and the rules all read in one frame.
    typeWord(game, 'BARE');
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'play') {
    // Mid-game: round 1 cleared, round 2 three rungs in, combo live, the
    // clock part spent — a clearly different state from the cover.
    game.state.round.timeLeft = 55;
    playPath(game, PAR_PATHS[0]);
    game.next();
    playPath(game, PAR_PATHS[1].slice(0, 3));
    game.state.round.timeLeft = 47;
    return { screen: SCREEN_PLAY, best: game.state.totalScore };
  }
  // End: all three ladders climbed on par, the win screen with the total.
  game.state.round.timeLeft = 55;
  playPath(game, PAR_PATHS[0]);
  game.next();
  game.state.round.timeLeft = 40;
  playPath(game, PAR_PATHS[1]);
  game.next();
  game.state.round.timeLeft = 30;
  playPath(game, PAR_PATHS[2]);
  return { screen: SCREEN_OVER, best: game.state.totalScore };
}
