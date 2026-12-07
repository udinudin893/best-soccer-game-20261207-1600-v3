// The match: state machine, clock, scoring, possession, tackling and
// the human's controls. States flow title -> kickoff -> play -> goal ->
// kickoff -> ... -> fulltime, and Enter starts a rematch.

import { PITCH, GOAL, PLAYER, MATCH as MATCH_CFG, TEAMS, FORMATION, KEYS } from './config.js';
import { Ball } from './ball.js';
import { buildTeam } from './players.js';
import { steerPlayer, steerCarrier, pickPassTarget, leadPass, nearestOf } from './ai.js';
import { mulberry32, clamp, angleTo, range } from './random.js';

export class Match {
  constructor(input, sound) {
    this.input = input;
    this.sound = sound;
    this.rng = mulberry32(20261207);
    this.ball = new Ball(sound);
    this.teams = {};
    this.players = [];
    for (const team of TEAMS) {
      const squad = buildTeam(team, FORMATION);
      this.teams[team.id] = squad;
      this.players.push(...squad);
    }
    this.length = MATCH_CFG.lengthSeconds;
    this.reset();
  }

  reset() {
    this.state = 'title';
    this.stateTime = 0;
    this.time = 0;
    this.clock = 0;
    this.score = { embers: 0, mariners: 0 };
    this.stats = { shots: { embers: 0, mariners: 0 } };
    this.lastScorer = null;
    this.kickoffTeam = TEAMS[0];
    this.confetti = [];
    this.ticker = '';
    this.tickerTime = 0;
    for (const p of this.players) p.resetToHome();
    this.ball.resetToCenter();
    this.pickControlled();
  }

  startMatch() {
    this.score = { embers: 0, mariners: 0 };
    this.stats = { shots: { embers: 0, mariners: 0 } };
    this.clock = 0;
    this.kickoffTeam = TEAMS[0];
    this.beginKickoff();
    this.sound.whistle(1);
  }

  beginKickoff() {
    this.state = 'kickoff';
    this.stateTime = 0;
    for (const p of this.players) p.resetToHome();
    this.ball.resetToCenter();
    // The team taking kickoff puts its forward on the centre spot, a
    // step behind the ball, ready to play it when the whistle goes.
    const taker = this.teams[this.kickoffTeam.id].find((p) => p.role === 'FWD');
    if (taker) {
      taker.x = PITCH.cx - this.kickoffTeam.attackDir * 22;
      taker.y = PITCH.cy;
      taker.facing = this.kickoffTeam.attackDir > 0 ? 0 : Math.PI;
    }
    this.pickControlled();
  }

  pickControlled() {
    // The human plays the Embers outfielder nearest the ball.
    const squad = this.teams.embers.filter((p) => !p.isKeeper);
    const nearest = nearestOf(squad, this.ball.x, this.ball.y);
    for (const p of this.players) p.controlled = p === nearest;
    this.controlled = nearest;
  }

  get humanTeam() {
    return TEAMS[0];
  }

  update(dt) {
    this.time += dt;
    this.stateTime += dt;
    if (this.tickerTime > 0) this.tickerTime -= dt;
    this.updateConfetti(dt);

    switch (this.state) {
      case 'title':
        this.idlePlayers(dt);
        if (this.input.pressed('Enter') || this.input.mouseDownEdge) {
          this.sound.unlock();
          this.startMatch();
        }
        break;
      case 'kickoff':
        this.idlePlayers(dt);
        if (this.stateTime >= MATCH_CFG.kickoffPause) {
          this.state = 'play';
          this.stateTime = 0;
        }
        break;
      case 'play':
        this.clock += dt;
        this.playTick(dt);
        if (this.clock >= this.length) {
          this.state = 'fulltime';
          this.stateTime = 0;
          this.sound.whistle(3);
        }
        break;
      case 'goal':
        this.celebrateTick(dt);
        if (this.stateTime >= MATCH_CFG.goalCelebration) this.beginKickoff();
        break;
      case 'fulltime':
        this.idlePlayers(dt);
        if (this.input.pressed('Enter')) {
          this.sound.unlock();
          this.startMatch();
        }
        break;
      default:
        break;
    }
    for (const p of this.players) p.update(dt);
    this.input.endFrame();
  }

  // During menus and pauses the players jog on the spot and the ball
  // rests at the centre spot.
  idlePlayers(dt) {
    void dt;
    for (const p of this.players) {
      p.vx *= 0.8;
      p.vy *= 0.8;
    }
  }

