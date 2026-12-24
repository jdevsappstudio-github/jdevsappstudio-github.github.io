// Simulation only: no DOM, no canvas. One stepGame call advances 1/60 s.
// Phases: play -> boss -> play -> exit -> won, or dead at any point.

const STEP = 1 / 60;

function mulberry(a) {
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function newGame(stageIdx, meta, seed) {
  const stage = STAGES[stageIdx], a = ARENAS[stage.arena], rng = mulberry(seed || 1);
  const g = {
    stageIdx, stage, a, meta, rng, t: 0, clock: 0, frame: 0, phase: 'play', prevPhase: 'play',
    p: { x: 0, y: a.h / 2 - 110, r: TUNE.player.r, inv: 0, fx: 0, fy: -1, cd: 0, hp: 0, max: 0, moved: 0 },
    door: { x: 0, y: -a.h / 2 }, rects: a.desks.map(d => ({ x: d[0], y: d[1], w: d[2], h: d[3] })),
    forts: a.spots.map(s => ({ x: s[0], y: s[1], w: s[2], h: s[3], state: 'spot', hp: 0, max: TUNE.desk.hp, prog: 0, cd: 0 })),
    pickups: [], pickupPlan: [], buffs: { coffee: 0, energy: 0, pto: 0, ai: 0 }, stress: false, aiBot: null, wifiT: 0, ev: null, eventPlan: [], bubbleT: 0,
    powers: {}, enemies: [], shots: [], drops: [], fx: [], hazards: [], tasks: [], crates: [], crew: [], trail: [],
    taskDone: 0, taskProg: 0, powerIdx: 0, taskGap: TUNE.task.firstGap, taskNames: 0, kills: 0, coins: 0, spawnAcc: 0, bossIdx: 0, eventIdx: 0, doorOpen: false,
    boss: null, lock: null, breather: 0, drillT: 0, blastT: 2, hotfixT: 2, duckAng: 0, shieldUp: false, shieldT: 0, pendingCrates: 0, revived: false, revives: 0,
    events: [], hint: '', say: '', sayT: 0, nextId: 1, result: null, firstPowerAt: 0, bossTime: 0,
    tut: meta.tut ? { moved: false, picked: false, caught: false, built: false, builtT: 0, pathT: 0, taskT: 0, doorT: 0, fireT: 0, fireShown: false, hurtT: 0, hurtShown: false, lastHp: 0, dropT: 0, dropShown: false, openT: 0, starT: 0, openShown: false, bossT: 0, crewT: 0, crewShown: false, at: null } : null,
  };
  calcStats(g);
  g.p.hp = g.p.max;
  g.shieldUp = !!g.powers.shield;
  addTask(g, g.tut ? { x: 0, y: g.p.y - 100 } : null);
  planPickups(g);
  planEvent(g);
  startBoost(g);
  return g;
}

function calcStats(g) {
  const P = g.powers, U = g.meta.up, T = TUNE, p = g.p, D = g.meta.desk || { hp: 0, dmg: 0 };
  g.s = {
    dmg: T.shot.dmg * (1 + 0.12 * U.dmg) * (1 + D.dmg) * (1 + T.power.big * (P.big || 0)) * Math.pow(T.power.double, P.double || 0),
    rate: T.shot.rate * Math.pow(T.power.rapid, P.rapid || 0),
    shots: 1 + (P.double || 0),
    pierce: 1 + (P.big || 0),
    size: 1 + T.power.big * (P.big || 0),
    speed: T.player.speed * (1 + 0.05 * U.speed) * (1 + T.power.run * (P.run || 0)),
    crewMul: T.crew.dmgMul * (1 + T.power.crew * (P.crewup || 0)),
    crewMax: g.stage.crewMax + (P.crewup || 0),
    blast: P.blast || 0,
    slow: P.slow || 0,
    snack: (P.snack || 0) * T.snackHeal,
    hotfix: P.hotfix || 0,
    duck: P.duck || 0,
  };
  const mx = Math.round((T.player.hp + 20 * U.hp + D.hp + (g.meta.boost === 'breakfast' ? BOOSTS.breakfast.hp : 0)) * (1 + T.mercyPer * (g.meta.mercy || 0)));
  if (p.max) p.hp += mx - p.max;
  p.max = mx;
}

/* ---------- helpers ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const rrange = (g, a, b) => a + g.rng() * (b - a);
const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const stageK = g => Math.min(1, g.clock / g.stage.len);
// A mid-boss holds the clock at 4:59 until it is beaten.
const CLOCK_HOLD = 479.5 / 480;
const clockHeld = g => !!g.boss && !g.lock && g.clock >= g.stage.len * CLOCK_HOLD;

function clockStr(k) {
  const m = Math.floor(clamp(k, 0, 1) * 480), h = 9 + Math.floor(m / 60);
  return ((h - 1) % 12 + 1) + ':' + String(m % 60).padStart(2, '0');
}

function pushOut(o, rc, r) {
  r = r === undefined ? o.r : r;
  const hw = rc.w / 2, hh = rc.h / 2, dx = o.x - rc.x, dy = o.y - rc.y;
  const cx = clamp(dx, -hw, hw), cy = clamp(dy, -hh, hh), nx = dx - cx, ny = dy - cy, d2 = nx * nx + ny * ny;
  if (d2 >= r * r) return false;
  if (d2 > 0) {
    const d = Math.sqrt(d2);
    o.x = rc.x + cx + nx / d * r;
    o.y = rc.y + cy + ny / d * r;
  } else if (hw - Math.abs(dx) < hh - Math.abs(dy)) {
    o.x = rc.x + (dx < 0 ? -1 : 1) * (hw + r);
  } else {
    o.y = rc.y + (dy < 0 ? -1 : 1) * (hh + r);
  }
  return true;
}

function clampArena(g, o, r) {
  const hw = g.a.w / 2 - r, hh = g.a.h / 2 - r;
  o.x = clamp(o.x, -hw, hw);
  o.y = clamp(o.y, -hh, hh);
}

function isClear(g, x, y, r) {
  const o = { x, y };
  for (const rc of g.rects) if (pushOut({ x, y }, rc, r)) return false;
  for (const f of g.forts) if (pushOut({ x, y }, f, r)) return false;
  return Math.abs(o.x) < g.a.w / 2 - r && Math.abs(o.y) < g.a.h / 2 - r;
}

function emit(g, name) { g.events.push(name); }
function burst(g, x, y, col, n) {
  if (g.fx.length > 200) return;
  for (let i = 0; i < n; i++) g.fx.push({ k: 'p', x, y, vx: rrange(g, -140, 140), vy: rrange(g, -140, 140), t: 0, d: rrange(g, 0.25, 0.5), col });
}
function ring(g, x, y, R, col, d) { g.fx.push({ k: 'ring', x, y, R, t: 0, d: d || 0.4, col }); }
// A word that would land on a fresh one goes just above it.
function floatText(g, x, y, text, col, big) {
  for (const f of g.fx) if (f.k === 'text' && f.t < 0.4 && Math.abs(f.x - x) < 70 && Math.abs(f.y - y) < 18) y = f.y - 18;
  g.fx.push({ k: 'text', x, y, text, t: 0, d: big ? 1.1 : 0.8, col, big });
}
function sayBanner(g, text, secs) { g.say = text; g.sayT = secs || 2; }

/* ---------- tasks ---------- */
function addTask(g, at) {
  let pos = at;
  if (!pos) {
    for (let i = 0; i < 40; i++) {
      const ang = g.rng() * 6.283, d = rrange(g, TUNE.task.minDist, TUNE.task.maxDist), x = g.p.x + Math.cos(ang) * d, y = g.p.y + Math.sin(ang) * d;
      if (!isClear(g, x, y, TUNE.task.r + 8)) continue;
      if (g.tasks.some(t => dist2(t, { x, y }) < 120 * 120)) continue;
      pos = { x, y };
      break;
    }
  }
  if (!pos) return;
  const t = { x: pos.x, y: pos.y, p: 0, name: g.stage.tasks[g.taskNames++ % g.stage.tasks.length] };
  g.tasks.push(t);
  return t;
}

function stepTasks(g, workers) {
  const T = TUNE.task;
  if (g.phase === 'exit' || g.phase === 'boss') return;
  g.taskGap -= STEP;
  if (g.tasks.length < T.active && g.taskGap <= 0) {
    addTask(g);
    g.taskGap = rrange(g, T.gapMin, T.gapMax);
  }
  for (const t of g.tasks) {
    if (g.wifiT > 0) continue;
    if (t.urgent && (t.left -= STEP) <= 0) { t.done = true; prodOutage(g); continue; }
    let on = false;
    for (const w of workers) if (dist2(w, t) < T.r * T.r) { on = true; break; }
    t.p = clamp(t.p + (on ? STEP / T.time : -STEP * T.decay / T.time), 0, 1);
    if (t.p >= 1) {
      t.done = true;
      if (t.urgent) eventCleared(g, TUNE.prod.pay, 'Prod is back');
      g.taskDone++;
      g.taskProg++;
      g.coins += 2;
      ring(g, t.x, t.y, 60, '#e9a800');
      floatText(g, t.x, t.y - 26, t.name + ' ✓', '#1b2433');
      emit(g, 'task');
      if (g.taskDone === g.stage.starGoal && !g.stage.promo) floatText(g, g.p.x, g.p.y - 44, 'Task star ★', '#b37f00', true);
      if (g.tut && g.taskDone === 1) { g.tut.taskT = 3; g.tut.doorT = 6; }
      if (g.taskProg >= taskNeed(g)) {
        g.taskProg = 0;
        g.powerIdx++;
        offerCrates(g);
      }
    }
  }
  g.tasks = g.tasks.filter(t => !t.done);
}
// The gap to the next power grows by one after every two powers: 3, 6, 10, 14, 19, 24 for an Intern.
const taskNeed = g => g.stage.powerEvery + Math.floor(g.powerIdx / 2);
const powerNext = g => g.taskProg + 1 >= taskNeed(g);

/* ---------- powers ---------- */
function powerOptions(g) {
  const open = g.stage.pool.filter(id => (g.powers[id] || 0) < POWERS[id].max);
  for (let i = open.length - 1; i > 0; i--) { const j = g.rng() * (i + 1) | 0; [open[i], open[j]] = [open[j], open[i]]; }
  const picks = open.slice(0, 2);
  if (g.p.hp / g.p.max < 0.5) { if (picks.length >= 2) picks[1] = 'heal'; else picks.push('heal'); }
  if (!picks.length) picks.push('heal');
  return picks;
}

function offerCrates(g) {
  if (g.crates.length) { g.pendingCrates++; return; }
  const p = g.p, off = TUNE.crate.offset, opts = powerOptions(g);
  const hw = g.a.w / 2 - 40, hh = g.a.h / 2 - 40;
  const spots = p.x - off < -hw || p.x + off > hw
    ? [{ x: clamp(p.x, -hw, hw), y: p.y - off }, { x: clamp(p.x, -hw, hw), y: p.y + off }]
    : [{ x: p.x - off, y: p.y - 30 }, { x: p.x + off, y: p.y - 30 }];
  opts.forEach((id, i) => {
    const c = { x: spots[i].x, y: spots[i].y, id, r: TUNE.crate.r, t: 0 };
    for (const rc of g.rects) pushOut(c, rc, 30);
    clampArena(g, c, 40);
    g.crates.push(c);
  });
  if (!g.firstPowerAt) g.firstPowerAt = g.t;
  emit(g, 'crate');
}

function stepCrates(g) {
  const p = g.p;
  for (const c of g.crates) {
    c.t += STEP;
    if (dist2(c, p) < (c.r + p.r) ** 2) {
      applyPower(g, c.id);
      g.crates = [];
      if (g.tut) g.tut.picked = true;
      if (g.pendingCrates > 0) { g.pendingCrates--; offerCrates(g); }
      return;
    }
  }
}

function applyPower(g, id) {
  const p = g.p;
  if (id === 'heal') p.hp = Math.min(p.max, p.hp + p.max * TUNE.power.lunch);
  else g.powers[id] = (g.powers[id] || 0) + 1;
  if (id === 'shield') { g.shieldUp = true; g.shieldT = 0; }
  calcStats(g);
  ring(g, p.x, p.y, 70, POWERS[id].col);
  floatText(g, p.x, p.y - 34, POWERS[id].name + '!', POWERS[id].col, true);
  emit(g, 'power');
}

// A Start Boost paid for at clock-in. Big Breakfast works through calcStats, Team Lunch through spawnCoworkers.
function startBoost(g) {
  const id = g.meta.boost;
  if (!id) return;
  if (id === 'head') applyPower(g, powerOptions(g)[0]);
  else floatText(g, g.p.x, g.p.y - 34, BOOSTS[id].name + '!', '#12a678', true);
}

// today and gift.last are day numbers. Returns today's gift, or null if it was taken. A missed day restarts the week.
function giftDue(gift, today, world) {
  if (gift.last === today) return null;
  const day = today === gift.last + 1 ? gift.day % DAILY_GIFT.length + 1 : 1;
  return { day, pay: giftPay(day, world), stock: day === DAILY_GIFT.length ? STOCK.gift : 0 };
}
// How many double pays are left. dbl.n counts the ones used on day dbl.day.
const doublesLeft = (dbl, today) => DOUBLE_PAY_DAY - (dbl.day === today ? dbl.n : 0);

/* ---------- coworkers ---------- */
function addCoworker(g, x, y) {
  const c = { state: 'idle', x, y, r: 11, cd: 0, i: 0, name: CREW_NAMES[g.crew.length % CREW_NAMES.length], ang: g.rng() * 6.283, meeting: false };
  g.crew.push(c);
  return c;
}

// One from the start, then one more every few tasks, up to the stage's limit.
function spawnCoworkers(g) {
  const want = Math.min(g.s.crewMax, 1 + (g.meta.boost === 'lunch' ? 1 : 0) + Math.floor(g.taskDone / TUNE.crew.everyTasks));
  if (g.crew.length >= want) return;
  for (let i = 0; i < 40; i++) {
    const ang = g.rng() * 6.283, d = rrange(g, 150, 340), x = g.p.x + Math.cos(ang) * d, y = g.p.y + Math.sin(ang) * d;
    if (!isClear(g, x, y, 22)) continue;
    addCoworker(g, x, y);
    emit(g, 'coworker');
    break;
  }
}

function wakeCoworker(g, c) {
  c.state = 'work';
  c.i = g.trail.length;
  c.meeting = !!g.lock;
  ring(g, c.x, c.y, 50, '#3d7bff');
  floatText(g, c.x, c.y - 24, c.name + ' is in!', '#3d7bff');
  emit(g, 'catch');
  if (g.tut && !g.tut.caught) { g.tut.caught = true; g.tut.pathT = 3; }
}

function stepCrew(g) {
  const p = g.p, T = TUNE.crew;
  let order = 0;
  for (const c of g.crew) {
    if (c.state !== 'work') {
      if (dist2(c, p) < T.catchR * T.catchR + 400 && !g.lock) wakeCoworker(g, c);
      continue;
    }
    if (c.meeting && g.lock) {
      c.ang += STEP * 0.7;
      moveTo(c, g.lock.x + Math.cos(c.ang) * g.lock.R * 0.72, g.lock.y + Math.sin(c.ang) * g.lock.R * 0.72, T.speed * 2);
      continue;
    }
    // Walk the player's route from where caught. Hurry when far behind, and wait a little short of the player.
    const hold = T.holdBack + T.holdPer * order++;
    let left = T.speed * (g.trail.length - c.i > T.farBehind ? T.catchUp : 1) * STEP, guard = 0;
    while (left > 0 && guard++ < 12 && g.trail.length - c.i > hold) {
      const q = g.trail[c.i], dx = q[0] - c.x, dy = q[1] - c.y, d = Math.hypot(dx, dy);
      if (d <= left) {
        c.x = q[0]; c.y = q[1]; left -= d;
        c.i++;
      } else {
        c.x += dx / d * left; c.y += dy / d * left; left = 0;
      }
    }
  }
}

function moveTo(o, x, y, speed) {
  const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy), m = speed * STEP;
  if (d <= m) { o.x = x; o.y = y; return; }
  o.x += dx / d * m; o.y += dy / d * m;
}

