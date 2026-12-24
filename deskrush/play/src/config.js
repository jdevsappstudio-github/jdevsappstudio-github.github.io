// All content and tuning. No logic, no DOM. Change numbers here.

const TUNE = {
  player: { r: 12, hp: 100, speed: 190, inv: 0.7 },
  shot: { dmg: 13, rate: 0.42, speed: 480, life: 0.6, range: 250, r: 6 },
  crew: { dmgMul: 0.7, rate: 0.55, speed: 130, catchUp: 1.5, farBehind: 60, trailGap: 12, holdBack: 3, holdPer: 2, catchR: 28, everyTasks: 4 },
  task: { r: 34, time: 1, decay: 0.5, active: 2, gapMin: 5, gapMax: 7, firstGap: 8, minDist: 130, maxDist: 440 },
  crate: { r: 28, offset: 90 },
  drop: { coinChance: 0.3, healChance: 0.025, heal: 9, magnet: 85, powerChance: 0.009, powerLife: 8 },
  power: { double: 0.77, rapid: 0.87, big: 0.2, run: 0.22, crew: 0.3, lunch: 0.35 },
  blast: { every: 4, r: 70, rPer: 20, dmg: 12, dmgPer: 8 },
  slow: { r: 150, rPer: 30, mul: 0.62 },
  snackHeal: 1.1,
  hotfix: { every: 6.5, range: 320, count: 3, countPer: 2, dmg: 22, dmgPer: 12 },
  duck: { orbit: 54, spin: 3.2, r: 11, dmg: 9, dmgPer: 5, again: 0.35 },
  shield: { bubble: [3, 4], recharge: [15, 12] },
  spawn: { cap: 140, minDist: 280 },
  boss: { lockR: 245, pull: 500, swarm: 0.5, startDist: 150, dashMax: 420, deskEvery: 8, heal: 0.22, coins: 14, breather: 8, enter: 1.2, phase2: 0.5, aimClose: 60, look: 1.25 },
  // Signature moves of the later bosses. Damage is a multiple of the boss's own.
  sig: {
    whiteboard: { gap: 150, w: 30, wait: 0.25, dmg: 0.8, open: 340 },
    camera: { R: 280, arc: 0.32, spin: 0.9, len: 3.4, lead: 1.1, dmg: 0.6 },
    oneOnOne: { R: 130, wait: 0.7, pull: 0.5, dmg: 1.2 },
    freeze: { R: 85, len: 5, max: 3, mul: 0.55, far: 170 },
    reorg: { R: 64, wait: 0.25, n: 12, gap: 3, speed: 150, dmg: 0.8 },
    tape: { half: 115, w: 9, shrink: 36, len: 3, min: 14, dmg: 0.7 },
    stockDrop: { n: 7, more: 3, every: 0.3, R: 46, wait: 0.75, dmg: 0.8 },
    layoffs: { R: 62, Rlate: 50, wait: 1.3, dmg: 1.5, open: 400, turn: 0.9 },
  },
  exit: { doorR: 46, surge: 1.5 },
  desk: { build: 0.8, hp: 110, cooldown: 14, bossStun: 1.8, stunMul: 1.5 },
  pickup: { r: 24, life: 10, plan: { 2: [0.25, 0.6], 3: [0.2, 0.45, 0.72] }, jitter: 0.04, minDist: 110, maxDist: 180,
    coffee: { mul: 1.35, len: 6 }, donutHeal: 11, payslip: 10, payslipPer: 5, energy: { mul: 0.5, len: 8 }, pto: 5, megaphone: { r: 240, push: 1300 }, mute: 260, ai: { len: 10, speed: 170 } },
  event: { chance: 0.5, at: [0.3, 0.65], heal: 0.15, pay: 15 },
  wifi: { len: 12, swarm: 1.5 },
  dark: { len: 12, r: 140 },
  printer: { life: 8, every: 1.7, tele: 0.6, n: 12, gap: 4, speed: 130, dmg: 8, pay: 12, minDist: 150, maxDist: 200 },
  audit: { life: 20, pay: 20 },
  prod: { time: 10, pay: 15, swarm: 10, swarmR: 220, tele: 0.8, name: 'Ship hotfix' },
  pizzaHeal: 22, drillLen: 8, drillMul: 2,
  revive: { hp: 0.4, clearR: 260, inv: 2, max: 1 },   // max: revives per stage, ad or Pro alike
  tutDmg: 0.6,   // enemy damage while the first stage is teaching
  mercyPer: 0.15, mercyMax: 3,
};

// hint is the short effect line shown on the crate.
const POWERS = {
  double: { name: 'CC Everyone', hint: '+1 shot', max: 3, col: '#ff5a4e' },
  rapid: { name: 'Espresso', hint: 'Fire faster', max: 3, col: '#e9a800' },
  blast: { name: 'Out of Office', hint: 'Pulse around you', max: 3, col: '#3d7bff' },
  big: { name: 'Bulk Reply', hint: 'Bigger shots pierce', max: 3, col: '#c2185b' },
  run: { name: 'Casual Friday', hint: 'Run faster', max: 2, col: '#12a678' },
  shield: { name: 'Noise-Cancelling', hint: 'Shield when hit', max: 2, col: '#3d7bff' },
  slow: { name: 'Do Not Disturb', hint: 'Slows nearby enemies', max: 2, col: '#e03131' },
  snack: { name: 'Snack Drawer', hint: 'Kills heal you', max: 2, col: '#e8590c' },
  hotfix: { name: 'Hotfix', hint: 'Zaps nearest enemies', max: 3, col: '#e9a800' },
  duck: { name: 'Rubber Duck', hint: 'Orbits and hits', max: 2, col: '#e9a800' },
  crewup: { name: 'Crew Up', hint: '+1 coworker', max: 2, col: '#7048e8' },
  heal: { name: 'Lunch Break', hint: 'Big heal', max: 99, col: '#12a678' },
};

// Timed walk-ins. weight sets how often each is chosen, so the low ones are rare.
const PICKUPS = {
  coffee: { name: 'Coffee', hint: 'Run faster', col: '#6f4e37', weight: 3 },
  donut: { name: 'Donut', hint: 'Small heal', col: '#e64980', weight: 3 },
  payslip: { name: 'Payslip', hint: 'Bonus pay', col: '#12a678', weight: 2 },
  energy: { name: 'Energy Drink', hint: 'Team fires faster', col: '#e9a800', weight: 2 },
  stress: { name: 'Stress Ball', hint: 'Blocks a hit', col: '#e8590c', weight: 2 },
  megaphone: { name: 'Megaphone', hint: 'Pushes enemies back', col: '#3d7bff', weight: 2 },
  pto: { name: 'PTO Slip', hint: 'Can’t be touched', col: '#7048e8', weight: 0.5 },
  mute: { name: 'Mute Button', hint: 'Clears nearby enemies', col: '#e03131', weight: 0.5 },
  ai: { name: 'AI Assistant', hint: 'Does your tasks', col: '#0ca5b0', weight: 0.5 },
};

const ENEMIES = {
  ping: { r: 10, hp: 14, spd: 62, dmg: 6, col: '#4a2f7a' },
  ticket: { r: 10, hp: 12, spd: 44, dmg: 8, col: '#e8590c' },
  invite: { r: 11, hp: 18, spd: 86, dmg: 5, col: '#c2185b' },
  call: { r: 20, hp: 48, spd: 36, dmg: 12, col: '#34425a' },
  printer: { r: 20, hp: 90, spd: 0, dmg: 0, col: '#dfe5ee' },
  auditor: { r: 17, hp: 260, spd: 78, dmg: 14, col: '#1b2433' },
};

