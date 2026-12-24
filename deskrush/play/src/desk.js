// Workstation art. Every look is a list of shapes in room units, so one list draws in both views.
// To swap a look for real art in R8, change its entry in DESK_ART and leave the rest alone.
// x runs right, y runs away from you to the back wall, z runs up.

const dBox = (x, y, z, w, d, h, col) => ({ k: 'box', x, y, z, w, d, h, col });
const dCyl = (x, y, z, r, h, col) => ({ k: 'cyl', x, y, z, r, h, col });
const dBall = (x, y, z, r, col) => ({ k: 'ball', x, y, z, r, col });
// Flat shapes stand on a plane at depth y, and their corners are x,z pairs.
const dFlat = (y, pts, col) => ({ k: 'flat', y, pts, col });
const dRect = (y, x, z, w, h, col) => dFlat(y, [[x - w / 2, z], [x + w / 2, z], [x + w / 2, z + h], [x - w / 2, z + h]], col);
const dRound = (y, x, z, r, col) => dFlat(y, Array.from({ length: 14 }, (_, i) => [x + Math.cos(i * 0.449) * r, z + Math.sin(i * 0.449) * r]), col);
const dShadow = (x, y, w, d) => ({ k: 'shadow', x, y, w, d });

const WS = { x: 215, near: -130, wall: 60, h: 240 };
const WS_VIEWS = {
  // pan: how far the view can move around the office, in screen units.
  front: { at: (x, y, z) => [x, -(z + y * 0.32)], squash: 0.32, side: false, pan: { l: -1480, r: 1260, t: -400, b: 220 } },
  iso: { at: (x, y, z) => [(x + y) * 0.72, (x - y) * 0.36 - z], squash: 0.5, side: true, pan: { l: -720, r: 900, t: -640, b: 620 } },
};
// Back to front, so nearer things cover further things. Tapping checks this list in reverse.
const WS_ORDER = ['wall', 'plant', 'desk', 'monitor', 'gadget', 'chair'];
const DESK_TOP = [75, 75, 75, 98, 75, 75, 75, 75];

/* ---------- looks ---------- */
const WS_WALL = WS.wall - 0.5;
function wsCode(x, y, z, w, h, base) {
  const out = [dRect(y, x, z, w, h, base)], cols = ['#7fd1ff', '#ffd43b', '#8ce99a', '#ff8787', '#c9b6ff'], rows = Math.floor((h - 8) / 7);
  for (let i = 0; i < rows; i++) {
    const indent = [0, 6, 12, 6, 0, 12, 6][i % 7], len = [0.55, 0.7, 0.35, 0.6, 0.45, 0.25, 0.65][i % 7] * (w - 12 - indent);
    out.push(dRect(y, x - w / 2 + 6 + indent + len / 2, z + h - 8 - i * 7, len, 3, cols[i % 5]));
  }
  return out;
}
const wsPanel = (x, y, z, w, h, frame, base) => [dBox(x, y, z, w, 5, h, frame), ...wsCode(x, y - 2.6, z + 4, w - 8, h - 8, base || '#10151f')];
const wsKeys = (top, col) => [dBox(-30, -6, top, 66, 22, 3, col || '#2f3542'), dBox(14, -6, top, 10, 14, 3, col || '#2f3542')];
const wsWheels = (x, y, r, col) => [dCyl(x, y, 7, r, 2, '#3a4250'), ...[0, 1, 2, 3, 4].map(i => dBall(x + Math.cos(i * 1.257 + 0.5) * r, y + Math.sin(i * 1.257 + 0.5) * r, 5, 5, col))];
const WS_CHAIR = { x: 168, y: -80 }, WS_PLANT = { x: -168, y: 15 }, WS_GADGET = { x: 92, y: 20 };

