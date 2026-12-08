// physics.js — ball motion, player movement, tackles, kicks and goal detection.
import { PITCH, TUNING } from './config.js';

export function createBall() {
  return {
    x: PITCH.width / 2,
    y: PITCH.height / 2,
    vx: 0,
    vy: 0,
    z: 0, // height above the pitch; shots rise, passes stay low
    vz: 0,
    radius: 9,
    lastTouch: null,
  };
}

export function createPlayer(team, index, x, y) {
  return {
    team,
    index,
    number: index + 1,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: 15,
    stamina: TUNING.staminaMax,
    kickCooldown: 0,
    homeX: x,
    homeY: y,
    controlled: false,
  };
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function clampToPitch(entity, radius) {
  entity.x = Math.max(radius, Math.min(PITCH.width - radius, entity.x));
  entity.y = Math.max(radius, Math.min(PITCH.height - radius, entity.y));
}

// Move a player toward a target point at up to `speed`, with stamina cost while sprinting.
export function movePlayerToward(player, targetX, targetY, speed, dt, sprinting) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) {
    player.vx = 0;
    player.vy = 0;
    return;
  }
  let actualSpeed = speed;
  if (sprinting && player.stamina > 0) {
    actualSpeed *= TUNING.sprintMultiplier;
    player.stamina = Math.max(0, player.stamina - TUNING.staminaDrainPerSecond * dt);
  } else {
    player.stamina = Math.min(TUNING.staminaMax, player.stamina + TUNING.staminaRegenPerSecond * dt);
  }
  // Tired legs are slower legs.
  if (player.stamina < TUNING.staminaLowThreshold) actualSpeed *= 0.85;
  const step = Math.min(dist, actualSpeed * dt);
  player.vx = (dx / dist) * actualSpeed;
  player.vy = (dy / dist) * actualSpeed;
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  clampToPitch(player, player.radius);
}

// A soft push so players never overlap.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = a.radius + b.radius - 4;
      if (dist > 0 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        clampToPitch(a, a.radius);
        clampToPitch(b, b.radius);
      }
    }
  }
}

// The ball rolls, bounces off the touchlines, rises and falls, and is trapped by a
// nearby player's foot when it is slow enough.
export function updateBall(ball, players, dt, onBounce) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) {
    ball.vz -= 520 * dt; // gravity on a rising shot
  } else {
    ball.z = 0;
    if (ball.vz < -60 && onBounce) onBounce();
    ball.vz = 0;
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 0) {
    const factor = Math.pow(TUNING.ballFriction, dt * 60);
    ball.vx *= factor;
    ball.vy *= factor;
    if (speed < 8) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }
  // Touchlines and end lines bounce the ball back, except inside a goal mouth.
  const inGoalMouth = Math.abs(ball.y - PITCH.height / 2) < PITCH.goalHalfWidth;
  if (ball.x < ball.radius && !(inGoalMouth && ball.z < 26)) {
    ball.x = ball.radius;
    ball.vx = Math.abs(ball.vx) * 0.6;
    if (onBounce) onBounce();
  }
  if (ball.x > PITCH.width - ball.radius && !(inGoalMouth && ball.z < 26)) {
    ball.x = PITCH.width - ball.radius;
    ball.vx = -Math.abs(ball.vx) * 0.6;
    if (onBounce) onBounce();
  }
  if (ball.y < ball.radius) {
    ball.y = ball.radius;
    ball.vy = Math.abs(ball.vy) * 0.6;
  }
  if (ball.y > PITCH.height - ball.radius) {
    ball.y = PITCH.height - ball.radius;
    ball.vy = -Math.abs(ball.vy) * 0.6;
  }
  // A slow ball at a player's feet is trapped and dribbled.
  for (const player of players) {
    if (ball.z > 26) continue;
    const dist = distance(ball, player);
    if (dist < TUNING.controlRadius && speed < 260) {
      ball.x = player.x + (player.vx * 0.06 || 0);
      ball.y = player.y + (player.vy * 0.06 || 0);
      ball.vx = player.vx * 0.9;
      ball.vy = player.vy * 0.9;
      ball.lastTouch = player;
      break;
    }
  }
}

// Kick the ball from `player` toward a point. A shot rises; a pass stays low.
export function kickBall(ball, player, targetX, targetY, power, lift) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.min(TUNING.ballMaxSpeed, power);
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = lift ? 190 + Math.random() * 60 : 0;
  ball.z = Math.max(ball.z, 2);
  ball.lastTouch = player;
  player.kickCooldown = TUNING.kickCooldownSeconds;
}

// A defender within tackling range knocks a loose ball free.
export function tryTackle(ball, tackler, carrier) {
  if (!carrier || tackler.team === carrier.team) return false;
  if (distance(tackler, ball) > TUNING.tackleRadius) return false;
  if (ball.z > 26) return false;
  const angle = Math.atan2(ball.y - tackler.y, ball.x - tackler.x);
  ball.vx = Math.cos(angle) * 260;
  ball.vy = Math.sin(angle) * 260;
  ball.vz = 40;
  ball.lastTouch = tackler;
  return true;
}

// Returns 'home' or 'away' when the ball has crossed a goal line inside the mouth.
export function checkGoal(ball) {
  const inMouth = Math.abs(ball.y - PITCH.height / 2) < PITCH.goalHalfWidth - 4;
  if (!inMouth || ball.z > 30) return null;
  // Left goal is the one away attacks; right goal is the one home attacks.
  if (ball.x < -6) return 'away';
  if (ball.x > PITCH.width + 6) return 'home';
  return null;
}
