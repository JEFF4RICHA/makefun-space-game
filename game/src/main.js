// Boot: canvas, input, the frame loop, and the ?shot= scenes the
// screenshots are staged from. The game runs at a fixed 60 Hz step so a
// staged scene is the same on every machine.
import { createAudio, toggleMute, unlockAudio } from './audio.js';
import { createGame, startMission, stepGame } from './game.js';
import { attachInput, createInput, keyPressed } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { STEP, VIEW_H, VIEW_W } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const shot = params.get('shot');

const audio = createAudio();
const input = createInput();
attachInput(input, canvas);

let game = createGame(seed);
let paused = false;
let shotReady = false;

if (shot) {
  const staged = stageShot(shot, game);
  game = staged.game;
  // The start scene keeps the title screen over the live system.
  shotReady = true;
}

const status = document.getElementById('status');
function announce(text) {
  if (status) status.textContent = text;
}

let last = performance.now();
let acc = 0;
let time = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += dt;
  if (!shot) {
    if (keyPressed(input, 'p', 'P')) paused = !paused;
    if (keyPressed(input, 'r', 'R')) {
      game = createGame(seed);
      game = startMission(game);
      paused = false;
    }
    if (keyPressed(input, 'Enter') || keyPressed(input, ' ')) {
      if (game.screen === 'title') {
        unlockAudio(audio);
        game = startMission(game);
      }
    }
    if (game.screen === 'title' && input.mouse.clicked) {
      input.mouse.clicked = false;
      unlockAudio(audio);
      game = startMission(game);
    }
    if (keyPressed(input, 'm', 'M')) toggleMute(audio);
    if (!paused) {
      acc += dt;
      while (acc >= STEP) {
        game = stepGame(game, input, audio, STEP);
        acc -= STEP;
      }
    }
  } else {
    // A staged scene is a still: one render, then it is ready to shoot.
    if (!shotReady) shotReady = true;
  }
  render(ctx, game, time);
  if (shot) window.__shotReady = true;
  else window.__shotReady = false;
  announce(game.screen === 'title'
    ? 'Aurora Drift: press Enter to launch.'
    : `Aurora Drift: fuel ${Math.round(game.fuel)}, hull ${Math.round(game.hull)}.`);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