const DESK_ART = {
  wall: [
    // Bare Wall
    () => [dRect(WS_WALL, -30, 145, 130, 80, '#d5dee9'), dRect(WS_WALL, -60, 182, 26, 26, '#ffe066'), dRect(WS_WALL, -60, 196, 16, 2, '#8a7a2a'), dRect(WS_WALL, -60, 190, 12, 2, '#8a7a2a'), dRect(WS_WALL, -24, 168, 26, 26, '#ffc9c9'), dRect(WS_WALL, -24, 180, 16, 2, '#8a4a4a')],
    // Motivational Poster
    () => [dRect(WS_WALL, -30, 138, 76, 92, '#1b2433'), dRect(WS_WALL, -30, 160, 66, 64, '#ffb066'), dRect(WS_WALL, -30, 192, 66, 32, '#ff8c5a'), dRound(WS_WALL, -18, 186, 13, '#ffe066'), dFlat(WS_WALL, [[-63, 160], [-40, 192], [-28, 176], [-12, 198], [3, 160]], '#5a3a6e'), dRect(WS_WALL, -30, 148, 44, 4, '#fff'), dRect(WS_WALL, -30, 143, 28, 2, '#aab4c4')],
    // Whiteboard
    () => [dRect(WS_WALL, -30, 140, 186, 90, '#8b94a3'), dRect(WS_WALL, -30, 145, 176, 80, '#fff'), dRect(WS_WALL, -95, 195, 34, 18, '#3d7bff'), dRect(WS_WALL, -95, 198, 26, 12, '#fff'), dRect(WS_WALL, -68, 203, 20, 3, '#e03131'), dRect(WS_WALL, -40, 195, 34, 18, '#12a678'), dRect(WS_WALL, -40, 198, 26, 12, '#fff'), dRect(WS_WALL, -95, 165, 50, 3, '#1b2433'), dRect(WS_WALL, -90, 156, 40, 3, '#1b2433'), dRect(WS_WALL, 12, 192, 20, 20, '#ffe066'), dRect(WS_WALL, 36, 192, 20, 20, '#ffc9c9'), dRect(WS_WALL, 12, 166, 20, 20, '#b2f2bb'), dRect(WS_WALL, 36, 166, 20, 20, '#ffe066'), dBox(-30, 55, 137, 120, 8, 3, '#6b7480')],
    // City Window
    () => {
      const blocks = [[-108, 34], [-84, 58], [-56, 42], [-30, 66], [-2, 48], [24, 60], [48, 36]], out = [dRect(WS_WALL, -30, 136, 196, 96, '#e8edf3'), dRect(WS_WALL, -30, 142, 184, 84, '#a5d8ff'), dRound(WS_WALL, 34, 206, 11, '#ffe066')];
      blocks.forEach(([x, h]) => {
        out.push(dRect(WS_WALL, x, 142, 24, h, '#4a5a78'));
        for (let z = 150; z < 136 + h; z += 12) out.push(dRect(WS_WALL, x - 5, z, 5, 5, '#ffe066'), dRect(WS_WALL, x + 5, z, 5, 5, '#c9d4e4'));
      });
      out.push(dRect(WS_WALL, -30, 142, 4, 84, '#e8edf3'), dBox(-30, 54, 133, 204, 10, 4, '#c9d4e4'));
      return out;
    },
    // Stock Ticker
    () => [dRect(WS_WALL, -30, 136, 196, 96, '#e9a800'), dRect(WS_WALL, -30, 142, 184, 84, '#10151f'), dFlat(WS_WALL, [[-122, 156], [-122, 170], [-85, 176], [-50, 168], [-15, 190], [20, 184], [62, 218], [62, 156]], '#12a678'), dRect(WS_WALL, -30, 149, 184, 12, '#20242e'), ...[-100, -60, -20, 20, 50].map(x => dRect(WS_WALL, x, 155, 24, 4, '#ffd43b'))],
  ],
  plant: [
    // Sad Succulent, on the box you brought your stuff in
    () => { const { x, y } = WS_PLANT; return [dShadow(x, y, 56, 52), dBox(x, y, 0, 46, 42, 38, '#b98d5a'), dRect(y - 21.2, x, 16, 46, 7, '#d8b98c'), dCyl(x, y, 38, 11, 13, '#b5684a'), dBall(x - 6, y, 56, 7, '#8a9a5b'), dBall(x + 6, y, 54, 6, '#a0a862'), dBall(x + 1, y, 62, 5, '#94a05c')]; },
    // Snake Plant
    () => {
      const { x, y } = WS_PLANT, blades = [[-13, 52, '#2f8f5b'], [11, 60, '#37a56a'], [-6, 78, '#2a7f51'], [4, 90, '#37a56a'], [-1, 66, '#49b87c']];
      return [dShadow(x, y, 54, 44), dCyl(x, y, 0, 21, 34, '#f1f3f6'), ...blades.map(([dx, h, c]) => dBox(x + dx, y, 32, 8, 3, h, c))];
    },
    // Bonsai
    () => { const { x, y } = WS_PLANT; return [dShadow(x, y, 62, 54), dBox(x, y, 0, 56, 46, 42, '#5b4636'), dBox(x, y, 42, 62, 52, 4, '#79604c'), dBox(x, y, 46, 46, 28, 8, '#2f3a4c'), dBox(x, y, 54, 7, 7, 26, '#6f4426'), dBox(x + 8, y, 72, 22, 5, 4, '#6f4426'), dBall(x - 12, y, 86, 15, '#2f8f5b'), dBall(x + 16, y, 88, 16, '#37a56a'), dBall(x + 1, y, 102, 14, '#49b87c')]; },
    // Monstera
    () => {
      const { x, y } = WS_PLANT, leaves = [[-26, 62, 16, '#238650'], [24, 72, 17, '#2f8f5b'], [-20, 96, 19, '#2f9e5b'], [20, 110, 19, '#238650'], [-8, 130, 19, '#37b26c'], [8, 84, 15, '#37b26c'], [-2, 112, 15, '#49b87c'], [14, 142, 14, '#2f9e5b']];
      return [dShadow(x, y, 62, 54), dBox(x - 5, y, 40, 4, 4, 80, '#2a7f51'), dBox(x + 6, y, 40, 4, 4, 92, '#2a7f51'), ...leaves.map(([dx, z, r, c]) => dBall(x + dx, y, z, r, c)), dCyl(x, y, 0, 25, 42, '#d9773f'), dCyl(x, y, 38, 27, 6, '#c2622d')];
    },
    // Money Tree
    () => {
      const { x, y } = WS_PLANT, leaves = [[-16, 94, 15, '#2f9e5b'], [16, 98, 16, '#37b26c'], [0, 118, 16, '#49b87c']], coins = [[-14, 104], [12, 112], [2, 92], [-3, 128]];
      return [dShadow(x, y, 62, 54), dBox(x, y, 41, 7, 7, 48, '#6f4426'), ...leaves.map(([dx, z, r, c]) => dBall(x + dx, y, z, r, c)), ...coins.map(([dx, z]) => dBall(x + dx, y - 12, z, 4, '#ffd43b')), dCyl(x, y, 0, 23, 38, '#e9a800'), dCyl(x, y, 36, 25, 5, '#c99700')];
    },
  ],
  desk: [
    // Folding Table
    () => [dShadow(0, 12, 270, 84), ...[[-120, 42], [120, 42], [-120, -18], [120, -18]].map(([x, y]) => dBox(x, y, 0, 5, 5, 71, '#6b7480')), dBox(0, 12, 71, 260, 76, 4, '#c9cfd8')],
    // Flat-Pack Desk
    () => [dShadow(0, 12, 270, 84), ...[[-120, 42], [120, 42]].map(([x, y]) => dBox(x, y, 0, 9, 9, 70, '#f1f3f6')), dBox(0, 36, 34, 232, 22, 3, '#d9b77e'), ...[[-120, -18], [120, -18]].map(([x, y]) => dBox(x, y, 0, 9, 9, 70, '#f1f3f6')), dBox(0, 12, 70, 260, 76, 5, '#e3c48f')],
    // Walnut Desk
    () => [
      dShadow(0, 12, 276, 88), dBox(124, 12, 0, 10, 70, 70, '#6f4426'), dBox(-90, 12, 0, 80, 70, 70, '#6f4426'),
      ...[10, 30, 50].flatMap(z => [dRect(-23.2, -90, z - 7, 68, 16, '#86552f'), dRect(-23.2, -90, z, 22, 3, '#e9a800')]),
      dBox(0, 12, 70, 266, 82, 5, '#86552f'),
    ],
    // Standing Desk
    () => [
      dShadow(0, 12, 270, 84), dBox(0, 30, 64, 190, 8, 8, '#3a4250'), ...[-95, 95].flatMap(x => [dBox(x, 12, 0, 16, 70, 5, '#2b2f3a'), dBox(x, 12, 5, 14, 14, 88, '#2b2f3a')]),
      dBox(0, 12, 93, 260, 76, 5, '#d9b47c'), dRect(-26.2, 106, 84, 26, 9, '#2b2f3a'), dRect(-26.2, 112, 87, 8, 3, '#51cf66'),
    ],
    // Corner Office Desk
    () => [dShadow(0, 12, 276, 88), ...[-120, 120].map(x => dBox(x, 12, 0, 8, 70, 70, '#e9a800')), dBox(0, 30, 30, 232, 6, 4, '#c99700'), dBox(0, 12, 70, 270, 84, 5, '#22262f'), dRect(-30.2, 0, 71, 270, 2, '#e9a800')],
  ],
  monitor: [
    // Old Laptop
    top => [dBox(-30, 5, top, 80, 48, 3, '#9aa3b0'), dBox(-30, 3, top + 3, 66, 24, 1, '#3a4250'), dBox(-30, 30, top + 3, 80, 3, 52, '#7d8695'), ...wsCode(-30, 28.4, top + 7, 70, 44, '#2a3a52'), dRect(28.4, 0, top + 40, 6, 6, '#ff5a4e')],
    // Office Monitor
    top => [dBox(-30, 30, top, 34, 20, 3, '#3a4250'), dBox(-30, 30, top + 3, 8, 5, 14, '#3a4250'), ...wsPanel(-30, 27, top + 15, 112, 66, '#262c38'), ...wsKeys(top)],
    // Dual Monitors
    top => [...[-84, 16].flatMap(x => [dBox(x, 30, top, 30, 20, 3, '#3a4250'), dBox(x, 30, top + 3, 8, 5, 14, '#3a4250'), ...wsPanel(x, 27, top + 15, 96, 62, '#262c38')]), ...wsKeys(top)],
    // Ultrawide
    top => [dBox(-30, 30, top, 54, 22, 3, '#3a4250'), dBox(-30, 30, top + 3, 10, 5, 14, '#3a4250'), ...wsPanel(-30, 27, top + 15, 176, 60, '#262c38', '#0d1020'), dBox(-30, 24, top + 12, 176, 2, 3, '#7048e8'), dBox(-30, -6, top, 66, 22, 3, '#2f3542'), dBox(-30, -6, top + 3, 60, 17, 1, '#7048e8'), dBox(14, -6, top, 10, 14, 3, '#2f3542')],
    // Triple Screens
    top => [...[-92, -30, 32].flatMap(x => [dBox(x, 30, top, 26, 20, 3, '#3a4250'), dBox(x, 30, top + 3, 8, 5, 14, '#3a4250'), ...wsPanel(x, 27, top + 15, 60, 58, '#e9a800')]), ...wsKeys(top)],
  ],
  gadget: [
    // Chipped Mug
    top => { const { x, y } = WS_GADGET; return [dBox(x + 13, y, top + 5, 7, 3, 10, '#d9483e'), dCyl(x, y, top, 11, 19, '#ff5a4e'), dCyl(x, y, top + 19, 8, 1, '#5a3a2a')]; },
    // Desk Fan
    top => { const { x, y } = WS_GADGET; return [dCyl(x, y + 4, top, 17, 4, '#e8edf3'), dBox(x, y + 4, top + 4, 4, 4, 26, '#9aa3b0'), dBall(x, y, top + 44, 23, '#e8edf3'), dBall(x, y, top + 44, 16, '#b8c4d4'), dBall(x, y, top + 44, 5, '#3d7bff')]; },
    // Noise-Cancelling Headphones
    top => { const { x, y } = WS_GADGET; return [dCyl(x, y + 4, top, 16, 3, '#2b2f3a'), dBox(x, y + 4, top + 3, 4, 4, 44, '#2b2f3a'), dBox(x, y + 4, top + 47, 38, 7, 4, '#2b2f3a'), ...[-18, 18].flatMap(dx => [dBox(x + dx, y + 4, top + 34, 3, 3, 14, '#2b2f3a'), dBall(x + dx, y, top + 30, 11, '#7048e8')])]; },
    // Espresso Machine
    top => { const { x, y } = WS_GADGET; return [dBox(x, y + 2, top, 56, 38, 52, '#c9cfd8'), dRect(y - 17.2, x, top + 6, 36, 28, '#2b2f3a'), dBox(x, y - 8, top + 28, 12, 18, 4, '#6b7480'), dBox(x, y + 2, top + 52, 60, 42, 8, '#2b2f3a'), dRound(y - 17.2, x + 20, top + 44, 4, '#e9a800'), dRound(y - 17.2, x + 6, top + 44, 3, '#ff5a4e'), dCyl(x, y - 28, top, 7, 11, '#ffffff')]; },
    // Gold Trophy
    top => { const { x, y } = WS_GADGET; return [dCyl(x, y, top, 16, 6, '#2b2f3a'), dBox(x, y, top + 6, 6, 6, 18, '#e9a800'), dBall(x - 18, y, top + 36, 5, '#e9a800'), dBall(x + 18, y, top + 36, 5, '#e9a800'), dCyl(x, y, top + 24, 15, 20, '#ffd43b'), dCyl(x, y, top + 44, 17, 3, '#e9a800')]; },
  ],
  chair: [
    // Stacking Chair
    () => { const { x, y } = WS_CHAIR, c = '#8fa3bd', leg = '#6b7480'; return [dShadow(x, y, 56, 52), ...[-20, 20].map(dx => dBox(x + dx, y + 20, 0, 4, 4, 42, leg)), dBox(x, y + 22, 42, 48, 4, 42, c), ...[-20, 20].map(dx => dBox(x + dx, y - 20, 0, 4, 4, 42, leg)), dBox(x, y, 42, 48, 46, 5, c)]; },
    // Swivel Chair
    () => { const { x, y } = WS_CHAIR, c = '#34506f'; return [dShadow(x, y, 62, 58), ...wsWheels(x, y, 26, '#2b2f3a'), dCyl(x, y, 8, 4, 34, '#6b7480'), dBox(x, y + 24, 48, 50, 8, 50, c), dBox(x, y, 42, 54, 48, 8, c)]; },
    // Mesh Chair
    () => {
      const { x, y } = WS_CHAIR, c = '#2f3b47';
      return [dShadow(x, y, 66, 60), ...wsWheels(x, y, 28, '#1b2433'), dCyl(x, y, 8, 4, 34, '#9aa3b0'), dBox(x, y + 26, 48, 52, 5, 58, c), dRect(y + 23.2, x, 53, 44, 48, '#2a9d8f'), ...[64, 74, 84, 94].map(z => dRect(y + 23.2, x, z, 44, 1.5, '#1f7d72')), dBox(x, y + 26, 108, 34, 6, 15, c), dBox(x - 30, y, 62, 6, 34, 4, c), dBox(x - 30, y + 6, 48, 4, 4, 14, c), dBox(x, y, 42, 56, 50, 8, c), dBox(x + 30, y + 6, 48, 4, 4, 14, c), dBox(x + 30, y, 62, 6, 34, 4, c)];
    },
    // Gaming Throne
    () => {
      const { x, y } = WS_CHAIR, c = '#c92a2a', k = '#20242e';
      return [dShadow(x, y, 72, 66), ...wsWheels(x, y, 32, '#e9a800'), dCyl(x, y, 8, 5, 34, '#20242e'), dBox(x - 26, y + 26, 48, 12, 11, 86, k), dBox(x + 26, y + 26, 48, 12, 11, 86, k), dBox(x, y + 26, 48, 42, 9, 94, c), dRect(y + 21.2, x, 118, 28, 14, k), dRect(y + 21.2, x, 92, 5, 18, '#e9a800'), dBox(x - 34, y, 64, 8, 38, 5, k), dBox(x, y, 42, 60, 52, 10, c), dBox(x, y, 52, 40, 40, 1, k), dBox(x + 34, y, 64, 8, 38, 5, k)];
    },
    // Executive Throne
    () => {
      const { x, y } = WS_CHAIR, c = '#6d1f3a', gold = '#e9a800';
      return [dShadow(x, y, 72, 66), ...wsWheels(x, y, 32, gold), dCyl(x, y, 8, 5, 34, gold), dBox(x, y + 26, 48, 54, 10, 94, c), dRect(y + 20.8, x, 112, 34, 22, '#8a2a4c'), dRect(y + 20.8, x, 64, 34, 40, '#8a2a4c'), dBox(x - 34, y + 6, 48, 4, 4, 16, gold), dBox(x - 34, y, 64, 8, 38, 5, gold), dBox(x, y, 42, 60, 52, 10, c), dBox(x + 34, y + 6, 48, 4, 4, 16, gold), dBox(x + 34, y, 64, 8, 38, 5, gold)];
    },
  ],
};