/* ---------- desks you build ---------- */
function stepForts(g) {
  const p = g.p, D = TUNE.desk;
  const open = g.phase === 'boss' ? false : stageK(g) >= g.stage.desksAt;
  for (const f of g.forts) {
    if (f.state === 'cool') {
      f.cd -= STEP;
      if (f.cd <= 0) {
        if (f.room) placeBossDesk(g, f);
        f.state = 'spot';
        f.prog = 0;
      }
    } else if (f.state === 'spot') {
      if (!open && !f.room) continue;
      const near = !pushOutTest(p, f, p.r + 6);
      f.prog = clamp(f.prog + (near ? STEP / D.build : -STEP), 0, 1);
      if (f.prog >= 1) {
        f.state = 'up';
        f.hp = f.max;
        pushOut(p, f);
        ring(g, f.x, f.y, 70, '#3d7bff');
        burst(g, f.x, f.y, '#9fb0c7', 8);
        emit(g, 'build');
        if (g.tut && !g.tut.built) { g.tut.built = true; g.tut.builtT = 3; }
      }
    } else if (f.hp <= 0) {
      breakFort(g, f);
    }
  }
}
function pushOutTest(o, rc, r) { return !pushOut({ x: o.x, y: o.y }, rc, r); }
function breakFort(g, f) {
  f.state = 'cool';
  f.cd = f.room ? TUNE.boss.deskEvery : TUNE.desk.cooldown;
  f.prog = 0;
  burst(g, f.x, f.y, '#9fb0c7', 12);
  emit(g, 'fortBreak');
}

