// Canvas drawing only. Reads game state, never changes it.

const cv = document.getElementById('c');
let cx = cv.getContext('2d');
let W = 0, H = 0;
const INK = '#1b2433', CORAL = '#ff5a4e', BLUE = '#3d7bff', GOLD = '#e9a800', GREEN = '#12a678', RED = '#e03131', PINK = '#c2185b', VIOLET = '#7048e8';
const DISP = '"Chakra Petch",ui-monospace,monospace';

function resize() {
  const d = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = W * d; cv.height = H * d;
  cx.setTransform(d, 0, 0, d, 0, 0);
}
addEventListener('resize', resize);
resize();

const viewScale = () => Math.max(0.8, Math.min(1.8, Math.min(W / 380, H / 700)));

// The player sits above the middle of the screen, clear of the thumb. The view can run past the bottom and side walls to keep it so. At the top it stops with the door clear of the HUD.
function cameraFor(g) {
  const S = viewScale(), a = g.a, hw = W / 2 / S, hh = H / 2 / S, up = H * 0.05 / S;
  const lx = Math.max(0, a.w / 2 + 100 - hw), ly = Math.max(0, a.h / 2 + 160 - hh);
  return { S, x: clamp(g.p.x, -lx, lx), y: clamp(g.p.y + up, -ly, a.h / 2 + up), hw, hh };
}

/* ---------- small shapes ---------- */
function box(x, y, w, h, fill, stroke, lw) {
  cx.fillStyle = fill;
  cx.fillRect(x - w / 2, y - h / 2, w, h);
  if (stroke) { cx.strokeStyle = stroke; cx.lineWidth = lw || 2; cx.strokeRect(x - w / 2, y - h / 2, w, h); }
}
function circle(x, y, r, fill, stroke, lw) {
  cx.beginPath();
  cx.arc(x, y, r, 0, 6.283);
  if (fill) { cx.fillStyle = fill; cx.fill(); }
  if (stroke) { cx.strokeStyle = stroke; cx.lineWidth = lw || 2; cx.stroke(); }
}
function label(text, x, y, size, col, weight) {
  cx.font = (weight || 700) + ' ' + size + 'px ' + DISP;
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.fillStyle = col;
  cx.fillText(text, x, y);
}
function pillLabel(text, x, y, size, col) {
  cx.font = '700 ' + size + 'px ' + DISP;
  const w = cx.measureText(text).width + 12, h = size + 8;
  box(x, y, w, h, 'rgba(251,252,254,.92)', INK, 1.5);
  label(text, x, y + 0.5, size, col);
}

// Chat ping: a bubble with a hash mark, drawn as lines because many are on screen.
function pingBubble(x, y, r, fill, flash) {
  const w = r * 2.4, h = r * 1.7, ink = flash ? INK : '#fff';
  box(x, y - 1, w, h, flash ? '#fff' : fill, INK, 2);
  cx.fillStyle = flash ? '#fff' : fill;
  cx.strokeStyle = INK;
  cx.lineWidth = 2;
  cx.beginPath();
  cx.moveTo(x - r * 0.5, y + h / 2 - 2); cx.lineTo(x - r * 0.7, y + h / 2 + r * 0.45); cx.lineTo(x, y + h / 2 - 2);
  cx.fill(); cx.stroke();
  const s = r * 0.32;
  cx.strokeStyle = ink;
  cx.lineWidth = 1.5;
  cx.beginPath();
  cx.moveTo(x - s * 0.6, y - s * 1.5); cx.lineTo(x - s * 0.6, y + s * 1.3);
  cx.moveTo(x + s * 0.6, y - s * 1.5); cx.lineTo(x + s * 0.6, y + s * 1.3);
  cx.moveTo(x - s * 1.4, y - s * 0.6); cx.lineTo(x + s * 1.4, y - s * 0.6);
  cx.moveTo(x - s * 1.4, y + s * 0.5); cx.lineTo(x + s * 1.4, y + s * 0.5);
  cx.stroke();
}

function drawDuck(x, y, s) {
  circle(x, y + s * 0.2, s * 0.8, '#ffd43b', INK, 2);
  circle(x + s * 0.38, y - s * 0.5, s * 0.5, '#ffd43b', INK, 2);
  cx.fillStyle = '#f76707';
  cx.beginPath();
  cx.moveTo(x + s * 0.8, y - s * 0.6); cx.lineTo(x + s * 1.3, y - s * 0.42); cx.lineTo(x + s * 0.8, y - s * 0.26);
  cx.closePath(); cx.fill();
  circle(x + s * 0.48, y - s * 0.62, s * 0.09, INK);
}

function person(x, y, r, col, fx, fy) {
  circle(x, y, r, col, INK, 2.5);
  cx.strokeStyle = '#fff';
  cx.lineWidth = 1.5;
  cx.beginPath();
  cx.arc(x, y + r * 0.1, r * 0.55, 0.5, 2.64);
  cx.stroke();
  box(x, y + r * 0.62, r * 0.42, r * 0.36, '#fff');
  circle(x + (fx || 0) * r * 0.42, y + (fy || -1) * r * 0.42, r * 0.26, '#fff');
}

// The extra shapes for a skin. They stay off the top half, so the facing dot stays visible.
function drawWear(k, x, y, r) {
  const line = (col, w, pts) => {
    cx.strokeStyle = col;
    cx.lineWidth = w;
    cx.beginPath();
    pts.forEach((q, i) => (i ? cx.lineTo(x + q[0] * r, y + q[1] * r) : cx.moveTo(x + q[0] * r, y + q[1] * r)));
    cx.stroke();
  };
  if (k === 'hood') {
    cx.strokeStyle = '#4f5a6b';
    cx.lineWidth = r * 0.3;
    cx.beginPath();
    cx.arc(x, y, r * 0.8, 3.5, 5.92);
    cx.stroke();
    line('#fff', 1.5, [[-0.22, 0.3], [-0.22, 0.75]]);
    line('#fff', 1.5, [[0.22, 0.3], [0.22, 0.75]]);
  } else if (k === 'collar') {
    line('#fff', 2.5, [[-0.5, 0.2], [0, 0.62], [0.5, 0.2]]);
  } else if (k === 'suit' || k === 'exec') {
    const tie = k === 'suit' ? CORAL : GOLD;
    cx.fillStyle = '#fff';
    cx.beginPath();
    cx.moveTo(x - r * 0.42, y + r * 0.12); cx.lineTo(x + r * 0.42, y + r * 0.12); cx.lineTo(x, y + r * 0.9);
    cx.closePath(); cx.fill();
    line(tie, r * 0.26, [[0, 0.18], [0, 0.72]]);
    if (k === 'exec') circle(x + r * 0.58, y + r * 0.34, r * 0.13, GOLD);
  } else if (k === 'lanyard') {
    line(BLUE, 2, [[-0.6, -0.15], [0, 0.42], [0.6, -0.15]]);
    box(x, y + r * 0.62, r * 0.6, r * 0.46, '#fff', BLUE, 1.5);
  } else if (k === 'vest') {
    line(GOLD, r * 0.24, [[-0.42, -0.1], [-0.42, 0.8]]);
    line(GOLD, r * 0.24, [[0.42, -0.1], [0.42, 0.8]]);
  } else if (k === 'pjs') {
    // Pajama stripes and a call headset.
    [-0.36, 0, 0.36].forEach(sx => line('#fff', 1.5, [[sx, 0.12], [sx, 0.82 - Math.abs(sx) * 0.4]]));
    line(INK, 2, [[0.8, 0.05], [0.66, 0.42], [0.34, 0.6]]);
    circle(x + r * 0.32, y + r * 0.6, r * 0.12, INK);
    circle(x - r * 0.84, y + r * 0.02, r * 0.16, INK);
    circle(x + r * 0.84, y + r * 0.02, r * 0.16, INK);
  } else if (k === 'medal') {
    line(CORAL, r * 0.2, [[-0.55, -0.1], [0, 0.4], [0.55, -0.1]]);
    circle(x, y + r * 0.56, r * 0.24, GOLD, INK, 1.5);
  } else if (k === 'bolt') {
    const pts = [[0.12, 0.08], [-0.24, 0.5], [-0.02, 0.5], [-0.14, 0.9], [0.28, 0.4], [0.06, 0.4], [0.2, 0.08]];
    cx.fillStyle = GOLD;
    cx.beginPath();
    pts.forEach((q, i) => (i ? cx.lineTo(x + q[0] * r, y + q[1] * r) : cx.moveTo(x + q[0] * r, y + q[1] * r)));
    cx.closePath();
    cx.fill();
    line(PINK, 2, [[-0.5, 0.2], [-0.3, 0.05]]);
    line(PINK, 2, [[0.5, 0.2], [0.42, 0.05]]);
  }
}

// The player, in the chosen skin. A coral ring keeps you easy to find in a crowd.
let heroSkin = 'first';
function hero(x, y, r, fx, fy) {
  const S = SKINS[heroSkin] || SKINS.first;
  person(x, y, r, S.col, fx, fy);
  if (S.wear) { drawWear(S.wear, x, y, r); circle(x, y, r + 2.5, null, CORAL, 2); }
}

function drawSkinIcon(canvas, id) {
  const main = cx, was = heroSkin, k = 2;
  canvas.width = canvas.height = 40 * k;
  cx = canvas.getContext('2d');
  cx.scale(k, k);
  heroSkin = id;
  hero(20, 20, 13, 0, -1);
  heroSkin = was;
  cx = main;
}

function slumped(x, y, t, col) {
  circle(x, y + 2, 11, col || '#aeb9c9', INK, 2);
  cx.strokeStyle = INK;
  cx.lineWidth = 1.5;
  cx.beginPath();
  cx.moveTo(x - 5, y); cx.lineTo(x - 1, y);
  cx.moveTo(x + 1, y); cx.lineTo(x + 5, y);
  cx.stroke();
  const z = (t * 0.7) % 1;
  cx.globalAlpha = 1 - z;
  label('z', x + 12 + z * 6, y - 12 - z * 12, 11, INK);
  cx.globalAlpha = 1;
}

