// render.js — draws the pitch, the teams, the ball and the goal celebrations.
import { PITCH, TEAMS } from './config.js';

const STRIPES = 12;

function drawPitch(ctx) {
  const m = PITCH.margin;
  // Surround: dark green apron, then the striped pitch.
  ctx.fillStyle = '#0c5a2e';
  ctx.fillRect(0, 0, PITCH.width + m * 2, PITCH.height + m * 2);
  for (let i = 0; i < STRIPES; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1d8a46' : '#187a3c';
    ctx.fillRect(m + (i * PITCH.width) / STRIPES, m, PITCH.width / STRIPES + 1, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  // Touchlines and halfway line.
  ctx.strokeRect(m, m, PITCH.width, PITCH.height);
  ctx.beginPath();
  ctx.moveTo(m + PITCH.width / 2, m);
  ctx.lineTo(m + PITCH.width / 2, m + PITCH.height);
  ctx.stroke();
  // Centre circle and spot.
  ctx.beginPath();
  ctx.arc(m + PITCH.width / 2, m + PITCH.height / 2, PITCH.centreCircleRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(m + PITCH.width / 2, m + PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and penalty spots, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? m : m + PITCH.width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(
      side === 0 ? m : m + PITCH.width - PITCH.penaltyBoxWidth,
      m + (PITCH.height - PITCH.penaltyBoxHeight) / 2,
      PITCH.penaltyBoxWidth,
      PITCH.penaltyBoxHeight,
    );
    ctx.strokeRect(
      side === 0 ? m : m + PITCH.width - PITCH.sixYardWidth,
      m + (PITCH.height - PITCH.sixYardHeight) / 2,
      PITCH.sixYardWidth,
      PITCH.sixYardHeight,
    );
    ctx.beginPath();
    ctx.arc(m + (side === 0 ? 1 : -1) * 0 + (side === 0 ? 108 : PITCH.width - 108), m + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = side === 0 ? m : m + PITCH.width;
    ctx.beginPath();
    ctx.arc(cx, m, 18, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, m + PITCH.height, 18, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const m = PITCH.margin;
  const cy = m + PITCH.height / 2;
  for (const side of [0, 1]) {
    const outerX = side === 0 ? m - PITCH.goalDepth : m + PITCH.width;
    const innerX = side === 0 ? m : m + PITCH.width;
    // Net box.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(
      side === 0 ? outerX : innerX,
      cy - PITCH.goalHalfWidth,
      PITCH.goalDepth,
      PITCH.goalHalfWidth * 2,
    );
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(
      side === 0 ? outerX : innerX,
      cy - PITCH.goalHalfWidth,
      PITCH.goalDepth,
      PITCH.goalHalfWidth * 2,
    );
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const x = (side === 0 ? outerX : innerX) + (i * PITCH.goalDepth) / 5;
      ctx.beginPath();
      ctx.moveTo(x, cy - PITCH.goalHalfWidth);
      ctx.lineTo(x, cy + PITCH.goalHalfWidth);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      const y = cy - PITCH.goalHalfWidth + (i * PITCH.goalHalfWidth * 2) / 6;
      ctx.beginPath();
      ctx.moveTo(side === 0 ? outerX : innerX, y);
      ctx.lineTo(side === 0 ? outerX + PITCH.goalDepth : innerX + PITCH.goalDepth, y);
      ctx.stroke();
    }
    // Goal posts.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(innerX - 3, cy - PITCH.goalHalfWidth - 3, 6, 6);
    ctx.fillRect(innerX - 3, cy + PITCH.goalHalfWidth - 3, 6, 6);
  }
}

function drawCrowd(ctx, excitement) {
  const m = PITCH.margin;
  const rows = 3;
  const dotGap = 13;
  for (let row = 0; row < rows; row++) {
    for (let side of [0, 1]) {
      const y = side === 0 ? 12 + row * 11 : PITCH.height + m * 2 - 14 - row * 11;
      for (let x = 8; x < PITCH.width + m * 2 - 8; x += dotGap) {
        const wave = excitement > 0.3 ? Math.sin(x * 0.05 + performance.now() / 90 + row) * 3 * excitement : 0;
        const hue = (x * 7 + row * 53) % 360;
        ctx.fillStyle = `hsl(${hue}, 65%, ${55 + ((x + row) % 3) * 8}%)`;
        ctx.beginPath();
        ctx.arc(x, y + wave, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawPlayer(ctx, player, isControlled) {
  const m = PITCH.margin;
  const team = TEAMS[player.team.id];
  const x = m + player.x;
  const y = m + player.y;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 5, player.radius, player.radius * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: shirt circle with a darker ring, shorts dot below.
  ctx.fillStyle = team.shirtDark;
  ctx.beginPath();
  ctx.arc(x, y, player.radius + 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(x, y, player.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(x, y + player.radius * 0.45, 6, 0, Math.PI * 2);
  ctx.fill();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), x, y - 1);
  // Controlled player: a bright ring and a small arrow.
  if (isControlled) {
    ctx.strokeStyle = '#ffd54a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, player.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd54a';
    ctx.beginPath();
    ctx.moveTo(x, y - player.radius - 16);
    ctx.lineTo(x - 6, y - player.radius - 7);
    ctx.lineTo(x + 6, y - player.radius - 7);
    ctx.closePath();
    ctx.fill();
  }
  // Tired player: a small stamina puff above the head.
  if (player.stamina < 25) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('💨', x, y - player.radius - 12);
  }
}

function drawBall(ctx, ball) {
  const m = PITCH.margin;
  const x = m + ball.x;
  const y = m + ball.y - ball.z * 0.55;
  const scale = 1 + ball.z / 220;
  const radius = ball.radius * scale;
  // Shadow stays on the grass.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(m + ball.x + 2, m + ball.y + 4, radius * 0.9, radius * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball: white with black pentagons, spinning as it rolls.
  const spin = (ball.x + ball.y) / 26;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.38, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const angle = (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * radius * 0.78, Math.sin(angle) * radius * 0.78, radius * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawParticles(ctx, particles) {
  const m = PITCH.margin;
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(m + p.x, m + p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function render(ctx, match) {
  const { players, ball, particles, excitement, controlledPlayer } = match;
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  drawPitch(ctx);
  drawGoals(ctx);
  drawCrowd(ctx, excitement); // the stands ring the pitch, drawn after it
  drawParticles(ctx, particles);
  for (const player of players) {
    drawPlayer(ctx, player, player === controlledPlayer);
  }
  drawBall(ctx, ball);
}
