// Team brains. Every non-human player is steered by these rules each
// tick: keep the formation's shape, press the ball with the nearest
// men, support the carrier with runs ahead of the ball, and let the
// keeper mind his line. Decisions are deliberately simple and readable
// so the match flows end to end.

import { PITCH, GOAL, PLAYER } from './config.js';
import { clamp, angleTo, distance, range } from './random.js';

export function goalMouth(teamAttackDir, defending) {
  // The goal a team attacks is on the side its attackDir points to;
  // the goal it defends is the opposite one.
  const attackX = teamAttackDir > 0 ? PITCH.right : PITCH.left;
  const defendX = teamAttackDir > 0 ? PITCH.left : PITCH.right;
  return defending ? defendX : attackX;
}

export function nearestOf(players, x, y, exclude) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (exclude && exclude.has(p)) continue;
    const d = distance(p.x, p.y, x, y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

// Decide what one AI player does this tick. `ctx` carries the ball, the
// match's shared scratch state, and the seeded rng.
export function steerPlayer(p, ctx, dt) {
  const { ball, rng } = ctx;
  const team = p.team;
  const myGoalX = goalMouth(team.attackDir, true);
  const theirGoalX = goalMouth(team.attackDir, false);
  const weHaveBall = ball.carrier && ball.carrier.team === team;
  const theyHaveBall = ball.carrier && ball.carrier.team !== team;
  const loose = !ball.carrier;

  if (p.isKeeper) {
    steerKeeper(p, ctx, dt);
    return;
  }

  // The carrier is handled by whoever owns it (human input or the
  // carrier brain in match.js); here we only steer the other nine.
  if (ball.carrier === p) return;

  // Chase duty: the nearest outfield player to a loose ball goes for
  // it; the nearest to an enemy carrier presses him.
  const outfield = ctx.teams[team.id].filter((q) => !q.isKeeper);
  const nearest = nearestOf(outfield, ball.x, ball.y);
  const secondNearest = nearestOf(outfield, ball.x, ball.y, new Set([nearest]));

  if (loose && nearest === p) {
    p.runToward(ball.x, ball.y, dt, 1, ball.x > PITCH.cx !== (team.attackDir > 0));
    faceBall(p, ball, dt);
    return;
  }
  if (theyHaveBall && (nearest === p || secondNearest === p)) {
    // Press the carrier but stay goal-side when very close to our box.
    const goalSideBias = p.distanceTo(myGoalX, PITCH.cy) < 260 ? 0.35 : 0;
    const tx = ball.x + (myGoalX - ball.x) * goalSideBias * 0.2;
    const ty = ball.y + (PITCH.cy - ball.y) * goalSideBias * 0.1;
    p.runToward(tx, ty, dt, 1, true);
    faceBall(p, ball, dt);
    return;
  }

  // Shape play: hold formation, shifted toward the ball and stretched
  // forward when we have it, dropped back when we do not.
  const shiftX = (ball.x - PITCH.cx) * 0.32;
  const stretch = weHaveBall ? team.attackDir * 46 : theyHaveBall ? -team.attackDir * 30 : 0;
  let tx = clamp(p.home.x + shiftX + stretch, PITCH.left + 20, PITCH.right - 20);
  let ty = clamp(p.home.y + (ball.y - PITCH.cy) * 0.24, PITCH.top + 20, PITCH.bottom - 20);

  // Support run: when our carrier is nearby and ahead, offer a lane
  // beyond him instead of standing in the shape.
  if (weHaveBall && ball.carrier.team === team) {
    const carrier = ball.carrier;
    const ahead = carrier.x + team.attackDir * range(rng, 90, 150);
    if (Math.abs(carrier.y - p.home.y) > 60 && p.role !== 'DEF') {
      tx = clamp(ahead, PITCH.left + 20, PITCH.right - 20);
      ty = clamp(p.home.y + (rng() - 0.5) * 30, PITCH.top + 24, PITCH.bottom - 24);
    }
  }
  void theirGoalX;
  const jogging = p.distanceTo(tx, ty) > 26;
  p.runToward(tx, ty, dt, jogging ? 0.8 : 0.4, false);
  faceBall(p, ball, dt);
}

function faceBall(p, ball, dt) {
  const want = angleTo(p.x, p.y, ball.x, ball.y);
  let diff = want - p.facing;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  p.facing += diff * clamp(dt * 6, 0, 1);
}

// The keeper hugs a point a few steps off his line, tracks the ball's
// height, rushes a loose ball close to his box, and charges down a
// carrier who has broken through alone.
function steerKeeper(p, ctx, dt) {
  const { ball } = ctx;
  const team = p.team;
  const lineX = team.attackDir > 0 ? PITCH.left : PITCH.right;
  const out = -team.attackDir; // direction from his goal into the pitch
  const mouthTop = PITCH.cy - GOAL.mouth / 2;
  const mouthBottom = PITCH.cy + GOAL.mouth / 2;

  const ballDist = p.distanceTo(ball.x, ball.y);
  const looseClose = !ball.carrier && ballDist < 120 && Math.sign(ball.x - lineX) === out;
  const breakaway = ball.carrier && ball.carrier.team !== team &&
    Math.abs(ball.x - lineX) < 170 && ballDist < 190;

  if (looseClose || breakaway) {
    p.runToward(ball.x, ball.y, dt, 1, true);
    return;
  }
  const trackY = clamp(ball.y, mouthTop + 14, mouthBottom - 14);
  const depth = clamp(26 - Math.abs(ball.x - lineX) / 40, 8, 26);
  p.runToward(lineX + out * depth, trackY, dt, 0.9, Math.abs(trackY - p.y) > 60);
}

// What the AI carrier does with the ball: dribble at the goal, shoot in
// range, pass when pressed or when a mate is better placed.
export function steerCarrier(p, ctx, dt) {
  const { ball, rng, opponents } = ctx;
  const team = p.team;
  const goalX = goalMouth(team.attackDir, false);
  const distGoal = distance(p.x, p.y, goalX, PITCH.cy);
  const nearestFoe = nearestOf(opponents, p.x, p.y);
  const pressure = nearestFoe ? nearestFoe.distanceTo(p.x, p.y) : Infinity;

  p.facing = angleTo(p.x, p.y, goalX, PITCH.cy + (rng() - 0.5) * 40);

  if (p.kickCooldown <= 0) {
    if (distGoal < 215 && Math.abs(p.y - PITCH.cy) < 240) {
      const aimY = PITCH.cy + (rng() > 0.5 ? 1 : -1) * GOAL.mouth * range(rng, 0.18, 0.38);
      ball.kick(angleTo(p.x, p.y, goalX, aimY), range(rng, 760, 940), p);
      p.kickCooldown = 0.8;
      ctx.events.push({ type: 'shot', team });
      return 'shot';
    }
    if (pressure < 64 || rng() < 0.006) {
      const mate = pickPassTarget(p, ctx);
      if (mate) {
        leadPass(ball, p, mate, rng);
        p.kickCooldown = 0.7;
        ctx.events.push({ type: 'pass', team });
        return 'pass';
      }
    }
  }

  // Dribble: at the goal, bending away from the nearest foe.
  let tx = goalX;
  let ty = PITCH.cy + Math.sin(p.id * 3.7) * 60;
  if (nearestFoe && pressure < 90) {
    ty = p.y + (p.y < nearestFoe.y ? -70 : 70);
    tx = p.x + team.attackDir * 120;
  }
  p.runToward(tx, ty, dt, 1, pressure < 110);
  return 'dribble';
}

// Choose a teammate to pass to: prefer forward options who are open.
export function pickPassTarget(p, ctx) {
  const { rng } = ctx;
  const mates = ctx.teams[p.team.id].filter((q) => q !== p && !q.isKeeper);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const forward = (mate.x - p.x) * p.team.attackDir;
    const foe = nearestOf(ctx.opponentsOf(p.team), mate.x, mate.y);
    const openness = foe ? foe.distanceTo(mate.x, mate.y) : 200;
    const score = forward * 1.4 + openness - p.distanceTo(mate.x, mate.y) * 0.55 + rng() * 30;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// A pass led into the space the receiver is running into.
export function leadPass(ball, from, to, rng) {
  const lead = 0.32;
  const tx = to.x + to.vx * lead;
  const ty = to.y + to.vy * lead;
  const dist = distance(from.x, from.y, tx, ty);
  const power = clamp(dist * 2.6, 300, 860) * range(rng, 0.94, 1.05);
  ball.kick(angleTo(from.x, from.y, tx, ty), power, from);
}