/* ---------- power and item icons, s = half size ---------- */
function drawIcon(id, x, y, s) {
  const c = cx;
  c.lineJoin = 'round';
  if (id === 'double') {
    circle(x, y, s * 0.92, '#fff', INK, 2);
    label('@', x, y + s * 0.02, s * 1.5, CORAL);
  } else if (id === 'hotfix') {
    box(x, y, s * 1.5, s * 1.1, '#ffe8cc', INK, 2);
    c.fillStyle = GOLD; c.strokeStyle = INK; c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x + s * 0.12, y - s * 0.8); c.lineTo(x - s * 0.36, y + s * 0.1); c.lineTo(x - s * 0.02, y + s * 0.1);
    c.lineTo(x - s * 0.12, y + s * 0.8); c.lineTo(x + s * 0.36, y - s * 0.1); c.lineTo(x + s * 0.02, y - s * 0.1);
    c.closePath(); c.fill(); c.stroke();
  } else if (id === 'blast') {
    c.strokeStyle = GOLD; c.lineWidth = 2.5;
    c.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * 0.785; c.moveTo(x + Math.cos(a) * s * 0.62, y + Math.sin(a) * s * 0.62); c.lineTo(x + Math.cos(a) * s * 0.96, y + Math.sin(a) * s * 0.96); }
    c.stroke();
    circle(x, y, s * 0.52, '#ffd43b', INK, 2);
    label('OOO', x, y + 0.5, s * 0.36, INK);
  } else if (id === 'big') {
    box(x - s * 0.3, y - s * 0.3, s * 1, s * 1.1, '#fff', INK, 1.5);
    box(x - s * 0.1, y - s * 0.1, s * 1, s * 1.1, '#fff', INK, 1.5);
    box(x + s * 0.1, y + s * 0.1, s * 1, s * 1.1, '#fff', INK, 1.5);
    c.strokeStyle = PINK; c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(x - s * 0.2, y + s * 0.1); c.lineTo(x + s * 0.42, y + s * 0.1);
    c.moveTo(x + s * 0.2, y - s * 0.12); c.lineTo(x + s * 0.42, y + s * 0.1); c.lineTo(x + s * 0.2, y + s * 0.32);
    c.stroke();
  } else if (id === 'slow') {
    circle(x, y, s * 0.92, RED, INK, 2);
    box(x, y, s * 1.2, s * 0.3, '#fff');
  } else if (id === 'snack') {
    box(x, y, s * 1.2, s * 1.6, '#ff922b', INK, 2);
    box(x, y - s * 0.72, s * 1.2, s * 0.18, '#fff', INK, 1.5);
    circle(x, y + s * 0.12, s * 0.36, '#ffe066', INK, 1.5);
  } else if (id === 'duck') {
    drawDuck(x - s * 0.1, y + s * 0.05, s * 0.75);
  } else if (id === 'run') {
    c.fillStyle = GREEN; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x - s * 0.8, y - s * 0.5); c.lineTo(x - s * 0.25, y - s * 0.5); c.lineTo(x + s * 0.1, y - s * 0.08);
    c.lineTo(x + s * 0.8, y + s * 0.12); c.lineTo(x + s * 0.8, y + s * 0.5); c.lineTo(x - s * 0.8, y + s * 0.5);
    c.closePath(); c.fill(); c.stroke();
    box(x, y + s * 0.5, s * 1.6, s * 0.16, '#fff', INK, 1.5);
  } else if (id === 'shield') {
    c.strokeStyle = INK; c.lineWidth = s * 0.24;
    c.beginPath(); c.arc(x, y + s * 0.1, s * 0.68, Math.PI, 0); c.stroke();
    box(x - s * 0.68, y + s * 0.28, s * 0.46, s * 0.8, BLUE, INK, 2);
    box(x + s * 0.68, y + s * 0.28, s * 0.46, s * 0.8, BLUE, INK, 2);
  } else if (id === 'crewup') {
    box(x, y, s * 1.3, s * 1.65, '#fff', INK, 2);
    box(x, y - s * 0.85, s * 0.4, s * 0.2, '#7048e8', INK, 1.5);
    circle(x, y - s * 0.22, s * 0.28, '#7048e8');
    box(x, y + s * 0.34, s * 0.82, s * 0.36, '#7048e8');
  } else if (id === 'heal' || id === 'donut') {
    circle(x, y, s * 0.82, '#ff8fab', INK, 2);
    circle(x, y, s * 0.28, '#fbfcfe', INK, 2);
  } else if (id === 'coffee' || id === 'rapid') {
    box(x - s * 0.14, y + s * 0.1, s * 1.1, s * 1.1, '#fff', INK, 2);
    box(x - s * 0.14, y - s * 0.3, s * 1.06, s * 0.2, '#6f4e37');
    c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); c.arc(x + s * 0.48, y + s * 0.1, s * 0.3, -1.3, 1.3); c.stroke();
    if (id === 'rapid') {
      c.beginPath();
      c.moveTo(x - s * 0.36, y - s * 0.48); c.quadraticCurveTo(x - s * 0.5, y - s * 0.7, x - s * 0.34, y - s * 0.92);
      c.moveTo(x + s * 0.08, y - s * 0.48); c.quadraticCurveTo(x - s * 0.06, y - s * 0.7, x + s * 0.1, y - s * 0.92);
      c.stroke();
    }
  } else if (id === 'payslip') {
    box(x, y, s * 1.3, s * 1.7, '#fff', INK, 2);
    label('$', x, y - s * 0.2, s, GREEN);
    box(x, y + s * 0.55, s * 0.8, s * 0.14, '#9fb0c7');
  } else if (id === 'energy') {
    box(x, y, s * 0.95, s * 1.8, GOLD, INK, 2);
    box(x, y - s * 0.86, s * 0.6, s * 0.16, '#fff', INK, 1.5);
    label('Z', x, y + s * 0.05, s * 0.95, INK);
  } else if (id === 'stress') {
    circle(x, y, s * 0.82, '#ff922b', INK, 2);
    circle(x - s * 0.26, y - s * 0.12, s * 0.09, INK);
    circle(x + s * 0.26, y - s * 0.12, s * 0.09, INK);
    c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); c.arc(x, y + s * 0.42, s * 0.28, -2.6, -0.54); c.stroke();
  } else if (id === 'pto') {
    box(x, y, s * 1.8, s * 1.15, '#fff', INK, 2);
    box(x, y - s * 0.42, s * 1.8, s * 0.3, '#7048e8');
    label('PTO', x, y + s * 0.14, s * 0.62, INK);
  } else if (id === 'megaphone') {
    c.fillStyle = '#74a5ff'; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x - s * 0.8, y - s * 0.22); c.lineTo(x + s * 0.5, y - s * 0.8); c.lineTo(x + s * 0.5, y + s * 0.8); c.lineTo(x - s * 0.8, y + s * 0.22);
    c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.arc(x + s * 0.55, y, s * 0.42, -0.9, 0.9); c.stroke();
  } else if (id === 'mute') {
    circle(x, y, s * 0.92, '#fff', RED, 3);
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(x - s * 0.5, y - s * 0.2); c.lineTo(x - s * 0.15, y - s * 0.2); c.lineTo(x + s * 0.28, y - s * 0.55); c.lineTo(x + s * 0.28, y + s * 0.55); c.lineTo(x - s * 0.15, y + s * 0.2); c.lineTo(x - s * 0.5, y + s * 0.2);
    c.closePath(); c.fill();
    c.strokeStyle = RED; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x - s * 0.65, y - s * 0.65); c.lineTo(x + s * 0.65, y + s * 0.65); c.stroke();
  } else if (id === 'ai') {
    drawAiBot(x, y, s);
  } else if (id === 'pizza') {
    c.fillStyle = '#ffc94d'; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x - s * 0.8, y - s * 0.6); c.lineTo(x + s * 0.8, y - s * 0.6); c.lineTo(x, y + s * 0.85); c.closePath(); c.fill(); c.stroke();
    circle(x - s * 0.22, y - s * 0.22, s * 0.16, RED);
    circle(x + s * 0.2, y - s * 0.28, s * 0.16, RED);
    circle(x, y + s * 0.2, s * 0.16, RED);
  }
}

/* ---------- arena ---------- */
// Office carpet past the walls, in square tiles that move with the floor.
function drawOutside(cam) {
  const n = 64, l = cam.x - cam.hw - 2, t = cam.y - cam.hh - 2, r = cam.x + cam.hw + 2, b = cam.y + cam.hh + 2;
  cx.fillStyle = '#b4bfd2';
  cx.fillRect(l, t, r - l, b - t);
  cx.fillStyle = '#a9b5ca';
  for (let x = Math.floor(l / n) * n; x < r; x += n) cx.fillRect(x, t, 2, b - t);
  for (let y = Math.floor(t / n) * n; y < b; y += n) cx.fillRect(l, y, r - l, 2);
}

function drawFloor(a) {
  const hw = a.w / 2, hh = a.h / 2;
  cx.fillStyle = a.floor;
  cx.fillRect(-hw, -hh, a.w, a.h);
  const tile = { desk: 80, glass: 80, round: 60, plinth: 120 }[a.style];
  if (tile) {
    // Carpet tiles, cafeteria checks or marble.
    const n = tile;
    cx.fillStyle = a.grid;
    cx.globalAlpha = n === 80 ? 0.32 : 0.6;
    for (let x = 0; x * n < a.w; x++) for (let y = 0; y * n < a.h; y++) if ((x + y) % 2) cx.fillRect(-hw + x * n, -hh + y * n, Math.min(n, a.w - x * n), Math.min(n, a.h - y * n));
    cx.globalAlpha = 1;
  } else if (a.style === 'table' || a.style === 'bench' || a.style === 'sofa') {
    // Wood planks.
    cx.strokeStyle = a.grid;
    cx.lineWidth = 2;
    cx.beginPath();
    for (let y = -hh + 44; y < hh; y += 44) { cx.moveTo(-hw, y); cx.lineTo(hw, y); }
    cx.stroke();
  } else {
    // Raised floor with vent tiles.
    cx.strokeStyle = a.grid;
    cx.lineWidth = 1;
    cx.beginPath();
    for (let x = -hw + 60; x < hw; x += 60) { cx.moveTo(x, -hh); cx.lineTo(x, hh); }
    for (let y = -hh + 60; y < hh; y += 60) { cx.moveTo(-hw, y); cx.lineTo(hw, y); }
    cx.stroke();
    cx.fillStyle = a.grid;
    for (let x = 1; x * 60 < a.w; x += 3) for (let y = 1; y * 60 < a.h; y += 4) for (let i = 0; i < 4; i++) cx.fillRect(-hw + x * 60 + 10, -hh + y * 60 + 10 + i * 11, 40, 4);
  }
}