const BOSSES = {
  scrum: {
    name: 'Scrum Master', hp: 450, r: 26, spd: 42, dmg: 9, cd: 2.8, tele: 1.1, memoN: 1, summon: 3,
    moves: ['ring', 'memo', 'summon', 'memo'],
    lines: ['Any blockers?', 'Quick standup?', 'Take this offline', 'Just two points'],
  },
  techLead: {
    name: 'Tech Lead', hp: 1300, r: 26, spd: 46, dmg: 14, cd: 2.6, tele: 1.0, memoN: 2, summon: 3,
    moves: ['review', 'charge', 'memo', 'review', 'summon'],
    lines: ['Nit: rewrite it', 'Why not Rust?', 'Per my last review', 'Let’s add a meeting'],
  },
  qaLead: {
    name: 'QA Lead', hp: 1700, r: 28, spd: 50, dmg: 16, cd: 2.4, tele: 0.95, memoN: 2, summon: 4,
    moves: ['reopen', 'charge', 'memo', 'reopen', 'summon'],
    lines: ['Cannot reproduce', 'Reopening this ticket', 'One more edge case', 'Works as designed?'],
  },
  productManager: {
    name: 'Product Manager', hp: 2700, r: 30, spd: 52, dmg: 18, cd: 2.3, tele: 0.9, memoN: 3, summon: 4,
    moves: ['circleBack', 'charge', 'jargon', 'circleBack', 'memo', 'summon'],
    lines: ['Just a small change', 'Can we ship Friday?', 'Users love it. Probably', 'It’s on the roadmap'],
  },
  hrPartner: {
    name: 'HR Partner', hp: 2400, r: 30, spd: 54, dmg: 29, cd: 1.8, tele: 0.9, memoN: 3, summon: 4,
    moves: ['policy', 'memo', 'charge', 'policy', 'jargon', 'summon'],
    lines: ['Got a minute?', 'Per company policy', 'Let’s document this', 'That’s a learning'],
  },
  staffEngineer: {
    name: 'Staff Engineer', hp: 4200, r: 32, spd: 56, dmg: 33, cd: 1.75, tele: 0.85, memoN: 3, summon: 5,
    moves: ['whiteboard', 'jargon', 'charge', 'whiteboard', 'memo', 'summon'],
    lines: ['This won’t scale', 'Why not rewrite it?', 'I wrote that in 2014', 'Have you read my doc?'],
  },
  securityAuditor: {
    name: 'Security Auditor', hp: 2200, r: 30, spd: 56, dmg: 34, cd: 1.6, tele: 0.85, memoN: 3, summon: 4,
    moves: ['camera', 'memo', 'charge', 'camera', 'jargon', 'summon'],
    lines: ['Rotate your password', 'Who approved this?', 'That’s a finding', 'Badge, please'],
  },
  engManager: {
    name: 'Eng Manager', hp: 5500, r: 32, spd: 58, dmg: 38, cd: 1.65, tele: 0.85, memoN: 3, summon: 5,
    moves: ['oneOnOne', 'charge', 'jargon', 'oneOnOne', 'memo', 'summon'],
    lines: ['Let’s circle back', 'Need it by EOD', 'Any spare bandwidth?', 'Can you stay late?'],
  },
  financePartner: {
    name: 'Finance Partner', hp: 3600, r: 30, spd: 58, dmg: 40, cd: 1.5, tele: 0.8, memoN: 4, summon: 5,
    moves: ['freeze', 'jargon', 'charge', 'freeze', 'memo', 'summon'],
    lines: ['Is this in budget?', 'Cut ten percent', 'That’s a Q4 problem', 'Who approved lunch?'],
  },
  director: {
    name: 'Director', hp: 6200, r: 34, spd: 60, dmg: 31, cd: 1.9, tele: 0.8, memoN: 4, summon: 5,
    moves: ['reorg', 'jargon', 'charge', 'reorg', 'memo', 'summon'],
    lines: ['Let’s align on this', 'One-pager by noon', 'What’s the impact?', 'Take it up a level'],
  },
  legalCounsel: {
    name: 'Legal Counsel', hp: 3400, r: 30, spd: 60, dmg: 44, cd: 1.9, tele: 0.8, memoN: 4, summon: 5,
    moves: ['tape', 'jargon', 'charge', 'tape', 'memo', 'summon'],
    lines: ['Don’t put that in writing', 'Per clause fourteen', 'I can’t comment', 'Please redline this'],
  },
  vp: {
    name: 'VP of Engineering', hp: 8500, r: 34, spd: 62, dmg: 36, cd: 1.8, tele: 0.75, memoN: 4, summon: 6,
    moves: ['allHands', 'charge', 'jargon', 'allHands', 'memo', 'summon'], recall: 11,
    lines: ['We’re a family here', 'Give 110%!', 'Do more with less', 'Pizza instead of raises'],
  },
  boardMember: {
    name: 'Board Member', hp: 3500, r: 32, spd: 62, dmg: 48, cd: 1.8, tele: 0.75, memoN: 4, summon: 6,
    moves: ['stockDrop', 'jargon', 'charge', 'stockDrop', 'memo', 'summon'],
    lines: ['Growth. More growth', 'Why is this slide blue?', 'Not in my day', 'What’s the moat?'],
  },
  ceo: {
    name: 'CEO', hp: 11000, r: 36, spd: 64, dmg: 42, cd: 1.7, tele: 0.7, memoN: 5, summon: 6,
    moves: ['layoffs', 'allHands', 'charge', 'jargon', 'allHands', 'memo', 'summon'], recall: 12,
    lines: ['We’re a rocket ship', 'Think bigger', 'I read one article', 'Nobody leaves until 5'],
  },
};

// Each boss's signature move, in the order you meet them, and what the boss says when using it.
// All Hands picks from the first `recall` of these in turn: the moves of every boss met so far.
const SIGNATURES = {
  ring: 'Standup time!', review: 'Code review', reopen: 'Reopened!', circleBack: 'Let’s circle back', policy: 'Per company policy',
  whiteboard: 'To the whiteboard', camera: 'Cameras on', oneOnOne: 'Quick 1:1?', freeze: 'Spending freeze', reorg: 'Reorg!', tape: 'Red tape',
  stockDrop: 'Stock’s dropping', layoffs: 'Layoffs',
};

