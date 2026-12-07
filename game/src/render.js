// Canvas rendering: the striped pitch with full markings, both goals,
// kit-wearing players with numbers, the ball, and every overlay — the
// scoreboard bar, title card, goal banner, confetti and full-time
// screen. Drawn fresh each frame from the match state; nothing is
// pre-rendered or loaded.

import { VIEW, PITCH, GOAL, BALL, TEAMS } from './config.js';
import { clamp } from './random.js';

export class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
  }

  draw(match) {
    const { ctx } = this;
    ctx.save();
    this.drawSurround();
    this.drawPitch();
    this.drawGoals();
    // Players sorted by y so lower ones overlap higher ones naturally.
    const ordered = [...match.players].sort((a, b) => a.y - b.y);
    for (const p of ordered) this.drawPlayer(p, match);
    this.drawBall(match.ball);
    for (const bit of match.confetti) this.drawConfetti(bit);
    this.drawHud(match);
    if (match.state === 'title') this.drawTitle(match);
    if (match.state === 'goal') this.drawGoalBanner(match);
    if (match.state === 'fulltime') this.drawFulltime(match);
    if (match.state === 'kickoff') this.drawKickoffHint(match);
    ctx.restore();
  }

  drawSurround() {
    const { ctx } = this;
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, '#173d24');
    grad.addColorStop(1, '#0e2a18');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Crowd speckle in the apron above and below the pitch.
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = 12; x < VIEW.width; x += 26) {
      for (let y = VIEW.hudHeight + 6; y < PITCH.top - 12; y += 12) {
        if ((x * 7 + y * 13) % 5 === 0) ctx.fillRect(x, y, 3, 3);
      }
      for (let y = PITCH.bottom + 8; y < VIEW.height - 6; y += 12) {
        if ((x * 11 + y * 5) % 5 === 0) ctx.fillRect(x, y, 3, 3);
      }
    }
  }

  drawPitch() {
    const { ctx } = this;
    // Mowing stripes along the length of the pitch.
    const stripes = 12;
    const stripeW = PITCH.width / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#279245';
      ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.height);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.cx, PITCH.top);
    ctx.lineTo(PITCH.cx, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.cx, PITCH.cy, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.cx, PITCH.cy, 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fill();
    this.drawBox(-1);
    this.drawBox(1);
  }

  // Penalty and six-yard boxes for one end; dir -1 is the left goal.
  drawBox(dir) {
    const { ctx } = this;
    const lineX = dir < 0 ? PITCH.left : PITCH.right;
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    const penDepth = 132;
    const penHalf = 196;
    const sixDepth = 52;
    const sixHalf = 104;
    ctx.strokeRect(
      dir < 0 ? lineX : lineX - penDepth,
      PITCH.cy - penHalf,
      penDepth,
      penHalf * 2,
    );
    ctx.strokeRect(
      dir < 0 ? lineX : lineX - sixDepth,
      PITCH.cy - sixHalf,
      sixDepth,
      sixHalf * 2,
    );
    // Penalty spot and arc.
    const spotX = lineX - dir * 92;
    ctx.beginPath();
    ctx.arc(spotX, PITCH.cy, 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fill();
    ctx.beginPath();
    if (dir < 0) ctx.arc(spotX, PITCH.cy, 66, -0.93, 0.93);
    else ctx.arc(spotX, PITCH.cy, 66, Math.PI - 0.93, Math.PI + 0.93);
    ctx.stroke();
    // Corner arcs.
    for (const [cx, cy, start] of [
      [PITCH.left, PITCH.top, 0],
      [PITCH.right, PITCH.top, Math.PI / 2],
      [PITCH.right, PITCH.bottom, Math.PI],
      [PITCH.left, PITCH.bottom, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, start, start + Math.PI / 2);
      ctx.stroke();
    }
  }

  drawGoals() {
    const { ctx } = this;
    for (const dir of [-1, 1]) {
      const lineX = dir < 0 ? PITCH.left : PITCH.right;
      const netX = dir < 0 ? lineX - GOAL.depth : lineX;
      ctx.fillStyle = 'rgba(240,246,250,0.5)';
      ctx.fillRect(netX, PITCH.cy - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = 'rgba(200,214,224,0.8)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const y = PITCH.cy - GOAL.mouth / 2 + (GOAL.mouth / 4) * i;
        ctx.beginPath();
        ctx.moveTo(netX, y);
        ctx.lineTo(netX + GOAL.depth, y);
        ctx.stroke();
      }
      // Posts and crossbar line.
      ctx.fillStyle = '#ffffff';
      for (const endY of [PITCH.cy - GOAL.mouth / 2, PITCH.cy + GOAL.mouth / 2]) {
        ctx.beginPath();
        ctx.arc(lineX, endY, GOAL.postRadius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillRect(dir < 0 ? lineX - 2 : lineX - 1, PITCH.cy - GOAL.mouth / 2, 3, GOAL.mouth);
    }
  }

  drawPlayer(p, match) {
    const { ctx } = this;
    const team = p.team;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 11, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs: two little boots swinging with the run phase.
    const swing = Math.sin(p.runPhase) * (Math.abs(p.vx) + Math.abs(p.vy) > 20 ? 5 : 1.5);
    ctx.strokeStyle = team.shorts;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    const back = p.facing + Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(back) * 8 + Math.cos(p.facing) * swing, p.y + Math.sin(back) * 8 + Math.sin(p.facing) * swing);
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - Math.cos(back) * 8 - Math.cos(p.facing) * swing, p.y - Math.sin(back) * 8 - Math.sin(p.facing) * swing);
    ctx.stroke();
    // Body: shirt circle with a darker band and a trim ring for the
    // keeper, who wears the opposite palette so he reads at a glance.
    ctx.beginPath();
    ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
    ctx.fillStyle = p.isKeeper ? '#f5c542' : team.shirt;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = p.isKeeper ? '#7a5b12' : team.shirtDark;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8.5, Math.PI * 0.15, Math.PI * 0.85);
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Head, high on the body so the number stays readable on the shirt.
    ctx.beginPath();
    ctx.arc(p.x, p.y - 3.5, 4.4, 0, Math.PI * 2);
    ctx.fillStyle = '#e8b98d';
    ctx.fill();
    // Number.
    ctx.fillStyle = p.isKeeper ? '#26221f' : '#ffffff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 5);
    // The human's player gets a floating marker and a stamina arc.
    if (p.controlled && match.state === 'play') {
      const bob = Math.sin(match.time * 6) * 2;
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.moveTo(p.x - 7, p.y - 30 + bob);
      ctx.lineTo(p.x + 7, p.y - 30 + bob);
      ctx.lineTo(p.x, p.y - 21 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.stamina / 100));
      ctx.strokeStyle = p.stamina > 30 ? '#7dff8a' : '#ff9d5c';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    if (p.celebrateTimer > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText('★', p.x, p.y - 24 - Math.sin(p.celebrateTimer * 9) * 3);
    }
  }

  drawBall(ball) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 6, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#22242a';
    ctx.stroke();
    // Pentagon patch that rotates as the ball rolls.
    ctx.save();
    ctx.translate(ball.x, ball.y);
    ctx.rotate(ball.spin);
    ctx.fillStyle = '#22242a';
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const px = Math.cos(a) * 3.4;
      const py = Math.sin(a) * 3.4;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawConfetti(bit) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(bit.x, bit.y);
    ctx.rotate(bit.rot);
    ctx.fillStyle = bit.color;
    ctx.globalAlpha = clamp(bit.life, 0, 1);
    ctx.fillRect(-3, -2, 6, 4);
    ctx.restore();
  }

  // --- Overlays -------------------------------------------------------

  drawHud(match) {
    const { ctx } = this;
    ctx.fillStyle = '#10151c';
    ctx.fillRect(0, 0, VIEW.width, VIEW.hudHeight);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, VIEW.hudHeight - 2, VIEW.width, 2);
    const [home, away] = TEAMS;
    // Team chips.
    this.teamChip(28, home, match.score[home.id], 'left');
    this.teamChip(VIEW.width - 28, away, match.score[away.id], 'right');
    // Clock in the middle.
    const remain = Math.max(0, match.length - match.clock);
    const mins = Math.floor(remain / 60);
    const secs = Math.floor(remain % 60);
    ctx.fillStyle = remain < 15 && match.state === 'play' ? '#ff6b5e' : '#ffffff';
    ctx.font = 'bold 30px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${mins}:${String(secs).padStart(2, '0')}`, VIEW.width / 2, 26);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    const phase = {
      title: 'PRESS ENTER OR CLICK TO KICK OFF',
      kickoff: 'KICK OFF',
      play: 'SECOND HALF ENERGY — FIRST TO BRAGGING RIGHTS',
      goal: 'GOAL!',
      fulltime: 'FULL TIME',
    }[match.state];
    ctx.fillText(phase, VIEW.width / 2, 50);
    // Last-event ticker on the left of the clock.
    if (match.ticker && match.state === 'play') {
      ctx.textAlign = 'left';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillText(match.ticker, 330, 50);
    }
  }

  teamChip(x, team, goals, side) {
    const { ctx } = this;
    ctx.textBaseline = 'middle';
    if (side === 'left') {
      ctx.fillStyle = team.shirt;
      ctx.fillRect(x, 12, 26, 26);
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, 12, 26, 26);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(team.name, x + 36, 26);
      ctx.font = 'bold 30px ui-monospace, monospace';
      ctx.fillText(String(goals), x + 218, 26);
    } else {
      // For the right side the caller passes the right-edge coordinate.
      const right = x;
      ctx.fillStyle = team.shirt;
      ctx.fillRect(right - 26, 12, 26, 26);
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 2;
      ctx.strokeRect(right - 26, 12, 26, 26);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(team.name, right - 36, 26);
      ctx.font = 'bold 30px ui-monospace, monospace';
      ctx.fillText(String(goals), right - 218, 26);
    }
  }

  panel(x, y, w, h, alpha) {
    const { ctx } = this;
    ctx.fillStyle = `rgba(10,16,22,${alpha})`;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  drawTitle(match) {
    const { ctx } = this;
    this.panel(340, 250, 600, 300, 0.82);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('HARBOR DERBY', VIEW.width / 2, 330);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Ember City  vs  Port Mariners', VIEW.width / 2, 372);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('Five-a-side. Two minutes. Winner takes the harbor.', VIEW.width / 2, 404);
    ctx.fillText('Move: WASD / arrows · Sprint: Shift · Pass: J or right-click', VIEW.width / 2, 440);
    ctx.fillText('Shoot: K or left-click — aim with the mouse', VIEW.width / 2, 464);
    ctx.fillStyle = '#7dff8a';
    ctx.font = 'bold 17px system-ui, sans-serif';
    const pulse = 0.75 + Math.sin(match.time * 4) * 0.25;
    ctx.globalAlpha = pulse;
    ctx.fillText('PRESS ENTER OR CLICK TO PLAY', VIEW.width / 2, 512);
    ctx.globalAlpha = 1;
  }

  drawGoalBanner(match) {
    const { ctx } = this;
    const scorer = match.lastScorer;
    const scale = 1 + Math.sin(Math.min(match.stateTime, 0.3) * 10) * 0.04;
    ctx.save();
    ctx.translate(VIEW.width / 2, 330);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.font = 'bold 92px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(10,16,22,0.85)';
    ctx.strokeText('GOAL!', 0, 0);
    ctx.fillStyle = scorer ? scorer.shirt : '#ffd23e';
    ctx.fillText('GOAL!', 0, 0);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.lineWidth = 6;
    const label = scorer ? `${scorer.fullName} score!` : '';
    ctx.strokeText(label, 0, 44);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, 0, 44);
    ctx.restore();
  }

  drawFulltime(match) {
    const { ctx } = this;
    const [home, away] = TEAMS;
    const hs = match.score[home.id];
    const as = match.score[away.id];
    this.panel(360, 236, 560, 300, 0.88);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('FULL TIME', VIEW.width / 2, 300);
    ctx.font = 'bold 64px ui-monospace, monospace';
    ctx.fillText(`${hs} — ${as}`, VIEW.width / 2, 372);
    ctx.font = 'bold 20px system-ui, sans-serif';
    const verdict = hs > as
      ? 'Ember City take the derby!'
      : as > hs
        ? 'Port Mariners sail home with it!'
        : 'Honours even at the harbor.';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(verdict, VIEW.width / 2, 424);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    const shotsLine = `Shots — Embers ${match.stats.shots.embers} · Mariners ${match.stats.shots.mariners}`;
    ctx.fillText(shotsLine, VIEW.width / 2, 458);
    ctx.fillStyle = '#7dff8a';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER FOR A REMATCH', VIEW.width / 2, 502);
  }

  drawKickoffHint(match) {
    const { ctx } = this;
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(10,16,22,0.7)';
    const label = match.kickoffTeam ? `${match.kickoffTeam.name} BALL` : 'KICK OFF';
    ctx.strokeText(label, VIEW.width / 2, PITCH.top + 44);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, VIEW.width / 2, PITCH.top + 44);
  }
}