function plant(x, y) {
  box(x, y + 6, 18, 14, '#b08968', INK, 1.5);
  circle(x - 6, y - 5, 8, '#52b788', INK, 1.5);
  circle(x + 6, y - 5, 8, '#52b788', INK, 1.5);
  circle(x, y - 12, 8, '#40916c', INK, 1.5);
}

function printer(x, y) {
  box(x, y, 44, 34, '#dfe5ee', INK, 2);
  box(x, y - 12, 28, 6, '#fff', INK, 1.5);
  box(x - 6, y + 8, 18, 3, '#34425a');
}
function waterCooler(x, y) {
  box(x, y, 22, 30, '#dfe5ee', INK, 2);
  circle(x, y - 22, 11, '#a5d8ff', INK, 2);
}
function coffeeMachine(x, y) {
  box(x, y, 30, 40, '#34425a', INK, 2);
  box(x, y + 2, 16, 14, '#fff', INK, 1.5);
  box(x, y - 10, 16, 5, RED);
}
function paperBin(x, y) {
  box(x, y, 20, 22, '#9fb0c7', INK, 1.5);
  circle(x - 4, y - 13, 5, '#fff', INK, 1);
  circle(x + 4, y - 15, 5, '#fff', INK, 1);
}
function coolingUnit(x, y) {
  box(x, y, 36, 50, '#dfe5ee', INK, 2);
  circle(x, y, 13, '#9fb0c7', INK, 1.5);
}
function vendingMachine(x, y) {
  box(x, y, 34, 66, RED, INK, 2);
  box(x, y - 8, 22, 30, '#fff', INK, 1.5);
}
function lunchCounter(x, y) {
  box(x, y, 34, 120, '#fffdf6', INK, 2);
  for (const d of [-34, 0, 34]) circle(x, y + d, 8, '#ffd8a8', INK, 1.5);
}
function locker(x, y) {
  box(x, y, 30, 96, '#9fb0c7', INK, 2);
  for (const d of [-24, 24]) { box(x, y + d, 22, 40, '#cbd5e3', INK, 1.5); circle(x + 7, y + d, 2, INK); }
}
function rug(x, y, w, h) {
  box(x, y, w, h, '#b5534a', INK, 2);
  box(x, y, w - 20, h - 20, '#d98f6a');
}
function taskBoard(x, y) {
  box(x, y, 136, 46, '#fff', INK, 2);
  ['TO DO', 'DOING', 'DONE'].forEach((t, i) => {
    const cx0 = x - 45 + i * 45;
    label(t, cx0, y - 16, 7, INK);
    for (let n = 0; n < 3 - i; n++) box(cx0 - 6 + n * 8, y - 4 + n * 9, 11, 9, ['#ffe066', '#a5d8ff', '#ffc9c9'][n]);
  });
}

// The back wall, seen straight on above the top of the floor plan.
function drawBackWall(a) {
  const hw = a.w / 2, top = -a.h / 2 - 58;
  box(0, top + 29, a.w, 58, '#dbe3ef', INK, 2);
  for (let x = -hw + 196; x < hw - 150; x += 74) {
    if (Math.abs(x) < 76) continue;
    box(x, top + 26, 58, 34, '#bfe3ff', INK, 1.5);
    cx.strokeStyle = INK;
    cx.lineWidth = 1;
    cx.beginPath(); cx.moveTo(x, top + 9); cx.lineTo(x, top + 43); cx.stroke();
  }
  taskBoard(-hw + 86, top + 28);
  // Poster.
  box(hw - 76, top + 28, 104, 44, '#34425a', INK, 2);
  label(a.poster || 'WE ARE A FAMILY', hw - 76, top + 28, 9, '#fff');
}

function drawDecor(a) {
  const hw = a.w / 2, hh = a.h / 2;
  drawBackWall(a);
  for (const [x, y] of [[-hw + 26, -hh + 26], [hw - 26, -hh + 26], [-hw + 26, hh - 26], [hw - 26, hh - 26]]) plant(x, y);
  if (a.style === 'desk') {
    printer(-hw + 28, 40);
    waterCooler(hw - 22, 40);
    coffeeMachine(hw - 26, -170);
    paperBin(-hw + 20, -180);
  } else if (a.style === 'rack') {
    // Yellow hazard tape along the side walls and two cooling units.
    cx.fillStyle = '#ffd43b';
    for (let y = -hh + 60; y < hh - 60; y += 30) { cx.fillRect(-hw + 4, y, 8, 16); cx.fillRect(hw - 12, y, 8, 16); }
    for (const y of [-40, 200]) coolingUnit(hw - 30, y);
  } else if (a.style === 'round') {
    // Vending machines and a lunch counter.
    for (const y of [-180, -100]) vendingMachine(-hw + 24, y);
    lunchCounter(hw - 26, 20);
  } else if (a.style === 'table') {
    // Projector screen with a chart that only goes up.
    box(0, hh - 34, 190, 48, '#fff', INK, 2);
    cx.strokeStyle = GREEN;
    cx.lineWidth = 3;
    cx.beginPath(); cx.moveTo(-70, hh - 20); cx.lineTo(-20, hh - 28); cx.lineTo(20, hh - 38); cx.lineTo(70, hh - 52); cx.stroke();
  } else if (a.style === 'glass') {
    // A whiteboard and a coffee machine for the next meeting.
    taskBoard(hw - 80, hh - 40);
    coffeeMachine(-hw + 26, 200);
  } else if (a.style === 'bench') {
    // Lockers, because nobody owns a desk.
    for (const y of [-260, 0, 260]) locker(-hw + 22, y);
    waterCooler(hw - 22, -10);
  } else if (a.style === 'sofa') {
    rug(0, 20, 260, 150);
    waterCooler(-hw + 22, -180);
    coffeeMachine(hw - 26, 230);
  } else if (a.style === 'plinth') {
    // Floor-to-ceiling windows down both sides.
    for (let y = -hh + 70; y < hh - 60; y += 150) { box(-hw + 8, y, 12, 120, '#bfe3ff', INK, 1.5); box(hw - 8, y, 12, 120, '#bfe3ff', INK, 1.5); }
  }
}

// Floor, decor, walls and fixed desks never change, so they are drawn once per arena and size.
let layerCache = null;
// Redraw once the bundled fonts are in, so poster text is not baked in a fallback font.
if (typeof document !== 'undefined' && document.fonts) document.fonts.ready.then(() => { layerCache = null; });
function arenaLayer(a, S) {
  const k = S * Math.min(2, devicePixelRatio || 1), m = 70;
  if (layerCache && layerCache.a === a && layerCache.k === k) return layerCache;
  const c = document.createElement('canvas'), main = cx;
  c.width = (a.w + m * 2) * k;
  c.height = (a.h + m * 2) * k;
  cx = c.getContext('2d');
  cx.scale(k, k);
  cx.translate(a.w / 2 + m, a.h / 2 + m);
  drawFloor(a);
  drawDecor(a);
  drawWalls(a);
  for (const d of a.desks) drawFixed({ x: d[0], y: d[1], w: d[2], h: d[3] }, a.style);
  cx = main;
  layerCache = { a, k, c, m };
  return layerCache;
}
function drawArena(a, S) {
  const L = arenaLayer(a, S);
  cx.drawImage(L.c, -a.w / 2 - L.m, -a.h / 2 - L.m, a.w + L.m * 2, a.h + L.m * 2);
}