// Rects are [centerX, centerY, width, height] on a floor centred at 0,0. Door sits on the top wall.
const ARENAS = {
  cubicles: {
    name: 'Cubicle Farm', poster: 'WE ARE A FAMILY', w: 990, h: 1300, floor: '#e8eef5', grid: '#d2dbe8', desk: '#f7f9fc', style: 'desk',
    desks: [[-300, -400, 120, 60], [300, -400, 120, 60], [0, -220, 120, 60], [-300, -40, 120, 60], [300, -40, 120, 60],
      [0, 140, 120, 60], [-300, 320, 120, 60], [300, 320, 120, 60]],
    spots: [[-140, -40, 160, 26], [140, -40, 160, 26], [-140, 320, 160, 26], [140, 320, 160, 26]],
  },
  server: {
    name: 'Server Room', poster: 'NO DOWNTIME. EVER.', w: 910, h: 1350, floor: '#dfe6f2', grid: '#c8d2e4', desk: '#3a4963', style: 'rack',
    desks: [[-290, -350, 44, 280], [-290, 200, 44, 280], [0, -80, 44, 280], [290, -350, 44, 280], [290, 200, 44, 280]],
    spots: [[-140, -80, 220, 26], [140, -80, 220, 26], [-140, 390, 220, 26], [140, 390, 220, 26]],
  },
  cafeteria: {
    name: 'Cafeteria', poster: 'LUNCH IS 15 MINUTES', w: 1070, h: 1220, floor: '#f1efe6', grid: '#e2decd', desk: '#fffdf6', style: 'round',
    desks: [[-320, -350, 84, 84], [0, -390, 84, 84], [320, -350, 84, 84], [-170, -80, 84, 84], [170, -80, 84, 84],
      [-360, 180, 84, 84], [0, 170, 84, 84], [360, 180, 84, 84]],
    spots: [[-180, 180, 160, 26], [180, 180, 160, 26], [0, -80, 200, 26], [-160, -360, 160, 26], [160, -360, 160, 26]],
  },
  meeting: {
    name: 'Meeting Floor', poster: 'THIS COULD BE AN EMAIL', w: 960, h: 1300, floor: '#e9edf1', grid: '#d5dce4', desk: '#d8ecfa', style: 'glass',
    desks: [[-300, -380, 170, 110], [300, -380, 170, 110], [0, -160, 170, 110], [-300, 80, 170, 110], [300, 80, 170, 110], [0, 320, 170, 110]],
    spots: [[-120, -380, 160, 26], [120, -380, 160, 26], [-120, 80, 160, 26], [120, 80, 160, 26]],
  },
  hotdesk: {
    name: 'Hot Desk Floor', poster: 'NO ONE OWNS A DESK', w: 1000, h: 1260, floor: '#efe9e0', grid: '#ddd3c4', desk: '#fbf7ef', style: 'bench',
    desks: [[-260, -400, 260, 44], [260, -400, 260, 44], [-260, -140, 260, 44], [260, -140, 260, 44], [-260, 120, 260, 44], [260, 120, 260, 44], [0, 360, 260, 44]],
    spots: [[0, -270, 220, 26], [0, -10, 220, 26], [-300, 360, 180, 26], [300, 360, 180, 26]],
  },
  suite: {
    name: 'Executive Suite', poster: 'LEAN INTO THE PIVOT', w: 1040, h: 1240, floor: '#ece4dc', grid: '#d8cabc', desk: '#7a4b3a', style: 'sofa',
    desks: [[-330, -380, 150, 70], [330, -380, 150, 70], [0, -200, 150, 70], [-330, 20, 150, 70], [330, 20, 150, 70], [0, 240, 150, 70], [-330, 420, 150, 70], [330, 420, 150, 70]],
    spots: [[-160, 20, 160, 26], [160, 20, 160, 26], [-160, 420, 160, 26], [160, 420, 160, 26]],
  },
  topfloor: {
    name: 'Top Floor', poster: 'WE CHANGE THE WORLD', w: 1100, h: 1280, floor: '#e4e6ec', grid: '#cfd3de', desk: '#2b2f3a', style: 'plinth',
    desks: [[-380, -420, 90, 90], [0, -430, 90, 90], [380, -420, 90, 90], [-200, -120, 90, 90], [200, -120, 90, 90], [-400, 160, 90, 90], [0, 180, 90, 90], [400, 160, 90, 90], [-200, 430, 90, 90], [200, 430, 90, 90]],
    spots: [[-200, 180, 180, 26], [200, 180, 180, 26], [0, -120, 200, 26], [0, 430, 200, 26]],
  },
  boardroom: {
    name: 'Boardroom', poster: 'SYNERGY', w: 860, h: 1090, floor: '#e6e3ef', grid: '#d3cee3', desk: '#4b3f63', style: 'table',
    desks: [[-290, -400, 130, 70], [290, -400, 130, 70], [-290, 460, 130, 70], [290, 460, 130, 70]],
    spots: [[-250, -40, 220, 26], [250, -40, 220, 26], [-210, 340, 160, 26], [210, 340, 160, 26]],
  },
};

// Enemy mixes: [from this point in the stage, enemy weights].
const MIXES = {
  a: [[0, { ping: 1 }]],
  b: [[0, { ping: 1 }], [0.2, { ping: 3, ticket: 1 }]],
  c: [[0, { ping: 2, ticket: 1 }], [0.15, { ping: 3, ticket: 1, invite: 1 }]],
  d: [[0, { ping: 3, ticket: 1 }], [0.15, { ping: 4, ticket: 2, invite: 1, call: 1 }]],
  e: [[0, { ping: 3, ticket: 1, invite: 1 }], [0.2, { ping: 3, ticket: 2, invite: 1, call: 1 }]],
};
// Powers join the crates in this order. A stage offers the first poolN.
const POWER_ORDER = ['double', 'rapid', 'blast', 'big', 'run', 'shield', 'slow', 'crewup', 'snack', 'hotfix', 'duck'];

