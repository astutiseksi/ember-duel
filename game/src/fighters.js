// EMBER DUEL — the fighter: a small state machine over one body.
//
// States: idle, walk, jump (airborne), crouch, block, attack, hit, ko, win.
// An attack runs startup -> active -> recover off the move table in config.js;
// during `active` a hitbox hangs in front of the fighter and the match (main.js)
// asks `strikeBox()` for it and `bodyBox()` for the opponent, then calls
// `takeHit()` on whoever was caught. Blocking is positional: holding away from
// the opponent (or down+away to crouch-block) while grounded turns a hit into
// chip damage and a shorter stun.

import { BODY, GRAVITY, MATCH, MOVES, VIEW } from './config.js';

let nextParticleId = 1;

export class Particles {
  constructor() {
    this.list = [];
  }

  burst(x, y, color, n, speed, life, size) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.85);
      this.list.push({
        id: nextParticleId++,
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - speed * 0.35,
        t: 0,
        life: life * (0.6 + Math.random() * 0.7),
        size: size * (0.6 + Math.random() * 0.8),
        color,
      });
    }
  }

  update() {
    for (const p of this.list) {
      p.t++;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
      p.vx *= 0.96;
    }
    this.list = this.list.filter((p) => p.t < p.life);
  }
}

export class Fighter {
  constructor(archetype, x, facing) {
    this.def = archetype;
    this.homeX = x;
    this.homeFacing = facing;
    this.reset();
  }

  reset() {
    this.x = this.homeX;
    this.y = VIEW.groundY;
    this.vx = 0;
    this.vy = 0;
    this.facing = this.homeFacing;
    this.hp = this.def.hp;
    this.meter = 0;
    this.state = 'idle';
    this.stateT = 0; // ticks spent in the current state
    this.move = null; // move key while state === 'attack'
    this.moveHitDone = false; // an attack connects at most once
    this.flash = 0; // white-flash ticks after being hit (renderer)
    this.walkPhase = 0; // leg animation clock
    this.roundsWon = 0; // kept across rounds by main.js after reset()
  }

  get airborne() {
    return this.y < VIEW.groundY - 0.5;
  }

  get busy() {
    return this.state === 'attack' || this.state === 'hit';
  }

  height() {
    return this.state === 'crouch' || this.state === 'block' && this.crouchBlock
      ? BODY.crouchHeight
      : BODY.height;
  }

  bodyBox() {
    const h = this.state === 'ko' ? 30 : this.height();
    return { x: this.x - BODY.width / 2, y: this.y - h, w: BODY.width, h };
  }

  /** The live hitbox of an attack in its active frames, else null. */
  strikeBox() {
    if (this.state !== 'attack' || !this.move) return null;
    const m = MOVES[this.move];
    if (this.stateT < m.startup || this.stateT >= m.startup + m.active) return null;
    const front = this.x + this.facing * (BODY.width / 2);
    const x = this.facing > 0 ? front : front - m.range;
    const cy = this.y - this.height() * 0.62;
    return { x, y: cy - m.height / 2, w: m.range, h: m.height };
  }

  startAttack(kind) {
    this.state = 'attack';
    this.move = kind;
    this.stateT = 0;
    this.moveHitDone = false;
  }