function drawFixed(rc, style) {
  const { x, y, w, h } = rc;
  if (style === 'rack') {
    box(x + 3, y + 3, w, h, INK);
    box(x, y, w, h, '#3a4963', INK, 2);
    for (let yy = y - h / 2 + 12; yy < y + h / 2 - 6; yy += 16) {
      box(x, yy, w - 12, 10, '#26324a');
      box(x - w / 2 + 11, yy, 3, 3, (yy * 7 | 0) % 3 ? '#51cf66' : GOLD);
    }
  } else if (style === 'round') {
    circle(x + 3, y + 3, w / 2, INK);
    circle(x, y, w / 2, '#fffdf6', INK, 2);
    box(x - 10, y + 4, 18, 12, '#ffd8a8', INK, 1.5);
    circle(x + 14, y - 12, 6, '#fff', INK, 1.5);
  } else if (style === 'glass') {
    // A glass meeting room with a table inside.
    box(x + 3, y + 3, w, h, INK);
    box(x, y, w, h, '#d8ecfa', INK, 2);
    box(x, y, w * 0.5, h * 0.36, '#fff', INK, 1.5);
    for (const off of [-w / 6, w / 6]) { circle(x + off, y - h * 0.3, 7, '#5d6b80', INK, 1.5); circle(x + off, y + h * 0.3, 7, '#5d6b80', INK, 1.5); }
  } else if (style === 'bench') {
    // A long shared desk with laptops.
    box(x + 3, y + 3, w, h, INK);
    box(x, y, w, h, '#fbf7ef', INK, 2);
    for (let xx = x - w / 2 + 34; xx < x + w / 2 - 20; xx += 64) {
      box(xx, y - 3, 30, 18, '#34425a', INK, 1.5);
      box(xx, y - 5, 22, 2, '#74c0fc');
      circle(xx, y + h / 2 + 8, 7, '#5d6b80', INK, 1.5);
    }
  } else if (style === 'sofa') {
    // A sofa nobody has time to sit on.
    box(x + 3, y + 3, w, h, INK);
    box(x, y, w, h, '#7a4b3a', INK, 2);
    box(x, y - h / 2 + 11, w - 14, 16, '#5e3829', INK, 1.5);
    for (const off of [-w / 4, w / 4]) box(x + off, y + 8, w / 2 - 14, h / 2 - 2, '#9c6650', INK, 1.5);
  } else if (style === 'plinth') {
    // A plinth with an award nobody remembers winning.
    box(x + 3, y + 3, w, h, INK);
    box(x, y, w, h, '#2b2f3a', INK, 2);
    circle(x, y - 6, w * 0.2, GOLD, INK, 2);
    box(x, y + w * 0.24, w * 0.34, 8, GOLD, INK, 1.5);
  } else if (style === 'table') {
    box(x + 3, y + 3, w, h, INK);
    box(x, y, w, h, '#6b5b8c', INK, 2);
    for (let yy = y - h / 2 + 34; yy < y + h / 2; yy += 62) {
      circle(x - w / 2 - 12, yy, 9, '#d3cee3', INK, 1.5);
      circle(x + w / 2 + 12, yy, 9, '#d3cee3', INK, 1.5);
    }
  } else {
    box(x + 3, y + 3, w, h, INK);
    box(x, y, w, h, '#f7f9fc', INK, 2);
    for (const off of [-w / 4, w / 4]) {
      circle(x + off, y + h / 2 + 9, 8, '#5d6b80', INK, 1.5);
      box(x + off, y - 6, 34, 20, '#34425a', INK, 1.5);
      // Code on the monitor.
      box(x + off - 5, y - 11, 16, 2, '#51cf66');
      box(x + off - 1, y - 6, 16, 2, '#74c0fc');
      box(x + off - 6, y - 1, 12, 2, '#ffd43b');
      box(x + off, y + 12, 26, 6, '#cbd5e3');
    }
    box(x + w / 2 - 9, y - h / 2 + 9, 10, 10, '#ffe066');
    circle(x - w / 2 + 9, y + h / 2 - 10, 4, '#fff', INK, 1);
  }
}

function drawDoor(g, open) {
  const { x, y } = g.door, pulse = Math.sin(g.t * 6) * 0.5 + 0.5;
  if (open) { circle(x, y + 10, 46 + pulse * 10, 'rgba(18,166,120,.18)'); }
  box(x, y, 104, 16, open ? GREEN : '#5d6b80', INK, 3);
  box(x, y - 26, 96, 22, open ? GREEN : '#fbfcfe', INK, 2);
  label(open ? 'CLOCK OUT' : 'EXIT · 5 PM', x, y - 25, 12, open ? '#fff' : RED);
}

function drawWalls(a) {
  cx.strokeStyle = INK;
  cx.lineWidth = 4;
  cx.strokeRect(-a.w / 2, -a.h / 2, a.w, a.h);
}

function drawFort(g, f) {
  if (f.state === 'cool') return;
  if (f.state === 'spot') {
    const open = f.room || (g.phase !== 'boss' && stageK(g) >= g.stage.desksAt);
    if (!open) return;
    cx.strokeStyle = BLUE;
    cx.lineWidth = 2;
    cx.setLineDash([6, 5]);
    cx.strokeRect(f.x - f.w / 2, f.y - f.h / 2, f.w, f.h);
    cx.setLineDash([]);
    if (f.prog > 0) { cx.fillStyle = 'rgba(61,123,255,.45)'; cx.fillRect(f.x - f.w / 2, f.y - f.h / 2, f.w * f.prog, f.h); }
    label('DESK', f.x, f.y + 0.5, 11, BLUE);
    return;
  }
  const k = f.hp / f.max;
  box(f.x + 3, f.y + 3, f.w, f.h, INK);
  box(f.x, f.y, f.w, f.h, k > 0.34 ? '#ffe08a' : '#ffc9a8', INK, 2.5);
  cx.fillStyle = 'rgba(27,36,51,.75)';
  for (let x = f.x - f.w / 2 + 6; x < f.x + f.w / 2 - 8; x += 18) cx.fillRect(x, f.y - f.h / 2 + 3, 9, f.h - 6);
  if (k < 0.67) {
    cx.strokeStyle = '#fff';
    cx.lineWidth = 2;
    cx.beginPath();
    cx.moveTo(f.x - 16, f.y - f.h / 2); cx.lineTo(f.x - 6, f.y); cx.lineTo(f.x - 14, f.y + f.h / 2);
    if (k < 0.34) { cx.moveTo(f.x + 22, f.y - f.h / 2); cx.lineTo(f.x + 14, f.y + 2); cx.lineTo(f.x + 24, f.y + f.h / 2); }
    cx.stroke();
  }
}

function drawTask(t, g) {
  const pulse = 1 + Math.sin(g.t * 5) * 0.06;
  if (t.urgent) {
    circle(t.x, t.y, TUNE.task.r, 'rgba(224,49,49,.16)');
    cx.strokeStyle = RED;
    cx.lineWidth = 4;
    cx.beginPath();
    cx.arc(t.x, t.y, TUNE.task.r + 8, -1.571, -1.571 + Math.max(0, t.left / TUNE.prod.time) * 6.283);
    cx.stroke();
  }
  circle(t.x, t.y, TUNE.task.r, 'rgba(233,168,0,.14)');
  cx.strokeStyle = 'rgba(233,168,0,.65)';
  cx.lineWidth = 2;
  cx.setLineDash([5, 5]);
  circle(t.x, t.y, TUNE.task.r, null, 'rgba(233,168,0,.65)', 2);
  cx.setLineDash([]);
  if (t.p > 0) {
    cx.strokeStyle = GOLD;
    cx.lineWidth = 6;
    cx.beginPath();
    cx.arc(t.x, t.y, TUNE.task.r, -1.571, -1.571 + t.p * 6.283);
    cx.stroke();
  }
  // A laptop with code on it.
  box(t.x, t.y - 3, 30 * pulse, 20 * pulse, '#34425a', INK, 2);
  box(t.x - 4, t.y - 8, 14, 2, '#51cf66');
  box(t.x + 1, t.y - 3, 14, 2, GOLD);
  box(t.x - 3, t.y + 2, 12, 2, '#74c0fc');
  box(t.x, t.y + 9, 36 * pulse, 5, '#dfe5ee', INK, 1.5);
  if (g.wifiT > 0) drawNoWifi(t.x, t.y - 4);
  // One more task earns a power: mark it where the player is looking, with a ring pulsing just outside the outline.
  const next = powerNext(g), R = TUNE.task.r, ringR = R + 9 + Math.sin(g.t * 5) * 3;
  if (next) circle(t.x, t.y, ringR, null, VIOLET, 3);
  pillLabel(t.name, t.x, t.y - R - (next ? 22 : 12), 10, INK);
  if (next) {
    box(t.x + 32, t.y - 32, 20, 20, VIOLET, INK, 2);
    box(t.x + 32, t.y - 32, 18, 2.5, '#fff');
    box(t.x + 32, t.y - 32, 2.5, 18, '#fff');
    pillLabel('+ POWER', t.x, t.y + R + 22, 11, INK);
  }
}

function drawCrate(c, g) {
  const y = c.y + Math.sin(g.t * 4 + c.x) * 3;
  circle(c.x, c.y, 34 + Math.sin(g.t * 6) * 3, 'rgba(233,168,0,.2)');
  box(c.x + 4, y + 4, 56, 56, INK);
  box(c.x, y, 56, 56, '#fff', INK, 3);
  drawIcon(c.id, c.x, y, 21);
  pillLabel(POWERS[c.id].name, c.x, y + 40, 12, INK);
  pillLabel(POWERS[c.id].hint, c.x, y + 59, 10, '#5d6b80');
}

function drawNoWifi(x, y) {
  circle(x, y, 15, '#fff', INK, 2);
  cx.strokeStyle = INK;
  cx.lineWidth = 2;
  cx.beginPath(); cx.arc(x, y + 6, 11, -2.3, -0.84); cx.stroke();
  cx.beginPath(); cx.arc(x, y + 6, 5.5, -2.3, -0.84); cx.stroke();
  circle(x, y + 6, 1.8, INK);
  cx.strokeStyle = RED;
  cx.lineWidth = 3;
  cx.beginPath(); cx.moveTo(x - 10, y - 10); cx.lineTo(x + 10, y + 10); cx.stroke();
}

function drawAiBot(x, y, s) {
  box(x, y - s * 0.95, s * 0.1, s * 0.35, INK);
  circle(x, y - s * 1.1, s * 0.13, '#0ca5b0', INK, 1);
  box(x, y, s * 1.5, s * 1.3, '#d5f5f6', INK, 2);
  circle(x - s * 0.34, y - s * 0.12, s * 0.17, '#0ca5b0');
  circle(x + s * 0.34, y - s * 0.12, s * 0.17, '#0ca5b0');
  box(x, y + s * 0.34, s * 0.7, s * 0.1, INK);
}

function drawPickup(q, g) {
  if (q.life < 2.5 && Math.floor(g.t * 8) % 2) return;
  const def = PICKUPS[q.id];
  circle(q.x, q.y, TUNE.pickup.r + Math.sin(g.t * 6) * 2, def.col + '30', def.col, 2);
  box(q.x, q.y, 32, 32, '#fff', INK, 2);
  drawIcon(q.id, q.x, q.y, 12);
  pillLabel(def.hint, q.x, q.y + 36, 10, INK);
}

