// The game's rules and state, with no drawing and no browser in it: the
// ladder, the input word, the locks, the wild, the timer, the combo and the
// score. step() advances the timer; submit() judges one typed word and
// returns what happened as bit flags, so the caller can react without the
// state knowing about screens or sound.
import {
  PAR_BONUS,
  ROUNDS,
  ROUND_SECONDS,
  STEP_BASE,
  STEP_COMBO,
  STEP_SLACK,
  TIME_BONUS_PER_SECOND,
  WILD_PER_ROUND,
  WILD_POINTS,
} from './config.js';
import { diffOne, findPar, isWord } from './words.js';

export const EVENT_ACCEPT = 1;
export const EVENT_REJECT = 2;
export const EVENT_ROUND_WIN = 4;
export const EVENT_ROUND_LOSE = 8;
export const EVENT_GAME_OVER = 16;
export const EVENT_WILD = 32;

/** One round's worth of play: the ladder so far, the input, the clock. */
function freshRound(round) {
  const len = round.start.length;
  const input = new Array(len).fill(null);
  for (const i of round.locked) input[i] = round.start[i];
  return {
    index: 0,
    round,
    len,
    current: round.start,
    ladder: [round.start],
    input,
    cursor: 0,
    steps: 0,
    budget: round.par + STEP_SLACK,
    combo: 0,
    wildLeft: WILD_PER_ROUND,
    wildArmed: false,
    timeLeft: ROUND_SECONDS,
    stepScore: 0,
    roundScore: 0,
    message: '',
    messageKind: 'info',
    messageT: 0,
  };
}

