// Players: the entity every human and AI decision moves around. A
// player knows its team, its formation home, its stamina, and how to run
// toward a point without overshooting.

import { PITCH, PLAYER } from './config.js';
import { clamp, angleLerp, distance } from './random.js';

let nextId = 1;

export class Player {
  constructor(team, slot) {
    this.id = nextId++;
    this.team = team;
    this.role = slot.role;
    this.number = slot.number;
    this.home = formationPoint(team, slot);
    this.x = this.home.x;
    this.y = this.home.y;
    this.vx = 0;
    this.vy = 0;
    this.facing = team.attackDir > 0 ? 0 : Math.PI;
    this.stamina = 100;
    this.sprinting = false;
    this.tackleTimer = 0;
    this.kickCooldown = 0;
    this.celebrateTimer = 0;
    this.controlled = false; // true for the human's current player
    this.runPhase = Math.random() * Math.PI * 2; // leg-swing animation
  }

  get isKeeper() {
    return this.role === 'GK';
  }

  speedCap() {
    const base = this.isKeeper ? PLAYER.keeperSpeed : PLAYER.walkSpeed;
    if (!this.sprinting) return base;
    const tired = PLAYER.staminaFloor + (1 - PLAYER.staminaFloor) * (this.stamina / 100);
    return PLAYER.sprintSpeed * tired;
  }

  // Steer toward a target point, easing off as we arrive. `urgency` is
  // 0..1 and scales the top speed the player is willing to use.
  runToward(tx, ty, dt, urgency = 1, sprint = false) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    this.sprinting = sprint && this.stamina > 4 && dist > 30;
    let cap = this.speedCap() * (0.45 + 0.55 * urgency);
    if (dist < 42) cap *= clamp(dist / 42, 0.25, 1);
    let wantVx = 0;
    let wantVy = 0;
    if (dist > 2) {
      wantVx = (dx / dist) * Math.min(cap, dist / Math.max(dt, 0.001));
      wantVy = (dy / dist) * Math.min(cap, dist / Math.max(dt, 0.001));
    }
    const blend = clamp(PLAYER.accel * dt / Math.max(cap, 1), 0, 1);
    this.vx += (wantVx - this.vx) * blend;
    this.vy += (wantVy - this.vy) * blend;
    if (Math.abs(this.vx) + Math.abs(this.vy) > 4) {
      this.facing = angleLerp(this.facing, Math.atan2(this.vy, this.vx), clamp(dt * 10, 0, 1));
    }
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Keep players on the pitch apron; keepers may step into their net.
    const pad = PLAYER.radius;
    this.x = clamp(this.x, PITCH.left - (this.isKeeper ? 26 : 4), PITCH.right + (this.isKeeper ? 26 : 4));
    this.y = clamp(this.y, PITCH.top - 2, PITCH.bottom + 2);
    if (this.sprinting) {
      this.stamina = Math.max(0, this.stamina - PLAYER.staminaDrain * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + PLAYER.staminaRegen * dt);
    }
    if (this.tackleTimer > 0) this.tackleTimer -= dt;
    if (this.kickCooldown > 0) this.kickCooldown -= dt;
    if (this.celebrateTimer > 0) this.celebrateTimer -= dt;
    this.runPhase += dt * (Math.abs(this.vx) + Math.abs(this.vy)) * 0.055;
    void pad;
  }

  distanceTo(x, y) {
    return distance(this.x, this.y, x, y);
  }

  resetToHome() {
    this.x = this.home.x;
    this.y = this.home.y;
    this.vx = 0;
    this.vy = 0;
    this.facing = this.team.attackDir > 0 ? 0 : Math.PI;
  }
}

// Formation slots are written for a team defending the left goal; mirror
// x for the team defending the right.
export function formationPoint(team, slot) {
  const ownGoalX = team.attackDir > 0 ? PITCH.left : PITCH.right;
  const towardHalfway = team.attackDir; // +1 defends left, -1 right
  const x = ownGoalX + towardHalfway * slot.x * (PITCH.width / 2);
  const y = PITCH.top + slot.y * PITCH.height;
  return { x, y };
}

export function buildTeam(team, formation) {
  return formation.map((slot) => new Player(team, slot));
}