// Stock Options versions of items 1 to 3 in each slot: the same item with details added on top, never a tint.
// DESK_ART[slot][i + DESK_VIP] is the version of item i. Each slot's fourth version is its last entry above.
const WS_GOLD = '#e9a800';
const WS_FRAME = (x, z, w, h, t) => [dRect(WS_WALL, x, z, w, t, WS_GOLD), dRect(WS_WALL, x, z + h - t, w, t, WS_GOLD), dRect(WS_WALL, x - w / 2 + t / 2, z, t, h, WS_GOLD), dRect(WS_WALL, x + w / 2 - t / 2, z, t, h, WS_GOLD)];
const WS_VERSIONS = {
  wall: [
    () => [dRect(WS_WALL, 14, 182, 36, 44, WS_GOLD), dRect(WS_WALL, 14, 186, 28, 36, '#fff'), dRound(WS_WALL, 14, 210, 7, '#ffc078'), dRect(WS_WALL, 14, 195, 18, 2, '#8a7a2a'), dRect(WS_WALL, 14, 190, 12, 2, '#8a7a2a')],
    () => WS_FRAME(-30, 134, 86, 100, 5),
    () => [...WS_FRAME(-30, 138, 192, 94, 5), dBox(-30, 55, 137, 120, 8, 3, WS_GOLD)],
  ],
  plant: [
    () => { const { x, y } = WS_PLANT; return [dRect(y - 21.2, x, 0, 8, 38, '#e03131'), dBox(x, y, 38, 46, 8, 0.5, '#e03131'), dCyl(x, y, 38, 11, 13, WS_GOLD), dBall(x - 6, y, 56, 7, '#8a9a5b'), dBall(x + 6, y, 54, 6, '#a0a862'), dBall(x + 1, y, 62, 5, '#94a05c')]; },
    () => { const { x, y } = WS_PLANT; return [dCyl(x, y, 0, 21, 34, WS_GOLD), dCyl(x, y, 28, 22, 3, '#c99700')]; },
    () => { const { x, y } = WS_PLANT; return [dRect(y - 23.2, x, 14, 28, 12, WS_GOLD), dRect(y - 23.4, x, 19, 18, 2, '#8a7a2a'), ...[[-14, 88], [12, 94], [0, 106], [-4, 82]].map(([dx, z]) => dBall(x + dx, y - 14, z, 3, '#ffd43b'))]; },
  ],
  desk: [
    () => [dRect(-26.2, 0, 71, 260, 3, WS_GOLD), dRect(-26.2, 0, 60, 44, 11, WS_GOLD), dRect(-26.4, 0, 64, 30, 2, '#8a7a2a'), ...[-120, 120].map(x => dBox(x, -18, 0, 8, 8, 10, WS_GOLD))],
    () => [dRect(-26.2, 0, 70.5, 260, 3, WS_GOLD), ...[-120, 120].map(x => dBox(x, -18, 0, 11, 11, 12, WS_GOLD)), dBox(0, 12, 75, 170, 44, 0.5, '#34506f')],
    () => [dRect(-29.2, 0, 70.5, 266, 2.5, WS_GOLD), dBox(0, 12, 75, 200, 52, 0.5, '#2b1c10'), dBox(0, 12, 75.5, 188, 44, 0.5, '#3f2a18')],
  ],
  monitor: [
    top => [dRect(28.2, -30, top + 5, 78, 3, WS_GOLD), dRect(28.2, -30, top + 51, 78, 3, WS_GOLD), dBox(-30, 3, top + 3, 66, 24, 1, WS_GOLD), dRect(28.2, 0, top + 40, 6, 6, '#ff5a4e')],
    top => [...wsPanel(-30, 27, top + 15, 112, 66, WS_GOLD), ...wsKeys(top)],
    top => [...[-84, 16].flatMap(x => wsPanel(x, 27, top + 15, 96, 62, WS_GOLD)), ...wsKeys(top)],
  ],
  gadget: [
    top => { const { x, y } = WS_GADGET; return [dBox(x + 13, y, top + 5, 7, 3, 10, WS_GOLD), dCyl(x, y, top + 15, 11, 4, WS_GOLD), dCyl(x, y, top + 19, 8, 1, '#5a3a2a')]; },
    top => { const { x, y } = WS_GADGET; return [dCyl(x, y + 4, top, 17, 4, WS_GOLD), dBall(x, y, top + 44, 6, WS_GOLD)]; },
    top => { const { x, y } = WS_GADGET; return [dBox(x, y + 4, top + 47, 38, 7, 4, WS_GOLD), ...[-18, 18].map(dx => dBall(x + dx, y, top + 30, 11, WS_GOLD))]; },
  ],
  chair: [
    () => { const { x, y } = WS_CHAIR; return [dBox(x, y, 47, 42, 40, 5, WS_GOLD), dRect(y + 19.8, x, 58, 36, 22, WS_GOLD)]; },
    () => { const { x, y } = WS_CHAIR; return [dRect(y + 19.8, x, 66, 38, 26, WS_GOLD), dBox(x, y + 24, 98, 30, 8, 10, WS_GOLD), ...[-30, 30].flatMap(dx => [dBox(x + dx, y + 6, 48, 4, 4, 16, WS_GOLD), dBox(x + dx, y, 62, 6, 34, 4, WS_GOLD)])]; },
    () => { const { x, y } = WS_CHAIR; return [...[64, 74, 84, 94].map(z => dRect(y + 23, x, z, 44, 1.5, WS_GOLD)), dBox(x, y + 26, 108, 34, 6, 15, WS_GOLD), ...[-30, 30].map(dx => dBox(x + dx, y, 62, 6, 34, 4, WS_GOLD))]; },
  ],
};
for (const slot in WS_VERSIONS) DESK_ART[slot].splice(DESK_VIP, 0, ...WS_VERSIONS[slot].map((extra, i) => { const base = DESK_ART[slot][i]; return top => [...base(top), ...extra(top)]; }));