// One career for now. A world is a job title. To add a world or a career, add rows here.
// starTasks: tasks for the task star on stage 1, and its cap. It rises by one every two stages.
// Stage rows: name, memo, seconds, enemy health, enemy damage, spawn start, spawn end, task goal, event, mix, poolN, boss.
// A stage with an event here is coloured on the map, and its memo hints at it. Boss stages keep a pizza as a help.
// A stage with null has a chance of a random event from RANDOM_EVENTS, at a random time, with no hint.
const RANDOM_EVENTS = ['pizza', 'drill', 'wifi', 'printer', 'audit', 'prod', 'dark'];
const WORLDS = [
  {
    title: 'Intern', press: [1.1, 1.05, 1], arena: 'cubicles', crewMax: 2, raise: 0, maxRank: 3, powerEvery: 3, starTasks: [7, 9],
    stages: [
      ['Onboarding', 'Welcome! Your laptop arrives in 6 to 8 weeks.', 60, 1, 1, 1.4, 3.2, 5, null, 'a', 3],
      ['First Ticket', 'Small ticket. Should take five minutes.', 65, 1.1, 1.1, 1.6, 3.4, 6, null, 'b', 5],
      ['Sprint Planning', 'Your calendar is now a suggestion.', 70, 1.2, 1.2, 1.7, 3.2, 6, null, 'c', 8],
      ['Code Freeze', 'Nothing ships. Everything is urgent.', 75, 1.25, 1.25, 1.7, 3.2, 6, 'wifi', 'd', 10],
      ['Daily Standup', 'Fifteen minutes. Allegedly.', 80, 1.5, 1.4, 2, 3.8, 6, 'pizza', 'e', 11, 'scrum'],
      ['Merge Conflict', 'Someone else changed your file.', 75, 1.3, 1.25, 1.7, 3.2, 6, 'printer', 'd', 11],
      ['Flaky Tests', 'Run it again. It might pass.', 78, 1.32, 1.27, 1.7, 3.3, 6, null, 'd', 11],
      ['Scope Creep', 'One more small thing.', 80, 1.36, 1.3, 1.75, 3.3, 7, 'audit', 'e', 11],
      ['Demo Day', 'Do not touch anything.', 82, 1.36, 1.3, 1.75, 3.3, 7, null, 'e', 11],
      ['Intern Review', 'Your Tech Lead has some feedback.', 90, 1.38, 1.3, 2.2, 4.15, 7, 'pizza', 'e', 11, 'techLead'],
    ],
  },
  {
    title: 'SDE 1', press: [1.2, 1.1, 1.25], arena: 'server', crewMax: 3, raise: 0.1, maxRank: 5, powerEvery: 3, starTasks: [8, 10],
    stages: [
      ['First On-Call', 'Your pager is now your personality.', 70, 1.3, 1.3, 1.7, 3.3, 6, null, 'd', 11],
      ['Legacy Code', 'No tests. No docs. No author.', 72, 1.35, 1.32, 1.8, 3.4, 6, 'printer', 'd', 11],
      ['Sprint Review', 'The demo worked yesterday.', 76, 1.4, 1.35, 1.85, 3.5, 6, null, 'e', 11],
      ['Tech Debt', 'Interest is due.', 80, 1.45, 1.38, 1.9, 3.6, 7, null, 'e', 11],
      ['QA Sign-Off', 'It works on your machine. Not theirs.', 85, 1.5, 1.4, 1.9, 3.6, 7, 'pizza', 'e', 11, 'qaLead'],
      ['Prod Is Down', 'Who pushed on a Friday?', 82, 1.5, 1.42, 2, 3.7, 7, 'prod', 'e', 11],
      ['Rollback', 'Roll it back. No, the other way.', 85, 1.55, 1.45, 2, 3.8, 8, null, 'e', 11],
      ['Reorg', 'New manager. Same tickets.', 86, 1.5, 1.42, 1.95, 3.7, 7, 'audit', 'e', 11],
      ['Capacity Planning', 'You have 140% capacity, apparently.', 88, 1.52, 1.44, 1.95, 3.7, 8, null, 'e', 11],
      ['Product Review', 'It is only a small change.', 100, 1.55, 1.45, 2.25, 4.25, 8, 'pizza', 'e', 11, 'productManager'],
    ],
  },
  {
    title: 'SDE 2', press: [1.33, 1.13, 1.4], arena: 'cafeteria', crewMax: 4, raise: 0.2, maxRank: 7, powerEvery: 3, starTasks: [9, 11],
    stages: [
      ['Mentoring', 'Explain it again. Slower.', 78, 1.45, 1.4, 1.9, 3.6, 6, null, 'e', 11],
      ['Lunch and Learn', 'Attendance is mandatory. Lunch is not.', 80, 1.5, 1.42, 1.95, 3.7, 6, null, 'e', 11],
      ['Design Doc', 'Forty pages. No readers.', 84, 1.52, 1.44, 2, 3.8, 7, null, 'e', 11],
      ['Cross-Team Sync', 'Nobody knows why you are here.', 86, 1.55, 1.46, 2, 3.8, 7, null, 'e', 11],
      ['HR Check-In', 'This is a safe space. It is recorded.', 92, 1.6, 1.5, 2.05, 3.9, 7, 'pizza', 'e', 11, 'hrPartner'],
      ['Return To Office', 'Your desk was given away.', 88, 1.6, 1.5, 2.05, 3.9, 7, 'wifi', 'e', 11],
      ['Budget Freeze', 'No new laptops. Or chairs.', 90, 1.62, 1.52, 2.1, 4, 8, 'dark', 'e', 11],
      ['Layoff Rumors', 'Everything is fine.', 92, 1.65, 1.54, 2.1, 4, 8, 'drill', 'e', 11],
      ['Roadmap Review', 'Everything is a priority.', 95, 1.7, 1.56, 2.15, 4.1, 8, 'prod', 'e', 11],
      ['Architecture Review', 'The Staff Engineer read your doc.', 110, 1.75, 1.6, 2.15, 4.1, 8, 'pizza', 'e', 11, 'staffEngineer'],
    ],
  },
  {
    title: 'SDE 3', press: [1.38, 1.15, 1.7], arena: 'meeting', crewMax: 4, raise: 0.3, maxRank: 9, powerEvery: 3, starTasks: [9, 11],
    stages: [
      ['Hiring Loop', 'Four interviews. One open chair.', 78, 1.65, 1.5, 1.95, 3.7, 6, null, 'e', 11],
      ['Code Owner', 'Every PR now needs you.', 80, 1.68, 1.52, 2, 3.75, 6, null, 'e', 11],
      ['Incident Lead', 'You are the adult in the room.', 84, 1.72, 1.55, 2.05, 3.85, 7, 'prod', 'e', 11],
      ['Tech Talk', 'Forty slides. One joke.', 86, 1.75, 1.57, 2.05, 3.85, 7, null, 'e', 11],
      ['Security Review', 'Your password has concerns.', 92, 1.8, 1.6, 2.1, 3.95, 7, 'pizza', 'e', 11, 'securityAuditor'],
      ['Migration', 'Nearly done. For two years.', 88, 1.8, 1.6, 2.1, 3.95, 7, null, 'e', 11],
      ['Deprecation', 'Everyone still uses the old one.', 90, 1.84, 1.63, 2.15, 4.05, 8, null, 'e', 11],
      ['Bus Factor', 'You are the only one who knows.', 92, 1.87, 1.65, 2.15, 4.05, 8, null, 'e', 11],
      ['Promo Packet', 'Prove you did your job. In 40 pages.', 95, 1.9, 1.67, 2.2, 4.15, 8, 'audit', 'e', 11],
      ['Annual Review', 'Meets expectations. Allegedly.', 110, 1.95, 1.72, 2.2, 4.15, 8, 'pizza', 'e', 11, 'engManager'],
    ],
  },
  {
    title: 'Eng Manager', press: [1.45, 1.18, 1.8], arena: 'hotdesk', crewMax: 5, raise: 0.4, maxRank: 11, powerEvery: 3, starTasks: [9, 11],
    stages: [
      ['First 1:1', 'How are you, really? Five minutes.', 78, 1.85, 1.62, 2, 3.8, 6, null, 'e', 11],
      ['Team Offsite', 'Mandatory fun. Bring a laptop.', 80, 1.88, 1.65, 2.05, 3.85, 6, null, 'e', 11],
      ['Headcount', 'One role. Five teams want it.', 84, 1.92, 1.68, 2.1, 3.95, 7, null, 'e', 11],
      ['Skip-Level', 'Your boss’s boss is very curious.', 86, 1.95, 1.7, 2.1, 3.95, 7, 'wifi', 'e', 11],
      ['Budget Season', 'Finance found your spreadsheet.', 92, 2, 1.74, 2.15, 4.05, 7, 'pizza', 'e', 11, 'financePartner'],
      ['Performance Cycle', 'Everyone is above average.', 88, 2, 1.74, 2.15, 4.05, 7, null, 'e', 11],
      ['Attrition', 'Another farewell cake.', 90, 2.04, 1.77, 2.2, 4.1, 8, 'drill', 'e', 11],
      ['Team Reorg', 'New org chart. Same people.', 92, 2.08, 1.8, 2.2, 4.1, 8, null, 'e', 11],
      ['Escalation', 'Someone replied all.', 95, 2.12, 1.82, 2.25, 4.2, 8, 'prod', 'e', 11],
      ['Director Review', 'The Director wants a one-pager. Today.', 110, 2.2, 1.85, 2.25, 4.2, 8, 'pizza', 'e', 11, 'director'],
    ],
  },
  {
    title: 'Director', press: [1.32, 1.16, 1.35], arena: 'suite', crewMax: 5, raise: 0.5, maxRank: 13, powerEvery: 3, starTasks: [9, 11],
    stages: [
      ['Strategy Offsite', 'Whiteboards. Beanbags. No decisions.', 78, 2.1, 1.75, 2.05, 3.9, 6, null, 'e', 11],
      ['Vendor Demo', 'They promise it is AI.', 80, 2.13, 1.78, 2.1, 3.95, 6, null, 'e', 11],
      ['Org Design', 'Boxes and lines. Mostly lines.', 84, 2.17, 1.81, 2.15, 4.05, 7, null, 'e', 11],
      ['Exec Summary', 'Shorter. No, shorter.', 86, 2.2, 1.84, 2.15, 4.05, 7, 'dark', 'e', 11],
      ['Contract Review', 'Legal redlined your lunch order.', 92, 2.25, 1.87, 2.2, 4.15, 7, 'pizza', 'e', 11, 'legalCounsel'],
      ['Q3 Planning', 'It is already Q4.', 88, 2.25, 1.87, 2.2, 4.15, 7, null, 'e', 11],
      ['Cost Cutting', 'The plants go first.', 90, 2.3, 1.9, 2.25, 4.2, 8, 'audit', 'e', 11],
      ['Steering Committee', 'Nine people. Zero decisions.', 92, 2.33, 1.93, 2.25, 4.2, 8, null, 'e', 11],
      ['Town Hall Prep', 'Submit questions. We picked them.', 95, 2.37, 1.95, 2.3, 4.3, 8, 'wifi', 'e', 11],
      ['All Hands', 'The VP would like a word.', 110, 2.45, 1.98, 2.3, 4.3, 8, 'pizza', 'e', 11, 'vp'],
    ],
  },
  {
    title: 'VP', press: [1.3, 1.17, 1.7], arena: 'topfloor', crewMax: 6, raise: 0.6, maxRank: 15, powerEvery: 3, starTasks: [9, 11],
    stages: [
      ['Corner Office', 'Great view. Nobody visits.', 78, 2.35, 1.88, 2.1, 4, 6, null, 'e', 11],
      ['Investor Call', 'Say growth. Say it again.', 80, 2.38, 1.91, 2.15, 4.05, 6, null, 'e', 11],
      ['Earnings Prep', 'The numbers are up. Somewhere.', 84, 2.42, 1.94, 2.2, 4.15, 7, null, 'e', 11],
      ['Acquisition', 'We bought them. Nobody knows why.', 86, 2.45, 1.97, 2.2, 4.15, 7, null, 'e', 11],
      ['Board Deck', 'Slide 47 needs a bolder font.', 92, 2.5, 2, 2.25, 4.25, 7, 'pizza', 'e', 11, 'boardMember'],
      ['Golden Handcuffs', 'Your stock vests in four years.', 88, 2.5, 2, 2.25, 4.25, 7, null, 'e', 11],
      ['Rebrand', 'New logo. Same problems.', 90, 2.55, 2.03, 2.3, 4.3, 8, 'printer', 'e', 11],
      ['Right-Sizing', 'We do not say the L word.', 92, 2.6, 2.06, 2.3, 4.3, 8, 'drill', 'e', 11],
      ['Keynote', 'Walk slowly. Point at the sky.', 95, 2.65, 2.1, 2.35, 4.4, 8, 'dark', 'e', 11],
      ['Final Review', 'The CEO has five minutes for you.', 110, 2.75, 2.15, 2.35, 4.4, 8, 'pizza', 'e', 11, 'ceo'],
    ],
  },
];