/* ---------- shooting ---------- */
function nearest(g, x, y, maxd) {
  let best = null, bd = maxd * maxd;
  for (const e of g.enemies) {
    if (e.hp <= 0 || (e.enter > 0)) continue;
    const d = (e.x - x) ** 2 + (e.y - y) ** 2;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

// Shots go to a boss in range, unless something is right on top of the shooter.
function aimFor(g, sh) {
  const t = nearest(g, sh.x, sh.y, TUNE.shot.range), b = g.boss;
  if (!b || t === b || b.enter > 0 || b.away > 0 || dist2(b, sh) >= TUNE.shot.range ** 2) return t;
  return t && dist2(t, sh) < TUNE.boss.aimClose ** 2 ? t : b;
}

function fireFrom(g, sh, rate, mul, me) {
  sh.cd -= STEP;
  if (sh.cd > 0) return;
  const t = aimFor(g, sh);
  if (!t) { sh.cd = 0.08; return; }
  sh.cd = rate;
  const base = Math.atan2(t.y - sh.y, t.x - sh.x), n = g.s.shots, sp = TUNE.shot.speed;
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * 0.16;
    g.shots.push({ x: sh.x, y: sh.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: g.s.dmg * mul, pierce: g.s.pierce, life: TUNE.shot.life, me, ang: a, hit: [] });
  }
  if (me) emit(g, 'shot');
}

function stepShots(g) {
  const r = TUNE.shot.r * g.s.size;
  for (const b of g.shots) {
    b.x += b.vx * STEP;
    b.y += b.vy * STEP;
    b.life -= STEP;
    for (const e of g.enemies) {
      if (e.hp <= 0 || b.hit.includes(e)) continue;
      if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 < (e.r + r) ** 2) {
        b.hit.push(e);
        hitEnemy(g, e, b.dmg, b.vx / TUNE.shot.speed, b.vy / TUNE.shot.speed);
        if (--b.pierce <= 0) { b.life = 0; break; }
      }
    }
  }
}

function stepBlast(g, shooters) {
  if (!g.s.blast) return;
  g.blastT -= STEP;
  if (g.blastT > 0) return;
  g.blastT = TUNE.blast.every;
  const R = TUNE.blast.r + TUNE.blast.rPer * g.s.blast, dmg = TUNE.blast.dmg + TUNE.blast.dmgPer * g.s.blast;
  for (const sh of shooters) {
    ring(g, sh.x, sh.y, R, sh === g.p ? '#ff5a4e' : '#3d7bff', 0.3);
    for (const e of g.enemies) {
      const dx = e.x - sh.x, dy = e.y - sh.y, d = Math.hypot(dx, dy) || 1;
      if (d < R + e.r) hitEnemy(g, e, dmg, dx / d, dy / d);
    }
  }
  emit(g, 'blast');
}

function stepHotfix(g) {
  if (!g.s.hotfix) return;
  g.hotfixT -= STEP;
  if (g.hotfixT > 0) return;
  const H = TUNE.hotfix, p = g.p, R2 = H.range * H.range;
  const near = g.enemies.filter(e => e.hp > 0 && !(e.enter > 0) && dist2(e, p) < R2).sort((a, b) => dist2(a, p) - dist2(b, p)).slice(0, H.count + H.countPer * (g.s.hotfix - 1));
  if (!near.length) { g.hotfixT = 0.3; return; }
  g.hotfixT = H.every;
  for (const e of near) {
    g.fx.push({ k: 'bolt', x: p.x, y: p.y, x2: e.x, y2: e.y, t: 0, d: 0.22, col: '#e9a800' });
    hitEnemy(g, e, H.dmg + H.dmgPer * g.s.hotfix, 0, 0);
  }
  emit(g, 'hotfix');
}

function duckSpot(g, i) {
  const D = TUNE.duck, a = g.duckAng + i / g.s.duck * 6.283;
  return { x: g.p.x + Math.cos(a) * D.orbit, y: g.p.y + Math.sin(a) * D.orbit };
}

function stepDucks(g) {
  if (!g.s.duck) return;
  const D = TUNE.duck;
  g.duckAng += D.spin * STEP;
  for (let i = 0; i < g.s.duck; i++) {
    const q = duckSpot(g, i);
    for (const e of g.enemies) {
      if (e.hp <= 0 || (e.duckAt || 0) > g.t || dist2(e, q) > (e.r + D.r) ** 2) continue;
      e.duckAt = g.t + D.again;
      const dx = e.x - q.x, dy = e.y - q.y, d = Math.hypot(dx, dy) || 1;
      hitEnemy(g, e, D.dmg + D.dmgPer * g.s.duck, dx / d, dy / d);
    }
  }
}

function hitEnemy(g, e, dmg, kx, ky) {
  if (e.hp <= 0 || e.enter > 0) return;
  if (e.stun > 0) dmg *= TUNE.desk.stunMul;
  e.hp -= dmg;
  e.flash = 0.07;
  if (e.type !== 'boss') { e.kx += kx * 70; e.ky += ky * 70; }
  if (e.hp <= 0) killEnemy(g, e);
}

function killEnemy(g, e) {
  g.kills++;
  burst(g, e.x, e.y, e.col, e.type === 'boss' ? 30 : 5);
  if (e.type === 'boss') { bossDown(g, e); return; }
  if (e.type === 'printer' || e.type === 'auditor') { eventEnemyDown(g, e); return; }
  emit(g, 'kill');
  if (g.s.snack) g.p.hp = Math.min(g.p.max, g.p.hp + g.s.snack);
  if (g.rng() < 1 / 8) floatText(g, e.x, e.y - 14, KILL_POPS[g.rng() * KILL_POPS.length | 0], '#5d6b80');
  if (g.rng() < TUNE.drop.coinChance) g.drops.push({ x: e.x, y: e.y, t: 'coin', v: 1 + g.stage.world });
  if (g.rng() < TUNE.drop.healChance) g.drops.push({ x: e.x, y: e.y, t: 'snack', v: TUNE.drop.heal });
  if (g.rng() < TUNE.drop.powerChance && !g.drops.some(q => q.t === 'power')) g.drops.push({ x: e.x, y: e.y, t: 'power', id: powerOptions(g)[0], life: TUNE.drop.powerLife });
}

function stepDrops(g) {
  const p = g.p, M = TUNE.drop.magnet;
  for (const q of g.drops) {
    if (q.t === 'power') {
      q.life -= STEP;
      if (dist2(q, p) < (TUNE.crate.r + p.r) ** 2) { q.got = true; applyPower(g, q.id); }
      continue;
    }
    const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1;
    if (d < M || q.pull) { q.pull = true; const m = Math.min(d, 380 * STEP); q.x += dx / d * m; q.y += dy / d * m; }
    if (d < p.r + 12) {
      q.got = true;
      if (q.t === 'coin') { g.coins += q.v; emit(g, 'coin'); }
      else {
        p.hp = Math.min(p.max, p.hp + q.v);
        floatText(g, p.x, p.y - 26, (q.t === 'pizza' ? 'Pizza' : 'Snack') + ' +' + q.v + ' health', '#12a678');
        emit(g, 'heal');
      }
    }
  }
  g.drops = g.drops.filter(q => !q.got && !(q.life <= 0));
}

/* ---------- pickups: timed walk-ins ---------- */
function planPickups(g) {
  const P = TUNE.pickup, ids = Object.keys(PICKUPS), times = P.plan[g.rng() < 0.5 ? 2 : 3];
  for (const at of times) {
    let total = 0;
    for (const id of ids) total += PICKUPS[id].weight;
    let r = g.rng() * total, pick = ids[0];
    for (const id of ids) { r -= PICKUPS[id].weight; if (r <= 0) { pick = id; break; } }
    ids.splice(ids.indexOf(pick), 1);
    g.pickupPlan.push({ at: at + rrange(g, -P.jitter, P.jitter), id: pick });
  }
}

function spawnPickup(g, id) {
  const P = TUNE.pickup, p = g.p;
  for (let i = 0; i < 30; i++) {
    const a = g.rng() * 6.283, d = rrange(g, P.minDist, P.maxDist), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
    if (!isClear(g, x, y, P.r)) continue;
    g.pickups.push({ x, y, id, life: P.life });
    emit(g, 'pickupIn');
    return;
  }
}

function stepPickups(g) {
  const P = TUNE.pickup, p = g.p;
  if (g.phase === 'play') {
    while (g.pickupPlan.length && stageK(g) >= g.pickupPlan[0].at) spawnPickup(g, g.pickupPlan.shift().id);
  }
  for (const q of g.pickups) {
    q.life -= STEP;
    if (dist2(q, p) < (P.r + p.r) ** 2) { q.got = true; applyPickup(g, q.id); }
  }
  g.pickups = g.pickups.filter(q => !q.got && q.life > 0);
}

function applyPickup(g, id) {
  const P = TUNE.pickup, p = g.p, def = PICKUPS[id];
  if (id === 'coffee') g.buffs.coffee = P.coffee.len;
  else if (id === 'donut') p.hp = Math.min(p.max, p.hp + P.donutHeal);
  else if (id === 'payslip') g.coins += P.payslip + P.payslipPer * g.stage.world;
  else if (id === 'energy') g.buffs.energy = P.energy.len;
  else if (id === 'stress') g.stress = true;
  else if (id === 'pto') g.buffs.pto = P.pto;
  else if (id === 'megaphone') {
    for (const e of g.enemies) {
      if (e.type === 'boss' || e.fixed) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (d < P.megaphone.r) { e.kx += dx / d * P.megaphone.push; e.ky += dy / d * P.megaphone.push; }
    }
    ring(g, p.x, p.y, P.megaphone.r, def.col, 0.4);
  } else if (id === 'mute') {
    for (const e of g.enemies) {
      if (e.type === 'boss' || dist2(e, p) > P.mute * P.mute) continue;
      e.hp = 0;
      burst(g, e.x, e.y, e.col, 3);
    }
    ring(g, p.x, p.y, P.mute, def.col, 0.4);
  } else if (id === 'ai') {
    g.buffs.ai = P.ai.len;
    g.aiBot = { x: p.x, y: p.y };
  }
  ring(g, p.x, p.y, 60, def.col);
  floatText(g, p.x, p.y - 34, def.name + '!', def.col, true);
  emit(g, 'pickup');
}