// Pro looks: DESK_ART[slot][DESK_PRO]. Looks only, for the slots with a pro name in DESK_SLOTS.
const WS_PRO = {
  // Office Aquarium
  wall: () => {
    const fish = [[-80, 196, '#ff922b'], [10, 176, '#ffd43b'], [40, 206, '#ff6b6b'], [-40, 160, '#ff922b']];
    return [
      dRect(WS_WALL, -30, 136, 196, 96, '#2b2f3a'), dRect(WS_WALL, -30, 142, 184, 84, '#4dabf7'), dRect(WS_WALL, -30, 142, 184, 12, '#e3c48f'),
      ...[[-104, 30], [-96, 44], [50, 36], [58, 26]].map(([x, h]) => dFlat(WS_WALL, [[x - 4, 152], [x + 4, 152], [x + 6, 152 + h], [x - 2, 152 + h * 0.6]], '#2f9e5b')),
      ...fish.flatMap(([x, z, c]) => [dRound(WS_WALL, x, z, 7, c), dFlat(WS_WALL, [[x + 6, z], [x + 15, z + 6], [x + 15, z - 6]], c)]),
      ...[[-20, 190], [-16, 202], [-22, 214], [70, 184], [74, 198]].map(([x, z]) => dRound(WS_WALL, x, z, 2.5, '#e7f5ff')),
      dRect(WS_WALL, -30, 222, 184, 4, '#a5d8ff'),
    ];
  },
  // Cherry Blossom
  plant: () => {
    const { x, y } = WS_PLANT, blooms = [[-18, 92, 15, '#f783ac'], [16, 98, 16, '#faa2c1'], [0, 116, 16, '#fcc2d7'], [-6, 100, 11, '#faa2c1'], [22, 118, 10, '#f783ac']];
    return [dShadow(x, y, 60, 52), dBox(x, y, 36, 6, 6, 52, '#5a3a2a'), dBox(x + 8, y, 74, 18, 4, 4, '#5a3a2a'), ...blooms.map(([dx, z, r, c]) => dBall(x + dx, y, z, r, c)), ...[[-24, 70], [20, 64], [6, 58]].map(([dx, z]) => dBall(x + dx, y - 16, z, 2.5, '#faa2c1')), dCyl(x, y, 0, 22, 36, '#2b2f3a'), dCyl(x, y, 34, 24, 4, '#ff5a4e')];
  },
  // Mini Arcade
  gadget: top => {
    const { x, y } = WS_GADGET, f = y - 13.2;
    return [
      dBox(x, y, top, 36, 26, 62, '#7048e8'), dRect(f, x, top + 46, 36, 12, '#ffd43b'), dRect(f, x, top + 48, 26, 3, '#e8590c'), dRect(f, x, top + 22, 28, 22, '#10151f'),
      ...[[-6, 30, '#51cf66'], [4, 36, '#ff6b6b'], [8, 28, '#51cf66'], [-4, 38, '#4dabf7']].map(([dx, z, c]) => dRect(f - 0.2, x + dx, top + z, 4, 4, c)),
      dBox(x, y - 12, top + 14, 36, 8, 4, '#5f3dc4'), dBall(x - 8, y - 14, top + 22, 3.5, '#e03131'), dRound(f - 1, x + 6, top + 18, 2.5, '#ffd43b'), dRound(f - 1, x + 12, top + 18, 2.5, '#4dabf7'),
    ];
  },
  // Bean Bag
  chair: () => {
    const { x, y } = WS_CHAIR;
    return [dShadow(x, y, 76, 66), dBall(x, y + 16, 40, 28, '#e8590c'), dCyl(x, y, 0, 34, 18, '#fd7e14'), dBall(x, y - 4, 22, 24, '#ff922b'), dBall(x - 8, y - 12, 30, 7, '#ffa94d')];
  },
};
for (const slot in WS_PRO) DESK_ART[slot][DESK_PRO] = WS_PRO[slot];

