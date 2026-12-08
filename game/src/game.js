// game.js — the match state machine: kickoff, play, goal, full time, restart.
import { PITCH, TEAMS, TEAM_SIZE, MATCH_SECONDS, TUNING, FORMATIONS } from './config.js';
import { createBall, createPlayer, updateBall, kickBall, tryTackle, checkGoal, separatePlayers, distance, movePlayerToward } from './physics.js';
import { updateAiPlayer, nearestToBall, bestPassTarget } from './ai.js';
import { moveVector, sprintHeld, passPressed, shootPressed } from './input.js';

export const PHASES = {
  MENU: 'menu',
  PLAYING: 'playing',
  GOAL: 'goal',
  FULL_TIME: 'fulltime',
};

export function createMatch(audio) {
  const match = {
    phase: PHASES.MENU,
    players: [],
    ball: createBall(),
    score: { home: 0, away: 0 },
    clock: 0, // real seconds played
    goalTimer: 0,
    lastScorer: null,
    goalMessage: '',
    controlledPlayer: null,
    particles: [],
    excitement: 0,
    audio,
    events: [], // short match feed, newest first
  };
  resetPositions(match);
  return match;
}

function resetPositions(match) {
  match.players = [];
  for (const side of ['home', 'away']) {
    const team = TEAMS[side];
    for (let i = 0; i < TEAM_SIZE; i++) {
      const spot = FORMATIONS[side][i];
      match.players.push(createPlayer(team, i, spot[0] * PITCH.width, spot[1] * PITCH.height));
    }
  }
  match.ball = createBall();
  match.controlledPlayer = match.players.find((p) => p.team.id === 'home' && p.index === 3) || null;
  if (match.controlledPlayer) match.controlledPlayer.controlled = true;
}

export function startMatch(match) {
  match.score = { home: 0, away: 0 };
  match.clock = 0;
  match.events = [];
  match.goalMessage = '';
  match.lastScorer = null;
  resetPositions(match);
  match.phase = PHASES.PLAYING;
  match.audio.whistle(1);
  addEvent(match, 'Kick-off! Ember Foxes get us under way.');
}

export function addEvent(match, text) {
  match.events.unshift(text);
  match.events = match.events.slice(0, 4);
}

export function burstConfetti(match, x, y, colors) {
  for (let i = 0; i < 90; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 260;
    match.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      size: 2 + Math.random() * 3.5,
      color: colors[i % colors.length],
      life: 1.4 + Math.random(),
      maxLife: 1.4 + Math.random(),
    });
  }
}

function kickoffAfterGoal(match, concedingTeamId) {
  resetPositions(match);
  // The team that conceded restarts from the centre.
  const restartTeam = concedingTeamId;
  const kicker = match.players.find((p) => p.team.id === restartTeam && p.index === 3);
  if (kicker) {
    match.ball.x = PITCH.width / 2;
    match.ball.y = PITCH.height / 2;
    match.ball.lastTouch = kicker;
  }
  match.controlledPlayer = match.players.find((p) => p.team.id === 'home' && p.index === 3) || null;
  match.players.forEach((p) => { p.controlled = p === match.controlledPlayer; });
}

function onGoal(match, scoringTeamId) {
  const team = TEAMS[scoringTeamId];
  match.score[scoringTeamId] += 1;
  match.lastScorer = scoringTeamId;
  match.phase = PHASES.GOAL;
  match.goalTimer = TUNING.goalCelebrationSeconds;
  match.excitement = 1;
  const scorer = match.ball.lastTouch;
  match.goalMessage = `GOAL! ${team.name}${scorer ? ` — No. ${scorer.number} finds the net` : ''}!`;
  addEvent(match, match.goalMessage);
  const goalX = scoringTeamId === 'home' ? PITCH.width : 0;
  burstConfetti(match, goalX, PITCH.height / 2, [team.shirt, '#ffd54a', '#ffffff', '#7cf29c']);
  match.audio.goalCheer();
  match.audio.whistle(1);
}

function updateParticles(match, dt) {
  for (const p of match.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 220 * dt;
    p.life -= dt;
  }
  match.particles = match.particles.filter((p) => p.life > 0);
}

function switchControlToBallCarrier(match) {
  const homePlayers = match.players.filter((p) => p.team.id === 'home');
  const carrier = nearestToBall(homePlayers, match.ball);
  if (carrier && carrier !== match.controlledPlayer) {
    if (match.controlledPlayer) match.controlledPlayer.controlled = false;
    match.controlledPlayer = carrier;
    carrier.controlled = true;
  }
}