function drawDrop(q, g) {
  if (q.t === 'coin') {
    circle(q.x, q.y, 6, GOLD, INK, 1.5);
    label('$', q.x, q.y + 0.5, 8, INK);
  } else if (q.t === 'power') {
    if (q.life < 2 && Math.floor(g.t * 8) % 2) return;
    circle(q.x, q.y, 24 + Math.sin(g.t * 6) * 2, 'rgba(233,168,0,.22)', GOLD, 2);
    box(q.x, q.y, 34, 34, '#fff', INK, 2);
    drawIcon(q.id, q.x, q.y, 13);
    pillLabel(POWERS[q.id].hint, q.x, q.y + 36, 10, '#5d6b80');
  } else {
    circle(q.x, q.y, 18 + Math.sin(g.t * 6) * 2, 'rgba(18,166,120,.2)');
    drawIcon(q.t === 'pizza' ? 'pizza' : 'donut', q.x, q.y, 13);
    pillLabel('+' + q.v + ' health', q.x, q.y + 28, 10, GREEN);
  }
}

function drawEnemy(e, g) {
  const flash = e.flash > 0;
  if (e.type === 'ping') {
    pingBubble(e.x, e.y, e.r, e.col, flash);
  } else if (e.type === 'ticket') {
    if (e.tele > 0) circle(e.x, e.y, e.r + 8, 'rgba(224,49,49,.3)');
    box(e.x, e.y, e.r * 2.4, e.r * 1.8, flash ? '#fff' : e.col, INK, 2);
    box(e.x - e.r * 1.2 + 3, e.y, 3, e.r * 1.8 - 2, '#fff');
    label('P0', e.x + 2, e.y + 1, 11, flash ? INK : '#fff');
  } else if (e.type === 'invite') {
    box(e.x, e.y, e.r * 2, e.r * 2, flash ? '#fff' : '#fff', INK, 2);
    box(e.x, e.y - e.r + 3.5, e.r * 2, 7, e.col);
    cx.fillStyle = e.col;
    for (let i = -1; i <= 1; i++) cx.fillRect(e.x + i * 6 - 1.5, e.y + 3, 3, 3);
  } else if (e.type === 'call') {
    box(e.x + 2, e.y + 2, e.r * 2.6, e.r * 1.9, INK);
    box(e.x, e.y, e.r * 2.6, e.r * 1.9, flash ? '#fff' : e.col, INK, 2);
    label('QUICK', e.x, e.y - 7, 10, flash ? INK : '#fff');
    label('CALL?', e.x, e.y + 6, 10, flash ? INK : '#ffc9c9');
    if (e.hp < e.max) {
      const W = e.r * 2.6, k = Math.max(0, e.hp / e.max), y = e.y - e.r * 0.95 - 8;
      box(e.x, y, W, 6, '#fff', INK, 1.5);
      box(e.x - W / 2 + W * k / 2, y, W * k, 6, '#e03131');
    }
  } else if (e.type === 'printer') {
    const shake = e.tele ? Math.sin(g.t * 60) * 2 : 0, x = e.x + shake;
    if (e.tele) circle(e.x, e.y, e.r + 14, 'rgba(224,49,49,.3)');
    box(x + 2, e.y + 2, e.r * 2.2, e.r * 1.6, INK);
    box(x, e.y, e.r * 2.2, e.r * 1.6, flash ? '#fff' : e.col, INK, 2);
    box(x, e.y - e.r * 0.95, e.r * 1.3, e.r * 0.5, '#fff', INK, 1.5);
    box(x, e.y + e.r * 0.2, e.r * 1.5, 4, INK);
    circle(x + e.r * 0.8, e.y - e.r * 0.3, 2.5, RED);
    enemyBar(e, e.r * 2.4, e.y - e.r * 1.5);
  } else if (e.type === 'auditor') {
    person(e.x, e.y, e.r, flash ? '#fff' : e.col, 0, 1);
    box(e.x + e.r * 0.85, e.y + e.r * 0.2, e.r * 0.8, e.r, '#fff', INK, 1.5);
    enemyBar(e, e.r * 2.4, e.y - e.r - 8);
    pillLabel('AUDIT', e.x, e.y + e.r + 12, 9, INK);
  } else if (e.type === 'boss') {
    drawBoss(e, g);
  }
}

function enemyBar(e, W, y) {
  const k = Math.max(0, e.hp / e.max);
  box(e.x, y, W, 6, '#fff', INK, 1.5);
  box(e.x - W / 2 + W * k / 2, y, W * k, 6, '#e03131');
}

// Goes under everything else, so the boss can be picked out of a crowd.
function drawBossRing(b, g) {
  circle(b.x, b.y, b.r * TUNE.boss.look + 14 + (CALM ? 0 : Math.sin(g.t * 5) * 4), null, RED, 4);
}

function drawBoss(b, g) {
  const r = b.r * TUNE.boss.look, top = b.y - r * 1.12;
  cx.globalAlpha = b.away > 0 ? 0.3 : b.enter > 0 ? 0.55 : 1;
  if (b.stun > 0) {
    for (let i = 0; i < 3; i++) {
      const a = g.t * 6 + i * 2.09;
      circle(b.x + Math.cos(a) * (r + 4), b.y - r - 4 + Math.sin(a) * 5, 3, GOLD, INK, 1);
    }
  }
  const col = b.flash > 0 ? '#fff' : '#1b2433';
  box(b.x, b.y + r * 0.35, r * 1.7, r * 1.3, col, INK, 2);
  circle(b.x, b.y - r * 0.5, r * 0.62, '#f2c9a1', INK, 2);
  cx.fillStyle = '#fff';
  cx.beginPath();
  cx.moveTo(b.x - r * 0.3, b.y - r * 0.28); cx.lineTo(b.x + r * 0.3, b.y - r * 0.28); cx.lineTo(b.x, b.y + r * 0.2);
  cx.closePath(); cx.fill();
  cx.fillStyle = CORAL;
  cx.beginPath();
  cx.moveTo(b.x - r * 0.1, b.y - r * 0.26); cx.lineTo(b.x + r * 0.1, b.y - r * 0.26); cx.lineTo(b.x + r * 0.12, b.y + r * 0.55); cx.lineTo(b.x, b.y + r * 0.72); cx.lineTo(b.x - r * 0.12, b.y + r * 0.55);
  cx.closePath(); cx.fill();
  cx.globalAlpha = 1;
  if (b.away > 0) return;
  enemyBar(b, 76, top - 7);
  pillLabel(b.def.name, b.x, top - 22, 11, RED);
  if (b.lineT > 0 && b.line) pillLabel(b.line, b.x, top - 44, 12, INK);
}

function drawHazard(h) {
  const k = Math.min(1, h.t / h.d);
  if (h.k === 'memo') {
    circle(h.x, h.y, h.R, 'rgba(224,49,49,.14)', RED, 2);
    circle(h.x, h.y, h.R * k, 'rgba(224,49,49,.35)');
  } else if (h.k === 'line') {
    cx.strokeStyle = 'rgba(224,49,49,' + (0.2 + 0.35 * k) + ')';
    cx.lineWidth = h.w;
    cx.lineCap = 'round';
    cx.beginPath(); cx.moveTo(h.x, h.y); cx.lineTo(h.x2, h.y2); cx.stroke();
    cx.lineCap = 'butt';
  } else if (h.k === 'zone') {
    const on = h.t >= h.arm;
    circle(h.x, h.y, h.R, on ? 'rgba(224,49,49,.3)' : 'rgba(224,49,49,.1)', RED, on ? 3 : 1.5);
    if (on) label('POLICY', h.x, h.y, 11, RED);
  } else if (h.k === 'spawn') {
    circle(h.x, h.y, 22 * k, 'rgba(224,49,49,.3)', RED, 2);
    label('P0', h.x, h.y + 1, 11, RED);
  } else if (h.k === 'bullet' && h.paper) {
    box(h.x, h.y, 13, 16, '#fff', RED, 2);
    box(h.x, h.y - 2, 7, 2, '#9fb0c7');
    box(h.x, h.y + 3, 7, 2, '#9fb0c7');
  } else if (h.k === 'bullet' && h.back) {
    box(h.x, h.y, 16, 16, '#fff', INK, 2);
    box(h.x, h.y - 5, 16, 6, PINK);
  } else if (h.k === 'bullet') {
    circle(h.x, h.y, 7, RED, INK, 1.5);
  } else if (h.k === 'strike' && h.t >= 0) {
    const q = Math.min(1, h.t / h.at);
    cx.lineCap = 'butt';
    cx.strokeStyle = h.hit ? RED : 'rgba(224,49,49,.14)';
    cx.lineWidth = h.w;
    cx.beginPath(); cx.moveTo(h.x, h.y); cx.lineTo(h.x2, h.y2); cx.stroke();
    if (!h.hit) {
      cx.strokeStyle = 'rgba(224,49,49,.45)';
      cx.lineWidth = Math.max(2, h.w * q);
      cx.beginPath(); cx.moveTo(h.x, h.y); cx.lineTo(h.x2, h.y2); cx.stroke();
    }
  } else if (h.k === 'beam') {
    const on = h.t >= h.arm;
    cx.fillStyle = on ? 'rgba(224,49,49,.32)' : 'rgba(224,49,49,.1)';
    cx.strokeStyle = RED;
    cx.lineWidth = on ? 2 : 1;
    cx.beginPath(); cx.moveTo(h.x, h.y); cx.arc(h.x, h.y, h.R, h.a - h.arc, h.a + h.arc); cx.closePath(); cx.fill(); cx.stroke();
  } else if (h.k === 'pull') {
    circle(h.x, h.y, h.R, 'rgba(224,49,49,.1)', RED, 2);
    circle(h.x, h.y, h.R * k, 'rgba(224,49,49,.3)');
    // Rings shrinking towards the boss show which way the pull goes.
    cx.strokeStyle = 'rgba(224,49,49,.45)';
    cx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const q = 1 - ((h.t * 1.4 + i / 3) % 1);
      cx.beginPath(); cx.arc(h.x, h.y, h.R + 20 + q * 150, 0, 6.283); cx.stroke();
    }
  } else if (h.k === 'freeze') {
    const grow = Math.min(1, h.t / 0.25);
    circle(h.x, h.y, h.R * grow, 'rgba(90,170,255,.28)', '#3d7bff', 2);
    if (grow === 1) label('FROZEN', h.x, h.y, 11, '#2b63d9');
  } else if (h.k === 'tape') {
    const half = tapeHalf(h), on = h.t >= h.arm;
    cx.lineCap = 'butt';
    TAPE_SIDES.forEach((s, i) => {
      if (i === h.open) return;
      const mx = h.x + s[0] * half, my = h.y + s[1] * half, ax = s[1] * (half + h.w), ay = s[0] * (half + h.w);
      cx.strokeStyle = on ? RED : 'rgba(224,49,49,.35)';
      cx.lineWidth = h.w * 2;
      cx.beginPath(); cx.moveTo(mx - ax, my - ay); cx.lineTo(mx + ax, my + ay); cx.stroke();
      // Stripes, like real tape.
      cx.strokeStyle = on ? GOLD : 'rgba(255,255,255,.5)';
      cx.setLineDash([14, 14]);
      cx.beginPath(); cx.moveTo(mx - ax, my - ay); cx.lineTo(mx + ax, my + ay); cx.stroke();
      cx.setLineDash([]);
    });
  } else if (h.k === 'layoff') {
    const hit = h.hit, q = Math.min(1, h.t / h.at);
    cx.fillStyle = hit ? 'rgba(224,49,49,.75)' : 'rgba(224,49,49,' + (0.12 + 0.3 * q) + ')';
    cx.beginPath();
    cx.arc(h.x, h.y, h.R, 0, 6.283);
    for (const s of h.safe) { cx.moveTo(s.x + h.r, s.y); cx.arc(s.x, s.y, h.r, 0, 6.283); }
    cx.fill('evenodd');
    for (const s of h.safe) {
      circle(s.x, s.y, h.r, 'rgba(18,166,120,.25)', '#12a678', 3);
      label('SAFE', s.x, s.y, 12, '#0b7a58');
    }
  }
  if (h.k === 'memo' && h.stock) {
    // A falling share price.
    cx.strokeStyle = RED;
    cx.lineWidth = 4;
    cx.lineJoin = 'round';
    cx.beginPath();
    cx.moveTo(h.x - 18, h.y - 14); cx.lineTo(h.x - 4, h.y - 2); cx.lineTo(h.x + 2, h.y - 8); cx.lineTo(h.x + 18, h.y + 12);
    cx.stroke();
    cx.lineJoin = 'miter';
  }
}