/* ---------- drawing ---------- */
function wsShade(hex, amt) {
  const n = parseInt(hex.slice(1), 16), to = amt > 0 ? 255 : 0, a = Math.abs(amt);
  const m = v => Math.round(v + (to - v) * a);
  return 'rgb(' + m(n >> 16) + ',' + m((n >> 8) & 255) + ',' + m(n & 255) + ')';
}
function wsPoly(c, pts, fill, line) {
  c.beginPath();
  pts.forEach((p, i) => { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); });
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (line) c.stroke();
}
// The screen points a shape covers, for hit areas and icons.
function wsPoints(s, V) {
  if (s.k === 'box') {
    const l = s.x - s.w / 2, r = s.x + s.w / 2, n = s.y - s.d / 2, f = s.y + s.d / 2, t = s.z + s.h;
    return [V.at(l, n, s.z), V.at(r, n, s.z), V.at(r, f, s.z), V.at(l, f, s.z), V.at(l, n, t), V.at(r, n, t), V.at(r, f, t), V.at(l, f, t)];
  }
  if (s.k === 'flat') return s.pts.map(p => V.at(p[0], s.y, p[1]));
  if (s.k === 'ball') { const [x, y] = V.at(s.x, s.y, s.z); return [[x - s.r, y - s.r], [x + s.r, y + s.r]]; }
  if (s.k === 'cyl') {
    const [x, y] = V.at(s.x, s.y, s.z), ry = s.r * V.squash;
    return [[x - s.r, y + ry], [x + s.r, y - s.h - ry]];
  }
  return [];
}
function wsPaint(c, s, V) {
  if (s.k === 'shadow') {
    const l = s.x - s.w / 2, r = s.x + s.w / 2, n = s.y - s.d / 2, f = s.y + s.d / 2;
    wsPoly(c, [V.at(l, n, 0), V.at(r, n, 0), V.at(r, f, 0), V.at(l, f, 0)], 'rgba(27,36,51,.14)');
  } else if (s.k === 'flat') {
    wsPoly(c, s.pts.map(p => V.at(p[0], s.y, p[1])), s.col);
  } else if (s.k === 'ball') {
    const [x, y] = V.at(s.x, s.y, s.z);
    c.beginPath(); c.arc(x, y, s.r, 0, 6.283);
    c.fillStyle = s.col; c.fill(); c.stroke();
  } else if (s.k === 'cyl') {
    const [x, y] = V.at(s.x, s.y, s.z), ry = s.r * V.squash, t = y - s.h;
    c.beginPath(); c.moveTo(x - s.r, t); c.lineTo(x - s.r, y); c.ellipse(x, y, s.r, ry, 0, Math.PI, 0, true); c.lineTo(x + s.r, t); c.closePath();
    c.fillStyle = s.col; c.fill(); c.stroke();
    c.beginPath(); c.ellipse(x, t, s.r, ry, 0, 0, 6.283);
    c.fillStyle = wsShade(s.col, 0.2); c.fill(); c.stroke();
  } else {
    const l = s.x - s.w / 2, r = s.x + s.w / 2, n = s.y - s.d / 2, f = s.y + s.d / 2, t = s.z + s.h;
    wsPoly(c, [V.at(l, n, t), V.at(r, n, t), V.at(r, f, t), V.at(l, f, t)], wsShade(s.col, 0.18), true);
    wsPoly(c, [V.at(l, n, s.z), V.at(r, n, s.z), V.at(r, n, t), V.at(l, n, t)], s.col, true);
    if (V.side) wsPoly(c, [V.at(r, n, s.z), V.at(r, f, s.z), V.at(r, f, t), V.at(r, n, t)], wsShade(s.col, -0.2), true);
  }
}
function wsFrame(V) {
  const { x, near, wall, h } = WS, xs = [], ys = [];
  [[-x, near, 0], [x, near, 0], [x, wall, 0], [-x, wall, 0], [-x, wall, h], [x, wall, h], [-x, near, h]].forEach(p => {
    if (!V.side && p[1] === near && p[2] === h) return;
    const [a, b] = V.at(p[0], p[1], p[2]);
    xs.push(a); ys.push(b);
  });
  return { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) };
}
/* ---------- the office around your cubicle ---------- */
const WS_OFFICE = { back: 470, left: -610, reach: 3000, tall: 1400, doorY: -60 };
const wsNeighbour = (x, y) => [
  dBox(x, y + 48, 0, 180, 6, 112, '#aebccf'), dBox(x - 90, y, 0, 6, 100, 112, '#a3b2c6'),
  dBox(x, y + 20, 66, 170, 50, 5, '#d7dde6'), dBox(x - 20, y + 32, 71, 72, 4, 44, '#2f3a4c'), dRect(y + 29.8, x - 20, 75, 62, 36, '#7fb4e6'),
  dBox(x + 40, y - 30, 40, 34, 30, 6, '#7f8ea3'), dBox(x + 40, y - 14, 46, 34, 4, 30, '#7f8ea3'),
];
const wsPrinter = (x, y) => [dShadow(x, y, 62, 50), dBox(x, y, 0, 54, 42, 40, '#c9cfd8'), dBox(x, y, 40, 46, 34, 12, '#e8edf3'), dBox(x, y - 7, 44, 30, 16, 2, '#ffffff')];
const wsCooler = (x, y) => [dShadow(x, y, 34, 34), dBox(x, y, 0, 26, 26, 52, '#e8edf3'), dCyl(x, y, 52, 11, 24, '#a5d8ff')];
const wsVending = (x, y) => {
  const f = y - 22.2, out = [dShadow(x, y, 72, 54), dBox(x, y, 0, 62, 44, 124, '#c92a2a'), dRect(f, x - 7, 38, 38, 76, '#1b2433'), dRect(f, x - 7, 12, 38, 14, '#10151f'), dRect(f, x + 21, 62, 8, 26, '#e8edf3')], cols = ['#ffd43b', '#51cf66', '#ff8787', '#74c0fc'];
  for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) out.push(dRect(f, x - 18 + k * 11, 44 + r * 17, 8, 11, cols[(r + k) % 4]));
  return out;
};
const wsBigPlant = (x, y) => [dShadow(x, y, 56, 50), dCyl(x, y, 0, 21, 36, '#d9773f'), dBox(x, y, 36, 5, 5, 34, '#2a7f51'), dBall(x - 16, y, 70, 16, '#238650'), dBall(x + 16, y, 76, 17, '#2f8f5b'), dBall(x, y, 98, 18, '#37b26c')];
const wsCoffeeBar = (x, y) => [dShadow(x, y, 124, 50), dBox(x, y, 0, 116, 42, 58, '#8b5e3c'), dBox(x, y, 58, 122, 46, 4, '#e8edf3'), dBox(x - 26, y + 4, 62, 36, 26, 36, '#c9cfd8'), dBox(x - 26, y + 4, 98, 40, 30, 5, '#2b2f3a'), dCyl(x + 22, y, 62, 7, 11, '#ffffff'), dCyl(x + 40, y + 6, 62, 7, 11, '#ff5a4e')];
const wsMeeting = (x, y) => [dShadow(x, y, 150, 130), ...[[0, 62], [-62, 0], [62, 0], [0, -62]].map(([a, b]) => dBox(x + a, y + b, 0, 28, 28, 40, '#7f8ea3')), dCyl(x, y, 0, 8, 50, '#6b7480'), dCyl(x, y, 50, 46, 5, '#e3c48f')];
const wsByDepth = list => list.slice().sort((a, b) => (a[0] - a[1]) - (b[0] - b[1]));
// Behind and left of your cubicle, so its walls can cover them.
const WS_BEHIND = wsByDepth([[-500, 150], [-500, -270], [-500, -480], [-500, -690], [-520, 360], [-310, 360], [-100, 360], [110, 360], [320, 360], [530, 360], [740, 360], [950, 360]]).flatMap(([x, y]) => wsNeighbour(x, y));
// In front and right of it, so they never cover it.
const WS_AROUND = [
  ...wsByDepth([[520, 170], [730, 170], [940, 170], [520, -40], [730, -40], [940, -40]]).flatMap(([x, y]) => wsNeighbour(x, y)),
  ...wsPrinter(-21, -215), ...wsCooler(75, -195), ...wsCoffeeBar(-250, -300), ...wsBigPlant(-115, -320), ...wsVending(345, -325), ...wsBigPlant(455, -300), ...wsMeeting(760, -300),
  ...wsByDepth([-420, -210, 0, 210, 420, 630, 840].flatMap(x => [[x, -520], [x, -810]])).flatMap(([x, y]) => wsNeighbour(x, y)),
];
const wsRand = n => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };
// A view out of a window. at(u, v) maps the pane to the screen, and the same seed always shows the same view.
function wsWindow(c, at, seed, park) {
  const q = (u0, u1, v0, v1) => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
  wsPoly(c, q(0, 1, 0, 1), park ? '#c5e6ff' : '#a5d8ff');
  if (seed % 5 === 0) wsPoly(c, Array.from({ length: 12 }, (_, i) => at(0.72 + Math.cos(i * 0.524) * 0.09, 0.8 + Math.sin(i * 0.524) * 0.09)), '#ffe066');
  const cu = 0.15 + wsRand(seed) * 0.5, cv = 0.68 + wsRand(seed + 1) * 0.2;
  [[0, 0, 0.12], [0.11, 0.01, 0.09], [-0.1, 0, 0.08]].forEach(([du, dv, r]) => wsPoly(c, Array.from({ length: 10 }, (_, i) => at(cu + du + Math.cos(i * 0.628) * r, cv + dv + Math.sin(i * 0.628) * r * 0.55)), '#ffffff'));
  if (park) {
    wsPoly(c, [at(0, 0.42), at(0.3, 0.56), at(0.62, 0.44), at(1, 0.54), at(1, 0), at(0, 0)], '#8ccf9b');
    wsPoly(c, q(0, 1, 0, 0.22), '#74c0fc');
    wsPoly(c, q(0, 1, 0.2, 0.3), '#69b97d');
    for (let i = 0; i < 4; i++) {
      const u = 0.1 + i * 0.27 + wsRand(seed + i) * 0.06;
      wsPoly(c, [at(u - 0.09, 0.3), at(u + 0.09, 0.3), at(u, 0.48 + wsRand(seed + i + 9) * 0.14)], '#2f8f5b');
    }
  } else {
    for (let i = 0; i < 6; i++) { const u = i / 6, top = 0.3 + wsRand(seed + i) * 0.3; wsPoly(c, q(u, u + 0.17, 0, top), '#a9bad3'); }
    for (let i = 0; i < 4; i++) {
      const u = i / 4 + 0.02, top = 0.16 + wsRand(seed + i + 20) * 0.3;
      wsPoly(c, q(u, u + 0.2, 0, top), '#6d82a3');
      for (let r = 0.05; r < top - 0.05; r += 0.08) for (let k = 0; k < 2; k++) if (wsRand(seed + i + r * 50 + k) > 0.35) wsPoly(c, q(u + 0.04 + k * 0.08, u + 0.08 + k * 0.08, r, r + 0.04), '#ffe066');
    }
  }
  wsPoly(c, q(0.48, 0.52, 0, 1), '#f1f3f6');
  wsPoly(c, q(0, 1, 0, 1), 'rgba(0,0,0,0)', true);
}
function wsOffice(c, V, w, h, s, ox, oy) {
  const { back, left, reach, tall, doorY } = WS_OFFICE, wide = 150, low = 70, high = 300;
  c.save();
  c.strokeStyle = 'rgba(27,36,51,.1)';
  c.lineWidth = 1 / s;
  c.beginPath();
  for (let a = left; a < reach; a += 86) { const p = V.at(a, back, 0), q = V.at(a, -reach, 0); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); }
  for (let b = back; b > -reach; b -= 76) { const p = V.at(left, b, 0), q = V.at(reach, b, 0); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); }
  c.stroke();
  c.restore();
  wsPoly(c, [V.at(left, -reach, 0), V.at(left, back, 0), V.at(left, back, tall), V.at(left, -reach, tall)], '#d3dce8', true);
  wsPoly(c, [V.at(left, back, 0), V.at(reach, back, 0), V.at(reach, back, tall), V.at(left, back, tall)], '#e4ebf3', true);
  let n = 0;
  for (let a = left + 40; a < 1500; a += 190) wsWindow(c, (u, v) => V.at(a + u * wide, back, low + v * (high - low)), ++n, false);
  for (let b = back - 40; b > -1300; b -= 190) {
    n++;
    if (b > doorY - 60 && b - wide < doorY + 60) continue;
    wsWindow(c, (u, v) => V.at(left, b - u * wide, low + v * (high - low)), n, true);
  }
  // The way out: an exit door and its green sign.
  const door = (y0, y1, z0, z1, col) => wsPoly(c, [V.at(left, y0, z0), V.at(left, y1, z0), V.at(left, y1, z1), V.at(left, y0, z1)], col, true);
  door(doorY + 48, doorY - 48, 0, 170, '#ff5a4e');
  door(doorY - 26, doorY - 36, 78, 90, '#e9a800');
  door(doorY + 30, doorY - 30, 182, 204, '#12a678');
  WS_BEHIND.forEach(sh => wsPaint(c, sh, V));
  c.fillStyle = 'rgba(223,231,240,.3)';
  c.fillRect((-ox) / s, (-oy) / s, w / s, h / s);
}
// Front view: the same office, along the wall your desk faces.
const WS_FRONT = [
  dBox(-219, -35, 0, 6, 190, 132, '#aebccf'), dBox(219, -35, 0, 6, 190, 132, '#aebccf'),
  ...wsPrinter(-300, 10), ...wsCooler(-372, 10), ...wsVending(320, 22), ...wsBigPlant(-1190, 10), ...wsBigPlant(1190, 10),
  ...[-1040, -800, -560, 540, 780].flatMap(x => wsNeighbour(x, -10)), ...wsCoffeeBar(1040, 20),
];
function wsOfficeFront(c, V, far) {
  const wall = WS.wall, ceil = V.at(0, wall, 292)[1], doorX = 1330;
  c.fillStyle = '#f1f3f6';
  c.fillRect(-far, ceil - far, far * 2, far);
  c.fillStyle = INK;
  c.fillRect(-far, ceil - 0.75, far * 2, 1.5);
  c.fillStyle = '#ffffff';
  for (let a = -1500; a < 1500; a += 300) c.fillRect(a - 60, ceil - 30, 120, 12);
  let n = 0;
  [-1, 1].forEach(side => {
    for (let a = 250; a < (side < 0 ? 1130 : 1400); a += 190) {
      n++;
      const left = side > 0 ? a : -a - 150;
      wsWindow(c, (u, v) => V.at(left + u * 150, wall, 128 + v * 142), n, side < 0);
    }
  });
  // The way out: an exit door and its green sign, at the far end of the room.
  [[-doorX - 48, -doorX + 48, 0, 170, '#ff5a4e'], [-doorX + 26, -doorX + 36, 78, 90, '#e9a800'], [-doorX - 30, -doorX + 30, 182, 204, '#12a678']].forEach(([a, b, z0, z1, col]) => wsPoly(c, [V.at(a, wall, z0), V.at(b, wall, z0), V.at(b, wall, z1), V.at(a, wall, z1)], col, true));
}
function wsRoom(c, V, w, h, s, ox, oy) {
  const { x, near, wall, h: H } = WS, far = 4000;
  c.fillStyle = V.side ? '#bcc8d8' : '#dfe7f0';
  c.fillRect((-ox) / s, (-oy) / s, w / s, h / s);
  if (V.side) {
    wsOffice(c, V, w, h, s, ox, oy);
    wsPoly(c, [V.at(-x, near, 0), V.at(-x, wall, 0), V.at(-x, wall, H), V.at(-x, near, H)], '#d3dce8', true);
    wsPoly(c, [V.at(-x, wall, 0), V.at(x, wall, 0), V.at(x, wall, H), V.at(-x, wall, H)], '#e4ebf3', true);
    wsPoly(c, [V.at(-x, near, 0), V.at(x, near, 0), V.at(x, wall, 0), V.at(-x, wall, 0)], '#aab7c9', true);
    wsPoly(c, [V.at(-x, wall, 0), V.at(x, wall, 0), V.at(x, wall, 9), V.at(-x, wall, 9)], '#f1f3f6', true);
    wsPoly(c, [V.at(-x, near, 0), V.at(-x, wall, 0), V.at(-x, wall, 9), V.at(-x, near, 9)], '#f1f3f6', true);
  } else {
    const line = V.at(0, wall, 0)[1];
    c.fillStyle = '#aab7c9';
    c.fillRect(-far, line, far * 2, far);
    c.fillStyle = '#f1f3f6';
    c.fillRect(-far, line - 9, far * 2, 9);
    c.fillStyle = INK;
    c.fillRect(-far, line - 1, far * 2, 1.5);
    wsOfficeFront(c, V, far);
  }
  // Carpet tiles.
  c.save();
  c.strokeStyle = 'rgba(27,36,51,.1)';
  c.lineWidth = 1 / s;
  c.beginPath();
  const tiles = V.side ? x : 1600;
  for (let a = -tiles + 43; a < tiles; a += 43) { const p = V.at(a, near, 0), q = V.at(a, wall, 0); c.moveTo(p[0], p[1] + (V.side ? 0 : far)); c.lineTo(q[0], q[1]); }
  for (let b = near + 38; b < wall; b += 38) { const p = V.at(V.side ? -x : -far, b, 0), q = V.at(V.side ? x : far, b, 0); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); }
  c.stroke();
  c.restore();
  (V.side ? WS_AROUND : WS_FRONT).forEach(sh => wsPaint(c, sh, V));
}
// Keeps a moved or zoomed view inside the office.
function deskCamLimit(cam, view, w, h) {
  const V = WS_VIEWS[view], f = wsFrame(V), z = Math.max(0.7, Math.min(2.6, cam.z)), s = Math.min(w / (f.r - f.l), h / (f.b - f.t)) * z;
  const hw = w / 2 / s, hh = h / 2 / s, mx = (f.l + f.r) / 2, my = (f.t + f.b) / 2;
  const hold = (v, a, b) => a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v));
  return { x: hold(mx + cam.x, V.pan.l + hw, V.pan.r - hw) - mx, y: hold(my + cam.y, V.pan.t + hh, V.pan.b - hh) - my, z };
}
// on: the look showing in each slot. mark: slot to outline. dots: slots to flag as worth a tap. w, h: fixed size, for a canvas not on screen yet.
function drawWorkstation(canvas, on, view, o) {
  o = o || {};
  const w = o.w || canvas.clientWidth, h = o.h || canvas.clientHeight, d = Math.min(2, devicePixelRatio || 1), V = WS_VIEWS[view], f = wsFrame(V);
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
  const cam = o.cam || { x: 0, y: 0, z: 1 }, s = Math.min(w / (f.r - f.l), h / (f.b - f.t)) * cam.z, c = canvas.getContext('2d');
  const ox = w / 2 - ((f.l + f.r) / 2 + cam.x) * s, oy = h / 2 - ((f.t + f.b) / 2 + cam.y) * s;
  canvas.deskScale = s;
  c.setTransform(d * s, 0, 0, d * s, d * ox, d * oy);
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.lineWidth = Math.max(0.6, Math.min(1.8, 1.7 * s)) / s;
  wsRoom(c, V, w, h, s, ox, oy);
  const top = DESK_TOP[on.desk], hits = [];
  WS_ORDER.forEach(slot => {
    const shapes = DESK_ART[slot][on[slot]](top), pts = [];
    shapes.forEach(sh => { wsPaint(c, sh, V); pts.push(...wsPoints(sh, V)); });
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    hits.push({ slot, l: Math.min(...xs) * s + ox, r: Math.max(...xs) * s + ox, t: Math.min(...ys) * s + oy, b: Math.max(...ys) * s + oy });
  });
  c.setTransform(d, 0, 0, d, 0, 0);
  hits.forEach(a => {
    if (a.slot === o.mark) {
      c.setLineDash([6, 4]);
      c.strokeStyle = CORAL;
      c.lineWidth = 2.5;
      c.strokeRect(a.l - 4, a.t - 4, a.r - a.l + 8, a.b - a.t + 8);
      c.setLineDash([]);
    }
    if (o.dots && o.dots.includes(a.slot)) {
      c.beginPath();
      c.arc(a.slot === 'desk' ? a.l + (a.r - a.l) * 0.12 : (a.l + a.r) / 2, Math.max(9, a.t - 2), 6, 0, 6.283);
      c.fillStyle = GOLD;
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.stroke();
    }
  });
  canvas.hits = hits.reverse();
}
// Which slot a tap landed on. Later slots sit on top.
function deskHit(canvas, e) {
  const rc = canvas.getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top, pad = 6;
  return (canvas.hits || []).find(a => x > a.l - pad && x < a.r + pad && y > a.t - pad && y < a.b + pad) || null;
}
function drawDeskIcon(canvas, slot, i, view) {
  const k = 2, size = 44, V = WS_VIEWS[view], shapes = DESK_ART[slot][i](0).filter(sh => sh.k !== 'shadow'), pts = shapes.flatMap(sh => wsPoints(sh, V));
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys);
  const s = Math.min((size - 4) / (r - l), (size - 4) / (b - t)), c = canvas.getContext('2d');
  canvas.width = canvas.height = size * k;
  c.setTransform(k * s, 0, 0, k * s, k * (size / 2 - (l + r) / 2 * s), k * (size / 2 - (t + b) / 2 * s));
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.lineWidth = 0.9 / s;
  shapes.forEach(sh => wsPaint(c, sh, V));
}
