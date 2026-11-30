// EMBER DUEL — all drawing. The arena is a sunset dojo: gradient sky, a volcano
// and ridges in the distance, plank floor, two lantern posts. Fighters are drawn
// as jointed figures (head, torso, belt, arms, legs) posed by their state, so a
// punch really extends an arm and a crouch really lowers the body. The HUD is
// health bars with a trailing damage ghost, round pips, a timer and meter bars.

import { BODY, MATCH, VIEW } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
    this.shake = 0;
    this.time = 0;
  }

  addShake(n) {
    this.shake = Math.min(10, this.shake + n);
  }

  drawScene(game) {
    const { ctx } = this;
    this.time++;
    ctx.save();
    if (this.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.86;
    } else this.shake = 0;
    this.drawArena();
    // Far fighter first so the nearer one overlaps naturally.
    const [a, b] = game.p1.x <= game.p2.x ? [game.p1, game.p2] : [game.p2, game.p1];
    this.drawFighter(a);
    this.drawFighter(b);
    this.drawParticles(game.fx);
    ctx.restore();
    this.drawHud(game);
    if (game.phase === 'title') this.drawTitle(game);
    if (game.banner) this.drawBanner(game.banner, game.bannerSub);
    if (game.phase === 'matchEnd') this.drawMatchEnd(game);
  }

  drawArena() {
    const { ctx } = this;
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW.groundY);
    sky.addColorStop(0, '#2c1a4d');
    sky.addColorStop(0.55, '#8a2f4b');
    sky.addColorStop(0.85, '#e0653a');
    sky.addColorStop(1, '#f4a259');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, VIEW.groundY);

    // Sun low over the ridge.
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(700, 300, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,217,138,0.25)';
    ctx.beginPath();
    ctx.arc(700, 300, 84, 0, Math.PI * 2);
    ctx.fill();

    // Volcano with a smoke wisp, then two ridge lines.
    ctx.fillStyle = '#4a2358';
    ctx.beginPath();
    ctx.moveTo(90, VIEW.groundY);
    ctx.lineTo(240, 210);
    ctx.lineTo(300, 258);
    ctx.lineTo(360, 210);
    ctx.lineTo(520, VIEW.groundY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(230,220,230,0.5)';
    const wob = Math.sin(this.time * 0.02) * 6;
    ctx.beginPath();
    ctx.ellipse(300 + wob, 196, 20, 9, 0, 0, Math.PI * 2);
    ctx.ellipse(308 + wob * 1.6, 178, 27, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5d2a52';
    ctx.beginPath();
    ctx.moveTo(0, VIEW.groundY);
    ctx.lineTo(0, 372);
    ctx.lineTo(180, 330);
    ctx.lineTo(430, 386);
    ctx.lineTo(700, 336);
    ctx.lineTo(960, 384);
    ctx.lineTo(960, VIEW.groundY);
    ctx.closePath();
    ctx.fill();

    // Floor: warm planks with a centre emblem.
    ctx.fillStyle = '#7a4a26';
    ctx.fillRect(0, VIEW.groundY, VIEW.width, VIEW.height - VIEW.groundY);
    ctx.fillStyle = '#8d5a2e';
    for (let i = 0; i < 7; i++) ctx.fillRect(0, VIEW.groundY + 4 + i * 13, VIEW.width, 5);
    ctx.strokeStyle = 'rgba(40,20,8,0.5)';
    ctx.lineWidth = 2;
    for (let x = 40; x < VIEW.width; x += 118) {
      ctx.beginPath();
      ctx.moveTo(x, VIEW.groundY + 2);
      ctx.lineTo(x - 14, VIEW.height);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,210,130,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(VIEW.width / 2, VIEW.groundY + 44, 30, 0, Math.PI * 2);
    ctx.stroke();

    // Lantern posts at both ends, flames flickering.
    for (const lx of [30, VIEW.width - 30]) {
      ctx.fillStyle = '#3a2412';
      ctx.fillRect(lx - 4, 268, 8, VIEW.groundY - 268);
      ctx.fillRect(lx - 16, 262, 32, 7);
      const fl = 1 + Math.sin(this.time * 0.3 + lx) * 0.15;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.ellipse(lx, 246, 9 * fl, 14 * fl, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff0b8';
      ctx.beginPath();
      ctx.ellipse(lx, 250, 4.5 * fl, 7 * fl, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawFighter(f) {
    const { ctx } = this;
    const pal = f.def.palette;
    const h = f.state === 'ko' ? 30 : f.height();
    const feetY = f.y;
    const hipY = feetY - h * 0.46;
    const shoulderY = feetY - h * 0.82;
    const headY = feetY - h * 0.94;
    const dir = f.facing;
    const flash = f.flash > 0;

    // Shadow.
    ctx.fillStyle = 'rgba(20,8,4,0.35)';
    ctx.beginPath();
    ctx.ellipse(f.x, VIEW.groundY + 8, 34, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    if (f.state === 'ko') {
      // Lying flat: body along the ground, head at the back.
      ctx.save();
      ctx.translate(f.x, feetY - 12);
      ctx.scale(dir, 1);
      ctx.fillStyle = flash ? '#ffffff' : pal.gi;
      roundRect(ctx, -52, -14, 76, 22, 9);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : pal.skin;
      ctx.beginPath();
      ctx.arc(34, -4, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : pal.giDark;
      roundRect(ctx, -58, 2, 26, 9, 4);
      ctx.fill();
      roundRect(ctx, -20, 4, 26, 9, 4);
      ctx.fill();
      ctx.restore();
      return;
    }

    const crouch = f.state === 'crouch' || (f.state === 'block' && f.crouchBlock);
    const walkSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 12 : 0;
    const bob = f.state === 'idle' ? Math.sin(this.time * 0.08 + f.x) * 1.6 : 0;
    const lean = f.state === 'attack' ? 6 : f.state === 'hit' ? -7 : 0;

    // Body in local space: origin at the feet, facing +x, y grows downward.
    ctx.save();
    ctx.translate(f.x, feetY + bob);
    ctx.scale(dir, 1);
    const ly = hipY - feetY; // hip height in local coords (negative up)
    const ink = flash ? '#ffffff' : null;
    const gi = ink ?? pal.gi;
    const giDark = ink ?? pal.giDark;
    const skin = ink ?? pal.skin;
    ctx.fillStyle = giDark;
    if (crouch) {
      roundRect(ctx, -18, ly + 4, 16, -ly - 2, 6); ctx.fill();
      roundRect(ctx, 3, ly + 4, 16, -ly - 2, 6); ctx.fill();
    } else if (f.airborne) {
      roundRect(ctx, -17, ly + 2, 15, -ly * 0.62, 6); ctx.fill();
      roundRect(ctx, 4, ly + 6, 15, -ly * 0.5, 6); ctx.fill();
    } else {
      roundRect(ctx, -15 + walkSwing * 0.6, ly, 15, -ly, 6); ctx.fill();
      roundRect(ctx, 2 - walkSwing * 0.6, ly, 15, -ly, 6); ctx.fill();
    }
    // Feet.
    ctx.fillStyle = '#2e1c10';
    ctx.fillRect(-16 + (crouch ? 0 : walkSwing * 0.6), -4, 19, 5);
    ctx.fillRect(3 - (crouch ? 0 : walkSwing * 0.6), -4, 19, 5);

    // Torso with a lean, belt, and trim.
    ctx.save();
    ctx.translate(lean * 0.4, 0);
    ctx.fillStyle = gi;
    roundRect(ctx, -17, shoulderY - feetY, 36, hipY - shoulderY + 8, 9);
    ctx.fill();
    ctx.fillStyle = pal.belt;
    ctx.fillRect(-17, ly - 4, 36, 7);
    ctx.fillStyle = pal.trim;
    ctx.fillRect(-3, shoulderY - feetY + 2, 6, hipY - shoulderY - 4);

    // Arms by state. Shoulder point:
    const sx = 8, sy = shoulderY - feetY + 8;
    ctx.fillStyle = gi;
    if (f.state === 'attack') {
      const m = f.move;
      const ext = m === 'light' ? 30 : m === 'heavy' ? 38 : 52;
      // Striking arm fully extended; other arm pulled back.
      roundRect(ctx, sx, sy - 5, ext, 11, 5); ctx.fill();
      roundRect(ctx, -24, sy + 2, 16, 10, 5); ctx.fill();
      ctx.fillStyle = skin;
      ctx.beginPath(); ctx.arc(sx + ext + 5, sy + 1, 7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-27, sy + 7, 6, 0, Math.PI * 2); ctx.fill();
      if (m === 'special') {
        ctx.fillStyle = pal.flame;
        ctx.beginPath();
        ctx.arc(sx + ext + 10, sy + 1, 13 + Math.sin(this.time * 0.6) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (f.state === 'block') {
      // Both forearms up in a guard cross.
      roundRect(ctx, sx - 2, sy - 16, 11, 26, 5); ctx.fill();
      roundRect(ctx, sx + 8, sy - 12, 11, 24, 5); ctx.fill();
      ctx.fillStyle = skin;
      ctx.beginPath(); ctx.arc(sx + 3, sy - 19, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sx + 13, sy - 15, 6, 0, Math.PI * 2); ctx.fill();
    } else if (f.state === 'hit') {
      roundRect(ctx, -26, sy - 8, 18, 10, 5); ctx.fill();
      roundRect(ctx, sx - 4, sy + 6, 18, 10, 5); ctx.fill();
      ctx.fillStyle = skin;
      ctx.beginPath(); ctx.arc(-29, sy - 3, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sx + 16, sy + 11, 6, 0, Math.PI * 2); ctx.fill();
    } else {
      // Ready stance: lead fist forward, rear fist at the chin.
      const sway = Math.sin(this.time * 0.1 + f.x * 0.1) * 2;
      roundRect(ctx, sx, sy - 2 + sway * 0.3, 20, 10, 5); ctx.fill();
      roundRect(ctx, -8, sy + 4, 16, 10, 5); ctx.fill();
      ctx.fillStyle = skin;
      ctx.beginPath(); ctx.arc(sx + 23, sy + 3 + sway * 0.3, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-11, sy + 9, 6, 0, Math.PI * 2); ctx.fill();
    }

    // Head: face, hair, headband with the fighter's trim colour.
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(4, headY - feetY + 6, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ink ?? pal.hair;
    ctx.beginPath();
    ctx.arc(3, headY - feetY + 1, 13, Math.PI * 1.02, Math.PI * 1.98);
    ctx.fill();
    ctx.fillStyle = pal.trim;
    ctx.fillRect(-9, headY - feetY - 1, 27, 5);
    // Eye.
    ctx.fillStyle = '#181008';
    ctx.fillRect(11, headY - feetY + 5, 3.4, 3.4);
    ctx.restore();
    ctx.restore();
  }

  drawParticles(fx) {
    const { ctx } = this;
    for (const p of fx.list) {
      const a = 1 - p.t / p.life;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a + 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawHud(game) {
    const { ctx } = this;
    this.drawBar(game.p1, 28, false, game);
    this.drawBar(game.p2, VIEW.width - 28, true, game);
    // Timer.
    ctx.fillStyle = 'rgba(16,8,20,0.72)';
    roundRect(ctx, VIEW.width / 2 - 34, 14, 68, 46, 9);
    ctx.fill();
    ctx.strokeStyle = '#f4b942';
    ctx.lineWidth = 2;
    roundRect(ctx, VIEW.width / 2 - 34, 14, 68, 46, 9);
    ctx.stroke();
    ctx.fillStyle = game.secondsLeft <= 10 && game.phase === 'fight' ? '#ff6b4a' : '#fff4d6';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.max(0, game.secondsLeft)), VIEW.width / 2, 38);
    // Round label.
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,244,214,0.85)';
    ctx.fillText(`ROUND ${game.round}`, VIEW.width / 2, 74);
  }

  drawBar(f, edgeX, flip, game) {
    const { ctx } = this;
    const w = 372;
    const x = flip ? edgeX - w : edgeX;
    const y = 18;
    // Name and rounds won.
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillStyle = '#fff4d6';
    ctx.fillText(f.def.name, flip ? edgeX : edgeX, y + 2);
    for (let i = 0; i < MATCH.roundsToWin; i++) {
      ctx.beginPath();
      ctx.arc(flip ? edgeX - 12 - i * 22 : edgeX + 12 + i * 22, y + 16, 6, 0, Math.PI * 2);
      ctx.fillStyle = i < f.roundsWon ? '#ffd23f' : 'rgba(255,255,255,0.25)';
      ctx.fill();
    }
    // Health with a lagging ghost of recent damage.
    if (f.ghostHp === undefined || f.ghostHp < f.hp) f.ghostHp = f.hp;
    if (f.ghostHp > f.hp) f.ghostHp = Math.max(f.hp, f.ghostHp - 0.25);
    const frac = f.hp / f.def.hp;
    const ghost = f.ghostHp / f.def.hp;
    ctx.fillStyle = 'rgba(10,6,12,0.7)';
    roundRect(ctx, x - 3, y + 24, w + 6, 17, 5);
    ctx.fill();
    ctx.fillStyle = '#d8cf9f';
    if (flip) ctx.fillRect(x + w * (1 - ghost), y + 27, w * ghost, 11);
    else ctx.fillRect(x, y + 27, w * ghost, 11);
    ctx.fillStyle = frac > 0.35 ? '#57c84c' : frac > 0.15 ? '#f4b942' : '#e0483a';
    if (flip) ctx.fillRect(x + w * (1 - frac), y + 27, w * frac, 11);
    else ctx.fillRect(x, y + 27, w * frac, 11);
    // Meter.
    const my = y + 46;
    ctx.fillStyle = 'rgba(10,6,12,0.7)';
    roundRect(ctx, x - 3, my, w * 0.62 + 6, 11, 4);
    ctx.fill();
    const mw = w * 0.62 * (f.meter / MATCH.meterMax);
    ctx.fillStyle = f.meter >= MATCH.meterMax ? '#ffd23f' : '#4db2ff';
    if (flip) ctx.fillRect(x + w * 0.62 - mw, my + 3, mw, 5);
    else ctx.fillRect(x, my + 3, mw, 5);
    if (f.meter >= MATCH.meterMax) {
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = flip ? 'right' : 'left';
      ctx.fillStyle = '#ffd23f';
      ctx.fillText('SPECIAL READY — HEAVY', flip ? x + w * 0.62 : x, my + 22);
    }
  }

  drawBanner(text, sub) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(12,5,16,0.45)';
    ctx.fillRect(0, 168, VIEW.width, 128);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.strokeStyle = '#571f10';
    ctx.lineWidth = 8;
    ctx.strokeText(text, VIEW.width / 2, 232);
    ctx.fillText(text, VIEW.width / 2, 232);
    if (sub) {
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.fillStyle = '#fff4d6';
      ctx.fillText(sub, VIEW.width / 2, 272);
    }
    ctx.textBaseline = 'alphabetic';
  }

  drawTitle(game) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(14,6,20,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 76px system-ui, sans-serif';
    ctx.strokeStyle = '#571f10';
    ctx.lineWidth = 10;
    ctx.strokeText('EMBER DUEL', VIEW.width / 2, 128);
    ctx.fillText('EMBER DUEL', VIEW.width / 2, 128);
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9c9';
    ctx.fillText('A two-player fighting game — first to take two rounds', VIEW.width / 2, 162);

    const modes = [
      { key: '1', label: '1 PLAYER — duel the CPU', mode: 'cpu' },
      { key: '2', label: '2 PLAYERS — share the keyboard', mode: 'versus' },
    ];
    modes.forEach((m, i) => {
      const y = 208 + i * 52;
      const active = game.titleChoice === m.mode;
      ctx.fillStyle = active ? 'rgba(244,185,66,0.92)' : 'rgba(20,12,26,0.8)';
      roundRect(ctx, VIEW.width / 2 - 252, y - 26, 504, 40, 9);
      ctx.fill();
      ctx.fillStyle = active ? '#2b1503' : '#ffe9c9';
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.fillText(`[ ${m.key} ]  ${m.label}`, VIEW.width / 2, y + 2);
    });

    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,233,201,0.92)';
    ctx.fillText('P1 — A/D move · W jump · S crouch/block · F light · G heavy (full meter = special)', VIEW.width / 2, 348);
    ctx.fillText('P2 — ←/→ move · ↑ jump · ↓ crouch/block · , light · . heavy · hold away to block', VIEW.width / 2, 374);
    ctx.fillText('Press 1 or 2, or click a mode. Enter starts. R restarts a finished match.', VIEW.width / 2, 404);
    ctx.textBaseline = 'alphabetic';
  }

  drawMatchEnd(game) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(14,6,20,0.5)';
    ctx.fillRect(0, 300, VIEW.width, 92);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 40px system-ui, sans-serif';
    ctx.fillText(`${game.winner.def.name} WINS THE DUEL`, VIEW.width / 2, 344);
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9c9';
    ctx.fillText('Press R or Enter to fight again — or 1 / 2 to change mode', VIEW.width / 2, 374);
    ctx.textBaseline = 'alphabetic';
  }
}