function drawShot(b, size, g) {
  cx.save();
  cx.translate(b.x, b.y);
  cx.rotate(b.ang);
  const s = 7 * size;
  cx.fillStyle = b.me ? '#fff' : '#d6e4ff';
  cx.strokeStyle = b.me ? CORAL : BLUE;
  cx.lineWidth = 1.5;
  cx.beginPath();
  cx.moveTo(s, 0); cx.lineTo(-s * 0.8, -s * 0.65); cx.lineTo(-s * 0.3, 0); cx.lineTo(-s * 0.8, s * 0.65);
  cx.closePath(); cx.fill(); cx.stroke();
  cx.restore();
}

function drawCrew(c, g) {
  if (c.state === 'work') {
    if (!c.meeting) {
      cx.strokeStyle = 'rgba(61,123,255,.45)';
      cx.lineWidth = 2;
      cx.setLineDash([5, 6]);
      cx.beginPath();
      cx.moveTo(c.x, c.y);
      for (let i = c.i; i < g.trail.length; i++) cx.lineTo(g.trail[i][0], g.trail[i][1]);
      cx.lineTo(g.p.x, g.p.y);
      cx.stroke();
      cx.setLineDash([]);
    }
    person(c.x, c.y, 11, BLUE, 0, -1);
  } else {
    const col = c.state === 'out' ? '#d5b6c6' : '#aeb9c9';
    circle(c.x, c.y, 22 + Math.sin(g.t * 5) * 3, null, BLUE, 2);
    slumped(c.x, c.y, g.t, col);
    label('zzz', c.x + 16, c.y - 28 + Math.sin(g.t * 3) * 2, 13, BLUE);
  }
}

function drawFxItem(f) {
  const k = f.t / f.d;
  cx.globalAlpha = Math.max(0, 1 - k * k);
  if (f.k === 'ring') {
    cx.strokeStyle = f.col;
    cx.lineWidth = 3;
    cx.beginPath();
    cx.arc(f.x, f.y, 6 + f.R * k, 0, 6.283);
    cx.stroke();
  } else if (f.k === 'bolt') {
    cx.strokeStyle = f.col;
    cx.lineWidth = 3;
    const mx = (f.x + f.x2) / 2 + (f.y2 - f.y) * 0.12, my = (f.y + f.y2) / 2 - (f.x2 - f.x) * 0.12;
    cx.beginPath(); cx.moveTo(f.x, f.y); cx.lineTo(mx, my); cx.lineTo(f.x2, f.y2); cx.stroke();
  } else if (f.k === 'text') {
    label(f.text, f.x, f.y, f.big ? 18 : 12, f.col);
  } else {
    cx.fillStyle = f.col;
    cx.fillRect(f.x - 2, f.y - 2, 4, 4);
  }
  cx.globalAlpha = 1;
}

/* ---------- edge arrows ---------- */
function arrowTargets(g) {
  const out = [], idle = g.phase === 'play' ? closest(g.crew.filter(c => c.state !== 'work'), g.p) : null;
  const urgent = g.tasks.find(t => t.urgent);
  if (urgent) out.push({ o: urgent, col: RED, r: 30 });
  if (g.boss) out.push({ o: g.boss, col: RED, r: 34 });
  if (g.doorOpen) out.push({ o: g.door, col: GREEN, r: 30 });
  for (const c of g.crates) { out.push({ o: c, col: GOLD, r: 30 }); break; }
  if (g.phase === 'play') {
    if (g.tut && !g.tut.built && stageK(g) >= g.stage.desksAt) {
      const s = closest(g.forts.filter(f => f.state === 'spot'), g.p);
      if (s) out.push({ o: s, col: BLUE, r: 14 });
    }
    const t = closest(g.tasks, g.p);
    if (t) out.push({ o: t, col: GOLD, r: 30 });
  }
  // A coworker who is not working always keeps an arrow.
  return idle ? out.slice(0, 2).concat({ o: idle, col: BLUE, r: 14 }) : out.slice(0, 2);
}

// The first stage's bouncing arrow, above the thing a hint is about.
function drawTutPointer(q, t) {
  const bob = Math.abs(Math.sin(t * 4)) * 10;
  cx.save();
  cx.translate(q.x, q.flip ? q.y + bob : q.y - (q.r || 20) - 52 - bob);
  if (q.flip) cx.rotate(3.1416);
  cx.fillStyle = '#ff5a4e';
  cx.strokeStyle = INK;
  cx.lineWidth = 2.5;
  cx.beginPath();
  cx.moveTo(0, 14); cx.lineTo(-13, -4); cx.lineTo(-5, -4); cx.lineTo(-5, -18); cx.lineTo(5, -18); cx.lineTo(5, -4); cx.lineTo(13, -4);
  cx.closePath(); cx.fill(); cx.stroke();
  cx.restore();
}

function drawArrows(g, cam) {
  const S = cam.S, top = g.ev && g.boss ? 200 : g.ev || g.boss ? 156 : 122, bot = H - 26, side = 26;
  for (const t of arrowTargets(g)) {
    const sx = W / 2 + (t.o.x - cam.x) * S, sy = H / 2 + (t.o.y - cam.y) * S, pad = t.r * S;
    // A boss behind the HUD counts as out of sight.
    if (sx > -pad && sx < W + pad && sy > (t.o === g.boss ? top : top - pad) && sy < H + pad) continue;
    const dx = sx - W / 2, dy = sy - H / 2, a = Math.atan2(dy, dx);
    const k = Math.min(dx ? ((dx > 0 ? W - side : side) - W / 2) / dx : 1e9, dy ? ((dy > 0 ? bot : top) - H / 2) / dy : 1e9);
    const x = W / 2 + dx * k, y = H / 2 + dy * k;
    cx.save();
    cx.translate(x, y);
    cx.rotate(a);
    cx.fillStyle = t.col;
    cx.strokeStyle = INK;
    cx.lineWidth = 2;
    cx.beginPath();
    cx.moveTo(14, 0); cx.lineTo(-8, -11); cx.lineTo(-3, 0); cx.lineTo(-8, 11);
    cx.closePath(); cx.fill(); cx.stroke();
    cx.restore();
  }
}

// The floor changes colour for as long as an event lasts: a tint, and darker or brighter edges that can pulse.
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
function drawEventLook(g) {
  const v = g.ev, L = EVENTS[v.k], e = L.edge, fade = Math.min(1, (L.len - v.left) * 3, v.left * 3);
  const k = fade * (L.pulse && !CALM ? 0.65 + 0.35 * Math.sin(g.t * 6.283 * L.pulse) : 0.85);
  const grad = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.68);
  grad.addColorStop(0, 'rgba(' + e[0] + ',' + e[1] + ',' + e[2] + ',0)');
  grad.addColorStop(1, 'rgba(' + e[0] + ',' + e[1] + ',' + e[2] + ',' + e[3] + ')');
  cx.globalAlpha = k;
  cx.fillStyle = L.tint;
  cx.fillRect(0, 0, W, H);
  cx.fillStyle = grad;
  cx.fillRect(0, 0, W, H);
  cx.globalAlpha = 1;
}