// One row per stage event. memo: hint before a marked stage, never names the rule. text: the running banner, four words at most.
// clear: the pop when you outlast it, which also pays the event reward. Printer, Audit and Prod pay only if beaten.
// tint and edge colour the floor while it lasts, pulse is flashes per second (keep it under 2), alarm is seconds between alarm sounds.
const EVENTS = {
  pizza: { memo: 'Someone ordered pizza.', text: 'Free pizza · Grab it', len: 4, col: '#12a678', tint: 'rgba(255,190,70,.07)', edge: [255, 170, 40, 0.28], pulse: 0, alarm: 0 },
  drill: { memo: 'Facilities mentioned a drill.', text: 'Fire drill · More enemies', len: TUNE.drillLen, clear: 'Drill over', col: '#e8590c', tint: 'rgba(232,89,12,.05)', edge: [224, 49, 49, 0.42], pulse: 1.5, alarm: 2 },
  wifi: { memo: 'IT says the Wi-Fi is flaky.', text: 'Wi-Fi down · Tasks paused', len: TUNE.wifi.len, clear: 'Wi-Fi back', col: '#3d5a99', tint: 'rgba(40,60,110,.16)', edge: [30, 45, 90, 0.4], pulse: 0.5, alarm: 3 },
  dark: { memo: 'Facilities is testing the breakers.', text: 'Power cut · Keep moving', len: TUNE.dark.len, clear: 'Lights back', col: '#2b2f3a', tint: 'rgba(0,0,0,0)', edge: [0, 0, 0, 0], pulse: 0, alarm: 3 },
  printer: { memo: 'The printer is making that noise.', text: 'Printer jam · Break it', len: TUNE.printer.life, col: '#5d6b80', tint: 'rgba(120,110,80,.08)', edge: [110, 95, 50, 0.32], pulse: 0, alarm: 1.7 },
  audit: { memo: 'Compliance is on your floor.', text: 'Surprise audit · Beat them', len: TUNE.audit.life, col: '#1b2433', tint: 'rgba(27,36,51,.08)', edge: [27, 36, 51, 0.5], pulse: 0, alarm: 2.5 },
  prod: { memo: 'Someone just pushed to prod.', text: 'Prod down · Ship hotfix', len: TUNE.prod.time, col: '#e03131', tint: 'rgba(224,49,49,.07)', edge: [224, 49, 49, 0.5], pulse: 1, alarm: 1 },
};