  /**
   * Resolve an incoming hit. `awayDir` is the direction the defender must hold
   * to block (pointing away from the attacker). Returns 'hit' | 'block' | 'ko'.
   */
  takeHit(kind, attacker, intent, fx, sfx) {
    const m = MOVES[kind];
    const holdingAway = attacker.x < this.x ? intent.right : intent.left;
    const canBlock = !this.airborne && this.state !== 'attack' && this.state !== 'hit';
    const blocked = canBlock && (holdingAway || (intent.down && holdingAway));
    const full = attacker.def.damage[kind];
    const dmg = blocked ? Math.max(1, Math.round(full * 0.12)) : full;
    this.hp = Math.max(0, this.hp - dmg);
    attacker.meter = Math.min(MATCH.meterMax, attacker.meter + MATCH.meterOnHitDealt);
    this.meter = Math.min(MATCH.meterMax, this.meter + (blocked ? MATCH.meterOnBlock : MATCH.meterOnHitTaken));

    const box = this.bodyBox();
    const hx = this.x + (attacker.x < this.x ? -1 : 1) * BODY.width * 0.4;
    const hy = box.y + box.h * 0.4;
    if (blocked) {
      fx.burst(hx, hy, '#ffe9a8', 7, 3.2, 16, 3);
      sfx.blocked();
    } else {
      fx.burst(hx, hy, attacker.def.palette.flame, kind === 'light' ? 9 : 15, kind === 'light' ? 3.6 : 5.2, 20, 3.4);
      sfx.hit(kind !== 'light');
      this.flash = 5;
    }

    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateT = 0;
      this.vx = -attacker.facing * m.knock * 0.9;
      this.vy = -4.5;
      return 'ko';
    }
    this.state = 'hit';
    this.stateT = 0;
    this.stun = blocked ? m.blockstun : m.stun;
    this.crouchBlock = Boolean(intent.down);
    this.vx = attacker.facing * m.knock * (blocked ? 0.35 : 1);
    return blocked ? 'block' : 'hit';
  }

  /** One logic tick. `intent` is this fighter's controls, `foe` the opponent. */
  update(intent, foe, fx, sfx) {
    this.stateT++;
    if (this.flash > 0) this.flash--;

    if (this.state === 'ko') {
      this.applyPhysics();
      return;
    }
    if (this.state === 'win') return;

    // Facing follows the opponent whenever the fighter is free to turn.
    if (!this.busy && foe.x !== this.x) this.facing = foe.x > this.x ? 1 : -1;

    if (this.state === 'hit') {
      this.vx *= 0.82;
      this.x += this.vx;
      this.applyPhysics();
      if (this.stateT >= (this.stun ?? 10) && !this.airborne) {
        this.state = 'idle';
        this.stateT = 0;
      }
      this.clampStage();
      return;
    }

    if (this.state === 'attack') {
      const m = MOVES[this.move];
      // The special lunges forward during its startup and active frames.
      if (this.move === 'special' && this.stateT <= m.startup + m.active) {
        this.x += this.facing * (m.dash ?? 0);
      } else if (this.airborne) {
        this.x += this.vx;
      }
      this.applyPhysics();
      if (this.stateT === m.startup) sfx.swing(this.move !== 'light');
      if (this.stateT >= m.startup + m.active + m.recover) {
        this.state = this.airborne ? 'jump' : 'idle';
        this.stateT = 0;
        this.move = null;
      }
      this.clampStage();
      return;
    }

    // Free states: read the controls.
    const wantBlock = (this.facing > 0 ? intent.left : intent.right) && !this.airborne;
    if ((intent.light || intent.heavy) && !intent.down) {
      const kind = intent.heavy ? 'heavy' : 'light';
      if (intent.heavy && this.meter >= MATCH.meterMax) {
        this.meter = 0;
        this.startAttack('special');
        sfx.special();
        fx.burst(this.x, this.y - 60, this.def.palette.flame, 18, 4.5, 22, 3.6);
      } else {
        this.startAttack(kind);
      }
    } else if (intent.up && !this.airborne) {
      this.vy = this.def.jumpVel;
      this.vx = ((intent.right ? 1 : 0) - (intent.left ? 1 : 0)) * this.def.speed * 0.9;
      this.state = 'jump';
      this.stateT = 0;
      sfx.jump();
    } else if (wantBlock) {
      this.state = 'block';
      this.crouchBlock = Boolean(intent.down);
      this.vx = 0;
    } else if (intent.down && !this.airborne) {
      this.state = 'crouch';
      this.vx = 0;
    } else if (intent.left || intent.right) {
      this.state = 'walk';
      const dir = (intent.right ? 1 : 0) - (intent.left ? 1 : 0);
      this.vx = dir * this.def.speed;
      this.x += this.vx;
      this.walkPhase += 0.22;
    } else {
      this.state = this.airborne ? 'jump' : 'idle';
      this.vx = 0;
    }

    if (this.airborne || this.state === 'jump') {
      if (this.state !== 'attack') this.x += this.state === 'jump' ? this.vx : 0;
    }
    this.applyPhysics();
    if (!this.airborne && this.state === 'jump') {
      this.state = 'idle';
      this.stateT = 0;
    }
    this.clampStage();
  }

  applyPhysics() {
    if (this.airborne || this.vy < 0) {
      this.vy += GRAVITY;
      this.y += this.vy;
      if (this.y >= VIEW.groundY) {
        this.y = VIEW.groundY;
        this.vy = 0;
      }
    }
  }

  clampStage() {
    if (this.x < VIEW.minX) this.x = VIEW.minX;
    if (this.x > VIEW.maxX) this.x = VIEW.maxX;
  }
}

export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