  celebrateTick(dt) {
    void dt;
    for (const p of this.players) {
      p.vx *= 0.85;
      p.vy *= 0.85;
    }
  }

  playTick(dt) {
    const ctx = {
      ball: this.ball,
      rng: this.rng,
      teams: this.teams,
      events: [],
      opponentsOf: (team) => this.players.filter((p) => p.team !== team),
    };

    this.controlHuman(dt, ctx);
    // AI steering for everyone else.
    for (const p of this.players) {
      if (p === this.ball.carrier && p.team.human) continue;
      if (p === this.controlled && this.ball.carrier !== p) {
        // The human's selected player still positions itself when it
        // does not have the ball, until the human moves it.
        const move = this.input.moveVector();
        if (move.x === 0 && move.y === 0) steerPlayer(p, { ...ctx, opponents: ctx.opponentsOf(p.team) }, dt);
        continue;
      }
      const pctx = { ...ctx, opponents: ctx.opponentsOf(p.team) };
      if (p === this.ball.carrier) steerCarrier(p, pctx, dt);
      else steerPlayer(p, pctx, dt);
    }

    for (const event of ctx.events) {
      if (event.type === 'shot') this.stats.shots[event.team.id] += 1;
      if (event.type === 'pass') this.setTicker(`${event.team.name} pass it around`);
    }

    this.resolvePossession(dt);
    const crossed = this.ball.update(dt);
    if (crossed) this.awardGoal(crossed);
    this.separatePlayers();
    // Re-pick the human's player when the ball changes hands far away.
    if (!this.ball.carrier || this.ball.carrier.team !== this.humanTeam) {
      if (this.controlled && this.controlled.distanceTo(this.ball.x, this.ball.y) > 320) {
        this.pickControlled();
      }
    }
  }

  controlHuman(dt, ctx) {
    const me = this.controlled;
    if (!me) return;
    const input = this.input;
    const move = input.moveVector();
    const ball = this.ball;

    if (ball.carrier === me) {
      // Dribbling: run where the keys point (or toward the pointer when
      // the mouse is down and no key is held).
      let tx = me.x + move.x * 60;
      let ty = me.y + move.y * 60;
      if (move.x === 0 && move.y === 0) {
        tx = me.x + Math.cos(me.facing) * 40;
        ty = me.y + Math.sin(me.facing) * 40;
      }
      me.runToward(tx, ty, dt, 1, input.sprintHeld());
      if (move.x !== 0 || move.y !== 0) {
        me.facing = angleTo(0, 0, move.x, move.y);
      }
      if (me.kickCooldown <= 0) {
        const wantShoot = input.pressedAny(KEYS.shoot) || input.mouseDownEdge;
        const wantPass = input.pressedAny(KEYS.pass) || input.rightDownEdge;
        if (wantShoot) {
          const aim = input.pointer.inside && input.mouseDownEdge
            ? { x: input.pointer.x, y: input.pointer.y }
            : { x: PITCH.right, y: PITCH.cy + (this.rng() - 0.5) * GOAL.mouth * 0.5 };
          ball.kick(angleTo(me.x, me.y, aim.x, aim.y), 920, me);
          me.kickCooldown = 0.6;
          this.stats.shots.embers += 1;
          this.sound.kick(0.9);
        } else if (wantPass) {
          const mate = pickPassTarget(me, { ...ctx, opponents: ctx.opponentsOf(me.team) });
          if (mate) {
            leadPass(ball, me, mate, this.rng);
            me.kickCooldown = 0.5;
          }
        }
      }
    } else {
      // Chasing: run freely; auto-switch to the closest Ember when the
      // ball is loose or ours.
      if (move.x !== 0 || move.y !== 0) {
        me.runToward(me.x + move.x * 80, me.y + move.y * 80, dt, 1, input.sprintHeld());
      }
      if (input.pressedAny(KEYS.pass) || input.pressedAny(KEYS.shoot)) {
        this.pickControlled();
      }
    }
  }