// Task names for each stage. Short, and only flavour.
const STAGE_TASKS = {
  'Onboarding': ['Get laptop', 'Reset password', 'Sign NDA', 'Find your desk', 'Set up email'],
  'First Ticket': ['Read ticket', 'Find the bug', 'Fix typo', 'Open PR', 'Ask mentor'],
  'Sprint Planning': ['Size stories', 'Pick tickets', 'Update board', 'Book room', 'Estimate task'],
  'Code Freeze': ['Tag release', 'Hold merges', 'Write notes', 'Smoke test', 'Get sign-off'],
  'Daily Standup': ['Give update', 'Name blockers', 'Update ticket', 'Take it offline', 'Join call'],
  'Merge Conflict': ['Pull main', 'Fix conflict', 'Rebase branch', 'Rerun tests', 'Push fix'],
  'Flaky Tests': ['Rerun tests', 'Read logs', 'Mute test', 'Fix timeout', 'Retry CI'],
  'Scope Creep': ['Add field', 'Change button', 'Update spec', 'Reply to PM', 'One more fix'],
  'Demo Day': ['Prep slides', 'Seed data', 'Test demo', 'Clear cache', 'Share screen'],
  'Intern Review': ['Self-review', 'List wins', 'Get feedback', 'Update goals', 'Book 1:1'],
  'First On-Call': ['Ack alert', 'Check pager', 'Read runbook', 'Check logs', 'Write handoff'],
  'Legacy Code': ['Read old code', 'Add a test', 'Find author', 'Add comments', 'Trace bug'],
  'Sprint Review': ['Prep demo', 'Close tickets', 'Update board', 'Fix demo bug', 'Show burndown'],
  'Tech Debt': ['Delete dead code', 'Upgrade library', 'Refactor class', 'Remove flag', 'Fix warning'],
  'QA Sign-Off': ['Reproduce bug', 'Fix edge case', 'Write test plan', 'Reopen ticket', 'Retest build'],
  'Prod Is Down': ['Check logs', 'Restart server', 'Page on-call', 'Post status', 'Find the push'],
  'Rollback': ['Revert commit', 'Redeploy build', 'Check metrics', 'Notify team', 'Write postmortem'],
  'Reorg': ['Meet manager', 'Update org chart', 'Move tickets', 'Join new channel', 'Transfer docs'],
  'Capacity Planning': ['Update sheet', 'Log estimates', 'Add headcount', 'Cut scope', 'Reassign work'],
  'Product Review': ['Read the PRD', 'Push back', 'Change button', 'Estimate again', 'Cut scope'],
  'Mentoring': ['Pair program', 'Review intern PR', 'Explain again', 'Write guide', 'Answer question'],
  'Lunch and Learn': ['Book room', 'Make slides', 'Order lunch', 'Record talk', 'Take questions'],
  'Design Doc': ['Draft doc', 'Draw diagram', 'List options', 'Get comments', 'Resolve comments'],
  'Cross-Team Sync': ['Join sync', 'Share notes', 'Align on API', 'Find owner', 'Book follow-up'],
  'HR Check-In': ['Fill survey', 'Sign policy', 'Do training', 'Book check-in', 'Update profile'],
  'Return To Office': ['Book desk', 'Find charger', 'Scan badge', 'Find a room', 'Fix monitor'],
  'Budget Freeze': ['Cut licenses', 'Justify laptop', 'Trim cloud bill', 'Fill request', 'Cancel tools'],
  'Layoff Rumors': ['Back up notes', 'Ask manager', 'Town hall', 'Document work', 'Calm the team'],
  'Roadmap Review': ['Rank priorities', 'Update roadmap', 'Cut features', 'Write OKRs', 'Present plan'],
  'Architecture Review': ['Draw boxes', 'Defend choice', 'Add a cache', 'Explain again', 'Remove service'],
  'Hiring Loop': ['Read resume', 'Run interview', 'Write feedback', 'Join debrief', 'Book room'],
  'Code Owner': ['Review PR', 'Approve PR', 'Block PR', 'Fix owners file', 'Answer ping'],
  'Incident Lead': ['Open bridge', 'Assign roles', 'Post update', 'Call rollback', 'Write timeline'],
  'Tech Talk': ['Pick topic', 'Make slides', 'Test mic', 'Add a joke', 'Take questions'],
  'Security Review': ['Rotate keys', 'Patch library', 'Fill checklist', 'Remove secret', 'Scan repo'],
  'Migration': ['Move table', 'Run backfill', 'Flip flag', 'Check counts', 'Update docs'],
  'Deprecation': ['Email users', 'Add warning', 'Find callers', 'Extend deadline', 'Delete endpoint'],
  'Bus Factor': ['Write runbook', 'Record demo', 'Train backup', 'Share access', 'Draw diagram'],
  'Promo Packet': ['List impact', 'Get quotes', 'Add metrics', 'Find sponsor', 'Submit packet'],
  'Annual Review': ['Write goals', 'Self-review', 'Rate peers', 'List wins', 'Ask for raise'],
  'First 1:1': ['Book 1:1', 'Ask how it is', 'Take notes', 'Share feedback', 'Set goals'],
  'Team Offsite': ['Book venue', 'Plan games', 'Order shirts', 'File expenses', 'Find the bus'],
  'Headcount': ['Write the case', 'Draft job post', 'Ask finance', 'Rank roles', 'Await approval'],
  'Skip-Level': ['Prep answers', 'Hide the fires', 'Book skip-level', 'Share wins', 'Send summary'],
  'Budget Season': ['Fill forecast', 'Trim tools', 'Justify spend', 'Fix formula', 'Send sheet'],
  'Performance Cycle': ['Write reviews', 'Calibrate team', 'Rate on curve', 'Share rating', 'Plan raises'],
  'Attrition': ['Sign the card', 'Buy cake', 'Do exit chat', 'Move tickets', 'Post the role'],
  'Team Reorg': ['Redraw chart', 'Tell the team', 'Move reports', 'Rename team', 'Answer worries'],
  'Escalation': ['Calm the thread', 'Find the owner', 'Book war room', 'Reply to VP', 'Send summary'],
  'Director Review': ['Write one-pager', 'Show metrics', 'Cut a slide', 'Pre-read', 'Align team'],
  'Strategy Offsite': ['Book resort', 'Fill whiteboard', 'Name pillars', 'Take photos', 'Forget it all'],
  'Vendor Demo': ['Sit through demo', 'Ask pricing', 'Read contract', 'Run pilot', 'Say no politely'],
  'Org Design': ['Draw boxes', 'Move a team', 'Merge roles', 'Add a layer', 'Remove a layer'],
  'Exec Summary': ['Cut a page', 'Add a chart', 'Find the point', 'Bold the ask', 'Send draft'],
  'Contract Review': ['Read clauses', 'Add redlines', 'Call legal', 'Sign the NDA', 'Chase signature'],
  'Q3 Planning': ['Set targets', 'Fill template', 'Move dates', 'Cut projects', 'Roll to Q4'],
  'Cost Cutting': ['Cut travel', 'End snacks', 'Trim licenses', 'Share desks', 'Remove plants'],
  'Steering Committee': ['Send pre-read', 'Book nine people', 'Get a nod', 'Log decision', 'Book follow-up'],
  'Town Hall Prep': ['Script answers', 'Pick questions', 'Test stream', 'Rehearse smile', 'Hide the chat'],
  'All Hands': ['Prep update', 'Join all-hands', 'Read the memo', 'Ask question', 'Submit slide'],
  'Corner Office': ['Find the door', 'Hang a photo', 'Meet assistant', 'Water the plant', 'Close the blinds'],
  'Investor Call': ['Read the script', 'Say growth', 'Dodge question', 'Mute line', 'Thank everyone'],
  'Earnings Prep': ['Check numbers', 'Pick a chart', 'Ask finance', 'Round up', 'Talking points'],
  'Acquisition': ['Read the deck', 'Meet founders', 'Merge teams', 'Rename product', 'Move the logo'],
  'Board Deck': ['Make it bold', 'Add hockey stick', 'Trim to 47', 'Send pre-read', 'Fix the font'],
  'Golden Handcuffs': ['Read the grant', 'Check vesting', 'Sign retention', 'Call advisor', 'Stay a year more'],
  'Rebrand': ['Pick a colour', 'Approve logo', 'Print swag', 'Update slides', 'Explain the name'],
  'Right-Sizing': ['Read the memo', 'Book HR', 'Change wording', 'Hold town hall', 'Plan the org'],
  'Keynote': ['Buy turtleneck', 'Rehearse walk', 'Test clicker', 'One more thing', 'Point at sky'],
  'Final Review': ['Bring numbers', 'Prep answer', 'Wait outside', 'Stand up tall', 'Ask for Friday'],
};

// One setting for the whole career. Medium is the tuned game, and the others scale from it. Stock Options are the same in all three.
const MODES = {
  easy: { name: 'Easy', hit: 0.85, count: 0.9, boss: 0.9, pay: 0.8 },
  medium: { name: 'Medium', hit: 1, count: 1, boss: 1, pay: 1 },
  hard: { name: 'Hard', hit: 1.15, count: 1.1, boss: 1.1, pay: 1.25 },
};
const OFFER_EASY_AT = 3;   // losses in a row on a stage before the loss card offers Easy

