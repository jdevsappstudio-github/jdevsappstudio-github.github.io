// A plain test player, used by test/sim.test.js and ?bot=1. Not meant to play well.

function botInput(g) {
  const p = g.p;
  const crate = closest(g.crates, p) || closest(g.drops.filter(q => q.t === 'power'), p);
  const coworker = closest(g.crew.filter(c => c.state !== 'work'), p);
  const task = closest(g.tasks, p);
  const spot = g.tut && !g.tut.built ? closest(g.forts.filter(f => f.state === 'spot' && stageK(g) >= g.stage.desksAt && g.phase === 'play'), p) : null;
  const near = closest(g.pickups, p), pickup = near && (near.x - p.x) ** 2 + (near.y - p.y) ** 2 < 200 * 200 ? near : null;
  const urgent = g.tasks.find(q => q.urgent);
  // botStay: keeps working until 5:00 instead of leaving as soon as the door opens.
  let t = g.doorOpen && (!g.botStay || g.clock >= g.stage.len) ? g.door : crate || pickup || urgent || (g.lock ? null : coworker) || spot || (g.lock ? g.lock : task) || { x: 0, y: 0 };
  let x = t.x - p.x, y = t.y - p.y, d = Math.hypot(x, y) || 1;
  if (d < 8) { x = 0; y = 0; } else { x /= d; y /= d; }

  // Step away from what is close, weaker when just going for a pickup.
  const fear = g.phase === 'exit' ? 0.6 : 1.3;
  if (!g.botNoDodge) for (const e of g.enemies) {
    const dx = p.x - e.x, dy = p.y - e.y, dd = Math.hypot(dx, dy) || 1, range = e.r + p.r + 55;
    if (dd < range) { const w = (1 - dd / range) * fear * (e.type === 'boss' ? 2.5 : 1); x += dx / dd * w; y += dy / dd * w; }
  }
  if (!g.botNoDodge) for (const h of g.hazards) {
    if (h.k === 'memo' || h.k === 'zone') {
      const dx = p.x - h.x, dy = p.y - h.y, dd = Math.hypot(dx, dy) || 1;
      if (dd < h.R + 18) { x += dx / dd * 2.5; y += dy / dd * 2.5; }
    } else if (h.k === 'bullet') {
      const dx = p.x - h.x, dy = p.y - h.y, dd = Math.hypot(dx, dy) || 1;
      if (dd < 42) { x += dx / dd * 1.6; y += dy / dd * 1.6; }
    } else if (h.k === 'line') {
      const lx = h.x2 - h.x, ly = h.y2 - h.y, ll = Math.hypot(lx, ly) || 1, nx = -ly / ll, ny = lx / ll;
      const off = (p.x - h.x) * nx + (p.y - h.y) * ny;
      if (Math.abs(off) < h.w) { const s = off >= 0 ? 1 : -1; x += nx * s * 2.5; y += ny * s * 2.5; }
    } else if (h.k === 'strike' && !h.hit && h.t >= 0) {
      const lx = h.x2 - h.x, ly = h.y2 - h.y, ll = Math.hypot(lx, ly) || 1, nx = -ly / ll, ny = lx / ll;
      const off = (p.x - h.x) * nx + (p.y - h.y) * ny;
      if (Math.abs(off) < h.w) { const s = off >= 0 ? 1 : -1; x += nx * s * 2.5; y += ny * s * 2.5; }
    } else if (h.k === 'beam' || h.k === 'pull') {
      // Out of reach is the plain way to beat both.
      const dx = p.x - h.x, dy = p.y - h.y, dd = Math.hypot(dx, dy) || 1;
      if (dd < h.R + 30) { x += dx / dd * 2.5; y += dy / dd * 2.5; }
    } else if (h.k === 'tape') {
      const s = TAPE_SIDES[h.open], half = tapeHalf(h);
      if (Math.abs(p.x - h.x) < half + 10 && Math.abs(p.y - h.y) < half + 10) {
        const dx = h.x + s[0] * (half + 40) - p.x, dy = h.y + s[1] * (half + 40) - p.y, dd = Math.hypot(dx, dy) || 1;
        x += dx / dd * 3; y += dy / dd * 3;
      }
    } else if (h.k === 'layoff' && !h.hit) {
      const q = closest(h.safe, p), dx = q.x - p.x, dy = q.y - p.y, dd = Math.hypot(dx, dy) || 1;
      if (dd > h.r * 0.5) { x += dx / dd * 4; y += dy / dd * 4; }
    }
  }
  // Barely moved for a while means stuck on something: walk to the nearest free corner of it.
  const m = g.botMem || (g.botMem = { x: p.x, y: p.y, wp: null, wpT: 0 });
  if (g.frame % 30 === 0) {
    if (d >= 8 && !m.wp && Math.hypot(p.x - m.x, p.y - m.y) < 14) m.wp = cornerAround(g, t);
    m.x = p.x; m.y = p.y;
  }
  if (m.wp) {
    m.wpT += 1 / 60;
    const wx = m.wp.x - p.x, wy = m.wp.y - p.y, wd = Math.hypot(wx, wy) || 1;
    if (wd < 12 || m.wpT > 2.5) { m.wp = null; m.wpT = 0; } else { x = wx / wd; y = wy / wd; }
  }
  const l = Math.hypot(x, y);
  return l > 1 ? { x: x / l, y: y / l } : { x, y };
}

function cornerAround(g, target) {
  const p = g.p, all = g.rects.concat(g.forts.filter(f => f.state === 'up'));
  let rc = null, bd = 1e12;
  for (const r of all) {
    const dx = Math.max(Math.abs(p.x - r.x) - r.w / 2, 0), dy = Math.max(Math.abs(p.y - r.y) - r.h / 2, 0), d = dx * dx + dy * dy;
    if (d < bd) { bd = d; rc = r; }
  }
  if (!rc) return null;
  const m = p.r + 14, corners = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const c = { x: rc.x + sx * (rc.w / 2 + m), y: rc.y + sy * (rc.h / 2 + m) };
    if (Math.abs(c.x) < g.a.w / 2 - p.r && Math.abs(c.y) < g.a.h / 2 - p.r) corners.push(c);
  }
  // Prefer the corner that shortens the whole trip to the target.
  let best = null, bs = 1e12;
  for (const c of corners) {
    let sc = Math.hypot(c.x - p.x, c.y - p.y) + Math.hypot(c.x - target.x, c.y - target.y);
    // A corner with the same obstacle still between it and the target gets us nowhere.
    for (let k = 0.1; k < 1; k += 0.1) {
      const sx = c.x + (target.x - c.x) * k, sy = c.y + (target.y - c.y) * k;
      if (Math.abs(sx - rc.x) < rc.w / 2 && Math.abs(sy - rc.y) < rc.h / 2) { sc += 2000; break; }
    }
    if (sc < bs) { bs = sc; best = c; }
  }
  return best;
}

function closest(list, p) {
  let best = null, bd = 1e12;
  for (const o of list) { const d = (o.x - p.x) ** 2 + (o.y - p.y) ** 2; if (d < bd) { bd = d; best = o; } }
  return best;
}