// Only a circle around the player stays lit. Goals are drawn again on top, so you always know where to go.
function drawPowerCut(g, cam) {
  const p = g.p, R = TUNE.dark.r, grad = cx.createRadialGradient(p.x, p.y, R * 0.6, p.x, p.y, R);
  grad.addColorStop(0, 'rgba(8,12,24,0)');
  grad.addColorStop(1, 'rgba(8,12,24,.97)');
  cx.globalAlpha = Math.min(1, (TUNE.dark.len - g.ev.left) * 3, g.ev.left * 3);
  cx.fillStyle = grad;
  cx.fillRect(cam.x - cam.hw - 2, cam.y - cam.hh - 2, cam.hw * 2 + 4, cam.hh * 2 + 4);
  cx.globalAlpha = 1;
  drawDoor(g, g.doorOpen);
  for (const t of g.tasks) drawTask(t, g);
  for (const q of g.pickups) drawPickup(q, g);
  for (const c of g.crates) drawCrate(c, g);
}

/* ---------- full frame ---------- */
function drawGame(g, joy) {
  const cam = cameraFor(g), S = cam.S, a = g.a, p = g.p;
  cx.save();
  cx.translate(W / 2, H / 2);
  cx.scale(S, S);
  cx.translate(-cam.x, -cam.y);
  drawOutside(cam);
  drawArena(a, S);
  drawDoor(g, g.doorOpen);
  for (const f of g.forts) drawFort(g, f);
  if (g.phase !== 'boss') for (const t of g.tasks) drawTask(t, g);
  for (const q of g.drops) drawDrop(q, g);
  for (const q of g.pickups) drawPickup(q, g);
  for (const h of g.hazards) if (h.k !== 'bullet') drawHazard(h);
  if (g.boss && !(g.boss.away > 0)) drawBossRing(g.boss, g);
  for (const c of g.crew) drawCrew(c, g);
  for (const c of g.crates) drawCrate(c, g);
  for (const e of g.enemies) drawEnemy(e, g);
  for (const b of g.shots) drawShot(b, g.s.size, g);
  for (const h of g.hazards) if (h.k === 'bullet') drawHazard(h);
  // A hit blinks the player, but never fully out of sight.
  cx.globalAlpha = p.inv > 0 && (g.frame / 4 | 0) % 2 ? 0.45 : 1;
  hero(p.x, p.y, p.r, p.fx, p.fy);
  if (g.shieldUp) circle(p.x, p.y, p.r + 6, null, BLUE, 2.5);
  if (g.stress) circle(p.x, p.y, p.r + 10, null, PICKUPS.stress.col, 2.5);
  cx.globalAlpha = 1;
  // Each timed pickup shows as a ring that runs out around the player.
  [['coffee', TUNE.pickup.coffee.len], ['energy', TUNE.pickup.energy.len], ['pto', TUNE.pickup.pto]].forEach(([id, len], i) => {
    if (g.buffs[id] <= 0) return;
    cx.strokeStyle = PICKUPS[id].col;
    cx.lineWidth = 3;
    cx.beginPath();
    cx.arc(p.x, p.y, p.r + 14 + i * 5, -1.571, -1.571 + g.buffs[id] / len * 6.283);
    cx.stroke();
  });
  if (g.bubbleT > 0 && (g.bubbleT > 1 || Math.floor(g.t * 8) % 2)) circle(p.x, p.y, p.r + 12, 'rgba(61,123,255,.25)', BLUE, 3);
  if (g.aiBot) drawAiBot(g.aiBot.x, g.aiBot.y, 11);
  if (g.s.slow) circle(p.x, p.y, TUNE.slow.r + TUNE.slow.rPer * g.s.slow, 'rgba(224,49,49,.05)', 'rgba(224,49,49,.25)', 1.5);
  for (let i = 0; i < g.s.duck; i++) { const q = duckSpot(g, i); drawDuck(q.x, q.y, 9); }
  if (g.lock) {
    const L = g.lock;
    cx.fillStyle = 'rgba(27,36,51,.28)';
    cx.beginPath();
    cx.rect(cam.x - cam.hw - 2, cam.y - cam.hh - 2, cam.hw * 2 + 4, cam.hh * 2 + 4);
    cx.arc(L.x, L.y, L.R, 0, 6.283, true);
    cx.fill();
    cx.strokeStyle = RED;
    cx.lineWidth = 3;
    cx.setLineDash([12, 8]);
    cx.beginPath(); cx.arc(L.x, L.y, L.R, 0, 6.283); cx.stroke();
    cx.setLineDash([]);
  }
  for (const f of g.fx) drawFxItem(f);
  if (g.tut && g.tut.at) drawTutPointer(g.tut.at, g.t);
  if (g.ev && g.ev.k === 'dark') drawPowerCut(g, cam);
  cx.restore();
  if (g.ev) drawEventLook(g);
  drawArrows(g, cam);
  if (joy) {
    circle(joy.ox, joy.oy, 50, null, 'rgba(27,36,51,.3)', 2);
    const dx = joy.x - joy.ox, dy = joy.y - joy.oy, d = Math.hypot(dx, dy), m = Math.min(d, 50) / (d || 1);
    circle(joy.ox + dx * m, joy.oy + dy * m, 18, 'rgba(27,36,51,.28)');
  }
}

function drawIdle(t) {
  const a = ARENAS.cubicles, S = viewScale(), cam = { S, x: Math.sin(t * 0.12) * 110, y: Math.cos(t * 0.1) * 170, hw: W / 2 / S, hh: H / 2 / S };
  cx.save();
  cx.translate(W / 2, H / 2);
  cx.scale(S, S);
  cx.translate(-cam.x, -cam.y);
  drawOutside(cam);
  drawArena(a, S);
  for (let i = 0; i < 16; i++) {
    const k = ((t * 0.05 + i * 0.13) % 1), ang = i * 2.399;
    pingBubble(Math.cos(ang) * (420 - k * 380), Math.sin(ang) * (500 - k * 460), 9, ENEMIES.ping.col, false);
  }
  cx.restore();
}

/* ---------- career map: one tall picture per world, scrolled behind the stage buttons ---------- */
const MAP_PROPS = {
  desk: [(x, y) => drawFixed({ x, y, w: 120, h: 60 }, 'desk'), plant, printer, (x, y) => drawFixed({ x, y, w: 120, h: 60 }, 'desk'), waterCooler, coffeeMachine, taskBoard, paperBin],
  rack: [(x, y) => drawFixed({ x, y, w: 44, h: 96 }, 'rack'), coolingUnit, (x, y) => drawFixed({ x, y, w: 44, h: 96 }, 'rack'), plant, coolingUnit],
  round: [(x, y) => drawFixed({ x, y, w: 84, h: 84 }, 'round'), vendingMachine, plant, (x, y) => drawFixed({ x, y, w: 84, h: 84 }, 'round'), lunchCounter, coffeeMachine],
  glass: [(x, y) => drawFixed({ x, y, w: 104, h: 76 }, 'glass'), plant, taskBoard, (x, y) => drawFixed({ x, y, w: 104, h: 76 }, 'glass'), coffeeMachine],
  bench: [(x, y) => drawFixed({ x, y, w: 124, h: 40 }, 'bench'), locker, plant, (x, y) => drawFixed({ x, y, w: 124, h: 40 }, 'bench'), waterCooler],
  sofa: [(x, y) => drawFixed({ x, y, w: 110, h: 56 }, 'sofa'), plant, coffeeMachine, (x, y) => drawFixed({ x, y, w: 110, h: 56 }, 'sofa'), waterCooler],
  plinth: [(x, y) => drawFixed({ x, y, w: 70, h: 70 }, 'plinth'), plant, (x, y) => drawFixed({ x, y, w: 70, h: 70 }, 'plinth'), waterCooler],
};

function roadPath(pts) {
  cx.beginPath();
  cx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], my = (a.y + b.y) / 2;
    cx.bezierCurveTo(a.x, my, b.x, my, b.x, b.y);
  }
}

// A wall across the map, with a door the road runs through.
function mapWall(w, y, doorCol, text) {
  box(w / 2, y, w, 68, '#dbe3ef', INK, 2);
  box(w / 2, y + 6, 74, 56, doorCol, INK, 2.5);
  circle(w / 2 + 25, y + 8, 3, '#fff');
  box(w / 2, y - 21, 110, 18, INK);
  label(text, w / 2, y - 20.5, 10, '#fff');
  for (const x of [w / 2 - 130, w / 2 + 130]) { box(x, y, 74, 34, '#bfe3ff', INK, 1.5); box(x, y, 2, 34, INK); }
}

// pts holds every stage, from the first at the bottom to the last boss at the top. road adds the doors. done is how many stages are walked.
function drawCareerMap(canvas, w, h, pts, road, done) {
  // 70 stages make a very tall picture, so keep it under the height phones can reliably draw.
  const k = Math.min(1.5, devicePixelRatio || 1, 12000 / h), main = cx;
  canvas.width = w * k;
  canvas.height = h * k;
  cx = canvas.getContext('2d');
  cx.scale(k, k);
  const doorY = last => last === pts.length - 1 ? 34 : pts[last].y - 97;

  // Each world has its own floor and scenery, up to its door.
  WORLDS.forEach((world, wi) => {
    const first = world.first, last = first + world.stages.length - 1, arena = ARENAS[world.arena];
    const bottom = wi ? doorY(first - 1) : h, top = doorY(last);
    cx.save();
    cx.translate(w / 2, (top + bottom) / 2);
    drawFloor({ w, h: bottom - top, floor: arena.floor, grid: arena.grid, style: arena.style });
    cx.restore();
    // Scenery along the side of the road opposite each stage.
    const props = MAP_PROPS[arena.style];
    for (let i = first; i < last; i++) {
      const p = pts[i];
      props[(i - first) % props.length](p.x > w / 2 ? 72 : w - 72, p.y - 8);
      if ((i - first) % 3 === 1) plant(p.x > w / 2 ? 24 : w - 24, p.y + 62);
    }
    // The Boardroom waits at the end of the world.
    box(w / 2, pts[last].y + 4, w, 150, 'rgba(112,72,232,.14)');
  });

  // The hallway: ink edge, pale floor, then a dashed line, gold where you have walked.
  cx.lineCap = 'round';
  roadPath(road);
  cx.strokeStyle = INK; cx.lineWidth = 50; cx.stroke();
  roadPath(road);
  cx.strokeStyle = '#fbfcfe'; cx.lineWidth = 45; cx.stroke();
  roadPath(road);
  cx.strokeStyle = '#cbd5e3'; cx.lineWidth = 4; cx.setLineDash([12, 14]); cx.stroke();
  if (done > 0) {
    roadPath(road.slice(0, road.indexOf(pts[done]) + 1));
    cx.strokeStyle = GOLD; cx.lineWidth = 7; cx.setLineDash([14, 12]); cx.stroke();
  }
  cx.setLineDash([]);
  cx.lineCap = 'butt';

  WORLDS.forEach((world, wi) => {
    const last = world.first + world.stages.length - 1, next = WORLDS[wi + 1];
    if (next) mapWall(w, doorY(last), '#6b5b8c', next.title.toUpperCase());
    else mapWall(w, doorY(last), GREEN, 'CLOCK OUT');
  });
  cx = main;
}