// A small bot walks to the nearest task and works it. It does not fight.
function stepBuffs(g) {
  const b = g.buffs;
  b.coffee -= STEP; b.energy -= STEP; b.pto -= STEP;
  g.bubbleT -= STEP;
  if (!g.aiBot) return;
  if ((b.ai -= STEP) <= 0) { burst(g, g.aiBot.x, g.aiBot.y, PICKUPS.ai.col, 6); g.aiBot = null; return; }
  let t = g.p, bd = 1e12;
  for (const q of g.tasks) { const d = dist2(q, g.aiBot); if (d < bd) { bd = d; t = q; } }
  moveTo(g.aiBot, t.x, t.y, TUNE.pickup.ai.speed);
  if (!g.tasks.length) g.taskGap = 0;
}

/* ---------- enemies ---------- */
function pickType(g) {
  if (g.wifiT > 0) return 'ping';
  const k = stageK(g);
  let mix = g.stage.mix[0][1];
  for (const m of g.stage.mix) if (k >= m[0]) mix = m[1];
  const ks = Object.keys(mix);
  let total = 0;
  for (const t of ks) total += mix[t];
  let r = g.rng() * total;
  for (const t of ks) { r -= mix[t]; if (r <= 0) return t; }
  return ks[0];
}

function addEnemy(g, type, x, y) {
  const d = ENEMIES[type], k = stageK(g), hw = g.a.w / 2 - 14, hh = g.a.h / 2 - 14;
  if (x === undefined) {
    for (let i = 0; i < 8; i++) {
      const side = g.rng() * 4 | 0, t = rrange(g, -1, 1);
      x = side === 0 ? -hw : side === 1 ? hw : t * hw;
      y = side === 2 ? -hh : side === 3 ? hh : t * hh;
      if ((x - g.p.x) ** 2 + (y - g.p.y) ** 2 > TUNE.spawn.minDist ** 2) break;
    }
  }
  const hp = d.hp * g.stage.hp * (1 + 0.25 * k);
  g.enemies.push({
    id: g.nextId++, type, x, y, r: d.r, hp, max: hp, spd: d.spd * (1 + 0.12 * k), dmg: d.dmg * g.stage.dmg * (g.tut ? TUNE.tutDmg : 1), col: d.col,
    kx: 0, ky: 0, flash: 0, dashT: rrange(g, 1, 2.5), dash: 0, tele: 0, vx: 0, vy: 0,
  });
}

function stepSpawns(g) {
  const k = stageK(g), S = g.stage.spawn;
  let rate = lerp(S[0], S[1], k);
  if (g.breather > 0) rate *= 0.3;
  if (g.drillT > 0) rate *= TUNE.drillMul;
  if (g.wifiT > 0) rate *= TUNE.wifi.swarm;
  if (g.boss) rate *= TUNE.boss.swarm;
  if (g.phase === 'exit') rate = S[1] * TUNE.exit.surge;
  g.spawnAcc += rate * modeOf(g).count * STEP;
  while (g.spawnAcc >= 1) {
    g.spawnAcc--;
    if (g.enemies.length < TUNE.spawn.cap) addEnemy(g, pickType(g));
  }
}

function stepEnemies(g) {
  const p = g.p, list = g.enemies, n = list.length, sep = (g.frame % 24) + 1, damp = 1 - 8 * STEP;
  const crew = g.crew.filter(c => c.state === 'work');
  for (let i = 0; i < n; i++) {
    const e = list[i];
    if (e.hp <= 0 || e.type === 'boss') continue;
    e.flash -= STEP;
    if (e.life !== undefined && (e.life -= STEP) <= 0) { e.hp = 0; burst(g, e.x, e.y, e.col, 6); continue; }
    if (e.type === 'printer') { stepPrinter(g, e); continue; }
    const px = e.x, py = e.y;
    let tx = p.x, ty = p.y, hunted = null;
    if (e.type === 'invite' && crew.length) {
      let bd = 1e12;
      for (const c of crew) { const d = dist2(c, e); if (d < bd) { bd = d; hunted = c; } }
      tx = hunted.x; ty = hunted.y;
    }
    const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1;
    const spd = e.spd * (g.s.slow && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < (TUNE.slow.r + TUNE.slow.rPer * g.s.slow) ** 2 ? TUNE.slow.mul : 1);
    if (e.type === 'ticket') {
      e.dashT -= STEP;
      if (e.tele > 0) {
        e.tele -= STEP;
        if (e.tele <= 0) { e.dash = 0.35; e.vx = dx / d; e.vy = dy / d; }
      } else if (e.dash > 0) {
        e.dash -= STEP;
        e.x += e.vx * 380 * STEP;
        e.y += e.vy * 380 * STEP;
      } else if (e.dashT <= 0) {
        e.tele = 0.45;
        e.dashT = 2.6;
      } else {
        const ang = Math.atan2(dy, dx) + Math.sin(g.t * 1.3 + e.id) * 0.4;
        e.x += Math.cos(ang) * spd * STEP;
        e.y += Math.sin(ang) * spd * STEP;
      }
    } else {
      const ang = Math.atan2(dy, dx) + Math.sin(g.t * 1.3 + e.id) * 0.4;
      e.x += Math.cos(ang) * spd * STEP;
      e.y += Math.sin(ang) * spd * STEP;
    }
    e.x += e.kx * STEP; e.y += e.ky * STEP; e.kx *= damp; e.ky *= damp;
    const o = list[(i + sep) % n];
    if (o !== e && o.hp > 0 && o.type !== 'boss' && !o.fixed) {
      const ox = e.x - o.x, oy = e.y - o.y, od2 = ox * ox + oy * oy, rr = e.r + o.r;
      if (od2 < rr * rr && od2 > 0.01) {
        const od = Math.sqrt(od2), m = (rr - od) * 0.25;
        e.x += ox / od * m; e.y += oy / od * m; o.x -= ox / od * m; o.y -= oy / od * m;
      }
    }
    for (const rc of g.rects) pushOut(e, rc);
    for (const f of g.forts) {
      if (f.state !== 'up') continue;
      if (pushOut({ x: e.x, y: e.y }, f, e.r)) {
        e.x = px; e.y = py;
        pushOut(e, f);
        f.hp -= e.dmg * 1.4 * STEP;
      }
    }
    clampArena(g, e, e.r);
    if (hunted && dist2(hunted, e) < (e.r + hunted.r) ** 2) {
      hunted.state = 'out';
      e.hp = 0;
      burst(g, hunted.x, hunted.y, '#3d7bff', 10);
      floatText(g, hunted.x, hunted.y - 24, 'In a meeting', '#c2185b');
      emit(g, 'crewOut');
      continue;
    }
    if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 < (e.r + p.r) ** 2) hurt(g, e.dmg);
  }
}

const modeOf = g => MODES[g.meta.mode] || MODES.medium;

function hurt(g, dmg) {
  const p = g.p;
  if (p.inv > 0 || g.buffs.pto > 0 || g.bubbleT > 0 || (g.phase !== 'play' && g.phase !== 'boss' && g.phase !== 'exit')) return;
  if (g.stress) {
    g.stress = false;
    p.inv = 0.6;
    ring(g, p.x, p.y, 40, PICKUPS.stress.col, 0.3);
    emit(g, 'shield');
    return;
  }
  if (g.shieldUp) {
    g.shieldUp = false;
    g.shieldT = TUNE.shield.recharge[Math.min(g.powers.shield, 2) - 1];
    g.bubbleT = TUNE.shield.bubble[Math.min(g.powers.shield, 2) - 1];
    ring(g, p.x, p.y, 40, '#3d7bff', 0.3);
    emit(g, 'shield');
    return;
  }
  p.hp -= dmg * modeOf(g).hit;
  p.inv = TUNE.player.inv;
  emit(g, 'hurt');
  if (p.hp <= 0) {
    p.hp = 0;
    g.prevPhase = g.phase;
    g.phase = 'dead';
    emit(g, 'dead');
  }
}

