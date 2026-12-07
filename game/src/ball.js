// The ball: a small physics body with friction, wall bounces and goal
// detection. It is either free (rolling), carried (dribbling in front of
// a player) or dead (during kickoffs, celebrations and full time).

import { PITCH, GOAL, BALL } from './config.js';
import { clamp } from './random.js';

export class Ball {
  constructor(sound) {
    this.sound = sound;
    this.x = PITCH.cx;
    this.y = PITCH.cy;
    this.vx = 0;
    this.vy = 0;
    this.carrier = null;   // player currently dribbling, or null
    this.lastTouch = null; // last player to touch it (for loose-ball AI)
    this.spin = 0;         // visual rotation while rolling
    this.inNet = false;
  }

  resetToCenter() {
    this.x = PITCH.cx;
    this.y = PITCH.cy;
    this.vx = 0;
    this.vy = 0;
    this.carrier = null;
    this.inNet = false;
  }

  speed() {
    return Math.sqrt(this.vx * this.vx + this.vy * this.vy);
  }

  placeAt(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.carrier = null;
  }

  kick(angle, power, lifter) {
    this.carrier = null;
    this.vx = Math.cos(angle) * power;
    this.vy = Math.sin(angle) * power;
    this.lastTouch = lifter || this.lastTouch;
    this.sound.kick(clamp(power / BALL.maxSpeed, 0, 1));
  }

  // Returns 'left' or 'right' when the ball fully crosses a goal line
  // inside the mouth, so the match can award the goal.
  update(dt) {
    if (this.carrier) {
      const c = this.carrier;
      const ahead = BALL.dribbleDistance;
      this.x = c.x + Math.cos(c.facing) * ahead;
      this.y = c.y + Math.sin(c.facing) * ahead;
      this.vx = c.vx;
      this.vy = c.vy;
      this.spin += dt * 6;
      return null;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const decay = Math.pow(BALL.friction, dt);
    this.vx *= decay;
    this.vy *= decay;
    if (this.speed() < 6) {
      this.vx = 0;
      this.vy = 0;
    }
    this.spin += dt * this.speed() * 0.05;

    const mouthTop = PITCH.cy - GOAL.mouth / 2;
    const mouthBottom = PITCH.cy + GOAL.mouth / 2;
    const r = BALL.radius;

    // Top and bottom touchlines always bounce.
    if (this.y < PITCH.top + r) {
      this.y = PITCH.top + r;
      this.vy = Math.abs(this.vy) * BALL.bounce;
      this.sound.bounce();
    } else if (this.y > PITCH.bottom - r) {
      this.y = PITCH.bottom - r;
      this.vy = -Math.abs(this.vy) * BALL.bounce;
      this.sound.bounce();
    }

    // Goal lines: bounce outside the mouth, roll into the net inside it.
    if (this.x < PITCH.left + r) {
      if (this.y > mouthTop && this.y < mouthBottom) {
        if (this.x < PITCH.left - GOAL.depth + r) {
          this.x = PITCH.left - GOAL.depth + r;
          this.vx = 0;
          this.vy = 0;
          this.inNet = true;
        }
        return this.x <= PITCH.left ? 'left' : null;
      }
      this.x = PITCH.left + r;
      this.vx = Math.abs(this.vx) * BALL.bounce;
      this.sound.bounce();
    } else if (this.x > PITCH.right - r) {
      if (this.y > mouthTop && this.y < mouthBottom) {
        if (this.x > PITCH.right + GOAL.depth - r) {
          this.x = PITCH.right + GOAL.depth - r;
          this.vx = 0;
          this.vy = 0;
          this.inNet = true;
        }
        return this.x >= PITCH.right ? 'right' : null;
      }
      this.x = PITCH.right - r;
      this.vx = -Math.abs(this.vx) * BALL.bounce;
      this.sound.bounce();
    }
    return null;
  }
}
