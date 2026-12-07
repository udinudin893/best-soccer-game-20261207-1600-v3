// Boot: wire the canvas, input, sound, match and renderer together and
// run a fixed-timestep loop so play is identical on every display.
// A small debug handle is exposed on window.__harbor so scripted
// playtests can stage scenes for the entry's screenshots.

import { VIEW } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Match } from './match.js';
import { Renderer } from './render.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const input = new Input(canvas);
const sound = new SoundBank();
const match = new Match(input, sound);
const renderer = new Renderer(ctx);

window.addEventListener('pointerdown', () => sound.unlock(), { once: true });
window.addEventListener('keydown', () => sound.unlock(), { once: true });

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(now) {
  let elapsed = (now - last) / 1000;
  last = now;
  if (elapsed > 0.25) elapsed = 0.25; // tab was away; do not spiral
  accumulator += elapsed;
  while (accumulator >= STEP) {
    match.update(STEP);
    accumulator -= STEP;
  }
  renderer.draw(match);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hooks: staged scenes for screenshots and quick state checks.
window.__harbor = {
  match,
  start() {
    sound.unlock();
    match.startMatch();
  },
  setClock(seconds) {
    match.clock = seconds;
  },
  placeBall(x, y) {
    match.ball.placeAt(x, y);
  },
  giveBall(player) {
    match.ball.carrier = player;
    match.ball.lastTouch = player;
  },
  forceGoal(side) {
    match.awardGoal(side);
  },
  state() {
    return {
      state: match.state,
      clock: match.clock,
      score: { ...match.score },
      ball: { x: match.ball.x, y: match.ball.y },
    };
  },
};
