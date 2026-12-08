// ai.js — team-mate positioning, opponent pressing and goalkeeper behaviour.
import { PITCH, TUNING, FORMATIONS } from './config.js';
import { distance, movePlayerToward, kickBall } from './physics.js';

function goalCentre(team) {
  // The goal the team attacks.
  const x = team.attackDirection === 1 ? PITCH.width : 0;
  return { x, y: PITCH.height / 2 };
}

function ownGoalCentre(team) {
  const x = team.attackDirection === 1 ? 0 : PITCH.width;
  return { x, y: PITCH.height / 2 };
}

export function nearestToBall(players, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const player of players) {
    const dist = distance(player, ball);
    if (dist < bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  return best;
}

// The best pass target: the team-mate furthest upfield who is not tightly marked.
export function bestPassTarget(player, teamMates, opponents) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teamMates) {
    if (mate === player) continue;
    const forward = (mate.x - player.x) * player.team.attackDirection;
    let marking = 0;
    for (const opponent of opponents) {
      if (distance(opponent, mate) < 70) marking += 1;
    }
    const score = forward * 1.6 - distance(player, mate) * 0.4 - marking * 120;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// Decide one AI player's movement and kicks for this tick.
export function updateAiPlayer(player, match, dt) {
  const { ball, players } = match;
  const teamMates = players.filter((p) => p.team === player.team);
  const opponents = players.filter((p) => p.team !== player.team);
  const isGoalkeeper = player.index === 0;
  const ballDist = distance(player, ball);
  const myTeamHasBall = ball.lastTouch && ball.lastTouch.team === player.team;
  const iAmClosest = nearestToBall(teamMates, ball) === player;

  if (player.kickCooldown > 0) player.kickCooldown -= dt;

  // --- Goalkeeper: hold the line, dive across when the ball comes close. ---
  if (isGoalkeeper) {
    const goal = ownGoalCentre(player.team);
    const guardX = goal.x + player.team.attackDirection * 26;
    const guardY = PITCH.height / 2 + (ball.y - PITCH.height / 2) * 0.28;
    if (ballDist < 150 && ball.lastTouch && ball.lastTouch.team !== player.team) {
      movePlayerToward(player, ball.x, ball.y, TUNING.playerSpeed * 1.15, dt, false);
      if (ballDist < TUNING.controlRadius + 6 && player.kickCooldown <= 0) {
        const target = bestPassTarget(player, teamMates, opponents) || { x: PITCH.width / 2, y: PITCH.height / 2 };
        kickBall(ball, player, target.x, target.y, TUNING.passSpeed, false);
      }
    } else {
      movePlayerToward(player, guardX, guardY, TUNING.playerSpeed * 0.8, dt, false);
    }
    return;
  }

  // --- Outfield: chase the ball when closest and our team does not have it. ---
  if (!myTeamHasBall && iAmClosest && ballDist < 420) {
    movePlayerToward(player, ball.x, ball.y, TUNING.playerSpeed * 1.05, dt, true);
    return;
  }

  // --- With the ball: dribble upfield, pass when pressed, shoot when in range. ---
  if (myTeamHasBall && ball.lastTouch === player && ballDist < TUNING.controlRadius + 8) {
    const target = goalCentre(player.team);
    const distToGoal = distance(player, target);
    const pressed = opponents.some((o) => distance(o, player) < 60);
    if (distToGoal < 250 && player.kickCooldown <= 0) {
      const aimY = PITCH.height / 2 + (Math.random() - 0.5) * 90;
      kickBall(ball, player, target.x, aimY, TUNING.shootSpeed, true);
      return;
    }
    if (pressed && player.kickCooldown <= 0) {
      const mate = bestPassTarget(player, teamMates, opponents);
      if (mate) {
        kickBall(ball, player, mate.x, mate.y, TUNING.passSpeed, false);
        return;
      }
    }
    // Dribble toward goal, veering away from the nearest opponent.
    const nearestOpponent = opponents.reduce((best, o) => (distance(o, player) < distance(best, player) ? o : best), opponents[0]);
    let tx = target.x;
    let ty = target.y;
    if (nearestOpponent && distance(nearestOpponent, player) < 90) {
      const away = Math.atan2(player.y - nearestOpponent.y, player.x - nearestOpponent.x);
      tx = player.x + Math.cos(away) * 60 + player.team.attackDirection * 80;
      ty = player.y + Math.sin(away) * 60;
    }
    movePlayerToward(player, tx, ty, TUNING.playerSpeed, dt, false);
    return;
  }

  // --- Off the ball: hold a shifted formation spot, pushing up when we attack. ---
  const spot = FORMATIONS[player.team.id][player.index];
  const shift = myTeamHasBall ? 70 : -30;
  const tx = spot[0] * PITCH.width + player.team.attackDirection * shift + (ball.x - PITCH.width / 2) * 0.12;
  const ty = spot[1] * PITCH.height + (ball.y - PITCH.height / 2) * 0.18;
  movePlayerToward(player, tx, ty, TUNING.playerSpeed * 0.7, dt, false);
}