export function createGame() {
  const state = {
    screen: 'title',
    roundIndex: 0,
    round: null,
    totalScore: 0,
    bestWord: '',
    bestWordPoints: 0,
    bestRound: 0,
    won: false,
    loseReason: '',
    roundsWon: 0,
  };

  function setMessage(kind, text) {
    state.round.message = text;
    state.round.messageKind = kind;
    state.round.messageT = 2.5;
  }

  function startRound(index) {
    state.roundIndex = index;
    state.round = freshRound(ROUNDS[index]);
    state.screen = 'play';
    const r = state.round;
    setMessage('info', ROUNDS[index].blurb);
    // The par is the BFS shortest path; show it as the target to beat.
    r.parPath = findPar(r.round.start, r.round.target, r.round.locked);
  }

  function start() {
    state.totalScore = 0;
    state.bestWord = '';
    state.bestWordPoints = 0;
    state.bestRound = 0;
    state.won = false;
    state.loseReason = '';
    state.roundsWon = 0;
    startRound(0);
  }

  /** The input word as a string, or null while a slot is still empty. */
  function inputWord() {
    const r = state.round;
    if (r.input.some((c) => c === null)) return null;
    return r.input.join('');
  }

  function typeLetter(ch) {
    const r = state.round;
    if (state.screen !== 'play') return;
    // Fill the next empty, unlocked slot.
    for (let i = 0; i < r.len; i += 1) {
      if (r.input[i] === null) {
        r.input[i] = ch;
        return;
      }
    }
  }

  function backspace() {
    const r = state.round;
    if (state.screen !== 'play') return;
    // Clear the last filled, unlocked slot.
    for (let i = r.len - 1; i >= 0; i -= 1) {
      if (r.input[i] !== null && !r.round.locked.includes(i)) {
        r.input[i] = null;
        return;
      }
    }
  }

  function toggleWild() {
    const r = state.round;
    if (state.screen !== 'play') return false;
    if (r.wildLeft <= 0) {
      setMessage('bad', 'No wild left this round.');
      return false;
    }
    r.wildArmed = !r.wildArmed;
    if (r.wildArmed) setMessage('info', 'WILD armed — your next word is accepted even if it is not in the dictionary.');
    return true;
  }

  function clearInput() {
    const r = state.round;
    for (let i = 0; i < r.len; i += 1) {
      if (!r.round.locked.includes(i)) r.input[i] = null;
    }
  }

  function finishRound(won, reason) {
    const r = state.round;
    if (won) {
      const timeBonus = Math.max(0, Math.ceil(r.timeLeft)) * TIME_BONUS_PER_SECOND;
      const parBonus = PAR_BONUS[Math.min(r.steps - r.round.par, PAR_BONUS.length - 1)] ?? 0;
      r.roundScore = r.stepScore + timeBonus + parBonus;
      state.totalScore += r.roundScore;
      state.roundsWon += 1;
      state.bestRound = state.roundIndex + 1;
      setMessage('good', `Round clear! +${r.roundScore} (steps ${r.stepScore} + time ${timeBonus} + par ${parBonus})`);
      return EVENT_ROUND_WIN;
    }
    state.loseReason = reason;
    state.won = false;
    state.screen = 'over';
    return EVENT_ROUND_LOSE | EVENT_GAME_OVER;
  }

  function submit() {
    const r = state.round;
    if (state.screen !== 'play') return 0;
    const word = inputWord();
    if (word === null) {
      setMessage('bad', 'Type the full word first.');
      return EVENT_REJECT;
    }
    if (word === r.current) {
      setMessage('bad', 'That is the same word — change a letter!');
      clearInput();
      return EVENT_REJECT;
    }
    // A locked letter may never change.
    for (const i of r.round.locked) {
      if (word[i] !== r.current[i]) {
        setMessage('bad', `🔒 The ${r.current[i]} is locked — it cannot change.`);
        r.combo = 0;
        clearInput();
        return EVENT_REJECT;
      }
    }
    if (!diffOne(r.current, word)) {
      setMessage('bad', 'Change exactly ONE letter.');
      r.combo = 0;
      clearInput();
      return EVENT_REJECT;
    }
    const wildUsed = r.wildArmed;
    if (!wildUsed && !isWord(word)) {
      setMessage('bad', `"${word}" is not in the dictionary.`);
      r.combo = 0;
      clearInput();
      return EVENT_REJECT;
    }
    // Accepted.
    let points;
    if (wildUsed) {
      r.wildLeft -= 1;
      r.wildArmed = false;
      r.combo = 0;
      points = WILD_POINTS;
      setMessage('info', `WILD! "${word}" accepted — ${points} pts.`);
    } else {
      r.combo += 1;
      points = STEP_BASE + STEP_COMBO * (r.combo - 1);
      const changed = [...word].findIndex((c, i) => c !== r.current[i]);
      setMessage('good', `+${points} — ${r.current[changed]} → ${word[changed]}. ${word} is a word!`);
    }
    r.stepScore += points;
    if (points > state.bestWordPoints) {
      state.bestWordPoints = points;
      state.bestWord = word;
    }
    r.steps += 1;
    r.current = word;
    r.ladder.push(word);
    clearInput();
    let events = EVENT_ACCEPT;
    if (word === r.round.target) {
      events |= finishRound(true);
      if (state.roundIndex + 1 >= ROUNDS.length) {
        state.won = true;
        state.screen = 'over';
        events |= EVENT_GAME_OVER;
      } else {
        state.screen = 'roundClear';
      }
    } else if (r.steps >= r.budget) {
      events |= finishRound(false, `Out of steps — ${r.round.target} needed ${r.round.par} at best, you used ${r.steps}.`);
    }
    return events;
  }

  function next() {
    if (state.screen === 'roundClear') {
      startRound(state.roundIndex + 1);
      return true;
    }
    if (state.screen === 'over') {
      start();
      return true;
    }
    return false;
  }

  /** Advance the round clock; returns EVENT_ROUND_LOSE when time runs out. */
  function tick(dt) {
    const r = state.round;
    if (state.screen !== 'play' || !r) return 0;
    if (r.messageT > 0) r.messageT -= dt;
    r.timeLeft -= dt;
    if (r.timeLeft <= 0) {
      r.timeLeft = 0;
      return finishRound(false, 'Time up — the 90 seconds ran out.');
    }
    return 0;
  }

  return { state, start, submit, typeLetter, backspace, toggleWild, next, tick };
}
