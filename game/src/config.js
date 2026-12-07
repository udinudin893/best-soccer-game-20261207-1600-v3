// Harbor Derby — match configuration and team definitions.
// Everything visual and physical about the game is tuned here so the
// other modules stay free of magic numbers.

export const VIEW = {
  width: 1280,
  height: 800,
  hudHeight: 64,
};

// The pitch lives inside the canvas with a small apron around it so the
// goals and touchlines have room to breathe.
export const PITCH = {
  left: 70,
  right: 1210,
  top: 92,
  bottom: 764,
  get width() { return this.right - this.left; },
  get height() { return this.bottom - this.top; },
  get cx() { return (this.left + this.right) / 2; },
  get cy() { return (this.top + this.bottom) / 2; },
};

export const GOAL = {
  mouth: 168,          // opening height in the goal line
  depth: 30,           // how far the net box sticks out
  postRadius: 5,
};

export const MATCH = {
  lengthSeconds: 120,  // a snappy two-minute derby
  kickoffPause: 1.1,   // freeze before each kickoff is taken
  goalCelebration: 2.4 // banner + confetti time after a goal
};

export const BALL = {
  radius: 7,
  friction: 0.42,      // velocity kept per second is friction^dt style
  bounce: 0.62,        // wall restitution
  maxSpeed: 1180,
  dribbleDistance: 19, // how far ahead of the carrier the ball rides
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 218,
  sprintSpeed: 318,
  keeperSpeed: 252,
  accel: 1500,
  staminaDrain: 30,    // per second while sprinting
  staminaRegen: 17,    // per second while not sprinting
  staminaFloor: 0.22,  // speed fraction left when exhausted
  tackleRange: 21,
  tackleCooldown: 0.55,
  controlRange: 26,    // distance at which a player can take the ball
};

// Two invented clubs for the derby. Embers are the human side and attack
// the right-hand goal; Mariners attack the left.
export const TEAMS = [
  {
    id: 'embers',
    name: 'EMBERS',
    fullName: 'Ember City',
    shirt: '#e2483a',
    shirtDark: '#a92c20',
    shorts: '#26221f',
    trim: '#ffd23e',
    attackDir: 1,
    human: true,
  },
  {
    id: 'mariners',
    name: 'MARINERS',
    fullName: 'Port Mariners',
    shirt: '#2e7fd9',
    shirtDark: '#1c56a0',
    shorts: '#f2f4f6',
    trim: '#7fe3ff',
    attackDir: -1,
    human: false,
  },
];

// Formation templates in "own half" coordinates: x from 0 (own goal) to
// 1 (halfway line), y from 0 (top touchline) to 1 (bottom touchline).
// They are mirrored for the team defending the right goal.
export const FORMATION = [
  { role: 'GK',  x: 0.055, y: 0.50, number: 1 },
  { role: 'DEF', x: 0.24,  y: 0.28, number: 4 },
  { role: 'DEF', x: 0.24,  y: 0.72, number: 5 },
  { role: 'MID', x: 0.44,  y: 0.50, number: 8 },
  { role: 'FWD', x: 0.40,  y: 0.34, number: 9 },
];

export const KEYS = {
  sprint: ['ShiftLeft', 'ShiftRight'],
  pass: ['KeyJ', 'Space'],
  shoot: ['KeyK', 'KeyL'],
};
