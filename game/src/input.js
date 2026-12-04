// Keyboard and pointer input. Letters (A-Z) are queued for the word input;
// Backspace deletes; Enter submits the word; Space arms the wild on the play
// screen and confirms on the title / end screens; P or Escape pauses. Clicks
// confirm on the title / end screens and report their position, so the loop
// can tell a tap on the WILD button from a tap anywhere else.
export const ACTION_CONFIRM = 1;
export const ACTION_SUBMIT = 2;
export const ACTION_WILD = 4;
export const ACTION_PAUSE = 8;

const LETTERS = new Set('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''));
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let actions = 0;
  let letters = [];
  let backspaces = 0;
  let clicks = [];

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') {
      if (!event.repeat) actions |= ACTION_CONFIRM | ACTION_WILD;
      event.preventDefault();
    } else if (event.code === 'Enter') {
      if (!event.repeat) actions |= ACTION_CONFIRM | ACTION_SUBMIT;
      event.preventDefault();
    } else if (event.code === 'Backspace') {
      if (!event.repeat) backspaces += 1;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    } else if (LETTERS.has(event.key.toUpperCase()) && event.key.length === 1) {
      if (!event.repeat) letters.push(event.key.toUpperCase());
      event.preventDefault();
    }
  });
  // A key released while the tab is hidden never sends keyup: nothing here is
  // held, so there is nothing to let go of on blur.
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    const rect = target.getBoundingClientRect();
    clicks.push({ x: event.clientX - rect.left, y: event.clientY - rect.top });
  });

  return {
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Letters typed since the last call, in order. */
    takeLetters() {
      const taken = letters;
      letters = [];
      return taken;
    },
    /** Backspaces pressed since the last call. */
    takeBackspaces() {
      const taken = backspaces;
      backspaces = 0;
      return taken;
    },
    /** Pointer-down positions (CSS pixels, relative to the canvas) since the last call. */
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
  };
}
