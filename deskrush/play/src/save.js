// The save: its shape, how old saves are carried forward, and the summary cloud save compares.
// Real players keep their saves from here on. To change the shape: raise SAVE_VERSION and add
// a step to migrateSave that turns the last version into the new one. Never drop a step.

const SAVE_VERSION = 1;
const deskSlots = Object.keys(DESK_SLOTS);
// lv: level of each item, 0 if not owned.
// vip: which items own their Stock Options version.
const freshVip = () => Object.fromEntries(deskSlots.map(id => [id, [0, 0, 0, 0]]));
const freshDesk = () => ({ on: Object.fromEntries(deskSlots.map(id => [id, 0])), lv: Object.fromEntries(deskSlots.map(id => [id, [1, 0, 0, 0]])), vip: freshVip(), view: 'front', tapped: false });
// v: save version. at: last changed (ms). sum: progress summary, see saveSummary.
// pro: the store's last answer, kept so Pro works offline. The store decides, not this. proAsk: last world whose promotion offered Pro.
// saveAsked: which save prompts were shown ('promo', 'pro'), so each shows once.
// firsts: career firsts already sent to analytics ('task', 'power'), and rating asks already made ('review2', 'review4', C7). Added after version 1 with a default, so no migrate step.
const freshSave = () => ({ v: SAVE_VERSION, at: 0, sum: null, pro: false, proAsk: 0, saveAsked: [], firsts: [], mode: 'medium', coins: 0, stock: 0, unlocked: 0, best: {}, fails: {}, up: { dmg: 0, hp: 0, speed: 0 }, skin: 'first', skins: [], desk: freshDesk(), gift: { last: 0, day: 0 }, dbl: { day: 0, n: 0 }, scenes: [], storySeen: false, tutDone: false, sound: true, boost: null });

// Takes whatever was stored (parsed JSON, or null) and returns a save this build can use.
function migrateSave(s) {
  const save = freshSave();
  if (!s || typeof s !== 'object') return save;
  const v = +s.v || 0;
  Object.assign(save, s, { up: Object.assign(save.up, s.up || {}) });
  if (v < 1) {
    // Version 0: every save from before versions.
    // Saves from the five-day build stopped at stage 5, so let them carry on to stage 6.
    if (save.best[4] !== undefined) save.unlocked = Math.max(save.unlocked, 5);
    // A desk saved by an older build just starts again.
    if (!save.desk || !save.desk.lv) save.desk = freshDesk();
    if (!deskSlots.every(id => save.desk.vip && Array.isArray(save.desk.vip[id]))) {
      save.desk.vip = freshVip();
      deskSlots.forEach(id => { if (save.desk.on[id] >= DESK_VIP) save.desk.on[id] = 0; });
    }
  }
  // Next change: if (v < 2) { ... }
  // A save from a newer build keeps its version, so an older build does not mark it as its own.
  save.v = Math.max(v, SAVE_VERSION);
  return save;
}

// Everything a career has earned, one number each, for choosing between two saves: furthest stage, pay,
// Stock Options, stars per stage, each upgrade, each desk item's level and version, and each skin.
// Each is compared on its own, so a mix with the same totals still counts as a mix. Pro is left out: the store decides it.
function saveMeasures(s) {
  const m = { stage: s.unlocked | 0, coins: +s.coins || 0, stock: +s.stock || 0 };
  Object.entries(s.best || {}).forEach(([i, n]) => { m['star' + i] = 1 + (n | 0); }); // cleared with 0 stars still counts
  Object.entries(s.up || {}).forEach(([k, n]) => { m['up' + k] = n | 0; });
  const desk = s.desk || {};
  ['lv', 'vip'].forEach(part => Object.entries(desk[part] || {}).forEach(([slot, a]) => (Array.isArray(a) ? a : []).forEach((n, i) => { m[part + slot + i] = n | 0; })));
  (s.skins || []).forEach(id => { m['skin' + id] = 1; });
  return m;
}

// True when x has at least as much as y on every measure.
const saveCovers = (x, y) => Object.keys(Object.assign({}, x, y)).every(k => (x[k] || 0) >= (y[k] || 0));

// No stage cleared and nothing bought. A first-day gift's pay may be in it, which is accepted.
function saveIsNew(s) {
  const m = saveMeasures(s);
  delete m.coins;
  return saveCovers(saveMeasures(freshSave()), m);
}

// Cloud save (C6): which save to keep when this phone's differs from the one in Google Play.
// The app only asks when the cloud save changed on another phone since this one last synced.
// 'local' or 'cloud' only when the other has nothing more on any measure, otherwise 'ask' the player.
// A wrong answer loses a career, so every case has a rule check.
function pickSave(local, cloud) {
  if (!cloud || saveIsNew(cloud)) return 'local';
  if (!local || saveIsNew(local)) return 'cloud';
  const a = saveMeasures(local), b = saveMeasures(cloud);
  if (saveCovers(a, b)) return 'local';
  if (saveCovers(b, a)) return 'cloud';
  return 'ask';
}

// What cloud save shows when two saves differ: furthest stage, job title and stars.
function saveSummary(save) {
  const i = Math.max(0, Math.min(STAGES.length - 1, save.unlocked | 0));
  const stars = Object.values(save.best).reduce((n, b) => n + (b | 0), 0);
  return { stage: i + 1, title: WORLDS[STAGES[i].world].title, stars };
}
