// EMBER DUEL — the match controller. Owns the two fighters, the round clock,
// the phase flow (title -> intro -> fight -> round end -> match end), hit
// resolution between the fighters, the CPU opponent for 1-player mode, and the
// ?shot= staging the screenshots are taken from. Logic runs on a fixed 60 Hz
// step so the game plays the same on any display.

import { FIGHTERS, MATCH, VIEW } from './config.js';
import { Fighter, Particles, boxesOverlap } from './fighters.js';
import { Keyboard, P1_KEYS, P2_KEYS } from './input.js';
import { Renderer } from './render.js';
import { Sfx } from './audio.js';

const EMPTY_INTENT = { left: false, right: false, up: false, down: false, light: false, heavy: false };

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.renderer = new Renderer(this.ctx);
    this.keys = new Keyboard(window);
    this.sfx = new Sfx();
    this.fx = new Particles();
    this.p1 = new Fighter(FIGHTERS[0], 300, 1);
    this.p2 = new Fighter(FIGHTERS[1], 660, -1);
    this.mode = 'cpu'; // 'cpu' (P2 is computer) or 'versus'
    this.titleChoice = 'cpu';
    this.phase = 'title';
    this.round = 1;
    this.phaseT = 0;
    this.framesLeft = MATCH.roundSeconds * 60;
    this.banner = null;
    this.bannerSub = null;
    this.winner = null;
    this.cpu = { think: 0, plan: 'approach', planT: 0 };
    this.shotMode = null;

    canvas.addEventListener('pointerdown', (ev) => this.onTap(ev));
    window.addEventListener('keydown', (ev) => {
      this.sfx.unlock();
      this.onKey(ev.code);
    });
  }

  get secondsLeft() {
    return Math.ceil(this.framesLeft / 60);
  }

  // ---- flow ---------------------------------------------------------------

  startMatch(mode) {
    this.mode = mode;
    this.p1.roundsWon = 0;
    this.p2.roundsWon = 0;
    this.round = 1;
    this.winner = null;
    this.startRound();
    this.sfx.select();
  }

  startRound() {
    const w1 = this.p1.roundsWon;
    const w2 = this.p2.roundsWon;
    this.p1.reset();
    this.p2.reset();
    this.p1.roundsWon = w1;
    this.p2.roundsWon = w2;
    this.p1.ghostHp = this.p1.hp;
    this.p2.ghostHp = this.p2.hp;
    this.fx = new Particles();
    this.framesLeft = MATCH.roundSeconds * 60;
    this.phase = 'intro';
    this.phaseT = 0;
    this.banner = `ROUND ${this.round}`;
    this.bannerSub = this.round === MATCH.maxRounds ? 'Final round' : null;
    this.sfx.roundCall();
  }

  endRound(loser, byKo) {
    const winner = loser === this.p1 ? this.p2 : this.p1;
    winner.roundsWon++;
    this.phase = 'roundEnd';
    this.phaseT = 0;
    if (byKo) {
      this.banner = 'K.O.!';
      this.bannerSub = `${winner.def.name} takes the round`;
      this.sfx.ko();
      this.renderer.addShake(9);
    } else {
      this.banner = 'TIME UP';
      this.bannerSub = `${winner.def.name} leads on health`;
      if (loser.state !== 'ko') loser.state = 'idle';
    }
    if (winner.state !== 'ko') winner.state = 'win';
  }

  endMatch() {
    this.winner = this.p1.roundsWon > this.p2.roundsWon ? this.p1 : this.p2;
    this.phase = 'matchEnd';
    this.phaseT = 0;
    this.banner = null;
  }

  // ---- input --------------------------------------------------------------

  onKey(code) {
    if (this.shotMode) return;
    if (this.phase === 'title') {
      if (code === 'Digit1') { this.titleChoice = 'cpu'; this.startMatch('cpu'); }
      else if (code === 'Digit2') { this.titleChoice = 'versus'; this.startMatch('versus'); }
      else if (code === 'Enter') this.startMatch(this.titleChoice);
      else if (code === 'ArrowUp' || code === 'KeyW') this.titleChoice = 'cpu';
      else if (code === 'ArrowDown' || code === 'KeyS') this.titleChoice = 'versus';
    } else if (this.phase === 'matchEnd') {
      if (code === 'KeyR' || code === 'Enter') this.startMatch(this.mode);
      else if (code === 'Digit1') this.startMatch('cpu');
      else if (code === 'Digit2') this.startMatch('versus');
    }
  }

  onTap(ev) {
    this.sfx.unlock();
    if (this.shotMode || this.phase !== 'title') return;
    const rect = this.canvas.getBoundingClientRect();
    const y = (ev.clientY - rect.top) * (VIEW.height / rect.height);
    if (y > 176 && y < 232) { this.titleChoice = 'cpu'; this.startMatch('cpu'); }
    else if (y > 232 && y < 284) { this.titleChoice = 'versus'; this.startMatch('versus'); }
  }

  // ---- CPU opponent ---------------------------------------------------------

  cpuIntent() {
    const me = this.p2;
    const foe = this.p1;
    const c = this.cpu;
    const out = { ...EMPTY_INTENT };
    if (me.busy || me.state === 'hit' || me.state === 'ko') return out;
    c.think--;
    c.planT--;
    const dist = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 'right' : 'left';
    const away = foe.x > me.x ? 'left' : 'right';
    if (c.think <= 0) {
      c.think = 9 + Math.floor(Math.random() * 10);
      const r = Math.random();
      if (me.meter >= MATCH.meterMax && dist < 190) c.plan = 'special';
      else if (dist > 120) c.plan = r < 0.82 ? 'approach' : 'jumpIn';
      else if (dist > 74) c.plan = r < 0.6 ? 'approach' : r < 0.8 ? 'heavy' : 'wait';
      else c.plan = r < 0.45 ? 'light' : r < 0.68 ? 'heavy' : r < 0.84 ? 'retreat' : 'block';
      // React to an incoming attack by guarding, sometimes.
      if (foe.state === 'attack' && dist < 130 && Math.random() < 0.55) c.plan = 'block';
      c.planT = 14 + Math.floor(Math.random() * 16);
    }
    if (c.planT <= 0) c.plan = dist > 80 ? 'approach' : 'wait';
    switch (c.plan) {
      case 'approach': out[toward] = true; break;
      case 'retreat': out[away] = true; break;
      case 'jumpIn': out[toward] = true; out.up = true; c.plan = 'approach'; break;
      case 'light': out.light = true; c.plan = 'wait'; c.planT = 10; break;
      case 'heavy': out.heavy = true; c.plan = 'wait'; c.planT = 16; break;
      case 'special': out.heavy = true; c.plan = 'wait'; c.planT = 20; break;
      case 'block': out[away] = true; if (Math.random() < 0.3) out.down = true; break;
      default: break; // wait
    }
    return out;
  }

  // ---- per-tick update ------------------------------------------------------

  tick() {
    this.phaseT++;
    this.fx.update();
    switch (this.phase) {
      case 'title': {
        // Idle exhibition behind the title: both fighters shadow-box in place.
        this.p1.state = 'idle';
        this.p2.state = 'idle';
        break;
      }
      case 'intro': {
        if (this.phaseT === MATCH.fightCallFrame) {
          this.banner = 'FIGHT!';
          this.bannerSub = null;
          this.sfx.fightCall();
        }
        if (this.phaseT >= MATCH.introFrames) {
          this.phase = 'fight';
          this.phaseT = 0;
          this.banner = null;
        }
        break;
      }
      case 'fight': {
        this.framesLeft--;
        const i1 = this.keys.intent(P1_KEYS);
        const i2 = this.mode === 'cpu' ? this.cpuIntent() : this.keys.intent(P2_KEYS);
        this.stepCombat(i1, i2);
        if (this.p1.state === 'ko' || this.p2.state === 'ko') {
          this.endRound(this.p1.state === 'ko' ? this.p1 : this.p2, true);
        } else if (this.framesLeft <= 0) {
          const loser = this.p1.hp === this.p2.hp
            ? (this.p1.hp <= this.p2.hp ? this.p1 : this.p2)
            : (this.p1.hp < this.p2.hp ? this.p1 : this.p2);
          this.endRound(loser, false);
        }
        break;
      }
      case 'roundEnd': {
        // Let the loser fall and the winner celebrate; controls are dead.
        this.p1.update(EMPTY_INTENT, this.p2, this.fx, this.sfx);
        this.p2.update(EMPTY_INTENT, this.p1, this.fx, this.sfx);
        this.separate();
        if (this.phaseT >= MATCH.koSlowmoFrames + 40) {
          if (this.p1.roundsWon >= MATCH.roundsToWin || this.p2.roundsWon >= MATCH.roundsToWin) this.endMatch();
          else { this.round++; this.startRound(); }
        }
        break;
      }
      case 'matchEnd': {
        this.p1.update(EMPTY_INTENT, this.p2, this.fx, this.sfx);
        this.p2.update(EMPTY_INTENT, this.p1, this.fx, this.sfx);
        break;
      }
      default: break;
    }
    this.keys.endTick();
  }

  stepCombat(i1, i2) {
    // Snapshot intents for blocking decisions before either fighter moves.
    this.p1.update(i1, this.p2, this.fx, this.sfx);
    this.p2.update(i2, this.p1, this.fx, this.sfx);
    this.resolveHit(this.p1, this.p2, i2);
    this.resolveHit(this.p2, this.p1, i1);
    this.separate();
  }

  resolveHit(attacker, defender, defenderIntent) {
    if (attacker.moveHitDone || defender.state === 'ko') return;
    const strike = attacker.strikeBox();
    if (!strike) return;
    if (!boxesOverlap(strike, defender.bodyBox())) return;
    attacker.moveHitDone = true;
    const result = defender.takeHit(attacker.move, attacker, defenderIntent, this.fx, this.sfx);
    if (result !== 'block') this.renderer.addShake(attacker.move === 'light' ? 2.5 : 5);
  }

  /** Fighters may not pass through each other while both are standing. */
  separate() {
    const a = this.p1;
    const b = this.p2;
    if (a.airborne || b.airborne) return;
    const minGap = 40;
    const dx = b.x - a.x;
    if (Math.abs(dx) < minGap) {
      const push = (minGap - Math.abs(dx)) / 2 * Math.sign(dx || 1);
      a.x -= push;
      b.x += push;
      a.clampStage();
      b.clampStage();
    }
  }

  draw() {
    this.renderer.drawScene(this);
  }

  // ---- screenshot staging ---------------------------------------------------

  /** Set up a frozen, photogenic scene for ?shot=<name>; used by shots.json. */
  stageShot(name) {
    this.shotMode = name;
    this.mode = 'versus';
    if (name === 'start') {
      this.phase = 'title';
      this.titleChoice = 'versus';
      return;
    }
    this.phase = 'fight';
    this.round = 2;
    this.framesLeft = 41 * 60;
    this.p1.roundsWon = 1;
    this.p2.roundsWon = 0;
    if (name === 'play') {
      this.p1.x = 360; this.p1.hp = 78; this.p1.meter = 55;
      this.p2.x = 470; this.p2.hp = 64; this.p2.meter = 30;
      this.p1.facing = 1; this.p2.facing = -1;
      this.p1.startAttack('light');
      this.p1.stateT = 7; // inside the active frames, fist extended
      this.p2.state = 'hit'; this.p2.stun = 99; // caught by the punch, recoiling
      this.fx.burst(452, 330, '#ff7b2f', 10, 4, 24, 3.4);
    } else if (name === 'special') {
      this.p1.x = 372; this.p1.hp = 58; this.p1.meter = 0;
      this.p2.x = 520; this.p2.hp = 47; this.p2.meter = 80;
      this.p1.facing = 1; this.p2.facing = -1;
      this.p1.startAttack('special');
      this.p1.stateT = 12; // lunging, flame fist out
      this.fx.burst(430, 320, '#ff7b2f', 16, 5, 26, 4);
      this.banner = null;
    } else if (name === 'end') {
      this.p1.x = 400; this.p1.hp = 34; this.p1.meter = 40; this.p1.state = 'win';
      this.p2.x = 520; this.p2.hp = 0; this.p2.state = 'ko';
      this.p1.facing = 1; this.p2.facing = -1;
      this.p1.roundsWon = 2;
      this.phase = 'matchEnd';
      this.winner = this.p1;
      this.banner = 'K.O.!';
      this.bannerSub = 'KIRA takes the round';
    }
  }
}

// ---- boot -------------------------------------------------------------------

const canvas = document.getElementById('stage');
const game = new Game(canvas);

const params = new URLSearchParams(location.search);
if (params.has('shot')) game.stageShot(params.get('shot'));

let acc = 0;
let last = performance.now();
const STEP = 1000 / 60;
function frame(now) {
  acc += Math.min(100, now - last);
  last = now;
  if (game.shotMode) {
    // Staged scenes render one composed frame; particles settle deterministically.
    game.draw();
  } else {
    while (acc >= STEP) {
      game.tick();
      acc -= STEP;
    }
    game.draw();
  }
  window.__emberReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