/* ---------- bosses ---------- */
// A promotion boss locks the Boardroom for a one-on-one. A mid-boss joins the open floor and the stage carries on.
function startBoss(g, id) {
  const def = BOSSES[id], R = TUNE.boss.lockR, p = g.p, locked = g.stage.promo, hp = Math.round(def.hp * modeOf(g).boss);
  // Beside the player, on the side with more floor: on screen from the start, never behind the HUD.
  let bx = p.x + (p.x > 0 ? -1 : 1) * TUNE.boss.startDist, by = p.y;
  if (locked) {
    g.phase = 'boss';
    g.lock = { x: 0, y: 0, R };
    for (const e of g.enemies) burst(g, e.x, e.y, e.col, 2);
    g.enemies = [];
    g.hazards = [];
    g.crates.forEach(c => { c.x = clamp(c.x, -R + 40, R - 40); c.y = clamp(c.y, -R + 40, R - 40); });
    // Kept to the clear middle of the Boardroom.
    const d = Math.hypot(bx, by), m = R * 0.6;
    if (d > m) { bx *= m / d; by *= m / d; }
  } else {
    const o = { x: bx, y: by };
    clampArena(g, o, def.r);
    for (const rc of g.rects) pushOut(o, rc, def.r);
    bx = o.x;
    by = o.y;
  }
  const b = {
    id: g.nextId++, type: 'boss', def, x: bx, y: by, r: def.r, hp, max: hp,
    dmg: def.dmg, col: '#1b2433', spd: def.spd, cd: 1.2, moveI: 0, allI: 0, enter: TUNE.boss.enter, tele: 0, dash: 0, stun: 0,
    line: def.lines[0], lineT: 2, lineI: 1, flash: 0, kx: 0, ky: 0, vx: 0, vy: 0,
  };
  g.enemies.push(b);
  g.boss = b;
  g.bossStart = g.t;
  if (locked) { for (const c of g.crew) if (c.state === 'work') c.meeting = true; g.ev = null; g.wifiT = 0; }
  if (def.moves.includes('charge')) {
    const f = { x: 0, y: 0, w: 130, h: 26, state: 'spot', hp: 0, max: TUNE.desk.hp, prog: 0, cd: 0, room: true };
    placeBossDesk(g, f);
    g.forts.push(f);
  }
  sayBanner(g, def.name, 2);
  if (g.tut) g.tut.bossT = 5;
  emit(g, 'bossStart');
}

// A boss desk appears between the player and the boss, ready to block a charge.
function placeBossDesk(g, f) {
  const p = g.p, b = g.boss, a = b ? Math.atan2(b.y - p.y, b.x - p.x) : -1.57;
  f.x = p.x + Math.cos(a) * 80;
  f.y = p.y + Math.sin(a) * 80;
  if (g.lock) {
    const d = Math.hypot(f.x - g.lock.x, f.y - g.lock.y), m = g.lock.R - 70;
    if (d > m) { f.x = g.lock.x + (f.x - g.lock.x) / d * m; f.y = g.lock.y + (f.y - g.lock.y) / d * m; }
  }
  clampArena(g, f, 70);
  for (const rc of g.rects) pushOut(f, rc, 40);
}

function stepBoss(g) {
  const b = g.boss;
  if (!b) return;
  const p = g.p, def = b.def, phase2 = b.hp < b.max * TUNE.boss.phase2, lock = g.lock;
  b.flash -= STEP;
  b.lineT -= STEP;
  if (b.enter > 0) { b.enter -= STEP; return; }
  if (b.stun > 0) { b.stun -= STEP; return; }
  if (b.away > 0) {
    b.away -= STEP;
    if (b.away <= 0) reorgLand(g, b, def);
    return;
  }
  if (b.dash > 0) {
    b.dash -= STEP;
    b.x += b.vx * 520 * STEP;
    b.y += b.vy * 520 * STEP;
    for (const f of g.forts) {
      if (f.state === 'up' && pushOut(b, f)) {
        b.dash = 0;
        b.stun = TUNE.desk.bossStun;
        f.hp = 0;
        floatText(g, b.x, b.y - b.r - 16, 'STUNNED', '#3d7bff', true);
        emit(g, 'stun');
        break;
      }
    }
  } else if (b.tele > 0) {
    b.tele -= STEP;
    if (b.tele <= 0) b.dash = b.dashLen / 520;
  } else if (b.hold > 0) {
    b.hold -= STEP;
  } else {
    const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1, sp = def.spd * (phase2 ? 1.2 : 1);
    b.x += dx / d * sp * STEP;
    b.y += dy / d * sp * STEP;
    b.cd -= STEP;
    if (b.cd <= 0) {
      bossMove(g, b, def, phase2);
      b.cd = def.cd * (phase2 ? 0.75 : 1);
    }
  }
  if (lock) {
    const dl = Math.hypot(b.x - lock.x, b.y - lock.y), maxd = lock.R - b.r;
    if (dl > maxd) { b.x = lock.x + (b.x - lock.x) / dl * maxd; b.y = lock.y + (b.y - lock.y) / dl * maxd; b.dash = 0; }
  } else {
    const ox = b.x, oy = b.y;
    clampArena(g, b, b.r);
    if (b.x !== ox || b.y !== oy) b.dash = 0;
    // Furniture ends a charge. A walking boss slides along it, towards its nearer end.
    for (const rc of g.rects) {
      if (!pushOut(b, rc)) continue;
      if (b.dash > 0) b.dash = 0;
      else if (rc.w > rc.h) b.x += (b.x < rc.x ? -1 : 1) * def.spd * STEP;
      else b.y += (b.y < rc.y ? -1 : 1) * def.spd * STEP;
    }
  }
  if (!(b.away > 0) && dist2(b, p) < (b.r + p.r) ** 2) hurt(g, b.dash > 0 ? def.dmg * 1.3 : def.dmg);
}