/* ---------- story panels. Scenes are centred; t is seconds into the panel ---------- */
function wallClock(x, y, text) {
  box(x + 3, y + 3, 92, 40, INK);
  box(x, y, 92, 40, '#fbfcfe', INK, 2.5);
  label(text, x, y + 1, 24, INK);
}

function drawDeskScene(x, y) {
  drawFixed({ x, y, w: 140, h: 66 }, 'desk');
  hero(x, y + 56, 13, 0, -1);
}

// Cut scene portraits. Bosses wear the suit they fight in, and the three regulars each have their own look.
const SCENE_LOOK = {
  sam: { suit: '#6b8f71', hair: '#c3c8cf', glasses: true },
  blake: { suit: '#3d7bff', hair: '#2b2f3a', smirk: true },
  dana: { suit: '#ff5a4e', hair: '#6d3b1f', bun: true, headset: true },
  firstIntern: { suit: '#1b2433', hair: '#e7e9ed', tie: true, badge: true },
};
function drawPortrait(who, x, y, r) {
  if (who === 'you') { hero(x, y + r * 0.5, r * 0.7, 0, 1); return; }
  const L = SCENE_LOOK[who] || { suit: '#1b2433', hair: '#2b2f3a', tie: true };
  box(x, y + r * 1.15, r * 2.3, r * 1.5, L.suit, INK, 3);
  if (L.tie) {
    cx.fillStyle = '#fff';
    cx.beginPath(); cx.moveTo(x - r * 0.4, y + r * 0.4); cx.lineTo(x + r * 0.4, y + r * 0.4); cx.lineTo(x, y + r * 1.1); cx.closePath(); cx.fill();
    box(x, y + r * 0.85, r * 0.2, r * 0.8, CORAL);
  }
  if (L.bun) circle(x, y - r * 0.95, r * 0.3, L.hair, INK, 3);
  circle(x, y, r * 0.8, '#f2c9a1', INK, 3);
  cx.fillStyle = L.hair;
  cx.beginPath(); cx.arc(x, y - r * 0.08, r * 0.78, 3.4, 6.03); cx.closePath(); cx.fill();
  circle(x - r * 0.28, y + r * 0.05, r * 0.07, INK);
  circle(x + r * 0.28, y + r * 0.05, r * 0.07, INK);
  cx.strokeStyle = INK;
  cx.lineWidth = 3;
  cx.beginPath();
  if (L.smirk) { cx.moveTo(x - r * 0.2, y + r * 0.42); cx.quadraticCurveTo(x + r * 0.1, y + r * 0.45, x + r * 0.32, y + r * 0.26); }
  else { cx.moveTo(x - r * 0.22, y + r * 0.4); cx.lineTo(x + r * 0.22, y + r * 0.4); }
  cx.stroke();
  if (L.glasses) { circle(x - r * 0.28, y + r * 0.05, r * 0.2, null, INK, 2.5); circle(x + r * 0.28, y + r * 0.05, r * 0.2, null, INK, 2.5); }
  if (L.headset) { cx.beginPath(); cx.arc(x, y, r * 0.86, 3.3, 6.12); cx.stroke(); box(x + r * 0.84, y + r * 0.1, r * 0.2, r * 0.36, INK); }
  if (L.badge) {
    cx.strokeStyle = CORAL;
    cx.beginPath(); cx.moveTo(x - r * 0.4, y + r * 0.45); cx.lineTo(x, y + r * 1.2); cx.lineTo(x + r * 0.4, y + r * 0.45); cx.stroke();
    pillLabel('INTERN', x, y + r * 1.35, 13, INK);
  }
}
// An office wall with a window behind whoever is talking. The portrait slides up as each panel starts.
function drawScene(panel, t) {
  const r = Math.min(W, H * 0.62) * 0.2, x = W / 2, y = H * 0.3 + Math.max(0, 1 - t / 0.2) * 24, floor = H * 0.5;
  cx.fillStyle = '#dfe6f0';
  cx.fillRect(0, 0, W, floor);
  cx.fillStyle = '#c7d1e0';
  cx.fillRect(0, floor, W, H - floor);
  box(W * 0.2, H * 0.17, W * 0.26, H * 0.15, '#bfe0f5', INK, 3);
  box(W * 0.8, H * 0.17, W * 0.26, H * 0.15, '#bfe0f5', INK, 3);
  drawPortrait(panel[0], x, y, r);
  pillLabel(sceneName(panel[0]), x, floor + r * 0.7, 15, INK);
}

function drawStory(i, t) {
  const S = Math.min(1.5, Math.min(W / 360, H / 640)), a = ARENAS.cubicles, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shake = i === 2 && !reduce ? Math.sin(t * 40) * Math.min(5, t * 3) : 0;
  const cam = { x: 0, y: 0, hw: W / 2 / S, hh: H / 2 / S };
  cx.save();
  cx.translate(W / 2 + shake, H / 2 - 60);
  cx.scale(S, S);
  cx.fillStyle = a.floor;
  cx.fillRect(-cam.hw - 6, -cam.hh - 100, cam.hw * 2 + 12, cam.hh * 2 + 200);
  cx.strokeStyle = a.grid;
  cx.lineWidth = 1;
  cx.beginPath();
  for (let x = -480; x < 480; x += 40) { cx.moveTo(x, -700); cx.lineTo(x, 700); }
  for (let y = -700; y < 700; y += 40) { cx.moveTo(-480, y); cx.lineTo(480, y); }
  cx.stroke();
  if (i <= 2) {
    wallClock(0, -150, '9:00');
    drawDeskScene(0, 0);
    if (i === 1) { box(190 - Math.min(1, t / 0.9) * 170, -26, 44, 24, GREEN, INK, 2); label('PR', 190 - Math.min(1, t / 0.9) * 170, -25, 13, '#fff'); }
    if (i === 2) {
      for (let n = 0; n < 70; n++) {
        const ang = n * 2.399, k = Math.min(1, t / (0.5 + (n % 9) * 0.12)), R = 460 - k * (340 - (n % 7) * 20);
        pingBubble(Math.cos(ang) * R, Math.sin(ang) * R * 0.85 + 10, 10, n % 7 === 0 ? ENEMIES.ticket.col : ENEMIES.ping.col, false);
      }
    }
  } else if (i === 3) {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const x = (c - 1) * 108, y = (r - 1) * 98 - 30;
        drawFixed({ x, y, w: 84, h: 44 }, 'desk');
        slumped(x, y + 36, t + r + c * 0.4);
      }
    }
  } else {
    wallClock(-110, -150, '5:00');
    const dy = -150;
    circle(70, dy + 6, 48 + Math.sin(t * 5) * 6, 'rgba(18,166,120,.22)');
    box(70, dy + 4, 84, 110, '#fff', INK, 3);
    box(70, dy + 6, 66, 96, GREEN, INK, 2);
    circle(92, dy + 8, 4, '#fff', INK, 1.5);
    box(70, dy - 66, 96, 24, GREEN, INK, 2);
    label('CLOCK OUT', 70, dy - 65, 13, '#fff');
    cx.strokeStyle = CORAL;
    cx.lineWidth = 3;
    cx.setLineDash([8, 8]);
    cx.lineDashOffset = -t * 40;
    cx.beginPath(); cx.moveTo(-30, 130); cx.quadraticCurveTo(-30, 10, 60, -80); cx.stroke();
    cx.setLineDash([]);
    cx.lineDashOffset = 0;
    hero(-30, 148, 15, 0, -1);
  }
  cx.restore();
}

function drawEnding(i, t) {
  const S = Math.min(1.5, Math.min(W / 360, H / 640));
  if (i < 2) {
    const sky = cx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#ffd8a8');
    sky.addColorStop(1, '#ffe8cc');
    cx.fillStyle = sky;
    cx.fillRect(0, 0, W, H);
  } else {
    cx.fillStyle = ARENAS.cubicles.floor;
    cx.fillRect(0, 0, W, H);
  }
  cx.save();
  cx.translate(W / 2, H / 2 - 60);
  cx.scale(S, S);
  if (i === 0) {
    box(0, -10, 90, 150, '#fff', INK, 3);
    box(0, -8, 74, 138, GREEN, INK, 2);
    hero(-30 + Math.min(1, t) * 110, 60, 15, 1, 0);
  } else if (i === 1) {
    circle(0, -120, 60 + Math.sin(t * 2) * 4, '#ffb703', INK, 3);
    for (let n = 0; n < 7; n++) box(-180 + n * 60, 70 - (n * 37 % 50), 50, 90 + (n * 37 % 50) * 2, n % 2 ? '#c7d1e0' : '#a8b5c8', INK, 2);
    hero(0, 160, 15, 0, -1);
  } else {
    wallClock(0, -150, '9:00');
    drawDeskScene(0, 0);
    box(112, -150, 72, 56, '#fff', INK, 2.5);
    box(112, -170, 72, 16, RED, INK, 2);
    label('MON', 112, -142, 20, INK);
  }
  cx.restore();
}
