// EMBER DUEL — shared tuning: arena, match rules and the two fighters' move data.
// Everything the other modules need to agree on lives here so the balance can be
// changed in one place.

export const VIEW = {
  width: 960,
  height: 540,
  groundY: 452, // y of the floor the fighters stand on (their feet)
  minX: 48, // left wall of the fighting space
  maxX: 912, // right wall
};

export const MATCH = {
  roundSeconds: 60,
  roundsToWin: 2, // best of three
  maxRounds: 3,
  introFrames: 100, // "ROUND n" card before control opens
  fightCallFrame: 62, // frame inside the intro where FIGHT! replaces the card
  koSlowmoFrames: 70, // celebration pause after a KO or time-out decision
  meterMax: 100,
  meterOnHitDealt: 9, // meter gained when your attack lands
  meterOnHitTaken: 6, // meter gained when you are hit
  meterOnBlock: 4, // meter gained when you block an attack
};

// Move table, shared shape for both fighters; per-fighter numbers come from the
// archetype below. Frames are at 60 logic ticks a second.
//   startup: ticks before the hitbox is live
//   active:  ticks the hitbox can connect
//   recover: ticks after the hitbox closes before the fighter can act again
//   range:   how far in front of the body the hitbox reaches (px)
//   height:  hitbox vertical size (px), centred on the striking limb
export const MOVES = {
  light: { startup: 6, active: 5, recover: 9, range: 64, height: 44, knock: 2.2, stun: 11, blockstun: 6 },
  heavy: { startup: 13, active: 6, recover: 17, range: 74, height: 52, knock: 5.2, stun: 17, blockstun: 10 },
  special: { startup: 10, active: 10, recover: 22, range: 118, height: 64, knock: 8.5, stun: 22, blockstun: 13, dash: 7.5 },
};

// The two duelists. `body` is the collision box; `palette` drives the renderer.
// Kira is quicker with lighter hits; Bram is slower, tougher and hits harder.
export const FIGHTERS = [
  {
    id: 'kira',
    name: 'KIRA',
    title: 'the Ember Fist',
    hp: 100,
    speed: 3.5,
    jumpVel: -13.2,
    damage: { light: 5, heavy: 11, special: 16 },
    palette: {
      gi: '#c93a22', giDark: '#8f2413', belt: '#f4b942', skin: '#e8a97e',
      hair: '#2b1a12', trim: '#ffd23f', flame: '#ff7b2f',
    },
  },
  {
    id: 'bram',
    name: 'BRAM',
    title: 'the Frost Guard',
    hp: 118,
    speed: 2.9,
    jumpVel: -12.4,
    damage: { light: 6, heavy: 13, special: 19 },
    palette: {
      gi: '#2266a8', giDark: '#173f68', belt: '#e8e4da', skin: '#c98a5e',
      hair: '#101820', trim: '#9fd8ff', flame: '#57b6ff',
    },
  },
];

export const GRAVITY = 0.72;
export const BODY = { width: 46, height: 118, crouchHeight: 84 };