function bossMove(g, b, def, phase2) {
  const p = g.p, lock = g.lock, tele = def.tele * (phase2 ? 0.9 : 1);
  let move = def.moves[b.moveI++ % def.moves.length];
  if (move === 'allHands') { const all = Object.keys(SIGNATURES).slice(0, def.recall); move = all[b.allI++ % all.length]; }
  if ((move === 'summon' || move === 'ring') && g.enemies.length > (lock ? 12 : 60)) move = 'memo';
  b.line = SIGNATURES[move] || def.lines[b.lineI++ % def.lines.length];
  b.lineT = 2;
  const aim = Math.atan2(p.y - b.y, p.x - b.x);
  if (move === 'memo') {
    const n = def.memoN + (phase2 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const j = i === 0 ? 0 : 90, a = g.rng() * 6.283;
      g.hazards.push({ k: 'memo', x: p.x + Math.cos(a) * j, y: p.y + Math.sin(a) * j, R: 52, t: 0, d: tele, dmg: def.dmg });
    }
  } else if (move === 'charge') {
    const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1;
    b.vx = dx / d; b.vy = dy / d;
    b.dashLen = Math.min(d + 130, lock ? lock.R * 1.6 : TUNE.boss.dashMax);
    b.tele = tele;
    g.hazards.push({ k: 'line', x: b.x, y: b.y, x2: b.x + b.vx * b.dashLen, y2: b.y + b.vy * b.dashLen, w: b.r * 2, t: 0, d: tele });
  } else if (move === 'jargon') {
    const gap = g.rng() * 16 | 0;
    for (let i = 0; i < 16; i++) {
      if ((i - gap + 16) % 16 < 4) continue;
      const a = i / 16 * 6.283;
      g.hazards.push({ k: 'bullet', x: b.x, y: b.y, vx: Math.cos(a) * 135, vy: Math.sin(a) * 135, t: 0, d: 3.4, dmg: def.dmg * 0.8 });
    }
  } else if (move === 'summon') {
    const c = lock || p, R = lock ? lock.R - 30 : 240;
    for (let i = 0; i < def.summon; i++) {
      const a = g.rng() * 6.283;
      addEnemy(g, 'ping', c.x + Math.cos(a) * R, c.y + Math.sin(a) * R);
    }
  } else if (move === 'ring') {
    // Pings close in from every side but one.
    const n = 10, gap = g.rng() * n | 0;
    for (let i = 0; i < n; i++) {
      if ((i - gap + n) % n < 3) continue;
      const a = i / n * 6.283;
      addEnemy(g, 'ping', p.x + Math.cos(a) * 230, p.y + Math.sin(a) * 230);
    }
  } else if (move === 'review') {
    // Two rows of marks sweep across the player, with a safe lane between them.
    const nx = -Math.sin(aim), ny = Math.cos(aim);
    for (const row of [0, 110]) {
      for (let i = -3; i <= 3; i++) {
        g.hazards.push({ k: 'memo', x: p.x + Math.cos(aim) * row + nx * i * 60, y: p.y + Math.sin(aim) * row + ny * i * 60, R: 34, t: 0, d: tele + (i + 3) * 0.08, dmg: def.dmg * 0.8 });
      }
    }
  } else if (move === 'reopen') {
    // Closed tickets come back and rush the player.
    const n = 3 + (phase2 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const a = g.rng() * 6.283;
      g.hazards.push({ k: 'spawn', type: 'ticket', x: p.x + Math.cos(a) * 170, y: p.y + Math.sin(a) * 170, t: 0, d: tele + 0.2 });
    }
  } else if (move === 'circleBack') {
    // Thrown invites fly out, stop, and return along the same line.
    const n = phase2 ? 5 : 3, mid = (n - 1) / 2;
    for (let i = 0; i < n; i++) {
      const a = aim + (i - mid) * 0.42;
      g.hazards.push({ k: 'bullet', back: true, x: b.x, y: b.y, vx: Math.cos(a) * 480, vy: Math.sin(a) * 480, t: 0, d: 2.6, dmg: def.dmg * 0.8 });
    }
  } else if (move === 'policy') {
    // Red floor that stays for a while. It warns before it hurts.
    const a = g.rng() * 6.283;
    if (g.hazards.filter(h => h.k === 'zone').length < 3) g.hazards.push({ k: 'zone', x: p.x, y: p.y, R: 72, t: 0, arm: tele, d: 6, dmg: def.dmg * 0.6 });
    if (g.hazards.filter(h => h.k === 'zone').length < 3) g.hazards.push({ k: 'zone', x: p.x + Math.cos(a) * 160, y: p.y + Math.sin(a) * 160, R: 72, t: 0, arm: tele, d: 6, dmg: def.dmg * 0.6 });
  } else if (move === 'whiteboard') {
    // A grid of marker lines strikes the floor. Late in the fight a second grid follows, shifted half a square.
    const W = TUNE.sig.whiteboard, c = lock || { x: p.x, y: p.y }, R = lock ? lock.R : W.open, ox = g.rng() * W.gap, oy = g.rng() * W.gap, at = tele + W.wait;
    whiteboardGrid(g, c, R, ox, oy, at, 0, def.dmg * W.dmg);
    if (phase2) whiteboardGrid(g, c, R, ox + W.gap / 2, oy + W.gap / 2, at, at, def.dmg * W.dmg);
  } else if (move === 'camera') {
    // A beam turns around the boss, starting off to one side so it comes round to the player.
    const C = TUNE.sig.camera, dir = g.rng() < 0.5 ? 1 : -1, a = aim - dir * C.lead;
    if (!g.hazards.some(h => h.k === 'beam')) {
      for (const off of phase2 ? [0, Math.PI] : [0]) g.hazards.push({ k: 'beam', x: b.x, y: b.y, a: a + off, spin: dir * C.spin, R: C.R, arc: C.arc, t: 0, arm: tele, d: tele + C.len, dmg: def.dmg * C.dmg });
    }
  } else if (move === 'oneOnOne') {
    // The boss stands still and pulls the player in as a circle grows. Walking away beats the pull.
    const O = TUNE.sig.oneOnOne;
    b.hold = tele + O.wait;
    g.hazards.push({ k: 'pull', x: b.x, y: b.y, R: O.R, t: 0, d: b.hold, dmg: def.dmg * O.dmg });
  } else if (move === 'freeze') {
    // Blue floor slows the player and does no damage, which sets up the boss's next move.
    const F = TUNE.sig.freeze, a = g.rng() * 6.283;
    for (let i = 0; i < 2 + (phase2 ? 1 : 0); i++) {
      if (g.hazards.filter(h => h.k === 'freeze').length >= F.max) break;
      const far = i === 0 ? 0 : F.far, ang = a + i * 2.1;
      const spot = { x: p.x + Math.cos(ang) * far, y: p.y + Math.sin(ang) * far };
      clampArena(g, spot, F.R);
      g.hazards.push({ k: 'freeze', x: spot.x, y: spot.y, R: F.R, t: 0, d: F.len });
    }
  } else if (move === 'reorg') {
    // The boss leaves and lands where the player stood. It can still be shot on the way, but can't touch anyone.
    const O = TUNE.sig.reorg;
    burst(g, b.x, b.y, b.col, 6);
    b.x = p.x;
    b.y = p.y;
    if (lock) {
      const dl = Math.hypot(b.x - lock.x, b.y - lock.y), maxd = lock.R - b.r;
      if (dl > maxd) { b.x = lock.x + (b.x - lock.x) / dl * maxd; b.y = lock.y + (b.y - lock.y) / dl * maxd; }
    } else {
      clampArena(g, b, b.r);
      for (const rc of g.rects) pushOut(b, rc);
    }
    b.away = tele + O.wait;
    g.hazards.push({ k: 'memo', x: b.x, y: b.y, R: O.R, t: 0, d: b.away, dmg: def.dmg });
  } else if (move === 'tape') {
    // Tape boxes the player in on three sides and closes. The open side always leads somewhere walkable.
    const T = TUNE.sig.tape, first = g.rng() * 4 | 0;
    let open = first;
    for (let i = 0; i < 4; i++) {
      const s = (first + i) % 4, x = p.x + TAPE_SIDES[s][0] * (T.half + 40), y = p.y + TAPE_SIDES[s][1] * (T.half + 40);
      if (isClear(g, x, y, p.r + 8) && (!lock || Math.hypot(x - lock.x, y - lock.y) < lock.R - p.r)) { open = s; break; }
    }
    g.hazards.push({ k: 'tape', x: p.x, y: p.y, half: T.half, open, w: T.w, t: 0, arm: tele, d: tele + T.len, dmg: def.dmg * T.dmg });
  } else if (move === 'stockDrop') {
    // Strikes land on the player's spot one after another, so standing still is what gets hit.
    const S = TUNE.sig.stockDrop;
    g.hazards.push({ k: 'chase', left: S.n + (phase2 ? S.more : 0), next: 0, t: 0, d: (S.n + S.more + 1) * S.every, dmg: def.dmg * S.dmg });
  } else if (move === 'layoffs') {
    // The whole floor strikes except two safe circles. The boss waits, as this is the only thing to deal with.
    // One circle is always near the player, so it is on screen.
    const L = TUNE.sig.layoffs, c = lock || { x: p.x, y: p.y }, R = lock ? lock.R : L.open, near = R * 0.55, r = phase2 ? L.Rlate : L.R;
    let a = Math.atan2(p.y - c.y, p.x - c.x) + (g.rng() < 0.5 ? -1 : 1) * L.turn, safe = [];
    for (let i = 0; i < 8; i++) {
      safe = [a, a + Math.PI].map(q => ({ x: c.x + Math.cos(q) * near, y: c.y + Math.sin(q) * near }));
      if (safe.every(q => isClear(g, q.x, q.y, p.r))) break;
      a += 0.4;
    }
    b.hold = tele + L.wait;
    g.hazards.push({ k: 'layoff', x: c.x, y: c.y, R, safe, r, t: 0, at: b.hold, d: b.hold + 0.25, dmg: def.dmg * L.dmg });
  }
  emit(g, 'bossMove');
}

const TAPE_SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// How far the tape's sides are from its centre right now. Shared with the drawing.
function tapeHalf(h) {
  const T = TUNE.sig.tape;
  return Math.max(T.min, h.half - Math.max(0, h.t - h.arm) * T.shrink);
}

function tapeTouches(h, o, r) {
  const half = tapeHalf(h), dx = o.x - h.x, dy = o.y - h.y;
  return TAPE_SIDES.some((s, i) => {
    if (i === h.open) return false;
    const across = s[0] ? dx * s[0] : dy * s[1], along = s[0] ? dy : dx;
    return Math.abs(across - half) < h.w + r && Math.abs(along) < half + h.w;
  });
}

function whiteboardGrid(g, c, R, ox, oy, at, delay, dmg) {
  const W = TUNE.sig.whiteboard, strike = (x, y, x2, y2) => g.hazards.push({ k: 'strike', x, y, x2, y2, w: W.w, t: -delay, at, d: at + 0.15, dmg });
  for (let i = -3; i <= 3; i++) {
    const a = ox % W.gap + i * W.gap, e = oy % W.gap + i * W.gap;
    if (Math.abs(a) < R) { const half = Math.sqrt(R * R - a * a); strike(c.x + a, c.y - half, c.x + a, c.y + half); }
    if (Math.abs(e) < R) { const half = Math.sqrt(R * R - e * e); strike(c.x - half, c.y + e, c.x + half, c.y + e); }
  }
}

function distToLine(o, h) {
  const lx = h.x2 - h.x, ly = h.y2 - h.y, q = clamp(((o.x - h.x) * lx + (o.y - h.y) * ly) / (lx * lx + ly * ly || 1), 0, 1);
  return Math.hypot(o.x - h.x - lx * q, o.y - h.y - ly * q);
}

// Landing sends out a ring of paperwork with a gap in it.
function reorgLand(g, b, def) {
  const O = TUNE.sig.reorg, gap = g.rng() * O.n | 0;
  for (let i = 0; i < O.n; i++) {
    if ((i - gap + O.n) % O.n < O.gap) continue;
    const a = i / O.n * 6.283;
    g.hazards.push({ k: 'bullet', x: b.x, y: b.y, vx: Math.cos(a) * O.speed, vy: Math.sin(a) * O.speed, t: 0, d: 3, dmg: def.dmg * O.dmg });
  }
  emit(g, 'bossMove');
}

