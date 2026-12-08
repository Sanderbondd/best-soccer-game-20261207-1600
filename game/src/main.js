// main.js — boots Street Strikers: the loop, the HUD and the menu overlays.
import { PITCH, TEAMS } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createMatch, startMatch, updateMatch, matchClockText, resultText, burstConfetti, PHASES } from './game.js';
import { render } from './render.js';

const canvas = document.getElementById('pitch');
canvas.width = PITCH.width + PITCH.margin * 2;
canvas.height = PITCH.height + PITCH.margin * 2;
const ctx = canvas.getContext('2d');

const audio = createAudio();
const input = createInput(canvas);
const match = createMatch(audio);

const params = new URLSearchParams(window.location.search);
const autoplay = params.get('autoplay') === '1';
const scene = params.get('scene') || '';

// HUD elements.
const homeScoreEl = document.getElementById('home-score');
const awayScoreEl = document.getElementById('away-score');
const clockEl = document.getElementById('clock');
const staminaFillEl = document.getElementById('stamina-fill');
const staminaLabelEl = document.getElementById('stamina-label');
const feedEl = document.getElementById('feed');
const bannerEl = document.getElementById('banner');
const menuEl = document.getElementById('menu');
const endEl = document.getElementById('end-screen');
const endTitleEl = document.getElementById('end-title');
const endScoreEl = document.getElementById('end-score');
const muteButton = document.getElementById('mute-button');
const restartButton = document.getElementById('restart-button');
const startButton = document.getElementById('start-button');

let lastFeedText = '';
let paused = false;

function updateHud() {
  homeScoreEl.textContent = String(match.score.home);
  awayScoreEl.textContent = String(match.score.away);
  clockEl.textContent = matchClockText(match);
  const stamina = match.controlledPlayer ? Math.round(match.controlledPlayer.stamina) : 100;
  staminaFillEl.style.width = `${stamina}%`;
  staminaFillEl.classList.toggle('low', stamina < 25);
  staminaLabelEl.textContent = `Stamina ${stamina}%`;
  const latest = match.events[0] || '';
  if (latest !== lastFeedText) {
    lastFeedText = latest;
    feedEl.textContent = latest;
  }
  bannerEl.textContent = match.phase === PHASES.GOAL ? match.goalMessage : '';
  bannerEl.classList.toggle('show', match.phase === PHASES.GOAL);
  menuEl.classList.toggle('hidden', match.phase !== PHASES.MENU);
  const showEnd = match.phase === PHASES.FULL_TIME;
  endEl.classList.toggle('hidden', !showEnd);
  if (showEnd) {
    endTitleEl.textContent = resultText(match);
    endScoreEl.textContent = `${TEAMS.home.name} ${match.score.home} — ${match.score.away} ${TEAMS.away.name}`;
  }
}

function applyScenePreset() {
  if (scene === 'kickoff') {
    startMatch(match);
    match.clock = 34; // mid first half, scoreboard and clock already alive
  } else if (scene === 'goal') {
    startMatch(match);
    match.score.home = 2;
    match.score.away = 1;
    match.clock = 71;
    match.phase = PHASES.GOAL;
    match.goalTimer = 2.6;
    match.goalMessage = 'GOAL! Ember Foxes — No. 9 finds the net!';
    match.excitement = 1;
    match.ball.x = PITCH.width - 30;
    match.ball.y = PITCH.height / 2;
    match.ball.vx = 120;
    match.ball.vz = 120;
    match.ball.z = 20;
    burstConfetti(match, PITCH.width - 40, PITCH.height / 2, ['#e8491d', '#ffd54a', '#ffffff', '#7cf29c']);
  } else if (scene === 'fulltime') {
    startMatch(match);
    match.score.home = 3;
    match.score.away = 2;
    match.clock = 119;
    match.phase = PHASES.FULL_TIME;
  } else if (autoplay) {
    startMatch(match);
  }
}

startButton.addEventListener('click', () => {
  audio.unlock();
  startMatch(match);
});
restartButton.addEventListener('click', () => {
  audio.unlock();
  startMatch(match);
});
muteButton.addEventListener('click', () => {
  const muted = audio.toggleMute();
  muteButton.textContent = muted ? '🔇 Sound off' : '🔊 Sound on';
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && match.phase === PHASES.MENU) {
    audio.unlock();
    startMatch(match);
  }
  if ((event.key === 'r' || event.key === 'R') && match.phase === PHASES.FULL_TIME) {
    startMatch(match);
  }
  if (event.key === 'p' || event.key === 'P') paused = !paused;
});
canvas.addEventListener('mousedown', () => audio.unlock());

applyScenePreset();

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!paused) updateMatch(match, input, dt, autoplay);
  render(ctx, match);
  updateHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- Self-test hook: ?selftest=1 drives the game headlessly and reports. ----
if (params.get('selftest') === '1') {
  const report = { phase: '', score: null, clock: '', errors: [] };
  window.addEventListener('error', (event) => report.errors.push(String(event.message)));
  startMatch(match);
  // Drive the controlled player toward the ball, then shoot, for 6 simulated seconds.
  const step = () => {
    const player = match.controlledPlayer;
    const ball = match.ball;
    const dx = ball.x - player.x;
    const dy = ball.y - player.y;
    const keys = new Set();
    if (dx > 8) keys.add('d');
    if (dx < -8) keys.add('a');
    if (dy > 8) keys.add('s');
    if (dy < -8) keys.add('w');
    input.keys.clear();
    for (const key of keys) input.keys.add(key);
    if (Math.hypot(dx, dy) < 30) input.keys.add('z');
  };
  let ticks = 0;
  const timer = setInterval(() => {
    step();
    ticks += 1;
    if (ticks >= 360) {
      clearInterval(timer);
      report.phase = match.phase;
      report.score = { ...match.score };
      report.clock = matchClockText(match);
      report.ballSpeed = Math.round(Math.hypot(match.ball.vx, match.ball.vy));
      report.ballPosition = { x: Math.round(match.ball.x), y: Math.round(match.ball.y) };
      const output = document.getElementById('selftest-output');
      output.textContent = JSON.stringify(report);
      document.title = `SELFTEST ${JSON.stringify(report)}`;
    }
  }, 1000 / 60);
}