const BOSS_STARS = 20;   // stars from a world's stages 1 to 9 needed to face its promotion boss
const STAGES = [];
WORLDS.forEach((w, world) => {
  w.first = STAGES.length;
  w.stages.forEach((r, i) => {
    const last = i === w.stages.length - 1;
    // press is [enemy hits, enemy numbers, enemy hits on a boss stage]. Boss stages run long, so they take less.
    // The first three stages of the game stay gentle. After that each title presses harder.
    const press = world === 0 && i < 3 ? [1, 1, 1] : w.press, hit = r[11] ? press[2] : press[0], count = r[11] ? 1 : press[1];
    STAGES.push({
      name: r[0], memo: r[1], tasks: STAGE_TASKS[r[0]], len: r[2], hp: r[3], dmg: r[4] * hit, spawn: [r[5] * count, r[6] * count], taskGoal: r[7], starGoal: Math.min(w.starTasks[1], w.starTasks[0] + (i >> 1)),
      events: r[8] ? [{ at: 0.6, k: r[8] }] : [], marked: !!r[8] && !r[11], eventPool: world === 0 && i < 2 ? ['pizza'] : RANDOM_EVENTS, mix: MIXES[r[9]], pool: POWER_ORDER.slice(0, r[10]),
      bosses: r[11] ? [{ at: last ? 0.94 : 0.5, id: r[11] }] : [],
      arena: last ? 'boardroom' : w.arena, crewMax: w.crewMax, powerEvery: w.powerEvery, desksAt: world === 0 && i === 0 ? 2 : 0,
      world, num: i + 1, promo: last,
    });
  });
});

// Max rank comes from the job title: maxRank in WORLDS.
const UPGRADES = [
  { id: 'dmg', name: 'Training', per: '+12% damage', base: 40 },
  { id: 'hp', name: 'Health Plan', per: '+20 health', base: 40 },
  { id: 'speed', name: 'Comfy Shoes', per: '+5% speed', base: 50 },
];
const upgradeCost = (u, level) => Math.round(u.base * Math.pow(level + 1, 1.5));

// One boost a stage, chosen on the map and paid for at clock-in. Prices multiply by the world number.
const BOOSTS = {
  head: { name: 'Head Start', hint: 'Start with a power', price: 60 },
  breakfast: { name: 'Big Breakfast', hint: '+25 health', price: 40, hp: 25 },
  lunch: { name: 'Team Lunch', hint: '+1 coworker', price: 50 },
};
const boostCost = (id, world) => BOOSTS[id].price * (world + 1);

// Looks only. cost: bought with pay. stock: bought with Stock Options. promo: unlocked by finishing that world. wear: extra shapes drawn in render.js.
const SKINS = {
  first: { name: 'First Day', col: '#ff5a4e' },
  hoodie: { name: 'Hoodie Dev', col: '#7a8699', cost: 500, wear: 'hood' },
  casual: { name: 'Business Casual', col: '#c9a26a', cost: 2000, wear: 'collar' },
  suit: { name: 'Formal Suit', col: '#2b2f3a', cost: 6000, wear: 'suit' },
  lanyard: { name: 'Lanyard Intern', col: '#ff5a4e', promo: 0, wear: 'lanyard' },
  oncall: { name: 'On-Call Hoodie', col: '#c2185b', promo: 1, wear: 'hood' },
  vest: { name: 'Team Lead Vest', col: '#f08c00', promo: 2, wear: 'vest' },
  blazer: { name: 'Staff Blazer', col: '#3d5a99', promo: 3, wear: 'collar' },
  manager: { name: 'Manager Badge', col: '#12a678', promo: 4, wear: 'lanyard' },
  director: { name: 'Director Suit', col: '#34425a', promo: 5, wear: 'suit' },
  exec: { name: 'Executive', col: '#6d1f3a', promo: 6, wear: 'exec' },
  turtleneck: { name: 'Black Turtleneck', col: '#20242e', stock: 30, wear: 'collar' },
  unicorn: { name: 'Unicorn Hoodie', col: '#7048e8', stock: 40, wear: 'hood' },
  parachute: { name: 'Golden Parachute', col: '#e9a800', stock: 60, wear: 'suit' },
  // Pro only: looks with no power, free to wear with Pro.
  wfh: { name: 'WFH Pajamas', col: '#74c0fc', pro: true, wear: 'pjs' },
  hackathon: { name: 'Hackathon Champ', col: '#1098ad', pro: true, wear: 'medal' },
  rockstar: { name: '10x Rockstar', col: '#212529', pro: true, wear: 'bolt' },
};
// Whether a skin can be worn. owned: skins bought. promoDone(w): world w's promotion is cleared. Skins are looks only.
function skinFree(id, owned, promoDone, pro) {
  const S = SKINS[id];
  if (S.pro) return !!pro;
  if (S.promo !== undefined) return promoDone(S.promo);
  return !(S.cost || S.stock) || owned.includes(id);
}

// Your workstation. Each slot has 4 items, each with its own level, and the first is free. Each item also has a version bought with Stock Options, which changes only the look. Art is in desk.js.
const DESK_SLOTS = {
  desk: { name: 'Desk', looks: ['Folding Table', 'Flat-Pack Desk', 'Walnut Desk', 'Standing Desk'], vips: ['Gold-Trim Table', 'Signed Flat-Pack', 'Brass Walnut Desk', 'Corner Office Desk'] },
  chair: { name: 'Chair', looks: ['Stacking Chair', 'Swivel Chair', 'Mesh Chair', 'Gaming Throne'], vips: ['Gold Cushion Chair', 'Swivel Deluxe', 'Mesh Pro', 'Executive Throne'], pro: 'Bean Bag' },
  monitor: { name: 'Monitor', looks: ['Old Laptop', 'Office Monitor', 'Dual Monitors', 'Ultrawide'], vips: ['Gold-Trim Laptop', 'Gold-Bezel Monitor', 'Gold Dual Monitors', 'Triple Screens'] },
  plant: { name: 'Plant', looks: ['Sad Succulent', 'Snake Plant', 'Bonsai', 'Monstera'], vips: ['Gift-Box Succulent', 'Gold-Pot Snake Plant', 'Prize Bonsai', 'Money Tree'], pro: 'Cherry Blossom' },
  gadget: { name: 'Gadget', looks: ['Chipped Mug', 'Desk Fan', 'Noise-Cancelling', 'Espresso Machine'], vips: ['Gold-Rim Mug', 'Gold-Trim Fan', 'Gold Headphones', 'Gold Trophy'], pro: 'Mini Arcade' },
  wall: { name: 'Wall', looks: ['Bare Wall', 'Motivational Poster', 'Whiteboard', 'City Window'], vips: ['Employee of the Month', 'Framed Poster', 'Gold Whiteboard', 'Stock Ticker'], pro: 'Office Aquarium' },
};
// Per item: base score, price, the world that unlocks buying it, and the price of its first level. Each level costs levelUp times the last.
const DESK_ITEM = { base: [0, 5, 15, 30], buy: [0, 300, 1000, 2500], world: [0, 0, 2, 4], level: [80, 225, 400, 850], levelUp: 1.12 };
// The price of going from Lv n to the next level, rounded to $5.
const deskLevelCost = (i, n) => Math.round(DESK_ITEM.level[i] * Math.pow(DESK_ITEM.levelUp, n - 1) / 5) * 5;
// on[slot] is the item shown, or DESK_VIP + item for its Stock Options version.
const DESK_VIP = 4;
// on[slot] is DESK_PRO for the slot's Pro look (slots with a pro name). Looks only: the score comes from items owned.
const DESK_PRO = 8;
const DESK_CAP = 15;
const DESK_MAX = Object.keys(DESK_SLOTS).length * (DESK_ITEM.base[3] + DESK_CAP - 1);
const DESK_FULL = { pay: 0.4, hp: 20, dmg: 0.1 };
// levels is { slot: [level of each item] }, and 0 means not owned. The best item owned in each slot counts, whatever is on show.
const deskSlotScore = lv => Math.max(...lv.map((n, i) => n ? DESK_ITEM.base[i] + n - 1 : 0));
const deskScore = levels => Object.values(levels).reduce((n, lv) => n + deskSlotScore(lv), 0);
// What the top item in each slot can do next, cheapest first. kind is buy or level.
function deskMoves(levels, world) {
  return Object.keys(levels).flatMap(slot => {
    const lv = levels[slot], i = lv.map(n => n > 0).lastIndexOf(true), out = [];
    if (i < lv.length - 1 && world >= DESK_ITEM.world[i + 1]) out.push({ slot, i: i + 1, cost: DESK_ITEM.buy[i + 1], kind: 'buy' });
    if (lv[i] < WORLDS[world].maxRank) out.push({ slot, i, cost: deskLevelCost(i, lv[i]), kind: 'level' });
    return out;
  }).sort((a, b) => a.cost - b.cost);
}
function deskBonus(levels) {
  const k = deskScore(levels) / DESK_MAX;
  return { pay: DESK_FULL.pay * k, hp: Math.round(DESK_FULL.hp * k), dmg: DESK_FULL.dmg * k };
}