function stepHazards(g) {
  const p = g.p;
  for (const h of g.hazards) {
    h.t += STEP;
    if (h.k === 'memo' && h.t >= h.d) {
      if (dist2(h, p) < (h.R + p.r * 0.5) ** 2) hurt(g, h.dmg);
      ring(g, h.x, h.y, h.R, '#ff5a4e', 0.25);
    } else if (h.k === 'zone') {
      if (h.t >= h.arm && dist2(h, p) < (h.R + p.r * 0.5) ** 2) hurt(g, h.dmg);
    } else if (h.k === 'spawn') {
      if (h.t >= h.d) {
        addEnemy(g, h.type, h.x, h.y);
        g.enemies[g.enemies.length - 1].dashT = 0.2;
      }
    } else if (h.k === 'bullet') {
      const s = h.back ? 1 - 2 * h.t / h.d : 1;
      h.x += h.vx * s * STEP;
      h.y += h.vy * s * STEP;
      if (dist2(h, p) < (7 + p.r) ** 2) { hurt(g, h.dmg); h.t = 99; }
      for (const f of g.forts) if (f.state === 'up' && pushOut({ x: h.x, y: h.y }, f, 7)) { h.t = 99; f.hp -= 6; break; }
    } else if (h.k === 'strike') {
      if (h.t >= h.at && !h.hit) {
        h.hit = true;
        if (distToLine(p, h) < h.w / 2 + p.r * 0.5) hurt(g, h.dmg);
      }
    } else if (h.k === 'beam') {
      if (!g.boss) { h.t = 99; continue; }
      h.x = g.boss.x;
      h.y = g.boss.y;
      if (h.t < h.arm) continue;
      h.a += h.spin * STEP;
      const off = Math.atan2(p.y - h.y, p.x - h.x) - h.a;
      if (dist2(h, p) < h.R * h.R && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < h.arc) hurt(g, h.dmg);
    } else if (h.k === 'pull') {
      if (h.t >= h.d) {
        if (dist2(h, p) < (h.R + p.r * 0.5) ** 2) hurt(g, h.dmg);
        ring(g, h.x, h.y, h.R, '#ff5a4e', 0.25);
      }
    } else if (h.k === 'tape') {
      if (h.t >= h.arm && tapeTouches(h, p, p.r * 0.5)) hurt(g, h.dmg);
    } else if (h.k === 'chase') {
      const S = TUNE.sig.stockDrop;
      if (h.left <= 0) { h.t = 99; continue; }
      if ((h.next -= STEP) <= 0) {
        h.next = S.every;
        h.left--;
        g.hazards.push({ k: 'memo', stock: true, x: p.x, y: p.y, R: S.R, t: 0, d: S.wait, dmg: h.dmg });
      }
    } else if (h.k === 'layoff') {
      if (h.t >= h.at && !h.hit) {
        h.hit = true;
        if (!h.safe.some(q => dist2(q, p) < h.r * h.r)) hurt(g, h.dmg);
        emit(g, 'bossMove');
      }
    }
  }
  g.hazards = g.hazards.filter(h => h.t < h.d);
}

function bossDown(g, b) {
  const B = TUNE.boss, p = g.p;
  g.bossTime = g.t - g.bossStart;
  g.boss = null;
  g.lock = null;
  g.phase = 'play';
  g.hazards = [];
  g.bossIdx++;
  for (const e of g.enemies) if (e !== b) { e.hp = 0; burst(g, e.x, e.y, e.col, 3); }
  g.forts = g.forts.filter(f => !f.room);
  for (const c of g.crew) c.meeting = false;
  p.hp = Math.min(p.max, p.hp + p.max * B.heal);
  for (let i = 0; i < B.coins; i++) g.drops.push({ x: b.x + rrange(g, -60, 60), y: b.y + rrange(g, -60, 60), t: 'coin', v: 2 + g.stage.world * 2, pull: true });
  g.breather = B.breather;
  sayBanner(g, 'Meeting over', 1.6);
  emit(g, 'bossDown');
  offerCrates(g);
}

/* ---------- stage events ---------- */
// A stage's own event, or by chance a random one at a random time.
function planEvent(g) {
  const s = g.stage, E = TUNE.event;
  if (s.events.length) g.eventPlan = s.events;
  else if (g.rng() < E.chance) g.eventPlan = [{ at: rrange(g, E.at[0], E.at[1]), k: s.eventPool[g.rng() * s.eventPool.length | 0] }];
}

function stepStageEvents(g) {
  const list = g.eventPlan;
  if (g.eventIdx >= list.length || stageK(g) < list[g.eventIdx].at) return;
  const ev = list[g.eventIdx++];
  if (ev.k === 'pizza') {
    const x = clamp(g.p.x + rrange(g, -120, 120), -g.a.w / 2 + 40, g.a.w / 2 - 40), y = clamp(g.p.y + rrange(g, -160, -80), -g.a.h / 2 + 40, g.a.h / 2 - 40);
    const o = { x, y };
    for (const rc of g.rects) pushOut(o, rc, 20);
    g.drops.push({ x: o.x, y: o.y, t: 'pizza', v: TUNE.pizzaHeal });
    sayBanner(g, 'Free pizza!', 2);
    emit(g, 'pizza');
    startEventLook(g, 'pizza');
  } else if (ev.k === 'drill') {
    g.drillT = TUNE.drillLen;
    sayBanner(g, 'Fire drill!', 2);
    emit(g, 'drill');
    startEventLook(g, 'drill');
  } else if (ev.k === 'wifi') {
    g.wifiT = TUNE.wifi.len;
    sayBanner(g, 'Wi-Fi down!', 2);
    emit(g, 'wifi');
    startEventLook(g, 'wifi');
  } else if (ev.k === 'dark') {
    sayBanner(g, 'Power cut!', 2);
    emit(g, 'dark');
    startEventLook(g, 'dark');
  } else if (ev.k === 'printer') {
    startPrinter(g);
  } else if (ev.k === 'audit') {
    addEnemy(g, 'auditor');
    g.enemies[g.enemies.length - 1].life = TUNE.audit.life;
    sayBanner(g, 'Surprise audit!', 2);
    emit(g, 'audit');
    startEventLook(g, 'audit');
  } else if (ev.k === 'prod') {
    const t = addTask(g);
    if (!t) return;
    t.urgent = true;
    t.left = TUNE.prod.time;
    t.name = TUNE.prod.name;
    sayBanner(g, 'Prod is down!', 2);
    emit(g, 'prod');
    startEventLook(g, 'prod');
  }
}

// The running banner, alarm and floor colour. Ends with its time, or sooner once the event is dealt with.
function startEventLook(g, k) { g.ev = { k, left: EVENTS[k].len, alarmT: EVENTS[k].alarm }; }

function stepEventLook(g) {
  g.wifiT -= STEP;
  const v = g.ev;
  if (!v) return;
  v.left -= STEP;
  if (EVENTS[v.k].alarm && (v.alarmT -= STEP) <= 0) { v.alarmT = EVENTS[v.k].alarm; emit(g, 'alarm_' + v.k); }
  const dealt = (v.k === 'printer' && !g.enemies.some(e => e.type === 'printer'))
    || (v.k === 'audit' && !g.enemies.some(e => e.type === 'auditor'))
    || (v.k === 'prod' && !g.tasks.some(t => t.urgent))
    || (v.k === 'pizza' && !g.drops.some(q => q.t === 'pizza'));
  if (v.left <= 0 && EVENTS[v.k].clear) eventCleared(g, TUNE.event.pay, EVENTS[v.k].clear);
  if (v.left <= 0 || dealt) g.ev = null;
}

// The reward for getting through an event: some health back and a shower of coins.
function eventCleared(g, pay, text) {
  const p = g.p, heal = p.max * TUNE.event.heal;
  p.hp = Math.min(p.max, p.hp + heal);
  coinShower(g, p, pay);
  sayBanner(g, text, 1.6);
  floatText(g, p.x, p.y - 34, '+' + Math.round(heal) + ' health', '#12a678', true);
  emit(g, 'eventClear');
}

function startPrinter(g) {
  const P = TUNE.printer, p = g.p;
  for (let i = 0; i < 30; i++) {
    const a = g.rng() * 6.283, d = rrange(g, P.minDist, P.maxDist), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
    if (!isClear(g, x, y, 30)) continue;
    addEnemy(g, 'printer', x, y);
    const e = g.enemies[g.enemies.length - 1];
    e.fixed = true;
    e.life = P.life;
    e.fireT = P.every;
    sayBanner(g, 'Printer jam!', 2);
    emit(g, 'printer');
    startEventLook(g, 'printer');
    return;
  }
}

// Sprays paper in bursts with a gap, after shaking red as a warning.
function stepPrinter(g, e) {
  const P = TUNE.printer;
  e.tele = e.fireT < P.tele ? 1 : 0;
  if ((e.fireT -= STEP) > 0) return;
  e.fireT = P.every;
  const gap = g.rng() * P.n | 0;
  for (let i = 0; i < P.n; i++) {
    if ((i - gap + P.n) % P.n < P.gap) continue;
    const a = i / P.n * 6.283;
    g.hazards.push({ k: 'bullet', paper: true, x: e.x, y: e.y, vx: Math.cos(a) * P.speed, vy: Math.sin(a) * P.speed, t: 0, d: 3, dmg: P.dmg * g.stage.dmg });
  }
  emit(g, 'bossMove');
}

function eventEnemyDown(g, e) {
  const audit = e.type === 'auditor';
  eventCleared(g, audit ? TUNE.audit.pay : TUNE.printer.pay, audit ? 'Audit passed' : 'Jam cleared');
}

function coinShower(g, at, total) {
  const v = 1 + g.stage.world;
  for (let i = 0; i < Math.ceil(total / v); i++) g.drops.push({ x: at.x + rrange(g, -40, 40), y: at.y + rrange(g, -40, 40), t: 'coin', v, pull: true });
}

// The hotfix ran out of time: P0 tickets rush in, with a warning on the floor first.
function prodOutage(g) {
  const P = TUNE.prod, p = g.p;
  for (let i = 0; i < P.swarm; i++) {
    const a = i / P.swarm * 6.283;
    g.hazards.push({ k: 'spawn', type: 'ticket', x: clamp(p.x + Math.cos(a) * P.swarmR, -g.a.w / 2 + 20, g.a.w / 2 - 20), y: clamp(p.y + Math.sin(a) * P.swarmR, -g.a.h / 2 + 20, g.a.h / 2 - 20), t: 0, d: P.tele });
  }
  sayBanner(g, 'Outage!', 2);
  emit(g, 'drill');
}

