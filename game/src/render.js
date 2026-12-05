// Drawing only: the game's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. Warm palette, big type, high contrast: the
// ladder, the locks, the target and the score must all read at a glance, even
// on a small contact-sheet thumbnail.
import { FIELD, FONT, PALETTE, ROUND_SECONDS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_ROUND_CLEAR = 'roundClear';
export const SCREEN_OVER = 'over';

const TILE = 56;
const GAP = 8;

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  /** Split a line into as many lines as fit `maxWidth`, at most `maxLines` (the last line gets an ellipsis if text remains). */
  function wrapText(value, size, maxWidth, maxLines) {
    context.font = `700 ${size}px ${FONT}`;
    const words = value.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line === '' ? word : `${line} ${word}`;
      if (context.measureText(test).width <= maxWidth || line === '') line = test;
      else {
        lines.push(line);
        line = word;
        if (lines.length === maxLines) break;
      }
    }
    if (lines.length < maxLines && line !== '') lines.push(line);
    if (lines.length === maxLines && (words.length > 0) && lines.join(' ').length < value.length) {
      lines[maxLines - 1] = `${lines[maxLines - 1].replace(/…?$/, '')}…`;
    }
    return lines;
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  /** A small padlock glyph (body + shackle) centred at (cx, cy). */
  function drawLock(cx, cy, s, color) {
    context.strokeStyle = color;
    context.fillStyle = color;
    context.lineWidth = Math.max(2, s * 0.12);
    context.beginPath();
    context.arc(cx, cy - s * 0.28, s * 0.3, Math.PI, 0);
    context.stroke();
    roundRect(cx - s * 0.36, cy - s * 0.28, s * 0.72, s * 0.62, s * 0.12);
    context.fill();
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.arc(cx, cy + s * 0.08, s * 0.09, 0, Math.PI * 2);
    context.fill();
  }

  /**
   * One word as a row of tiles. `opts` may mark `changed` (index of the letter
   * that differs from the previous rung), `locked` (indices that are locked),
   * `current` (the rung being played now), `dim` (a faded rung) and `fill`
   * (override tile colour). Returns the row width.
   */
  function drawTiles(word, x, y, size, opts) {
    const o = opts || {};
    const step = size + GAP;
    const total = word.length * step - GAP;
    let cx = x;
    if (o.center) cx = x - total / 2;
    for (let i = 0; i < word.length; i += 1) {
      const locked = o.locked && o.locked.includes(i);
      const changed = o.changed === i;
      let fill = o.fill || PALETTE.tile;
      if (changed) fill = PALETTE.tileChanged;
      else if (locked) fill = PALETTE.tileLocked;
      else if (o.current) fill = PALETTE.tileCurrent;
      context.fillStyle = fill;
      roundRect(cx, y, size, size, 8);
      context.fill();
      context.strokeStyle = locked ? PALETTE.lock : PALETTE.tileEdge;
      context.lineWidth = locked ? 3 : 1.5;
      context.stroke();
      text(word[i], cx + size / 2, y + size / 2 + size * 0.34, size * 0.62, locked ? PALETTE.lock : PALETTE.text, 'center', true);
      if (locked) drawLock(cx + size - 12, y + 12, 16, PALETTE.lock);
      cx += step;
    }
    return total;
  }

  function drawHeader(state, best) {
    text('🪜 LADDER RUSH', 24, 40, 34, PALETTE.accent, 'left', true);
    text(`ROUND ${state.roundIndex + 1} / 3`, FIELD.width / 2, 40, 28, PALETTE.muted, 'center', true);
    text(`SCORE ${state.totalScore}`, FIELD.width - 24, 40, 28, PALETTE.text, 'right', true);
    text(`BEST ${Math.max(best, state.totalScore)}`, FIELD.width - 24, 68, 18, PALETTE.faint, 'right');
  }

  function drawTargetStrip(round) {
    const y = 76;
    context.fillStyle = PALETTE.panel;
    roundRect(24, y, FIELD.width - 48, 56, 10);
    context.fill();
    text('START', 44, y + 36, 20, PALETTE.muted, 'left', true);
    drawTiles(round.round.start, 130, y + 8, 40, { locked: round.round.locked });
    text('→', 130 + round.len * 48 + 14, y + 38, 28, PALETTE.accent, 'left', true);
    text('TARGET', 130 + round.len * 48 + 52, y + 36, 20, PALETTE.muted, 'left', true);
    drawTiles(round.round.target, 130 + round.len * 48 + 150, y + 8, 40, { locked: round.round.locked, fill: PALETTE.tileTarget });
    const right = FIELD.width - 44;
    text(`PAR ${round.round.par}`, right, y + 36, 22, PALETTE.good, 'right', true);
    text(`STEPS ${round.steps}/${round.budget}`, right - 110, y + 36, 22, round.steps >= round.budget - 1 ? PALETTE.bad : PALETTE.text, 'right', true);
  }

  function drawTimer(round) {
    const y = 140;
    const w = FIELD.width - 48;
    const frac = Math.max(0, round.timeLeft / ROUND_SECONDS);
    context.fillStyle = PALETTE.bar;
    roundRect(24, y, w, 12, 6);
    context.fill();
    context.fillStyle = frac < 0.25 ? PALETTE.bad : PALETTE.barFill;
    if (frac > 0) {
      roundRect(24, y, w * frac, 12, 6);
      context.fill();
    }
    // The label sits at the bar's left end: right-aligned at the far edge it
    // ran past the field in screenshots and the "90s" came out clipped.
    text(`⏱ ${Math.ceil(round.timeLeft)}s`, 24, y + 10, 16, frac < 0.25 ? PALETTE.bad : PALETTE.muted, 'left', true);
  }

  function drawLadder(round) {
    const x = 24;
    let y = 194;
    text('THE LADDER — change ONE letter each step', x, y - 14, 18, PALETTE.muted, 'left', true);
    const ladder = round.ladder;
    // Show the most recent rungs; the ladder never grows past the panel.
    const maxRows = 6;
    const rows = ladder.slice(-maxRows);
    const startIndex = ladder.length - rows.length;
    for (let r = 0; r < rows.length; r += 1) {
      const word = rows[r];
      const prev = r === 0 && startIndex === 0 ? null : ladder[startIndex + r - 1];
      let changed = -1;
      if (prev) {
        for (let i = 0; i < word.length; i += 1) if (word[i] !== prev[i]) changed = i;
      }
      const isCurrent = startIndex + r === ladder.length - 1;
      drawTiles(word, x, y, TILE, {
        locked: round.round.locked,
        changed,
        current: isCurrent,
      });
      if (isCurrent) text('← YOU ARE HERE', x + rows[r].length * (TILE + GAP) + 12, y + 36, 18, PALETTE.accent, 'left', true);
      else if (r === 0 && startIndex > 0) text(`… ${startIndex} earlier rung${startIndex === 1 ? '' : 's'}`, x + rows[r].length * (TILE + GAP) + 12, y + 36, 18, PALETTE.faint, 'left');
      y += TILE + GAP;
    }
  }

  function drawSide(round, state) {
    const x = 660;
    const w = FIELD.width - 24 - x;
    // Rules box.
    context.fillStyle = PALETTE.panel;
    roundRect(x, 168, w, 168, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    context.stroke();
    text('HOW TO PLAY', x + 20, 198, 20, PALETTE.accent, 'left', true);
    const rules = [
      'Type a word, Enter to climb one rung.',
      'Change exactly ONE letter per step.',
      '🔒 A locked letter can never change.',
      '★ WILD (Space): one step that skips the dictionary.',
      'Fewer steps + time left = more points.',
    ];
    for (let i = 0; i < rules.length; i += 1) {
      text(rules[i], x + 20, 226 + i * 24, 17, PALETTE.text, 'left');
    }
    // Wild button.
    const wy = 352;
    const wildReady = round.wildLeft > 0;
    context.fillStyle = round.wildArmed ? PALETTE.wild : wildReady ? PALETTE.panel : PALETTE.bar;
    roundRect(x, wy, w, 56, 10);
    context.fill();
    context.strokeStyle = round.wildArmed ? PALETTE.wild : PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    text(
      round.wildArmed ? '★ WILD ARMED — next word skips the dictionary!' : wildReady ? `★ WILD ×${round.wildLeft} — press SPACE to arm` : '★ WILD used up',
      x + w / 2, wy + 36, 19, round.wildArmed ? '#fff' : wildReady ? PALETTE.wild : PALETTE.faint, 'center', true,
    );
    // Combo + steps.
    const cy = 440;
    text(`COMBO ×${round.combo}`, x, cy, 24, round.combo >= 2 ? PALETTE.good : PALETTE.muted, 'left', true);
    text(`STEP SCORE ${round.stepScore}`, x + w / 2, cy, 24, PALETTE.text, 'center', true);
    text(`PAR ${round.round.par}`, FIELD.width - 24, cy, 24, PALETTE.good, 'right', true);
    // Message (the feedback line — big, readable). It wraps to a second line
    // so a long message never runs past the box's right edge.
    if (round.message && round.messageT > 0) {
      const color = round.messageKind === 'good' ? PALETTE.good : round.messageKind === 'bad' ? PALETTE.bad : PALETTE.muted;
      const lines = wrapText(round.message, 19, w - 32, 2);
      const boxH = lines.length > 1 ? 86 : 64;
      context.fillStyle = PALETTE.panel;
      roundRect(x, 462, w, boxH, 10);
      context.fill();
      const firstY = 492;
      lines.forEach((line, i) => {
        text(line, x + 16, firstY + i * 22, 19, color, 'left', true);
      });
      text(round.messageKind === 'bad' ? 'Try another word.' : round.messageKind === 'good' ? 'Keep climbing!' : '', x + 16, firstY + lines.length * 22, 15, PALETTE.faint, 'left');
    }
  }

  function drawInput(round) {
    const y = 600;
    text('YOUR NEXT WORD — type letters, Enter to submit', FIELD.width / 2, y - 12, 18, PALETTE.muted, 'center', true);
    const size = 72;
    const total = round.len * (size + GAP) - GAP;
    let cx = (FIELD.width - total) / 2;
    for (let i = 0; i < round.len; i += 1) {
      const locked = round.round.locked.includes(i);
      const ch = round.input[i];
      context.fillStyle = locked ? PALETTE.tileLocked : PALETTE.tileCurrent;
      roundRect(cx, y, size, size, 10);
      context.fill();
      context.strokeStyle = locked ? PALETTE.lock : ch ? PALETTE.accent : PALETTE.tileEdge;
      context.lineWidth = locked || ch ? 3 : 1.5;
      context.stroke();
      if (ch) text(ch, cx + size / 2, y + size / 2 + size * 0.33, size * 0.6, locked ? PALETTE.lock : PALETTE.text, 'center', true);
      else if (!locked) text('_', cx + size / 2, y + size / 2 + size * 0.33, size * 0.6, PALETTE.faint, 'center', true);
      if (locked) drawLock(cx + size - 14, y + 14, 18, PALETTE.lock);
      cx += size + GAP;
    }
    text('Backspace erases • Space arms the wild • P pauses', FIELD.width / 2, y + size + 28, 16, PALETTE.faint, 'center');
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 680;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 44, accent || PALETTE.text, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 122 + i * 32, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 22, PALETTE.accent, 'center', true);
  }

  function drawTitle(state, best) {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('🪜', FIELD.width / 2, 170, 90, PALETTE.accent, 'center');
    text('LADDER RUSH', FIELD.width / 2, 250, 72, PALETTE.accent, 'center', true);
    text('A word-ladder race. One letter per step. Some letters are locked.', FIELD.width / 2, 300, 24, PALETTE.text, 'center');
    text('BAKE → BONE  •  SMART → STONE  •  BETTER → MASTER', FIELD.width / 2, 340, 24, PALETTE.muted, 'center', true);
    // A sample ladder, so the idea reads before a single key is pressed.
    // The foot of the screen is re-spaced so no two lines collide: the old
    // layout stacked the controls, the start prompt and the best score on
    // top of each other, and the best score (always 0 here) said nothing,
    // so it is dropped in favour of the volume line.
    const ladderTop = 356;
    drawTiles('BAKE', FIELD.width / 2 - 2 * (TILE + GAP), ladderTop, TILE, { locked: [0], center: false });
    drawTiles('BARE', FIELD.width / 2 - 2 * (TILE + GAP), ladderTop + TILE + GAP, TILE, { locked: [0], changed: 1 });
    drawTiles('BORE', FIELD.width / 2 - 2 * (TILE + GAP), ladderTop + 2 * (TILE + GAP), TILE, { locked: [0], changed: 1 });
    drawTiles('BONE', FIELD.width / 2 - 2 * (TILE + GAP), ladderTop + 3 * (TILE + GAP), TILE, { locked: [0], changed: 2, fill: PALETTE.tileTarget });
    text('🔒 locked  •  orange = the letter that changed  •  green = the target', FIELD.width / 2, ladderTop + 4 * (TILE + GAP) + 8, 18, PALETTE.faint, 'center');
    text('1,781-WORD DICTIONARY  •  3 LADDERS  •  PAR 11', FIELD.width / 2, ladderTop + 4 * (TILE + GAP) + 36, 20, PALETTE.accent, 'center', true);
    text('Type letters, Enter to climb. Space arms the wild. 90 seconds a round.', FIELD.width / 2, ladderTop + 4 * (TILE + GAP) + 64, 20, PALETTE.text, 'center');
    text('Press SPACE or click to start', FIELD.width / 2, FIELD.height - 16, 22, PALETTE.accent, 'center', true);
  }

  function drawRoundClear(state) {
    const r = state.round;
    drawPanel(
      `ROUND ${state.roundIndex + 1} CLEAR!`,
      [
        `${r.round.start} → ${r.round.target} in ${r.steps} steps (par ${r.round.par})`,
        `Round score ${r.roundScore}  •  Total ${state.totalScore}`,
        `Best word so far: ${state.bestWord || '—'} (${state.bestWordPoints} pts)`,
      ],
      'Press SPACE for the next round',
      PALETTE.good,
    );
  }

  function drawOver(state, best) {
    const r = state.round;
    if (state.won) {
      drawPanel(
        '🏆 YOU ARE THE MASTER!',
        [
          `All three ladders climbed — ${state.totalScore} points.`,
          `Best word: ${state.bestWord || '—'} (${state.bestWordPoints} pts in one step)`,
          `Best total: ${Math.max(best, state.totalScore)}`,
        ],
        'Press SPACE to climb again',
        PALETTE.good,
      );
    } else {
      drawPanel(
        'OUT OF TIME — LADDER LOST',
        [
          `${state.loseReason}`,
          `You reached round ${state.roundIndex + 1} of 3 — total ${state.totalScore} points.`,
          `Best word: ${state.bestWord || '—'} (${state.bestWordPoints} pts in one step)`,
        ],
        'Press SPACE to try again',
        PALETTE.bad,
      );
    }
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen. */
  function draw(state, screen, best) {
    resize();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.textBaseline = 'alphabetic';
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawHeader(state, best);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawTargetStrip(state.round);
      drawTimer(state.round);
      drawLadder(state.round);
      drawSide(state.round, state);
      drawInput(state.round);
      if (screen === SCREEN_PAUSED) {
        context.fillStyle = 'rgba(23, 19, 16, 0.72)';
        context.fillRect(0, 0, FIELD.width, FIELD.height);
        drawPanel('PAUSED', ['The ladder waits for you.'], 'Press P or SPACE to keep climbing');
      }
      return;
    }
    if (screen === SCREEN_ROUND_CLEAR) {
      drawTargetStrip(state.round);
      drawTimer(state.round);
      drawLadder(state.round);
      drawSide(state.round, state);
      drawRoundClear(state);
      return;
    }
    drawOver(state, best);
  }

  /** The wild button's box in field coordinates, for click hit-testing. */
  function wildButtonBox() {
    return { x: 660, y: 352, w: FIELD.width - 24 - 660, h: 56 };
  }

  /** Convert a click (CSS pixels, relative to the canvas) to field coordinates. */
  function toField(px, py) {
    const ratio = window.devicePixelRatio || 1;
    const cssX = px;
    const cssY = py;
    return {
      x: (cssX * ratio - view.x) / view.scale,
      y: (cssY * ratio - view.y) / view.scale,
    };
  }

  return { draw, wildButtonBox, toField };
}
