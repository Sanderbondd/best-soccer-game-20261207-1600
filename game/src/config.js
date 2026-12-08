// config.js — pitch, teams, match and tuning constants for Street Strikers.
export const PITCH = {
  width: 960,
  height: 600,
  margin: 46, // grass border outside the touchlines
  goalDepth: 34,
  goalHalfWidth: 78,
  centreCircleRadius: 82,
  penaltyBoxWidth: 150,
  penaltyBoxHeight: 250,
  sixYardWidth: 74,
  sixYardHeight: 150,
};

export const MATCH_SECONDS = 120; // real seconds; shown as a 90-minute match clock
export const TEAM_SIZE = 5;

export const TEAMS = {
  home: {
    id: 'home',
    name: 'Ember Foxes',
    short: 'FOX',
    shirt: '#e8491d',
    shirtDark: '#a92f10',
    shorts: '#fff3e0',
    socks: '#e8491d',
    attackDirection: 1, // attacks the right-hand goal
  },
  away: {
    id: 'away',
    name: 'Azure Herons',
    short: 'HER',
    shirt: '#1d6fe8',
    shirtDark: '#0f4396',
    shorts: '#e8f1ff',
    socks: '#1d6fe8',
    attackDirection: -1, // attacks the left-hand goal
  },
};

export const TUNING = {
  playerSpeed: 205,
  sprintMultiplier: 1.45,
  staminaMax: 100,
  staminaDrainPerSecond: 26,
  staminaRegenPerSecond: 15,
  staminaLowThreshold: 25,
  ballFriction: 0.985,
  ballMaxSpeed: 640,
  passSpeed: 430,
  shootSpeed: 620,
  tackleRadius: 26,
  controlRadius: 24,
  kickCooldownSeconds: 0.35,
  goalCelebrationSeconds: 3.2,
  aiReactionSeconds: 0.22,
};

export const FORMATIONS = {
  // [x, y] as fractions of pitch width/height, for the team attacking right.
  home: [
    [0.07, 0.5], // goalkeeper
    [0.28, 0.24],
    [0.28, 0.76],
    [0.52, 0.42],
    [0.55, 0.62],
  ],
  away: [
    [0.93, 0.5],
    [0.72, 0.24],
    [0.72, 0.76],
    [0.48, 0.42],
    [0.45, 0.62],
  ],
};