// Pay for days 1 to 7 of the daily gift. Multiplies by the world number, like boost prices.
const DAILY_GIFT = [50, 75, 100, 125, 150, 200, 400];
const giftPay = (day, world) => DAILY_GIFT[day - 1] * (world + 1);
// Double pay on the result card, per day.
const DOUBLE_PAY_DAY = 5;

// Stock Options: rare, and never buys power. Paid once per stage on its first 3-star finish, once per promotion, and on day 7 of the gift.
const STOCK = { star: 4, promo: 10, gift: 5, look: [3, 5, 7, 12] };
const stockFor = (stage, stars, best) => stage.promo ? (best === undefined ? STOCK.promo : 0) : stars === 3 && (best || 0) < 3 ? STOCK.star : 0;

const COINS = { winBase: 30, winPerStage: 4, overtime: 50, overtimePerStage: 5 };

const STORY = ['Your first day.', 'One small PR.', 'Then prod went down.', 'Nobody here has clocked out. Ever.', '5:00 PM. That door. Go.'];
const ENDING = ['You clocked out.', 'The sun is out.', 'Monday. 9:00 AM.'];

// Cut scenes play once: 2 panels before each boss, keyed by boss, and 4 after each promotion boss, keyed by world. Each panel is [who, line]. Portraits are in render.js.
const CAST = { you: { name: 'You' }, sam: { name: 'Sam, your mentor' }, blake: { name: 'Blake, your rival' }, dana: { name: 'Dana, your manager' } };
const BOSS_SCENES = {
  scrum: [['dana', 'Quick standup. Five minutes. Forty, tops.'], ['scrum', 'Any blockers? Besides me?']],
  techLead: [['blake', 'I told them your PR was mine. Good luck!'], ['techLead', 'Nit: rewrite all of it.']],
  qaLead: [['sam', 'Be nice to QA. They remember everything.'], ['qaLead', 'Your bug is back. It brought friends.']],
  productManager: [['dana', 'Product has one tiny change. For Friday.'], ['productManager', 'Just rebuild it. Users love it. Probably.']],
  hrPartner: [['blake', 'I may have mentioned you to HR. Anyway!'], ['hrPartner', 'Got a minute? Bring your badge.']],
  staffEngineer: [['sam', 'Staff wrote this system. Nobody else can read it.'], ['staffEngineer', 'I wrote that in 2014. It scales.']],
  securityAuditor: [['dana', 'Security is here. Did you lock your laptop?'], ['securityAuditor', 'Badge, please. That’s a finding.']],
  engManager: [['dana', 'Annual review. Quick call. Bring your weekend.'], ['dana', 'Meets expectations. Now fight for it.']],
  financePartner: [['blake', 'I cut your budget. Nothing personal. Very personal.'], ['financePartner', 'Who approved lunch?']],
  director: [['sam', 'The Director has not blinked since Q2.'], ['director', 'One-pager by noon. Align, or else.']],
  legalCounsel: [['blake', 'Legal wants a word. I sent them your emails.'], ['legalCounsel', 'Don’t put that in writing.']],
  vp: [['blake', 'I’m warming up the crowd for the VP. Enjoy!'], ['vp', 'We’re a family here. Attendance is mandatory.']],
  boardMember: [['sam', 'One floor left. Do not look at the slides.'], ['boardMember', 'Why is this slide blue?']],
  ceo: [['sam', 'Last door. The CEO has waited a long time.'], ['ceo', 'Nobody leaves until 5.']],
};
const PROMO_SCENES = [
  [['sam', 'You passed. I did too, back in 2007.'], ['you', 'When did you last go home?'], ['sam', '2007.'], ['blake', 'Same title as you. Better parking.']],
  [['you', 'That door just led to another office.'], ['sam', 'They all do. Except the one at the top.'], ['blake', 'The top floor? I’m already on that thread.'], ['dana', 'Love the energy. Your raise is a pizza.']],
  [['blake', 'Still SDE? I report to the VP now. Dotted line.'], ['you', 'Who is the CEO, anyway?'], ['sam', 'Nobody has seen them leave.'], ['sam', 'Nobody has seen them arrive, either.']],
  [['dana', 'You’re a manager now. Here is my headset.'], ['you', 'Team, quick call? Oh no.'], ['sam', 'That is how it starts.'], ['blake', 'Director by Friday. Try to keep up.']],
  [['you', 'My desk has a window now.'], ['sam', 'Look closely. It is painted on.'], ['blake', 'Mine opens. Perks of the VP track.'], ['dana', 'Quick call? Just kidding. I miss you.']],
  [['blake', 'They reorged me. I report to a chatbot now.'], ['blake', 'Go. Finish it. For both of us. Then credit me.'], ['you', 'Sam, why do you know the way up?'], ['sam', 'Ask me at the top.']],
  [['firstIntern', 'See this badge? First intern. Day one.'], ['firstIntern', 'I never left. Take my chair, and I can go.'], ['sam', 'I was their mentor. I hoped someone would say no.'], ['you', 'No, thanks. It’s 5:00.']],
];
const sceneName = who => who === 'firstIntern' ? BOSSES.ceo.name : CAST[who] ? CAST[who].name : BOSSES[who].name;

// Office flavour. Short, real, and never needed to play.
const CREW_NAMES = ['QA', 'Backend', 'Frontend', 'DevOps', 'Design', 'PM', 'Data', 'Support'];
const KILL_POPS = ['LGTM!', 'Resolved', 'Closed', 'Won’t fix', 'Muted', 'Snoozed', 'Duplicate', 'Works for me', 'Per my last email', 'Noted', 'Declined', 'Not a bug'];
const REVIEW = ['Needs improvement', 'Meets expectations', 'Exceeds expectations', 'Outstanding'];