  // Ball pickups, keeper saves and tackles.
  resolvePossession(dt) {
    void dt;
    const ball = this.ball;
    if (ball.carrier || ball.inNet) return;
    const ballSpeed = ball.speed();

    // Keeper handling: a slow ball near a keeper is gathered; a fast
    // one is parried away if he can reach it.
    for (const p of this.players) {
      if (!p.isKeeper) continue;
      const d = p.distanceTo(ball.x, ball.y);
      if (d < PLAYER.controlRange + 6) {
        if (ballSpeed < 330) {
          ball.carrier = p;
          ball.lastTouch = p;
          this.keeperDistribute(p);
        } else if (d < PLAYER.controlRange) {
          const away = angleTo(p.x, p.y, ball.x, ball.y);
          ball.kick(away + (this.rng() - 0.5) * 0.7, ballSpeed * 0.55, p);
          this.setTicker('Saved! The keeper parries it away');
          this.sound.tackle();
        }
        return;
      }
    }

    // Outfield pickups: a player running onto a slow ball takes it.
    if (ballSpeed < 420) {
      const taker = nearestOf(this.players, ball.x, ball.y);
      if (taker && taker.distanceTo(ball.x, ball.y) < PLAYER.controlRange && taker.kickCooldown <= 0) {
        ball.carrier = taker;
        ball.lastTouch = taker;
        if (taker.team.human) this.pickControlled();
        return;
      }
    }

    // Tackles: a defender stepping into the carrier can win it, on a
    // cooldown so the ball is not a magnet.
    const carrier = ball.carrier;
    if (carrier) {
      for (const p of this.players) {
        if (p.team === carrier.team || p.tackleTimer > 0) continue;
        if (p.distanceTo(carrier.x, carrier.y) < PLAYER.tackleRange) {
          p.tackleTimer = PLAYER.tackleCooldown;
          if (this.rng() < 0.62) {
            ball.carrier = p;
            ball.lastTouch = p;
            carrier.kickCooldown = 0.4;
            this.setTicker(`${p.team.name} win it back`);
            this.sound.tackle();
          } else {
            carrier.stamina = Math.max(0, carrier.stamina - 6);
          }
          break;
        }
      }
    }
  }

  keeperDistribute(keeper) {
    // The keeper immediately punts long toward a forward team-mate.
    const mates = this.teams[keeper.team.id].filter((p) => p.role === 'FWD' || p.role === 'MID');
    const target = mates[Math.floor(this.rng() * mates.length)];
    const ball = this.ball;
    setTimeout(() => {
      if (ball.carrier === keeper) {
        ball.kick(angleTo(keeper.x, keeper.y, target.x, target.y), 700, keeper);
        keeper.kickCooldown = 0.8;
      }
    }, 350);
  }

  awardGoal(crossedSide) {
    // Ball in the left net means the team attacking left conceded the
    // kickoff; the team attacking that goal scored.
    const scorerTeam = crossedSide === 'left' ? TEAMS[1] : TEAMS[0];
    this.score[scorerTeam.id] += 1;
    this.lastScorer = scorerTeam;
    this.kickoffTeam = scorerTeam === TEAMS[0] ? TEAMS[1] : TEAMS[0];
    this.state = 'goal';
    this.stateTime = 0;
    this.ball.carrier = null;
    this.sound.goalCheer();
    this.sound.whistle(1);
    for (const p of this.players) {
      if (p.team === scorerTeam) p.celebrateTimer = MATCH_CFG.goalCelebration;
    }
    this.spawnConfetti(scorerTeam);
    this.setTicker(`${scorerTeam.fullName} score!`);
  }

  spawnConfetti(team) {
    const colors = [team.shirt, team.trim, '#ffffff', '#ffd23e'];
    for (let i = 0; i < 130; i++) {
      this.confetti.push({
        x: range(this.rng, PITCH.left, PITCH.right),
        y: range(this.rng, PITCH.top - 30, PITCH.top + 60),
        vx: range(this.rng, -24, 24),
        vy: range(this.rng, 26, 90),
        rot: range(this.rng, 0, Math.PI * 2),
        vr: range(this.rng, -3, 3),
        color: colors[i % colors.length],
        life: range(this.rng, 1.4, 2.4),
      });
    }
  }

  updateConfetti(dt) {
    for (const bit of this.confetti) {
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      bit.rot += bit.vr * dt;
      bit.life -= dt;
    }
    this.confetti = this.confetti.filter((bit) => bit.life > 0 && bit.y < PITCH.bottom + 20);
  }

  separatePlayers() {
    // Soft body separation so players never stack on one spot.
    const min = PLAYER.radius * 2 - 2;
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.01 && d2 < min * min) {
          const d = Math.sqrt(d2);
          const push = ((min - d) / d) * 0.5;
          a.x -= dx * push * 0.5;
          a.y -= dy * push * 0.5;
          b.x += dx * push * 0.5;
          b.y += dy * push * 0.5;
        }
      }
    }
  }

  setTicker(text) {
    this.ticker = text;
    this.tickerTime = 3.2;
  }
}