/* ---------- player and hints ---------- */
function movePlayer(g, input) {
  const p = g.p, frozen = g.hazards.some(h => h.k === 'freeze' && dist2(h, p) < h.R * h.R);
  const sp = g.s.speed * (g.buffs.coffee > 0 ? TUNE.pickup.coffee.mul : 1) * (frozen ? TUNE.sig.freeze.mul : 1);
  const ox = p.x, oy = p.y;
  p.x += input.x * sp * STEP;
  p.y += input.y * sp * STEP;
  const pull = g.hazards.find(h => h.k === 'pull');
  if (pull) {
    const dx = pull.x - p.x, dy = pull.y - p.y, d = Math.hypot(dx, dy) || 1, q = Math.min(d, sp * TUNE.sig.oneOnOne.pull * STEP);
    p.x += dx / d * q;
    p.y += dy / d * q;
  }
  if (input.x || input.y) { const l = Math.hypot(input.x, input.y); p.fx = input.x / l; p.fy = input.y / l; }
  for (const rc of g.rects) pushOut(p, rc);
  for (const f of g.forts) if (f.state === 'up') pushOut(p, f);
  // A small gap keeps the player's outline clear of the 4 px wall line.
  clampArena(g, p, p.r + 4);
  if (g.lock) {
    const dx = p.x - g.lock.x, dy = p.y - g.lock.y, d = Math.hypot(dx, dy), m = g.lock.R - p.r;
    if (d > m) { const pull = Math.min(d - m, TUNE.boss.pull * STEP); p.x -= dx / d * pull; p.y -= dy / d * pull; }
  }
  p.moved += Math.hypot(p.x - ox, p.y - oy);
  p.inv -= STEP;
  if (g.frame % 6 === 0) {
    const last = g.trail[g.trail.length - 1];
    if (!last || Math.hypot(p.x - last[0], p.y - last[1]) >= TUNE.crew.trailGap) g.trail.push([p.x, p.y]);
  }
  if (g.shieldT > 0 && !g.shieldUp && g.powers.shield) {
    g.shieldT -= STEP;
    if (g.shieldT <= 0) { g.shieldUp = true; ring(g, p.x, p.y, 30, '#3d7bff', 0.3); }
  }
}

function stepHints(g) {
  g.sayT -= STEP;
  if (g.phase === 'exit') { g.hint = 'Run to the door'; return; }
  if (clockHeld(g)) { g.hint = 'Beat the boss'; return; }
  const t = g.tut;
  if (!t) { g.hint = ''; return; }
  t.pathT -= STEP; t.taskT -= STEP; t.doorT -= STEP; t.builtT -= STEP; t.bossT -= STEP; t.fireT -= STEP; t.hurtT -= STEP; t.dropT -= STEP; t.openT -= STEP; t.starT -= STEP; t.crewT -= STEP;
  if (!t.moved && g.p.moved > 40) t.moved = true;
  if (!t.fireShown && t.moved && g.enemies.length) { t.fireShown = true; t.fireT = 2.5; }
  if (!t.hurtShown && g.p.hp < t.lastHp) { t.hurtShown = true; t.hurtT = 2.5; }
  t.lastHp = g.p.hp;
  if (!t.dropShown && g.drops.length) { t.dropShown = true; t.dropT = 2.5; }
  if (!t.openShown && g.doorOpen) { t.openShown = true; t.openT = 3; t.starT = 6; }
  // The coworker hint shows for a few seconds, then the arrow alone points the way.
  if (!t.crewShown && g.crew.some(c => c.state === 'idle')) { t.crewShown = true; t.crewT = 4; }
  const fortOpen = stageK(g) >= g.stage.desksAt && g.phase === 'play';
  // One hint at a time, in this order, each with the thing it points at. flip points up, for the door at the top wall.
  const tip = [
    [!t.moved, 'Drag to move'],
    [g.boss && t.bossT > 0, 'Dodge the red'],
    [t.hurtT > 0, 'Pings hurt. Keep moving'],
    [t.fireT > 0, 'You fire automatically'],
    [g.crates.length && !t.picked, 'Walk into a power', g.crates[0]],
    [g.taskDone === 0, 'Stand on the task', g.tasks[0]],
    [t.dropT > 0, 'Grab drops for pay', g.drops[0]],
    [t.crewT > 0 && !t.caught && g.crew.some(c => c.state === 'idle'), 'Catch your coworker', g.crew.find(c => c.state === 'idle')],
    [t.pathT > 0, 'They walk your path'],
    [fortOpen && !t.built, 'Build a desk here'],
    [t.builtT > 0, 'Desks stop the pings'],
    [t.taskT > 0, taskNeed(g) + ' tasks = 1 power'],
    [t.doorT > 0, g.stage.taskGoal + ' tasks open door'],
    [t.openT > 0, 'Leave now, or stay', { x: g.door.x, y: g.door.y + 90, flip: true }],
    [t.starT > 0 && g.taskDone < g.stage.starGoal, g.stage.starGoal + ' tasks earn ★'],
  ].find(x => x[0]);
  g.hint = tip ? tip[1] : '';
  t.at = tip && tip[2] || null;
}

/* ---------- main step ---------- */
function stepGame(g, input) {
  if (g.phase === 'won' || g.phase === 'dead') return;
  g.frame++;
  g.t += STEP;
  stepHints(g);
  movePlayer(g, input);
  stepBuffs(g);
  const hold = g.tut && !g.tut.moved;
  if (!hold && (g.phase === 'play' || g.phase === 'exit')) {
    if (g.phase === 'play') {
      g.clock = g.boss ? Math.min(g.clock + STEP, g.stage.len * CLOCK_HOLD) : g.clock + STEP;
      g.breather -= STEP;
      g.drillT -= STEP;
      spawnCoworkers(g);
      stepStageEvents(g);
      stepDoor(g);
      if (!g.boss) {
        if (g.bossIdx < g.stage.bosses.length && stageK(g) >= g.stage.bosses[g.bossIdx].at) startBoss(g, g.stage.bosses[g.bossIdx].id);
        else if (stageK(g) >= 1) openExit(g);
      }
    }
    stepEventLook(g);
    if (g.phase !== 'boss') stepSpawns(g);
  }
  const workers = [g.p];
  for (const c of g.crew) if (c.state === 'work') workers.push(c);
  stepTasks(g, g.aiBot ? workers.concat(g.aiBot) : workers);
  stepPickups(g);
  stepCrates(g);
  stepCrew(g);
  stepForts(g);
  const fast = g.buffs.energy > 0 ? TUNE.pickup.energy.mul : 1;
  fireFrom(g, g.p, g.s.rate * fast, 1, true);
  for (let i = 1; i < workers.length; i++) fireFrom(g, workers[i], g.s.rate / TUNE.shot.rate * TUNE.crew.rate * fast, g.s.crewMul, false);
  stepBlast(g, workers);
  stepHotfix(g);
  stepDucks(g);
  stepEnemies(g);
  stepBoss(g);
  stepHazards(g);
  stepShots(g);
  stepDrops(g);
  for (const f of g.fx) {
    f.t += STEP;
    if (f.k === 'p') { f.x += f.vx * STEP; f.y += f.vy * STEP; }
    else if (f.k === 'text') f.y -= 26 * STEP;
  }
  g.enemies = g.enemies.filter(e => e.hp > 0);
  g.shots = g.shots.filter(b => b.life > 0);
  g.fx = g.fx.filter(f => f.t < f.d);
  if (g.doorOpen && g.phase !== 'boss' && (g.p.x - g.door.x) ** 2 + (g.p.y - g.door.y) ** 2 < TUNE.exit.doorR ** 2) finishGame(g, true);
}

// Reaching the task goal opens the door early, but never while a boss is still to come.
function stepDoor(g) {
  if (g.doorOpen || g.taskDone < g.stage.taskGoal || g.bossIdx < g.stage.bosses.length) return;
  g.doorOpen = true;
  sayBanner(g, 'Door open. Leave early?', 2.5);
  ring(g, g.door.x, g.door.y, 90, '#12a678');
  emit(g, 'doorOpen');
}

function openExit(g) {
  g.phase = 'exit';
  g.doorOpen = true;
  g.tasks = [];
  sayBanner(g, '5:00 PM', 2);
  emit(g, 'exit');
}

function finishGame(g, win) {
  const hpFrac = g.p.hp / g.p.max;
  g.result = {
    win, tasks: g.taskDone, kills: g.kills, coins: g.coins, time: clockStr(stageK(g)), afternoon: stageK(g) >= 0.375,
    stars: [win, win && g.taskDone >= g.stage.starGoal, win && hpFrac >= 0.5],
    overtime: win && stageK(g) >= 1 && g.taskDone >= g.stage.taskGoal,
  };
  if (win) { g.phase = 'won'; emit(g, 'win'); }
}

// Revives left this stage. The same limit whether the revive came from an ad or Pro.
const canRevive = g => g.revives < TUNE.revive.max;
function reviveGame(g) {
  const p = g.p, R = TUNE.revive;
  p.hp = p.max * R.hp;
  p.inv = R.inv;
  g.revived = true;
  g.revives++;
  g.hazards = [];
  for (const e of g.enemies) if (e.type !== 'boss' && dist2(e, p) < R.clearR * R.clearR) { e.hp = 0; burst(g, e.x, e.y, e.col, 3); }
  ring(g, p.x, p.y, R.clearR, '#ff5a4e', 0.5);
  g.phase = g.prevPhase;
  emit(g, 'revive');
}
