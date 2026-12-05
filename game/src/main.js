// Boot and the one loop: input is read every frame, the round clock advances,
// and the renderer paints what is there. The game moves between five screens:
// title, play, paused, round clear and game over.
//
// ?seed=N fixes the game. ?shot=title|start|play|round3|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { createGame, EVENT_GAME_OVER, EVENT_ROUND_WIN } from './state.js';
import {
  ACTION_CONFIRM,
  ACTION_PAUSE,
  ACTION_SUBMIT,
  ACTION_WILD,
  createInput,
} from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const game = createGame(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = 'title';
  let best = readBest();
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    game.start();
    screen = 'play';
    announce('Playing. Round 1: change BAKE into BONE, one letter at a time.');
  }

  function endGame() {
    screen = 'over';
    if (game.state.totalScore > best) {
      best = game.state.totalScore;
      saveBest(best);
    }
    announce(
      game.state.won
        ? `You are the master! Total ${game.state.totalScore}. Best ${best}.`
        : `Game over. Total ${game.state.totalScore}. Best ${best}.`,
    );
  }

  function handleInput() {
    const actions = input.takeActions();
    for (const ch of input.takeLetters()) {
      if (screen === 'play') game.typeLetter(ch);
    }
    const backspaces = input.takeBackspaces();
    for (let i = 0; i < backspaces; i += 1) if (screen === 'play') game.backspace();
    const clicks = input.takeClicks();

    if (screen === 'title' || screen === 'over') {
      if (actions & ACTION_CONFIRM) {
        if (screen === 'over') endGameRefresh();
        startGame();
      }
      return;
    }
    if (screen === 'roundClear') {
      if (actions & ACTION_CONFIRM) {
        game.next();
        screen = 'play';
        announce(`Round ${game.state.roundIndex + 1}: change ${game.state.round.round.start} into ${game.state.round.round.target}.`);
      }
      return;
    }
    if (screen === 'paused') {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = 'play';
        announce('Playing.');
      }
      return;
    }
    // Play screen.
    if (actions & ACTION_PAUSE) {
      screen = 'paused';
      announce('Paused.');
      return;
    }
    if (actions & ACTION_SUBMIT) {
      const events = game.submit();
      if (events & EVENT_ROUND_WIN) {
        announce(game.state.round.message);
        if (events & EVENT_GAME_OVER) endGame();
        else screen = 'roundClear';
      } else if (events & EVENT_GAME_OVER) {
        endGame();
      } else {
        announce(game.state.round.message);
      }
    }
    if (actions & ACTION_WILD) {
      game.toggleWild();
      announce(game.state.round.message);
    }
    for (const click of clicks) {
      const field = renderer.toField(click.x, click.y);
      const box = renderer.wildButtonBox();
      if (field.x >= box.x && field.x <= box.x + box.w && field.y >= box.y && field.y <= box.y + box.h) {
        game.toggleWild();
        announce(game.state.round.message);
      }
    }
  }

  // After a game over, the next confirm starts a fresh game; endGameRefresh
  // keeps the best score on the panel until then.
  function endGameRefresh() {
    if (game.state.totalScore > best) {
      best = game.state.totalScore;
      saveBest(best);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    handleInput();
    if (screen === 'play') {
      const events = game.tick(dt);
      if (events & EVENT_GAME_OVER) endGame();
    }
    renderer.draw(game.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    }
  });

  announce('Ladder Rush. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