function updateControlledPlayer(match, input, dt) {
  const player = match.controlledPlayer;
  if (!player) return;
  const vector = moveVector(input);
  if (vector.x !== 0 || vector.y !== 0) {
    // Same stamina and speed rules as the AI, via the shared movement helper.
    movePlayerToward(
      player,
      player.x + vector.x * 60,
      player.y + vector.y * 60,
      TUNING.playerSpeed,
      dt,
      sprintHeld(input),
    );
  } else {
    player.vx = 0;
    player.vy = 0;
    player.stamina = Math.min(TUNING.staminaMax, player.stamina + TUNING.staminaRegenPerSecond * dt);
  }

  if (player.kickCooldown > 0) player.kickCooldown -= dt;
  const ball = match.ball;
  const hasBall = ball.lastTouch === player && distance(player, ball) < 30 && ball.z < 26;
  if (hasBall && player.kickCooldown <= 0) {
    const homeMates = match.players.filter((p) => p.team.id === 'home');
    const awayPlayers = match.players.filter((p) => p.team.id === 'away');
    if (shootPressed(input)) {
      const goal = { x: PITCH.width, y: PITCH.height / 2 + (Math.random() - 0.5) * 80 };
      kickBall(ball, player, goal.x, goal.y, TUNING.shootSpeed, true);
      match.audio.kick();
      addEvent(match, `${player.team.name} No. ${player.number} shoots!`);
    } else if (passPressed(input)) {
      if (input.clicked) {
        // Mouse click: pass or shoot toward the cursor.
        const goal = { x: PITCH.width, y: PITCH.height / 2 };
        const distToGoal = distance(player, goal);
        if (input.clickX - PITCH.margin > PITCH.width - 200 && distToGoal < 320) {
          kickBall(ball, player, input.clickX - PITCH.margin, input.clickY - PITCH.margin, TUNING.shootSpeed, true);
          match.audio.kick();
          addEvent(match, `${player.team.name} No. ${player.number} shoots!`);
        } else {
          kickBall(ball, player, input.clickX - PITCH.margin, input.clickY - PITCH.margin, TUNING.passSpeed, false);
          match.audio.pass();
        }
        input.clicked = false;
      } else {
        const mate = bestPassTarget(player, homeMates, awayPlayers);
        if (mate) {
          kickBall(ball, player, mate.x, mate.y, TUNING.passSpeed, false);
          match.audio.pass();
        }
      }
    }
  }
  if (input.clicked) input.clicked = false;
}

export function updateMatch(match, input, dt, autoplay) {
  updateParticles(match, dt);
  match.excitement = Math.max(0, match.excitement - dt * 0.25);

  if (match.phase === PHASES.GOAL) {
    match.goalTimer -= dt;
    updateBall(match.ball, match.players, dt, () => match.audio.bounce());
    if (match.goalTimer <= 0) {
      const conceding = match.lastScorer === 'home' ? 'away' : 'home';
      kickoffAfterGoal(match, conceding);
      match.phase = PHASES.PLAYING;
    }
    return;
  }
  if (match.phase !== PHASES.PLAYING) return;

  match.clock += dt;
  if (match.clock >= MATCH_SECONDS) {
    match.phase = PHASES.FULL_TIME;
    match.audio.whistle(3);
    const { home, away } = match.score;
    const result = home > away ? 'Ember Foxes win the Rooftop Cup!' : away > home ? 'Azure Herons win the Rooftop Cup!' : 'Honours even — a draw at the Rooftop Cup!';
    addEvent(match, `Full time. ${result}`);
    return;
  }

  // Control: in autoplay both teams are AI; otherwise the human plays the Foxes.
  if (autoplay) {
    for (const player of match.players) updateAiPlayer(player, match, dt);
  } else {
    switchControlToBallCarrier(match);
    updateControlledPlayer(match, input, dt);
    for (const player of match.players) {
      if (player === match.controlledPlayer) continue;
      updateAiPlayer(player, match, dt);
    }
  }

  separatePlayers(match.players);
  updateBall(match.ball, match.players, dt, () => match.audio.bounce());

  // Tackles: any defender close to the ball carrier can win it.
  const carrier = match.ball.lastTouch;
  if (carrier) {
    for (const player of match.players) {
      if (player.team === carrier.team) continue;
      if (tryTackle(match.ball, player, carrier)) {
        addEvent(match, `${player.team.name} No. ${player.number} wins it back!`);
        match.audio.kick();
        break;
      }
    }
  }

  const scorer = checkGoal(match.ball);
  if (scorer) onGoal(match, scorer);
}

// Match clock shown as a 90-minute clock: 120 real seconds = 90 match minutes.
export function matchClockText(match) {
  const matchMinutes = (match.clock / MATCH_SECONDS) * 90;
  const minutes = Math.floor(matchMinutes);
  const seconds = Math.floor((matchMinutes - minutes) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function resultText(match) {
  const { home, away } = match.score;
  if (home > away) return 'Ember Foxes win!';
  if (away > home) return 'Azure Herons win!';
  return 'It ends level!';
}
