// Screens, HUD, input, save, sound and the main loop.

const $ = id => document.getElementById(id);
const show = id => { $(id).hidden = false; };
const hide = id => { $(id).hidden = true; };
const setText = (id, v) => { const e = $(id); v = String(v); if (e.textContent !== v) e.textContent = v; };
// A main button holding a stage name. The CSS shrinks it to stay on one line.
const setCta = (id, v) => { setText(id, v); $(id).classList.add('fit'); $(id).style.setProperty('--n', v.length); };
const SCREENS = ['home', 'menu', 'gift', 'confirm', 'boostSheet', 'proSheet', 'savePrompt', 'benefits', 'settings', 'pause', 'death', 'result', 'promotion', 'stageCard', 'storyUi', 'hud', 'hint', 'say', 'consent', 'cloudPick', 'leave'];
const hideAll = () => SCREENS.forEach(hide);

// In the Android app, test paths (URL options, test switches, the free fake store) only work in the debug app,
// which loads the page with ?debug. A release build ignores every URL option.
const IN_APP = location.hostname === 'appassets.androidplatform.net';
const TESTS_OK = !IN_APP || new URLSearchParams(location.search).has('debug');
const params = new URLSearchParams(TESTS_OK ? location.search : '');
const DEBUG = { bot: params.has('bot'), stage: +params.get('stage') || 0, speed: +params.get('speed') || 1, fresh: params.has('fresh'), map: params.has('map'), ad: params.get('ad'), consent: params.get('consent') };

/* ---------- save ---------- */
// The shape and the carry-forward steps are in save.js. The key never changes, or players lose their saves.
const SAVE_KEY = 'clockout_v2';
let save = freshSave();
// In the Android app, a cleared WebView or a new phone starts with no localStorage, so the app's backup file is read instead (B3).
function loadSave() {
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { /* storage can be blocked or the save broken, the game still runs */ }
  if (stored && typeof stored === 'object') return migrateSave(stored);
  let backup = null;
  try { const N = window.ClockOutNative; backup = JSON.parse(N && N.loadBackup ? N.loadBackup() || 'null' : 'null'); } catch (e) { /* no usable backup */ }
  if (!backup || typeof backup !== 'object') return migrateSave(null);
  const s = migrateSave(backup);
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* see above */ }
  return s;
}
if (!DEBUG.fresh) save = loadSave();
function persist() {
  if (DEBUG.fresh) return;
  save.at = Date.now();
  save.sum = saveSummary(save);
  const json = JSON.stringify(save);
  try { localStorage.setItem(SAVE_KEY, json); } catch (e) { /* see above */ }
  // The Android app copies each save to its backup file and cloud save (B3, C6). Absent on the web.
  try { if (window.ClockOutNative && ClockOutNative.onSave) ClockOutNative.onSave(json); } catch (e) { /* native trouble must not stop the game */ }
}
/* Stage 10 counts as cleared but earns no stars. */
const cleared = i => save.best[i] !== undefined;
const worldStages = w => STAGES.map((s, i) => i).filter(i => STAGES[i].world === w);
const worldStars = w => worldStages(w).filter(i => !STAGES[i].promo).reduce((n, i) => n + (save.best[i] || 0), 0);
const stageOpen = i => i <= save.unlocked && (!STAGES[i].promo || worldStars(STAGES[i].world) >= BOSS_STARS);
const rankMax = () => WORLDS[STAGES[save.unlocked].world].maxRank;
const skinOpen = id => skinFree(id, save.skins, w => { const s = worldStages(w); return cleared(s[s.length - 1]); }, isPro());
const deskNext = () => deskMoves(save.desk.lv, STAGES[save.unlocked].world);
// Only a new item earns a dot, not every level.
const deskBuys = () => deskNext().filter(a => a.kind === 'buy' && save.coins >= a.cost);
const canBuy = () => UPGRADES.some(u => save.up[u.id] < rankMax() && save.coins >= upgradeCost(u, save.up[u.id]))
  || Object.keys(SKINS).some(id => !skinOpen(id) && SKINS[id].cost && save.coins >= SKINS[id].cost)
  || deskBuys().length > 0;
heroSkin = save.skin;

/* ---------- store: Pro and rewarded ads ---------- */
// The Android app answers through window.ClockOutNative (C2 ads, C4 RevenueCat). On the web both are free fakes.
const native = () => window.ClockOutNative || null;
const PRO_TEST_PRICE = '₹199';
// Pro comes from the store. The save only caches the last answer, so Pro still works offline.
const isPro = () => !!save.pro;
// Empty until the store knows the local price, so a button never shows a wrong one.
const proPrice = () => { const N = native(); return N && N.proPrice ? N.proPrice() || '' : PRO_TEST_PRICE + ' (test)'; };
const getProText = () => 'Get Pro' + (proPrice() ? ' · ' + proPrice() : '');
// The store calls this at start and after a buy, restore or refund. Losing Pro takes off Pro looks.
function setPro(on) {
  on = !!on;
  if (save.pro === on) return;
  save.pro = on;
  if (!on) {
    if (SKINS[save.skin] && SKINS[save.skin].pro) save.skin = heroSkin = 'first';
    for (const slot in save.desk.on) if (save.desk.on[slot] === DESK_PRO) save.desk.on[slot] = Math.max(0, save.desk.lv[slot].map(n => n > 0).lastIndexOf(true));
  }
  persist();
  // A pending payment can finish later, while the Pro sheet is open.
  if (!$('proSheet').hidden) renderPro();
}
window.setPro = setPro;
let proDone = null;
// done(result) runs when the store answers, with one of: 'ok' (Pro is on), 'cancelled', 'pending' (UPI or cash
// still to clear, Pro turns on by itself later), 'offline', 'error', or 'none' (a restore found no purchase).
// Only the store's own setPro() turns Pro on or off; a result never does. On the web Pro is granted at once.
function buyPro(done) {
  const N = native();
  if (N && N.buyPro) { if (proDone) return; proDone = done; N.buyPro(); return; } // a second tap while the store is open does nothing
  // A release app without a store must never hand out Pro.
  if (!TESTS_OK) { console.error('No store in this build: Pro was not granted'); done('error'); return; }
  setPro(true);
  done('ok');
}
function restorePro(done) {
  const N = native();
  if (N && N.restorePro) { if (proDone) return; proDone = done; N.restorePro(); return; }
  done(isPro() ? 'ok' : 'none');
}
window.onProResult = r => { const f = proDone; proDone = null; if (f) f(String(r)); };
const PRO_MSG = {
  pending: 'Payment pending. Pro turns on by itself once it goes through.',
  offline: 'No internet. Turn it on and try again.',
  error: 'The store is not available right now. Try again later.',
  none: 'No Pro purchase found on this Google account.',
};
// The line to show after a buy or restore, or '' when nothing needs saying.
const proMsg = (r, restore) => r === 'ok' ? (restore ? 'Pro restored.' : '') : PRO_MSG[r] || '';

// A rewarded ad answers with one of: 'watched', 'closed' (stopped early, no reward), 'offline' (no internet),
// 'noad' (online, but none loaded). Always 'watched' on the web; ?ad=offline, ?ad=noad or ?ad=closed forces the others.
let adDone = null, adForce = DEBUG.ad || 'watched';
// placement: 'revive' or 'double_pay', for the ad event.
function rewardedAd(placement, cb) {
  const N = native();
  const done = r => { track('ad', { placement, outcome: r }); cb(r); };
  if (N && N.showRewarded) { adDone = done; N.showRewarded(placement); return; }
  done(adForce);
}
window.onRewardedResult = r => { const f = adDone; adDone = null; if (f) f(r); };

/* ---------- consent (C3) ---------- */
// The Android app knows the region and keeps the answers (Consent.kt). region: 'gdpr' (EEA, UK, Switzerland or
// unknown), 'us' or 'other'; answer: '', 'yes' or 'no'. The web has no ads or data to ask about, but test builds
// can fake a region with ?consent=gdpr, gdpr-no or us to see the screens.
// The Settings test row can also switch it (no reload; the first-start card is only seen with ?consent=gdpr).
let fakeConsent = TESTS_OK && /^(gdpr|gdpr-no|us)$/.test(DEBUG.consent || '')
  ? { region: DEBUG.consent === 'us' ? 'us' : 'gdpr', answer: DEBUG.consent === 'gdpr-no' ? 'no' : '', doNotSell: false } : null;
function consentInfo() {
  const N = native();
  if (N && N.consentInfo) { try { return JSON.parse(N.consentInfo()); } catch (e) { /* fall back to no choices */ } }
  return fakeConsent || { region: 'other', answer: '', doNotSell: false };
}
// Declined in the EEA, UK or Switzerland: no ads at all, so a revive costs pay and double pay is not offered.
const adsOff = () => { const c = consentInfo(); return c.region === 'gdpr' && c.answer !== 'yes'; };
function setConsent(yes) {
  const N = native();
  if (N && N.setConsent) N.setConsent(!!yes); else if (fakeConsent) fakeConsent.answer = yes ? 'yes' : 'no';
}
function setDoNotSell(on) {
  const N = native();
  if (N && N.setDoNotSell) N.setDoNotSell(!!on); else if (fakeConsent) fakeConsent.doNotSell = !!on;
}
// Revive price without ads: 2x the stage's win pay, raise included (DECISIONS 2026-11-22 consent).
const revivePrice = i => 2 * Math.round((COINS.winBase + COINS.winPerStage * i) * (1 + WORLDS[STAGES[i].world].raise));
let consentThen = null;
// The consent card. then runs after Accept or Decline. At first start it comes before anything else.
function openConsent(then) {
  consentThen = then || null;
  const c = consentInfo();
  setText('csNow', c.answer === 'yes' ? 'Now: ads and stats on.' : c.answer === 'no' ? 'Now: ads and stats off.' : '');
  $('csNow').hidden = !c.answer;
  show('consent');
}
function answerConsent(yes) {
  setConsent(yes);
  hide('consent');
  const f = consentThen; consentThen = null; if (f) f();
}
$('csYes').onclick = () => answerConsent(true);
$('csNo').onclick = () => answerConsent(false);
/* ---------- analytics and errors (C1) ---------- */
// Gameplay events go to PostHog through the Android app. The list is fixed in SHIP-PLAN C1: add one only with the owner.
// The web sends nothing. Props stay flat (numbers, strings, booleans).
function track(name, props) {
  const N = native();
  if (!N || !N.logEvent) return;
  try { N.logEvent(name, JSON.stringify(Object.assign({ mode: save.mode }, props))); } catch (e) { /* analytics must not stop the game */ }
}
// Stage 1 hints already sent this run, so each tutorial step is sent once.
const tutSeen = new Set();
function trackTutorial() {
  if (!G || !G.tut || !G.hint || tutSeen.has(G.hint)) return;
  tutSeen.add(G.hint);
  track('tutorial_step', { step: G.hint, n: tutSeen.size, secs: Math.round(G.t) });
}
// JS errors go to Crashlytics. Each message is sent once, and at most 10 a session, so an error in the game loop cannot flood it.
const errSent = new Set();
function reportError(msg, stack) {
  const N = native();
  msg = String(msg || 'Unknown error');
  if (!N || !N.logError || errSent.has(msg) || errSent.size >= 10) return;
  errSent.add(msg);
  try { N.logError(msg, String(stack || '')); } catch (e) { /* nothing more to do */ }
}
window.addEventListener('error', e => reportError(e.message, e.error && e.error.stack));
window.addEventListener('unhandledrejection', e => { const r = e.reason; reportError('Unhandled rejection: ' + (r && r.message || r), r && r.stack); });

// Google Play Games sign-in keeps the save in the player's Google account (C6). The web has none, so it reads as signed out.
const signedIn = () => { const N = native(); return !!(N && N.signedIn && N.signedIn()); };
let signDone = null;
function signIn(done) {
  const N = native();
  if (N && N.signIn) { signDone = done; N.signIn(); return; }
  done(false);
}
window.onSignIn = ok => { const f = signDone; signDone = null; if (f) f(!!ok); };
const signInFailText = () => native() ? 'Sign-in did not finish. Try again, or later in Settings.' : 'Sign-in comes with the Android app. Your career is saved on this device.';
const appVersion = () => { const N = native(); return N && N.appVersion ? 'Version ' + N.appVersion() : 'Web test build'; };
const adReady = () => { const N = native(); return N && N.adReady ? !!N.adReady() : adForce !== 'noad' && adForce !== 'offline'; };

/* ---------- sound: small synth, starts on first tap ---------- */
let audio = null;
function initAudio() {
  if (audio || !save.sound) return;
  try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; }
}
function tone(freq, at, len, type, vol) {
  if (!audio || !save.sound) return;
  const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime + at;
  o.type = type || 'square';
  o.frequency.value = freq;
  v.gain.setValueAtTime(vol || 0.05, t);
  v.gain.exponentialRampToValueAtTime(0.0008, t + len);
  o.connect(v).connect(audio.destination);
  o.start(t);
  o.stop(t + len);
}
const seq = (notes, step, type, vol, len) => notes.forEach((n, i) => tone(n, i * step, len || step * 1.6, type, vol));
let lastKill = 0;
// Everything is synthesized to sound like office life: keys, printers, stamps, phones.
const stamp = (at) => { tone(90, at || 0, 0.07, 'square', 0.14); tone(55, (at || 0) + 0.02, 0.1, 'sawtooth', 0.1); };
const SOUNDS = {
  task: () => { seq([1900, 1500, 2100, 1700], 0.04, 'square', 0.018, 0.018); tone(880, 0.18, 0.14, 'triangle', 0.07); },
  crate: () => seq([784, 1047], 0.09, 'triangle', 0.08, 0.2),
  power: () => seq([523, 659, 784, 1047], 0.06, 'triangle', 0.08),
  catch: () => seq([392, 523], 0.08, 'triangle', 0.09),
  coin: () => tone(1760, 0, 0.05, 'triangle', 0.03),
  heal: () => seq([440, 660], 0.08, 'triangle', 0.08),
  hurt: () => tone(130, 0, 0.14, 'sawtooth', 0.09),
  shield: () => tone(900, 0, 0.1, 'triangle', 0.09),
  build: () => stamp(),
  fortBreak: () => seq([150, 110, 80], 0.04, 'sawtooth', 0.08),
  pickupIn: () => tone(990, 0, 0.1, 'triangle', 0.05),
  pickup: () => seq([660, 880, 1175], 0.06, 'triangle', 0.08),
  // A dial-up gasp, a printer grinding, a clipboard stamp, a pager.
  wifi: () => seq([1200, 900, 600, 300], 0.09, 'square', 0.03),
  printer: () => seq([110, 140, 110, 140], 0.07, 'sawtooth', 0.06),
  audit: () => { stamp(); stamp(0.16); },
  prod: () => seq([1046, 1046, 1046], 0.13, 'square', 0.05),
  eventClear: () => { stamp(); seq([600, 900, 1200], 0.08, 'triangle', 0.08); },
  dark: () => seq([300, 200, 110], 0.14, 'sawtooth', 0.07),
  alarm_dark: () => tone(70, 0, 0.5, 'sawtooth', 0.04),
  // Repeating alarms while an event lasts: a siren, dropped-connection beeps, grinding, a clipboard tick, a klaxon.
  alarm_drill: () => seq([660, 880, 660, 880], 0.2, 'square', 0.035),
  alarm_wifi: () => seq([900, 600], 0.13, 'square', 0.022),
  alarm_printer: () => seq([110, 140, 110], 0.08, 'sawtooth', 0.045),
  alarm_audit: () => seq([1200, 1200], 0.12, 'triangle', 0.03, 0.04),
  alarm_prod: () => seq([220, 330], 0.25, 'sawtooth', 0.045),
  stun: () => seq([200, 120], 0.08, 'sawtooth', 0.1),
  // A desk phone ringing.
  bossStart: () => [0, 0.5].forEach(d => { for (let i = 0; i < 6; i++) tone(i % 2 ? 480 : 440, d + i * 0.05, 0.05, 'triangle', 0.09); }),
  bossMove: () => tone(240, 0, 0.1, 'triangle', 0.05),
  bossDown: () => { stamp(); seq([523, 659, 784], 0.09, 'triangle', 0.08); },
  exit: () => seq([880, 660, 880, 660], 0.14, 'triangle', 0.1),
  doorOpen: () => { stamp(); tone(1047, 0.1, 0.25, 'triangle', 0.08); },
  drill: () => seq([740, 554, 740, 554], 0.11, 'square', 0.05),
  pizza: () => seq([659, 784], 0.1, 'triangle', 0.08),
  crewOut: () => seq([659, 523], 0.14, 'triangle', 0.08, 0.2),
  hotfix: () => seq([1400, 900], 0.04, 'square', 0.03),
  win: () => { stamp(); seq([523, 659, 784, 1047], 0.1, 'triangle', 0.09); },
  dead: () => seq([294, 233, 175], 0.16, 'sawtooth', 0.08),
};

/* ---------- input: floating joystick anywhere on the floor ---------- */
const keys = {};
addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = 1;
  if (e.key === 'Escape' || e.key === 'p') togglePause();
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = 0; });
let joy = null;
addEventListener('pointerdown', initAudio);
cv.addEventListener('pointerdown', e => {
  if (story) { storyTap(); return; }
  joy = { ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY, id: e.pointerId };
  try { cv.setPointerCapture(e.pointerId); } catch (_) { /* older browsers */ }
});
cv.addEventListener('pointermove', e => { if (joy && e.pointerId === joy.id) { joy.x = e.clientX; joy.y = e.clientY; } });
const endJoy = e => { if (joy && e.pointerId === joy.id) joy = null; };
cv.addEventListener('pointerup', endJoy);
cv.addEventListener('pointercancel', endJoy);

function readInput() {
  let x = 0, y = 0;
  if (keys.a || keys.arrowleft) x--;
  if (keys.d || keys.arrowright) x++;
  if (keys.w || keys.arrowup) y--;
  if (keys.s || keys.arrowdown) y++;
  if (joy) {
    const dx = joy.x - joy.ox, dy = joy.y - joy.oy, d = Math.hypot(dx, dy);
    if (d > 6) { const m = Math.min(1, d / 50); x = dx / d * m; y = dy / d * m; }
  }
  const l = Math.hypot(x, y);
  return l > 1 ? { x: x / l, y: y / l } : { x, y };
}

/* ---------- game flow ---------- */
let G = null, paused = false, acc = 0, wonAt = 0, currentStage = 0;

function startStage(i, skipMemo) {
  currentStage = i;
  selStage = i;
  selWorld = STAGES[i].world;
  G = null;
  hideAll();
  const boss = STAGES[i].bosses[0];
  if (boss && playScene(boss.id, BOSS_SCENES[boss.id], 'Clock in', () => begin(i))) return;
  if (skipMemo) { begin(i); return; }
  setText('dcName', STAGES[i].num + '. ' + STAGES[i].name);
  setText('dcArena', ARENAS[STAGES[i].arena].name);
  setText('dcMemo', STAGES[i].memo);
  const ev = STAGES[i].events[0];
  setText('dcEvent', ev ? EVENTS[ev.k].memo : '');
  $('dcEvent').hidden = !ev;
  show('stageCard');
  const go = () => { clearTimeout(stageTimer); $('stageCard').onclick = null; begin(i); };
  const stageTimer = setTimeout(go, 3000);
  $('stageCard').onclick = go;
}

function begin(i) {
  const meta = { tut: !save.tutDone && i === 0, mercy: Math.min(TUNE.mercyMax, save.fails[i] || 0), up: save.up, desk: deskBonus(save.desk.lv), boost: save.boost || null, mode: save.mode };
  if (save.boost) { save.boost = null; persist(); }
  G = newGame(i, meta, (Math.random() * 1e9) | 0);
  paused = false; acc = 0; wonAt = 0; tutSeen.clear();
  const boss = STAGES[i].bosses[0];
  track('stage_start', { stage: i + 1, world: STAGES[i].world + 1, boss: boss ? boss.id : '', attempt: (save.fails[i] || 0) + 1 });
  hideAll();
  show('hud');
  buildSegs();
}

const statRows = rows => rows.map(r => '<div class="row"><span>' + r[0] + '</span><strong>' + r[1] + '</strong></div>').join('');

function togglePause() {
  if (!G || G.phase === 'dead' || G.phase === 'won') return;
  paused = !paused;
  if (paused) {
    const owned = Object.keys(G.powers);
    const list = $('pausePowers');
    list.innerHTML = '';
    owned.forEach(id => {
      const li = document.createElement('li');
      li.textContent = POWERS[id].name + (G.powers[id] > 1 ? ' ×' + G.powers[id] : '');
      list.appendChild(li);
    });
    $('pauseNone').hidden = owned.length > 0;
    const s = G.s, rate = 1 / s.rate;
    $('pauseStats').innerHTML = statRows([['Attack', Math.round(s.dmg) + (s.shots > 1 ? ' × ' + s.shots + ' shots' : '')], ['Fire rate', rate.toFixed(1) + ' per sec'], ['Speed', Math.round(s.speed)]]);
    show('pause');
  } else hide('pause');
}
document.addEventListener('visibilitychange', () => { if (document.hidden && G && !paused && G.phase !== 'dead' && G.phase !== 'won') togglePause(); });

/* ---------- Android app: back key and the background ---------- */
// Back closes the top card, pauses play, or resumes from pause. At My Desk it opens the exit card (C7); it answers
// false only when the app can't close from the game, and the app then asks before leaving.
// Story, memo, gift, death, result and promotion keep back, so a stray press never skips a choice or loses a run.
const BACK_CLOSE = [['leave', 'lvStay'], ['confirm', 'cfNo'], ['savePrompt', 'spNo'], ['proSheet', 'proClose'], ['boostSheet', 'bsNo'], ['benefits', 'bClose'], ['settings', 'sBack'], ['pause', 'resume']];
const BACK_HOLD = ['cloudPick', 'consent', 'storyUi', 'stageCard', 'gift', 'death', 'result', 'promotion'];
window.onBackKey = () => {
  if (!$('consent').hidden) return true; // it waits for Accept or Decline, even over Settings
  for (const [id, btn] of BACK_CLOSE) if (!$(id).hidden) { $(btn).click(); return true; }
  if (story || BACK_HOLD.some(id => !$(id).hidden)) return true;
  if (G) { togglePause(); return true; }
  const tray = $('home').querySelector('.trayClose');
  if (!$('home').hidden && deskEdit && tray) { tray.click(); return true; }
  if (!$('menu').hidden) { $('mHome').click(); return true; }
  const N = native();
  if (!$('home').hidden && N && N.closeApp) { openLeave(); return true; }
  return false;
};

/* ---------- ratings (C7) ---------- */
// Google's rating sheet, asked once each when the SDE 2 and Eng Manager promotion cards open. Google decides
// whether it shows and never says, so nothing waits for it. The first promotion is left to sign-in and Pro.
const REVIEW_AT = [2, 4];
function askReview(w) {
  const key = 'review' + w, N = native();
  if (!REVIEW_AT.includes(w) || save.firsts.includes(key) || !N || !N.askReview) return;
  save.firsts.push(key);
  persist();
  try { N.askReview(); } catch (e) { /* no sheet, no harm */ }
}
const openListing = () => { const N = native(); try { if (N && N.openListing) N.openListing(); } catch (e) { /* stays in the game */ } };
function openLeave() {
  $('lvPro').hidden = isPro();
  show('leave');
}
$('lvRate').onclick = () => { hide('leave'); openListing(); };
$('lvPro').onclick = () => { hide('leave'); openPro(null, 'Not now', 'exit'); };
$('lvStay').onclick = () => hide('leave');
$('lvClose').onclick = () => { const N = native(); try { if (N && N.closeApp) N.closeApp(); } catch (e) { hide('leave'); } };
$('leave').onclick = e => { if (e.target === $('leave')) hide('leave'); };
// The app calls these when it goes to the background or comes back, and around ads (C2).
window.onAppPause = () => {
  if (G && !paused && G.phase !== 'dead' && G.phase !== 'won') togglePause();
  if (audio) audio.suspend().catch(() => {});
};
window.onAppResume = () => { if (audio && save.sound) audio.resume().catch(() => {}); };

function handleEvents() {
  for (const ev of G.events) {
    if (ev === 'kill') {
      if (performance.now() - lastKill > 90) { lastKill = performance.now(); tone(1250, 0, 0.03, 'triangle', 0.018); }
    } else if (SOUNDS[ev]) SOUNDS[ev]();
    if (ev === 'dead') onDead();
    if ((ev === 'task' || ev === 'power') && !save.firsts.includes(ev)) { save.firsts.push(ev); persist(); track('first', { what: ev, stage: G.stageIdx + 1 }); }
    if (ev === 'win') wonAt = performance.now();
    if (ev === 'hurt' && navigator.vibrate) { try { navigator.vibrate(30); } catch (e) { /* not allowed here */ } }
  }
  G.events.length = 0;
}

function onDead() {
  if (DEBUG.bot) { if (canRevive(G)) { reviveGame(G); return; } }
  if (!canRevive(G)) { finishGame(G, false); endRun(false); return; }
  showDeath(false);
}
// One main button. Pro revives at once. Otherwise an ad, chosen by the player, and Give up is always there.
// With ads declined (C3) the revive costs pay instead, and a link turns ads on.
function showDeath(offline) {
  const pro = isPro(), off = !pro && adsOff(), price = revivePrice(G.stageIdx);
  setText('revive', pro ? 'Revive' : off ? (save.coins >= price ? 'Revive · $' + price : 'Need $' + price + ' to revive') : offline ? 'Retry' : 'Watch ad to revive');
  $('revive').disabled = off && save.coins < price;
  $('deathOffline').hidden = pro || off || !offline;
  $('deathAdsOn').hidden = !off;
  $('deathPro').innerHTML = (off ? 'Free revives with' : 'No ads with') + ' <b>PRO</b>';
  $('deathPro').hidden = pro;
  show('death');
}
$('deathAdsOn').onclick = () => openConsent(() => showDeath(false));

// how: 'quit' when left from the pause menu, for the stage_end event.
function endRun(win, how) {
  const g = G, r = g.result, s = g.stage;
  const mult = (1 + WORLDS[s.world].raise) * (1 + deskBonus(save.desk.lv).pay) * MODES[save.mode].pay, starCount = s.promo ? 0 : r.stars.filter(Boolean).length;
  const overtime = r.overtime ? Math.round((COINS.overtime + COINS.overtimePerStage * g.stageIdx) * mult) : 0;
  const pay = Math.round((r.coins + (win ? COINS.winBase + COINS.winPerStage * g.stageIdx : 0)) * mult);
  const stock = win ? stockFor(s, starCount, save.best[g.stageIdx]) : 0;
  save.coins += pay + overtime;
  save.stock += stock;
  save.tutDone = save.tutDone || win;
  if (win) {
    save.best[g.stageIdx] = Math.max(save.best[g.stageIdx] || 0, starCount);
    save.unlocked = Math.max(save.unlocked, Math.min(STAGES.length - 1, g.stageIdx + 1));
    save.fails[g.stageIdx] = 0;
  } else {
    save.fails[g.stageIdx] = (save.fails[g.stageIdx] || 0) + 1;
  }
  persist();
  cloudSync();
  track('stage_end', { stage: g.stageIdx + 1, result: win ? 'win' : how || 'lose', secs: Math.round(g.t), stars: starCount, tasks: r.tasks, revived: g.revives > 0, pay, overtime, stock });
  renderResult(g, win, pay, overtime, starCount, stock);
  hideAll();
  show('result');
}

function renderResult(g, win, pay, overtime, stars, stock) {
  const r = g.result, s = g.stage, next = STAGES[g.stageIdx + 1], nextDesk = deskNext()[0];
  drawWorkstation($('resArt'), save.desk.on, save.desk.view, { w: 104, h: 70 });
  setText('resDeskPay', 'Desk +' + Math.round(deskBonus(save.desk.lv).pay * 100) + '% pay');
  const nextTag = nextDesk && nextDesk.kind === 'level' ? ' Lv ' + (save.desk.lv[nextDesk.slot][nextDesk.i] + 1) : '';
  setText('resDeskNext', nextDesk ? 'Next: ' + DESK_SLOTS[nextDesk.slot].looks[nextDesk.i] + nextTag + ' $' + nextDesk.cost : deskScore(save.desk.lv) < DESK_MAX ? 'Desk maxed for your title' : 'Best desk in the office');
  setText('resTitle', win ? 'Clocked out!' : 'Burned out');
  setText('resTime', (win ? 'OUT ' : 'LEFT ') + r.time + (r.afternoon ? ' PM' : ' AM'));
  $('resStamp').className = 'stamp ' + (win ? 'good' : 'bad');
  setText('resStars', '★'.repeat(stars) + '☆'.repeat(3 - stars));
  setText('resReview', s.promo && win ? 'Promotion approved' : REVIEW[stars]);
  $('resStars').hidden = s.promo;
  $('resRows').hidden = s.promo;
  const rows = [
    [r.stars[0], 'Clocked out'],
    [r.stars[1], Math.min(r.tasks, s.starGoal) + ' / ' + s.starGoal + ' tasks'],
    [r.stars[2], 'Health above half'],
  ];
  // The first stage's run also explains the stars.
  $('resRows').innerHTML = rows.map(x => `<li class="${x[0] ? 'ok' : ''}"><span>${x[0] ? '✓' : '–'}</span>${x[1]}</li>`).join('') + (g.tut ? '<li class="sub">Each line earns 1 ★</li>' : '');
  setText('resPay', '+$' + pay);
  setText('resOvertime', '+$' + overtime);
  $('resOvertimeRow').hidden = !overtime;
  setText('resStock', '+' + stock);
  $('resStockRow').hidden = !stock;
  const sick = win ? 0 : Math.min(TUNE.mercyMax, save.fails[g.stageIdx]) * TUNE.mercyPer;
  setText('resSick', '+' + Math.round(sick * 100) + '% health');
  $('resSickRow').hidden = !sick;
  // After a few losses in a row, one tap retries on Easy.
  const easy = $('resEasy');
  easy.hidden = win || save.mode === 'easy' || (save.fails[g.stageIdx] || 0) < OFFER_EASY_AT;
  setText('resEasy', 'Try Easy · ' + Math.round(MODES.easy.pay * 100) + '% pay');
  easy.onclick = () => { save.mode = 'easy'; persist(); $('resNext').click(); };
  const dbl = $('resDouble'), total = pay + overtime, today = dayNumber(), left = doublesLeft(save.dbl, today);
  // Pro doubles with no ad, and the daily limit stays. Without Pro the button names the ad and hides when none is ready.
  const dblLabel = () => {
    dbl.disabled = false;
    dbl.innerHTML = (isPro() ? 'Double pay +$' : 'Watch ad · +$') + total + '<small>' + (isPro() ? '' : 'Double pay · ') + left + ' left today</small>';
    const off = !isPro() && adsOff();
    dbl.hidden = !total || !left || off || (!isPro() && !adReady());
    $('resPro').hidden = dbl.hidden || isPro();
    // Ads declined (C3): no double pay, only a link that turns ads on.
    $('resAdsOn').hidden = !off || !total || !left;
  };
  // Just accepted: the first ad takes a few seconds, so say so, then offer double pay once it has loaded.
  $('resAdsOn').onclick = () => openConsent(() => {
    dblLabel();
    if (adsOff() || adReady() || !total || !left) return;
    dbl.hidden = false;
    dbl.disabled = true;
    dbl.innerHTML = 'Loading ad…<small>Double pay</small>';
    let n = 0;
    const t = setInterval(() => {
      if ($('result').hidden) { clearInterval(t); return; }
      if (adReady() || ++n >= 30) { clearInterval(t); dblLabel(); }
    }, 1000);
  });
  dblLabel();
  const doubled = () => {
    save.coins += total;
    save.dbl = { day: today, n: DOUBLE_PAY_DAY - left + 1 };
    persist();
    track('earn', { source: 'double_pay', amount: total, currency: 'pay', balance: save.coins });
    setText('resPay', '+$' + pay * 2);
    setText('resOvertime', '+$' + overtime * 2);
    dbl.hidden = $('resPro').hidden = $('resAdsOn').hidden = true;
    SOUNDS.crate();
    $('resBenefits').querySelector('b').hidden = !canBuy();
  };
  dbl.onclick = () => {
    if (isPro()) { doubled(); return; }
    rewardedAd('double_pay', r => {
      if (r === 'watched') doubled();
      else if (r === 'offline' || r === 'noad') { dbl.innerHTML = (r === 'offline' ? 'No internet' : 'No ad right now') + '<small>Try again later</small>'; dbl.disabled = true; }
    });
  };
  $('resPro').onclick = () => { hide('result'); openPro(() => { dblLabel(); show('result'); }, null, 'result'); };
  const last = g.stageIdx === STAGES.length - 1, gated = next && !stageOpen(g.stageIdx + 1);
  setCta('resNext', !win ? 'Try again' : last ? 'Clock out for good' : s.promo ? 'Next' : gated ? 'Back to stages' : 'Next: ' + next.name);
  // Need a boost? is only for going straight into another stage: a retry or the next one.
  const nextIdx = !win ? g.stageIdx : last || s.promo || gated ? -1 : g.stageIdx + 1;
  selBoost = null;
  resBoostWorld = nextIdx < 0 ? -1 : STAGES[nextIdx].world;
  boostBtn('resBoost', nextIdx >= 0 && cleared(0));
  $('resBoost').onclick = () => openBoostSheet(resBoostWorld, () => { boostBtn('resBoost', true); $('resBenefits').querySelector('b').hidden = !canBuy(); });
  $('resNext').onclick = () => {
    if (!win) startStage(g.stageIdx, true);
    else if (s.promo) {
      const on = last ? playEnding : () => showPromotion(s.world + 1);
      if (!playScene('promo' + s.world, PROMO_SCENES[s.world], last ? 'Clock out' : 'Next', on)) on();
    }
    else if (gated) { selStage = g.stageIdx; toMenu(); }
    else startStage(g.stageIdx + 1);
  };
  $('resBenefits').querySelector('b').hidden = !canBuy();
}

function showPromotion(w) {
  const W = WORLDS[w], prev = WORLDS[w - 1];
  hideAll();
  track('promotion', { title: W.title });
  setText('prTitle', W.title);
  $('prRows').innerHTML = [
    '+' + Math.round((W.raise - prev.raise) * 100) + '% pay raise',
    W.crewMax > prev.crewMax && 'Team of ' + W.crewMax,
    'New office: ' + ARENAS[W.arena].name,
    'Upgrades to rank ' + W.maxRank,
    (DESK_ITEM.world.includes(w) ? 'New desk items, up' : 'Desk items up') + ' to Lv ' + W.maxRank,
    'New skin: ' + Object.values(SKINS).find(S => S.promo === w - 1).name,
  ].filter(Boolean).map(t =>'<li class="ok"><span>✓</span>' + t + '</li>').join('');
  setText('prNext', 'Start as ' + W.title);
  // Pro is offered once per promotion, after the screen and before the next stage, never during play.
  // The first promotion also asks once to sign in, so the career is safe.
  $('prNext').onclick = () => {
    hide('promotion');
    const start = () => startStage(W.first);
    const offerPro = () => {
      if (isPro() || w <= save.proAsk) { start(); return; }
      save.proAsk = w;
      persist();
      openPro(start, 'No thanks', 'promo');
    };
    if (w === 1) askSave('promo', offerPro); else offerPro();
  };
  show('promotion');
  // Over the card as it opens, so Pro after "Start as …" is split from it by the player's own tap (C7).
  askReview(w);
}

function toMenu() { G = null; selBoost = null; deskEdit = null; hideAll(); openMenu(); }
function toHome() { G = null; selBoost = null; deskEdit = null; hideAll(); openHome(); }

/* ---------- my workstation: the home screen ---------- */
// deskEdit is the tray: the slot being changed, and the item being tried on the desk.
let deskEdit = null, deskCam = { x: 0, y: 0, z: 1 };
const deskShown = () => deskEdit ? Object.assign({}, save.desk.on, { [deskEdit.slot]: deskEdit.pick }) : save.desk.on;
function renderHome() {
  const D = deskBonus(save.desk.lv), i = save.unlocked, open = stageOpen(i);
  setText('wkPay', '$' + save.coins);
  $('wkStore').querySelector('b').hidden = !canBuy();
  setText('wkView', save.desk.view === 'front' ? 'Iso view' : 'Front view');
  setText('wkScore', 'Desk Score ' + deskScore(save.desk.lv) + ' / ' + DESK_MAX + ' · +' + Math.round(D.pay * 100) + '% pay · +' + D.hp + ' health · +' + Math.round(D.dmg * 100) + '% attack');
  setCta('wkPlay', open ? 'Clock in: ' + STAGES[i].name : 'Need ' + (BOSS_STARS - worldStars(STAGES[i].world)) + ' more ★');
  boostBtn('wkBoost', open && cleared(0));
  $('wkHint').hidden = save.desk.tapped;
  $('wkFoot').hidden = !!deskEdit;
  $('wkTray').hidden = !deskEdit;
  if (deskEdit) fillTray($('wkTray'), true);
  drawHomeArt();
}
function drawHomeArt() {
  const dots = deskEdit ? null : deskBuys().map(a => a.slot);
  drawWorkstation($('wkArt'), deskShown(), save.desk.view, { mark: deskEdit && deskEdit.slot, dots, cam: deskCam });
  $('wkCenter').hidden = !deskCam.x && !deskCam.y && deskCam.z === 1;
}
function openHome() { deskCam = { x: 0, y: 0, z: 1 }; show('home'); renderHome(); offerGift(); }
function refreshDesk() { if ($('benefits').hidden) renderHome(); else renderBenefits(); }
function openTray(slot) {
  deskEdit = { slot, pick: save.desk.on[slot] };
  save.desk.tapped = true;
  persist();
  selBoost = null;
  refreshDesk();
}
// The same tray on the home screen and in the store's Desk tab.
function fillTray(host, closable) {
  const { slot, pick } = deskEdit, S = DESK_SLOTS[slot], D = save.desk, I = DESK_ITEM, lv = D.lv[slot], on = D.on[slot], cap = rankMax(), world = STAGES[save.unlocked].world;
  // A Pro look has no price or levels: it is worn with Pro. While it is picked, the version button follows the item on show, or the best one owned.
  const pro = pick === DESK_PRO, best = Math.max(0, lv.map(n => n > 0).lastIndexOf(true));
  const vip = !pro && pick >= DESK_VIP, item = pro ? (on === DESK_PRO ? best : on % DESK_VIP) : pick % DESK_VIP, owned = pro ? isPro() : vip ? !!D.vip[slot][item] : lv[item] > 0;
  // The main button buys the item or levels it. A version is bought with Stock Options, needs the item, and has no levels.
  const cost = vip ? STOCK.look[item] : owned ? deskLevelCost(item, lv[item]) : I.buy[item], can = pro ? false : vip ? !owned && lv[item] > 0 : owned ? lv[item] < cap : world >= I.world[item];
  const purse = vip ? save.stock : save.coins, price = n => vip ? n + ' Stock' : '$' + n;
  const now = deskScore(D.lv), then = can ? deskScore(Object.assign({}, D.lv, { [slot]: lv.map((n, i) => i === pick ? n + 1 : n) })) : now;
  host.innerHTML = '<div class="row trayHead"><strong>' + S.name + '</strong><span class="sub">Desk Score ' + now + (then !== now ? ' → ' + then : '') + '</span>' + (closable ? '<button class="trayClose" aria-label="Close">✕</button>' : '') + '</div><div class="looks"></div>';
  const looks = host.querySelector('.looks');
  S.looks.forEach((name, i) => {
    const btn = document.createElement('button');
    btn.className = 'look' + (i === pick ? ' on' : '');
    btn.setAttribute('aria-pressed', i === pick);
    btn.innerHTML = '<canvas></canvas><strong>' + name + '</strong><small>' + (lv[i] ? 'Lv ' + lv[i] + (i === on ? ' · On' : '') : world >= I.world[i] ? '$' + I.buy[i] : WORLDS[I.world[i]].title) + '</small>';
    drawDeskIcon(btn.firstChild, slot, i, D.view);
    btn.onclick = () => { deskEdit.pick = i; refreshDesk(); };
    looks.appendChild(btn);
  });
  // The Stock Options version of the item picked above.
  const rare = document.createElement('button'), rareId = item + DESK_VIP;
  rare.className = 'look rare' + (S.pro ? ' half' : '') + (vip ? ' on' : '');
  rare.setAttribute('aria-pressed', vip);
  rare.innerHTML = '<canvas></canvas><strong>' + S.vips[item] + '</strong><small>' + (D.vip[slot][item] ? (on === rareId ? 'On' : 'Owned') : (lv[item] ? '' : 'Needs item · ') + STOCK.look[item] + ' Stock') + '</small>';
  drawDeskIcon(rare.firstChild, slot, rareId, D.view);
  rare.onclick = () => { deskEdit.pick = rareId; refreshDesk(); };
  looks.appendChild(rare);
  if (S.pro) {
    const pb = document.createElement('button');
    pb.className = 'look rare half pro' + (pro ? ' on' : '');
    pb.setAttribute('aria-pressed', pro);
    pb.innerHTML = '<canvas></canvas><strong>' + S.pro + '</strong><small>' + (isPro() ? (on === DESK_PRO ? 'On' : 'Pro look') : '<b class="proTag">PRO</b> Looks only') + '</small>';
    drawDeskIcon(pb.firstChild, slot, DESK_PRO, D.view);
    pb.onclick = () => { deskEdit.pick = DESK_PRO; refreshDesk(); };
    looks.appendChild(pb);
  }
  const acts = closable ? document.createElement('div') : $('bAct');
  acts.className = 'trayActs';
  acts.innerHTML = '';
  if (owned && pick !== on) {
    const use = document.createElement('button');
    use.textContent = 'Use this';
    use.onclick = () => { D.on[slot] = pick; persist(); SOUNDS.crate(); refreshDesk(); };
    acts.appendChild(use);
  }
  if (pro) {
    if (!isPro()) {
      const get = document.createElement('button');
      get.className = 'cta';
      get.textContent = getProText();
      get.onclick = () => openPro(refreshDesk, null, 'item');
      acts.appendChild(get);
    }
  } else {
    const act = document.createElement('button');
    act.className = 'cta';
    const blocked = vip ? (owned ? 'Owned' : 'Buy ' + S.looks[item] + ' first') : owned ? (cap < DESK_CAP ? 'Max for title' : 'Max level') : WORLDS[I.world[item]].title + ' unlocks this';
    act.textContent = !can ? blocked : purse < cost ? (vip ? 'Need ' + (cost - purse) + ' more Stock' : 'Need $' + (cost - purse) + ' more') : (owned ? 'Level up' : 'Buy') + ' · ' + price(cost);
    act.disabled = !can || purse < cost;
    act.onclick = () => confirmBuy((owned ? 'Level up ' : 'Buy ') + (vip ? S.vips[item] : S.looks[item]) + '?', owned ? 'Level ' + lv[item] + ' → ' + (lv[item] + 1) + '. More Desk Score.' : 'Goes on your desk right away.', price(cost), () => {
      if ((vip ? save.stock : save.coins) < cost) return;
      if (vip) { save.stock -= cost; D.vip[slot][item] = 1; }
      else { save.coins -= cost; lv[item]++; }
      if (!owned) D.on[slot] = pick;
      persist();
      track('spend', { kind: 'desk', item: slot + ':' + item + (vip ? ':vip' : ':lv' + lv[item]), cost, currency: vip ? 'stock' : 'pay', balance: vip ? save.stock : save.coins });
      (owned ? SOUNDS.crate : SOUNDS.power)();
      refreshDesk();
    });
    acts.appendChild(act);
  }
  if (closable) host.appendChild(acts);
  if (closable) host.querySelector('.trayClose').onclick = () => { deskEdit = null; renderHome(); };
}
/* Drag to look around, pinch or scroll to zoom. A tap still opens an item, and a drag never does. */
const deskTouches = new Map();
let deskMoved = 0, deskDragged = false, deskDrawQueued = false;
function moveDeskCam(dx, dy, zoom, px, py) {
  const art = $('wkArt'), w = art.clientWidth, h = art.clientHeight, s = art.deskScale, z = Math.max(0.7, Math.min(2.6, deskCam.z * zoom));
  // Keep the point under the fingers in place while zooming.
  const k = 1 / s - 1 / (s * z / deskCam.z);
  deskCam = deskCamLimit({ x: deskCam.x - dx / s + (px - w / 2) * k, y: deskCam.y - dy / s + (py - h / 2) * k, z }, save.desk.view, w, h);
  if (deskDrawQueued) return;
  deskDrawQueued = true;
  requestAnimationFrame(() => { deskDrawQueued = false; if (!$('home').hidden) drawHomeArt(); });
}
$('wkArt').addEventListener('pointerdown', e => {
  if (!deskTouches.size) { deskMoved = 0; deskDragged = false; }
  deskTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { $('wkArt').setPointerCapture(e.pointerId); } catch (_) { /* older browsers */ }
});
$('wkArt').addEventListener('pointermove', e => {
  const p = deskTouches.get(e.pointerId);
  if (!p) return;
  const rc = $('wkArt').getBoundingClientRect(), other = [...deskTouches.entries()].find(t => t[0] !== e.pointerId);
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  if (other) {
    const q = other[1], was = Math.hypot(p.x - q.x, p.y - q.y), now = Math.hypot(e.clientX - q.x, e.clientY - q.y);
    deskDragged = true;
    if (was > 0) moveDeskCam(dx / 2, dy / 2, now / was, (e.clientX + q.x) / 2 - rc.left, (e.clientY + q.y) / 2 - rc.top);
  } else {
    deskMoved += Math.hypot(dx, dy);
    if (deskMoved > 8) deskDragged = true;
    if (deskDragged) moveDeskCam(dx, dy, 1, 0, 0);
  }
  p.x = e.clientX;
  p.y = e.clientY;
});
const endDeskTouch = e => { deskTouches.delete(e.pointerId); };
$('wkArt').addEventListener('pointerup', endDeskTouch);
$('wkArt').addEventListener('pointercancel', endDeskTouch);
$('wkArt').addEventListener('wheel', e => {
  e.preventDefault();
  const rc = $('wkArt').getBoundingClientRect();
  moveDeskCam(0, 0, e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX - rc.left, e.clientY - rc.top);
}, { passive: false });
$('wkCenter').onclick = () => { deskCam = { x: 0, y: 0, z: 1 }; drawHomeArt(); };
$('wkArt').onclick = e => {
  if (deskDragged) { deskDragged = false; return; }
  const hit = deskHit($('wkArt'), e);
  if (hit) openTray(hit.slot);
  else if (deskEdit) { deskEdit = null; renderHome(); }
};
$('wkView').onclick = () => { save.desk.view = save.desk.view === 'front' ? 'iso' : 'front'; deskCam = { x: 0, y: 0, z: 1 }; persist(); renderHome(); };
$('wkPlay').onclick = () => {
  const i = save.unlocked;
  if (!stageOpen(i)) { hide('home'); selStage = i; openMenu(); return; }
  startStage(i, i === 0 && !save.tutDone);
};
$('wkBoost').onclick = () => openBoostSheet(STAGES[save.unlocked].world, renderHome);
$('wkRoad').onclick = () => { selBoost = null; hide('home'); selStage = save.unlocked; openMenu(); };
$('wkStore').onclick = () => openBenefits('home');
$('wkSettings').onclick = () => { hide('home'); setNote(''); renderSettings(); show('settings'); };
addEventListener('resize', () => { if (!$('home').hidden) renderHome(); });

/* ---------- career map ---------- */
let selStage = 0, selWorld = -1, mapSeen = save.unlocked, mapKey = '', mapPts = [];
const MAP = { gap: 136, top: 150, bottom: 118, wall: 92, door: 97 };
// Every stage in one road, stage 1 at the bottom. The road also passes through each world's door.
function mapPoints(w) {
  const h = MAP.top + (STAGES.length - 1) * MAP.gap + (WORLDS.length - 1) * MAP.wall + MAP.bottom, pts = [], road = [];
  let y = h - MAP.bottom;
  STAGES.forEach((s, i) => {
    const p = { x: s.promo ? w / 2 : w * (0.5 + 0.25 * Math.sin(i * 1.15 + 0.5)), y };
    pts.push(p);
    road.push(p);
    if (s.promo) road.push({ x: w / 2, y: i === STAGES.length - 1 ? 34 : y - MAP.door });
    y -= MAP.gap + (s.promo ? MAP.wall : 0);
  });
  return { h, pts, road };
}
function updatePlay() {
  const canPlay = stageOpen(selStage);
  $('mPlay').disabled = !canPlay;
  setCta('mPlay', canPlay ? 'Clock in: ' + STAGES[selStage].name : 'Need ' + (BOSS_STARS - worldStars(STAGES[selStage].world)) + ' more ★');
  const s = STAGES[selStage];
  $('mGoals').innerHTML = s.promo ? '<span>Boss: ' + BOSSES[s.bosses[0].id].name + '. No stars.</span>' : ['Clock out', s.starGoal + ' tasks', 'Half health'].map(t => '<span><b>★</b> ' + t + '</span>').join('');
  $('mapNodes').querySelectorAll('.node').forEach((el, k) => el.classList.toggle('sel', k === selStage));
  renderBoosts();
  renderDrawer();
}

// The stage panel drops down while you swipe the road, so the map gets the screen. The handle or a tap on a stage brings it back.
let drawerShut = false, swipeFrom = null;
function renderDrawer() {
  const btn = $('mDrawer');
  $('mDrawerBody').hidden = drawerShut;
  btn.classList.toggle('closed', drawerShut);
  btn.setAttribute('aria-expanded', !drawerShut);
  btn.setAttribute('aria-label', drawerShut ? 'Show stage panel' : 'Hide stage panel');
  setText('mDrawer', drawerShut ? '▲ ' + STAGES[selStage].name : '▼');
}
function setDrawer(shut) {
  drawerShut = shut;
  swipeFrom = null;
  renderDrawer();
}

/* ---------- start boosts ---------- */
// A boost is picked on a sheet and paid for there. It waits in the save for the next stage, so closing the app never loses it.
let selBoost = null, resBoostWorld = -1, sheetWorld = 0, sheetDone = null;
function boostBtn(id, can) {
  const el = $(id);
  el.hidden = !can && !save.boost;
  el.disabled = !!save.boost;
  el.textContent = save.boost ? 'Boost ready: ' + BOOSTS[save.boost].name : 'Need a boost?';
}
function renderBoosts() { boostBtn('mBoost', cleared(0) && stageOpen(selStage)); }
function openBoostSheet(w, done) {
  sheetWorld = w; sheetDone = done; selBoost = null;
  fillBoostSheet();
  show('boostSheet');
}
function fillBoostSheet() {
  const list = $('bsList'), w = sheetWorld;
  list.innerHTML = '';
  for (const id in BOOSTS) {
    const B = BOOSTS[id], c = boostCost(id, w), btn = document.createElement('button');
    btn.className = 'benefit boostRow' + (id === selBoost ? ' on' : '');
    btn.disabled = save.coins < c;
    btn.setAttribute('aria-pressed', id === selBoost);
    btn.innerHTML = '<div><strong>' + B.name + '</strong><span>' + B.hint + '</span></div><span class="pay">$' + c + '</span>';
    btn.onclick = () => { selBoost = id; fillBoostSheet(); };
    list.appendChild(btn);
  }
  $('bsYes').disabled = !selBoost;
  $('bsYes').textContent = selBoost ? 'Buy · $' + boostCost(selBoost, w) : 'Pick a boost';
}
$('bsYes').onclick = () => {
  const c = selBoost ? boostCost(selBoost, sheetWorld) : 0;
  if (!selBoost || save.coins < c || save.boost) return;
  save.coins -= c;
  save.boost = selBoost;
  selBoost = null;
  persist();
  track('spend', { kind: 'boost', item: save.boost, cost: c, currency: 'pay', balance: save.coins });
  SOUNDS.power();
  hide('boostSheet');
  if (sheetDone) sheetDone();
};
$('bsNo').onclick = () => { selBoost = null; hide('boostSheet'); };

/* ---------- daily gift ---------- */
const dayNumber = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5); };
function offerGift() {
  const today = dayNumber(), world = STAGES[save.unlocked].world, due = save.tutDone && giftDue(save.gift, today, world);
  if (!due) return;
  $('gDays').innerHTML = DAILY_GIFT.map((p, i) => '<li class="' + (i < due.day - 1 ? 'got' : i === due.day - 1 ? 'now' : '') + '">$' + giftPay(i + 1, world) + '</li>').join('');
  setText('gDay', 'Day ' + due.day + ' of ' + DAILY_GIFT.length);
  setText('gPay', '+$' + due.pay + (due.stock ? ' · +' + due.stock + ' Stock' : ''));
  $('gTake').onclick = () => {
    save.coins += due.pay;
    save.stock += due.stock;
    save.gift = { last: today, day: due.day };
    persist();
    cloudSync(); // Upload now, so clearing app data can't take the same day's gift again.
    track('earn', { source: 'gift', day: due.day, amount: due.pay, stock: due.stock, currency: 'pay', balance: save.coins });
    SOUNDS.crate();
    hide('gift');
    if ($('home').hidden) renderMenu(); else renderHome();
  };
  show('gift');
}
// The header follows the world in view.
function renderMapHead() {
  const W = WORLDS[selWorld], list = worldStages(selWorld), done = list.filter(cleared).length, stars = worldStars(selWorld);
  const boss = STAGES[list[list.length - 1]], nextW = WORLDS[selWorld + 1], left = list.length - done;
  setText('mTitle', W.title);
  setText('mSub', done === list.length ? 'Promoted ✓' : (list[0] > save.unlocked ? 'Locked · ' : '') + left + (left === 1 ? ' stage' : ' stages') + ' to ' + (nextW ? nextW.title : 'the door'));
  $('mFill').style.width = done / list.length * 100 + '%';
  setText('mStars', '★ ' + stars + ' / ' + (list.length - 1) * 3);
  setText('mGate', stars >= BOSS_STARS ? 'Boss unlocked' : BOSS_STARS + ' ★ for ' + BOSSES[boss.bosses[0].id].name);
  $('mPrev').disabled = selWorld <= 0;
  $('mNext').disabled = selWorld >= WORLDS.length - 1;
}
// Call this only while the menu is showing, because it measures the screen.
function renderMenu() {
  drawerShut = false;
  swipeFrom = null;
  selStage = Math.max(0, Math.min(selStage, save.unlocked));
  $('mBenefits').querySelector('b').hidden = !canBuy();
  setText('mPay', '$' + save.coins);

  const road = $('road'), map = $('map'), w = map.clientWidth || 360, { h, pts, road: path } = mapPoints(w);
  mapPts = pts;
  map.style.height = h + 'px';
  const key = [w, save.unlocked].join();
  if (key !== mapKey) { drawCareerMap($('mapArt'), w, h, pts, path, save.unlocked); mapKey = key; }

  const nodes = $('mapNodes'), fresh = save.unlocked > mapSeen;
  if (fresh && stageOpen(save.unlocked)) selStage = save.unlocked;
  selWorld = STAGES[selStage].world;
  renderMapHead();
  nodes.innerHTML = '';
  STAGES.forEach((s, i) => {
    const open = stageOpen(i), b = s.bosses[0], el = document.createElement('div'), n = save.best[i] || 0;
    el.className = ['node', s.promo ? 'boss' : b ? 'mid' : '', s.marked ? 'event' : '', cleared(i) ? 'done' : '', open ? '' : 'locked', i === save.unlocked && open ? 'now' : '', fresh && i === save.unlocked ? 'pop' : ''].join(' ');
    el.style.left = pts[i].x + 'px';
    const R = s.promo ? 43 : b ? 37 : 32;
    el.style.top = pts[i].y - R + 'px';
    const flag = b ? '<b class="flag">' + (s.promo ? 'BOSS' : 'MID-BOSS') + '</b>' : s.marked ? '<b class="flag">EVENT</b>' : '';
    const small = b ? '<small>' + BOSSES[b.id].name + '</small>' : '';
    const gate = s.promo && !open && i <= save.unlocked ? '<small>★ ' + worldStars(s.world) + ' / ' + BOSS_STARS + '</small>' : '';
    const rating = !s.promo && cleared(i) ? '<span class="stars">' + '★'.repeat(n) + '☆'.repeat(3 - n) + '</span>' : '';
    el.innerHTML = '<button class="disc" aria-label="Stage ' + s.num + ': ' + s.name + '">' + s.num + (i === save.unlocked && open ? '<i class="me"></i>' : '') + '</button><div class="tag">' + flag + '<strong>' + s.name + '</strong>' + small + gate + rating + '</div>';
    el.querySelector('.disc').onclick = () => {
      if (i > save.unlocked) return;
      selStage = i;
      setDrawer(false);
      updatePlay();
      // The panel coming back must not cover the stage just tapped.
      const road = $('road'), low = pts[i].y + 80 - road.clientHeight;
      if (road.scrollTop < low) road.scrollTop = low;
      swipeFrom = null;
    };
    nodes.appendChild(el);
  });
  updatePlay();

  // Bring the chosen stage into view, walking up from the last one after an unlock.
  const spot = i => Math.max(0, pts[i].y - road.clientHeight / 2);
  if (fresh && !matchMedia('(prefers-reduced-motion: reduce)').matches) glideRoad(spot(mapSeen), spot(save.unlocked));
  else road.scrollTop = spot(selStage);
  mapSeen = save.unlocked;
}
function glideRoad(from, to) {
  const road = $('road'), start = performance.now(), secs = 0.8;
  swipeFrom = null;
  road.scrollTop = from;
  const step = now => {
    const k = Math.min(1, (now - start) / 1000 / secs);
    road.scrollTop = from + (to - from) * k * (2 - k);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function openMenu() { show('menu'); renderMenu(); offerGift(); }
addEventListener('resize', () => { if (!$('menu').hidden) renderMenu(); });
$('road').addEventListener('scroll', () => {
  const road = $('road'), mid = road.scrollTop + road.clientHeight / 2;
  let near = 0;
  mapPts.forEach((p, i) => { if (Math.abs(p.y - mid) < Math.abs(mapPts[near].y - mid)) near = i; });
  if (mapPts.length && STAGES[near].world !== selWorld) { selWorld = STAGES[near].world; renderMapHead(); }
  if (swipeFrom !== null && !drawerShut && Math.abs(road.scrollTop - swipeFrom) > 12) setDrawer(true);
}, { passive: true });
// Only a real swipe, wheel or scrollbar drag drops the panel, never the map scrolling by itself.
for (const ev of ['touchstart', 'pointerdown', 'wheel']) $('road').addEventListener(ev, () => { if (swipeFrom === null) swipeFrom = $('road').scrollTop; }, { passive: true });
$('mDrawer').onclick = () => setDrawer(!drawerShut);
function jumpWorld(d) {
  const road = $('road');
  selWorld += d;
  renderMapHead();
  glideRoad(road.scrollTop, Math.max(0, mapPts[WORLDS[selWorld].first].y - road.clientHeight / 2));
}
$('mPrev').onclick = () => jumpWorld(-1);
$('mNext').onclick = () => jumpWorld(1);
$('mBoost').onclick = () => openBoostSheet(STAGES[selStage].world, () => { renderBoosts(); setText('mPay', '$' + save.coins); $('mBenefits').querySelector('b').hidden = !canBuy(); });
$('mPlay').onclick = () => {
  startStage(selStage, selStage === 0 && !save.tutDone);
};
$('mBenefits').onclick = () => openBenefits('menu');
$('mHome').onclick = toHome;

/* ---------- company store ---------- */
// Every buy asks first, so a stray tap never spends.
let confirmYes = null;
function confirmBuy(title, detail, cost, yes) {
  setText('cfTitle', title);
  setText('cfDetail', detail);
  setText('cfPrice', cost);
  confirmYes = yes;
  show('confirm');
}
$('cfYes').onclick = () => { hide('confirm'); const f = confirmYes; confirmYes = null; if (f) f(); };
$('cfNo').onclick = () => { hide('confirm'); confirmYes = null; };

/* ---------- Pro ---------- */
// Reached from the Store, a locked Pro item, the death and result screens, and once after each promotion.
let proBack = null;
const proSkins = () => Object.keys(SKINS).filter(id => SKINS[id].pro);
const proLooks = () => Object.keys(DESK_SLOTS).filter(s => DESK_SLOTS[s].pro);
// from: where the player came from, for the pro_view event.
function openPro(back, closeText, from) {
  if (from && !isPro()) track('pro_view', { from });
  proBack = back || null;
  renderPro(closeText || 'Not now');
  show('proSheet');
}
function renderPro(closeText) {
  const pro = isPro(), N = native();
  setText('proTitle', pro ? 'You have Pro' : 'Desk Rush Pro');
  $('proRows').innerHTML = ['Revive without an ad', 'Double pay without an ad, still ' + DOUBLE_PAY_DAY + ' a day', proSkins().length + ' Pro skins and ' + proLooks().length + ' Pro desk looks']
    .map(r => '<li class="ok"><span>✓</span>' + r + '</li>').join('');
  setText('proNote', pro ? 'Thanks for supporting Desk Rush.' : 'One-time purchase. Looks only: pay and power stay the same for everyone.' + (N && N.buyPro || !TESTS_OK ? '' : ' Test build: Pro is free here.'));
  setText('proBuy', getProText());
  $('proBuy').hidden = $('proRestore').hidden = pro;
  setText('proClose', pro ? 'Done' : closeText || $('proClose').textContent);
}
function closePro() { hide('proSheet'); const f = proBack; proBack = null; if (f) f(); }
$('proBuy').onclick = () => buyPro(r => {
  track('pro_buy', { ok: r === 'ok', result: r });
  renderPro();
  if (proMsg(r)) setText('proNote', proMsg(r));
  if (r === 'ok') { SOUNDS.power(); askSave('pro', () => {}); }
});

/* ---------- save prompt ---------- */
// One skippable prompt after the first promotion and after a purchase. Never during play, and never when signed in.
let saveThen = null;
function askSave(reason, then) {
  if (signedIn() || save.saveAsked.includes(reason)) { then(); return; }
  save.saveAsked.push(reason);
  persist();
  saveThen = then;
  setText('spText', 'Sign in with Google Play Games to get your career back on a new phone. You can do this later in Settings.');
  show('savePrompt');
}
function closeSave() { hide('savePrompt'); const f = saveThen; saveThen = null; if (f) f(); }
$('spYes').onclick = () => signIn(ok => { if (ok) closeSave(); else setText('spText', signInFailText()); });
$('spNo').onclick = closeSave;

/* ---------- cloud save (C6) ---------- */
// The app keeps one copy of the save in Google Play and uploads it itself. It hands the game the cloud save
// only when another phone changed it since this phone last synced. pickSave (save.js) decides, or the player
// does, and the app uploads nothing until the game answers through cloudChosen.
let cloudWaiting = null, cloudTimer = 0, cloudPicked = '';
// Never during a stage or another card: wait for My Desk or the stages map on its own. A cloud save that simply
// wins may also load during a story with no stage running, so a new phone skips the intro instead of playing it first.
const CLOUD_OK = ['home', 'menu'];
const cloudCalm = pick => {
  const ok = pick === 'cloud' ? CLOUD_OK.concat('storyUi') : CLOUD_OK;
  return !G && ok.some(id => !$(id).hidden) && SCREENS.every(id => ok.includes(id) || $(id).hidden);
};
window.onCloudSave = json => {
  let cloud = null;
  try { cloud = json ? migrateSave(JSON.parse(json)) : null; } catch (e) { cloud = null; }
  const pick = pickSave(save, cloud);
  track('cloud_pick', { pick });
  if (pick === 'local') { cloudChosen('local'); return; }
  cloudWaiting = { cloud, pick };
  clearInterval(cloudTimer);
  cloudTimer = setInterval(cloudTry, 500);
  cloudTry();
};
function cloudTry() {
  if (!cloudWaiting || !cloudCalm(cloudWaiting.pick)) return;
  clearInterval(cloudTimer);
  const { cloud, pick } = cloudWaiting;
  cloudWaiting = null;
  if (pick === 'cloud') useCloud(cloud); else openCloudPick(cloud);
}
function cloudChosen(which) { const N = native(); try { if (N && N.cloudChosen) N.cloudChosen(which); } catch (e) { /* the app keeps waiting and asks again next start */ } }
// The cloud career replaces this one. The app keeps the replaced save in a file until the next upload.
// Pro stays as the store last said. Reloading redraws every screen from the new save.
function useCloud(cloud) {
  cloud.pro = save.pro;
  save = cloud;
  persist();
  cloudChosen('cloud');
  location.reload();
}
function cloudRow(id, name, s) {
  const sum = saveSummary(s), when = s.at ? new Date(s.at).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
  return `<button class="benefit boostRow cpRow${cloudPicked === id ? ' on' : ''}" data-pick="${id}"><strong>${name}</strong>Stage ${sum.stage} · ${sum.title} · ${sum.stars}★ · $${s.coins | 0}${when ? '<br><span>Saved ' + when + '</span>' : ''}</button>`;
}
function openCloudPick(cloud) {
  cloudPicked = '';
  const render = () => {
    $('cpList').innerHTML = cloudRow('local', 'This phone', save) + cloudRow('cloud', 'Google Play', cloud);
    $('cpList').querySelectorAll('button').forEach(b => { b.onclick = () => { cloudPicked = b.dataset.pick; render(); }; });
    $('cpKeep').disabled = !cloudPicked;
  };
  render();
  $('cpKeep').onclick = () => {
    if (!cloudPicked) return;
    hide('cloudPick');
    track('cloud_pick', { pick: 'player_' + cloudPicked });
    if (cloudPicked === 'cloud') useCloud(cloud); else cloudChosen('local');
  };
  show('cloudPick');
}
// After a stage ends: the app uploads the newest save if this phone has synced.
function cloudSync() { const N = native(); try { if (N && N.cloudSync) N.cloudSync(); } catch (e) { /* uploads again when the app goes to the background */ } }
$('proRestore').onclick = () => restorePro(r => { if (r === 'ok') renderPro(); setText('proNote', proMsg(r, true)); });
$('proClose').onclick = closePro;

let benefitsBack = 'menu', storeTab = 'up';
function openBenefits(from) {
  benefitsBack = from;
  hide(from);
  show('benefits');
  openStoreTab(storeTab);
}
function openStoreTab(tab) {
  storeTab = tab;
  renderStoreTab();
  $('bList').scrollTop = 0;
}
// Rebuilding the list on a tap must not move it. Only opening the store or changing tab goes back to the top.
function renderBenefits() {
  const list = $('bList'), y = list.scrollTop;
  renderStoreTab();
  list.scrollTop = y;
}
function renderStoreTab() {
  setText('bPay', '$' + save.coins);
  setText('bStock', save.stock + ' Stock Options · from 3★ stages and promotions');
  $('bPro').innerHTML = isPro() ? '<span><b class="proTag">PRO</b> You have Pro. Pro looks are free to wear</span>' : '<span><b class="proTag">PRO</b> No ads, plus Pro skins and desk looks</span><strong>' + proPrice() + '</strong>';
  $('tUp').classList.toggle('on', storeTab === 'up');
  $('tSkins').classList.toggle('on', storeTab === 'skins');
  $('tBoosts').classList.toggle('on', storeTab === 'boosts');
  $('tDesk').classList.toggle('on', storeTab === 'desk');
  $('bStats').hidden = storeTab !== 'up';
  // The Desk tab's Buy or Level up stays pinned at the bottom, so it never needs a scroll.
  $('bAct').hidden = storeTab !== 'desk';
  $('bAct').innerHTML = '';
  if (storeTab === 'skins') { renderSkins(); return; }
  if (storeTab === 'boosts') { renderBoostInfo(); return; }
  if (storeTab === 'desk') { renderDeskTab(); return; }
  const U = save.up, T = TUNE, M = rankMax(), D = deskBonus(save.desk.lv);
  $('bStats').innerHTML = statRows([['Health', T.player.hp + 20 * U.hp + D.hp], ['Attack', Math.round(T.shot.dmg * (1 + 0.12 * U.dmg) * (1 + D.dmg))], ['Speed', Math.round(T.player.speed * (1 + 0.05 * U.speed))]]);
  const list = $('bList');
  list.innerHTML = '';
  for (const u of UPGRADES) {
    const lv = save.up[u.id], c = upgradeCost(u, lv), max = lv >= M;
    const row = document.createElement('div');
    row.className = 'benefit';
    row.innerHTML = `<div><strong>${u.name}</strong><span>${u.per}</span><div class="pips">${'■'.repeat(lv)}${'□'.repeat(Math.max(0, M - lv))}</div></div>`;
    const btn = document.createElement('button');
    btn.textContent = max ? 'Max' : '$' + c;
    btn.disabled = max || save.coins < c;
    btn.onclick = () => confirmBuy('Upgrade ' + u.name + '?', 'Level ' + lv + ' → ' + (lv + 1) + '. ' + u.per, '$' + c, () => {
      if (save.coins < c) return;
      save.coins -= c; save.up[u.id]++; persist(); SOUNDS.power(); renderBenefits();
      track('spend', { kind: 'upgrade', item: u.id + ':lv' + save.up[u.id], cost: c, currency: 'pay', balance: save.coins });
    });
    row.appendChild(btn);
    list.appendChild(row);
  }
}
function renderDeskTab() {
  if (!deskEdit) { const n = deskNext()[0], slot = n ? n.slot : deskSlots[0]; deskEdit = { slot, pick: save.desk.on[slot] }; }
  $('bList').innerHTML = '<canvas id="bArt" class="storeArt"></canvas><div class="sub">Tap an item to change it</div><div id="bTray" class="tray"></div>';
  drawWorkstation($('bArt'), deskShown(), save.desk.view, { mark: deskEdit.slot });
  $('bArt').onclick = e => { const hit = deskHit($('bArt'), e); if (hit) openTray(hit.slot); };
  fillTray($('bTray'), false);
}
// Information only: boosts are picked from Need a boost? on the map or the result card.
function renderBoostInfo() {
  const w = STAGES[save.unlocked].world;
  $('bList').innerHTML = Object.keys(BOOSTS).map(id => '<div class="benefit"><div><strong>' + BOOSTS[id].name + '</strong><span>' + BOOSTS[id].hint + '</span></div><strong>$' + boostCost(id, w) + '</strong></div>').join('')
    + '<p class="none">Lasts one stage. Tap Need a boost? on the map or after a stage.</p>';
}
function renderSkins() {
  const list = $('bList');
  list.innerHTML = '';
  for (const id in SKINS) {
    const S = SKINS[id], open = skinOpen(id), worn = save.skin === id;
    const row = document.createElement('div');
    row.className = 'benefit skin';
    row.innerHTML = '<canvas></canvas><div><strong>' + S.name + '</strong>' + (S.pro ? '<span><b class="proTag">PRO</b> Looks only</span>' : !open && S.promo !== undefined ? '<span>Finish ' + WORLDS[S.promo].title + '</span>' : '') + '</div>';
    drawSkinIcon(row.firstChild, id);
    const btn = document.createElement('button');
    btn.textContent = worn ? 'Worn' : open ? 'Wear' : S.pro ? 'Get Pro' : S.stock ? S.stock + ' Stock' : S.cost ? '$' + S.cost : 'Locked';
    btn.disabled = worn || (!open && !S.pro && (S.stock ? save.stock < S.stock : !S.cost || save.coins < S.cost));
    const wear = () => {
      if (!open) {
        if (S.stock ? save.stock < S.stock : save.coins < S.cost) return;
        if (S.stock) save.stock -= S.stock; else save.coins -= S.cost;
        save.skins.push(id);
        track('spend', { kind: 'skin', item: id, cost: S.stock || S.cost, currency: S.stock ? 'stock' : 'pay', balance: S.stock ? save.stock : save.coins });
      }
      save.skin = heroSkin = id;
      persist();
      SOUNDS.power();
      renderBenefits();
    };
    // Wearing an owned skin is free, so only a buy asks first.
    btn.onclick = () => open ? wear() : S.pro ? openPro(renderBenefits, null, 'item') : confirmBuy('Buy ' + S.name + '?', 'A new look. You wear it right away.', S.stock ? S.stock + ' Stock' : '$' + S.cost, wear);
    row.appendChild(btn);
    list.appendChild(row);
  }
}
$('bPro').onclick = () => openPro(renderBenefits, null, 'store');
$('tUp').onclick = () => openStoreTab('up');
$('tSkins').onclick = () => openStoreTab('skins');
$('tBoosts').onclick = () => openStoreTab('boosts');
$('tDesk').onclick = () => { deskEdit = null; openStoreTab('desk'); };
$('bClose').onclick = () => {
  hide('benefits');
  deskEdit = null;
  if (benefitsBack === 'result') { $('resBenefits').querySelector('b').hidden = !canBuy(); boostBtn('resBoost', resBoostWorld >= 0 && cleared(0)); show('result'); } else if (benefitsBack === 'home') openHome(); else openMenu();
};
$('resBenefits').onclick = () => openBenefits('result');
$('resMenu').onclick = toMenu;
$('resDesk').onclick = toHome;

/* ---------- settings ---------- */
let resetArmed = false;
function renderSettings() {
  const mode = MODES[save.mode];
  setText('sMode', 'Difficulty: ' + mode.name + ' · ' + Math.round(mode.pay * 100) + '% pay');
  setText('sSound', 'Sound: ' + (save.sound ? 'On' : 'Off'));
  setText('sReset', resetArmed ? 'Tap again to erase everything' : 'Reset progress');
  setText('sSave', signedIn() ? 'Progress saved to Google Play' : 'Save progress: sign in');
  setText('sRestore', isPro() ? 'Restore purchase · Pro is on' : 'Restore purchase');
  // Ad choices only where the rules need it (C3): the consent card in the EEA, UK and Switzerland,
  // "Do not sell or share my data" in the US, and nothing elsewhere (or on the plain web).
  const N = native(), cs = consentInfo();
  $('sAds').hidden = cs.region === 'other';
  setText('sAds', cs.region === 'us' ? 'Do not sell or share my data: ' + (cs.doNotSell ? 'On' : 'Off') : 'Ad choices');
  $('sRate').hidden = !(N && N.openListing); // the app only: the Play page
  setText('sVer', appVersion());
  // Test builds only (web, debug app): switch Pro off and on, and pick what the fake ad answers, until the app has its own store and ads.
  $('sTest').hidden = !TESTS_OK || !!(N && N.buyPro && N.showRewarded);
  setText('sTestPro', 'Test: Pro ' + (isPro() ? 'on' : 'off'));
  setText('sTestAd', 'Test ad: ' + AD_NAMES[adForce]);
  $('sTestRegionRow').hidden = $('sTest').hidden || !!(N && N.consentInfo);
  setText('sTestRegion', 'Test region: ' + (!fakeConsent ? 'India' : fakeConsent.region === 'us' ? 'US' : 'Europe, ' + ({ yes: 'accepted', no: 'declined' }[fakeConsent.answer] || 'not asked')));
}
// Web test builds: India (no choices) → Europe declined → Europe accepted → US.
$('sTestRegion').onclick = () => {
  const c = fakeConsent;
  fakeConsent = !c ? { region: 'gdpr', answer: 'no', doNotSell: false } : c.region === 'gdpr' && c.answer === 'no' ? { region: 'gdpr', answer: 'yes', doNotSell: false } : c.region === 'gdpr' ? { region: 'us', answer: '', doNotSell: false } : null;
  renderSettings();
  setNote('Region is now: ' + $('sTestRegion').textContent.replace('Test region: ', '') + '. Resets when the page reloads.');
};
const AD_NAMES = { watched: 'watched', closed: 'closed early', offline: 'offline', noad: 'no ad' }, AD_TESTS = Object.keys(AD_NAMES);
$('sTestPro').onclick = () => { setPro(!isPro()); if (!isPro()) save.proAsk = 0; persist(); setNote(isPro() ? 'Pro is on.' : 'Pro is off. Pro looks were taken off, and promotions will offer Pro again.'); renderSettings(); };
$('sTestAd').onclick = () => { adForce = AD_TESTS[(AD_TESTS.indexOf(adForce) + 1) % AD_TESTS.length]; setNote('Ads now answer: ' + AD_NAMES[adForce] + '. Resets when the page reloads.'); renderSettings(); };
const setNote = t => { setText('sNote', t || ''); $('sNote').hidden = !t; };
$('sSave').onclick = () => { if (signedIn()) return; signIn(ok => { setNote(ok ? 'Signed in. Your career is saved to Google Play.' : signInFailText()); renderSettings(); }); };
$('sRate').onclick = openListing;
$('sRestore').onclick =() => restorePro(r => { setNote(proMsg(r, true)); renderSettings(); });
$('sAds').onclick = () => {
  const c = consentInfo();
  if (c.region === 'us') {
    setDoNotSell(!c.doNotSell);
    setNote(!c.doNotSell ? 'Our ad partners will not sell or share your data.' : 'Ads may use your data again.');
    renderSettings();
    return;
  }
  openConsent(() => { setNote(consentInfo().answer === 'yes' ? 'Ads and stats are on.' : 'Ads and stats are off. Revives cost pay.'); renderSettings(); });
};
$('sMode').onclick = () => {
  const all = Object.keys(MODES);
  save.mode = all[(all.indexOf(save.mode) + 1) % all.length];
  persist();
  renderSettings();
};
$('sSound').onclick = () => { save.sound = !save.sound; persist(); initAudio(); renderSettings(); };
$('sStory').onclick = () => { hide('settings'); playStory(toHome); };
$('sReset').onclick = () => {
  if (!resetArmed) { resetArmed = true; renderSettings(); return; }
  resetArmed = false;
  const sound = save.sound;
  // A purchase is not progress, so Pro stays.
  save = Object.assign(freshSave(), { sound, storySeen: true, pro: save.pro });
  heroSkin = save.skin;
  selBoost = null;
  persist();
  renderSettings();
};
$('sBack').onclick = () => { resetArmed = false; hide('settings'); openHome(); };

/* ---------- pause and death ---------- */
$('pauseBtn').onclick = togglePause;
$('resume').onclick = togglePause;
$('quit').onclick = () => { paused = false; hide('pause'); finishGame(G, false); endRun(false, 'quit'); };
$('revive').onclick = () => {
  const go = via => { hide('death'); reviveGame(G); track('revive', { via }); };
  if (isPro()) { go('pro'); return; }
  if (adsOff()) {
    const cost = revivePrice(G.stageIdx);
    if (save.coins < cost) return;
    save.coins -= cost;
    persist();
    track('spend', { kind: 'revive', item: 'revive', cost, currency: 'pay', balance: save.coins });
    go('pay');
    return;
  }
  // No ad while online revives free. Offline asks for internet, with Retry. Stopping the ad early gives nothing.
  rewardedAd('revive', r => { if (r === 'watched' || r === 'noad') go(r === 'watched' ? 'ad' : 'free_noad'); else if (r === 'offline') showDeath(true); });
};
$('deathPro').onclick = () => openPro(() => showDeath(false), null, 'death');
setText('reviveNote', 'Back with ' + Math.round(TUNE.revive.hp * 100) + '% health');
$('giveup').onclick = () => { hide('death'); finishGame(G, false); endRun(false); };

/* ---------- story ---------- */
let story = null;
function playStory(then) {
  G = null;
  hideAll();
  story = { lines: STORY, draw: drawStory, i: 0, t: 0, then, cta: 'Clock in' };
  renderStoryUi();
  show('storyUi');
}
function playEnding() {
  G = null;
  hideAll();
  story = { lines: ENDING, draw: drawEnding, i: 0, t: 0, then: toHome, cta: 'Back to the office' };
  renderStoryUi();
  show('storyUi');
}
// A cut scene plays only once. Returns false if it has been seen, and the caller carries on as normal.
function playScene(id, panels, cta, then) {
  if (DEBUG.bot || save.scenes.includes(id)) return false;
  save.scenes.push(id);
  persist();
  G = null;
  hideAll();
  story = { lines: panels.map(p => p[1]), draw: (i, t) => drawScene(panels[i], t), i: 0, t: 0, hold: 3.2, then, cta };
  $('storyUi').classList.add('scene');
  renderStoryUi();
  show('storyUi');
  return true;
}
function renderStoryUi() {
  setText('stLine', story.lines[story.i]);
  const last = story.i === story.lines.length - 1;
  setText('stCta', story.cta);
  $('stCta').hidden = !last;
  $('stSkip').hidden = last;
}
function storyTap() {
  if (!story || story.i >= story.lines.length - 1) return;
  story.i++;
  story.t = 0;
  renderStoryUi();
}
function storyEnd(skipped) {
  const f = story.then;
  // Only the opening story counts, not the boss and promotion scenes.
  if (!$('storyUi').classList.contains('scene') && !save.storySeen) track('story_done', { skipped: skipped === true });
  story = null;
  save.storySeen = true;
  persist();
  $('storyUi').classList.remove('scene');
  hide('storyUi');
  f();
}
$('stSkip').onclick = () => storyEnd(true);
$('stCta').onclick = storyEnd;
$('storyUi').addEventListener('pointerdown', e => { if (e.target.id === 'storyUi' || e.target.id === 'stLine') storyTap(); });

/* ---------- HUD ---------- */
// Small white icons for the running banner.
const evSvg = body => '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
const EVENT_ICONS = {
  pizza: evSvg('<path d="M3 5h18L12 22z"/><path d="M9 9h.01M15 9h.01M12 14h.01"/>'),
  drill: evSvg('<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 3-7 1 2 2 2 3-5z"/>'),
  wifi: evSvg('<path d="M2 9a15 15 0 0 1 20 0M6 13a9 9 0 0 1 12 0M10 17a3 3 0 0 1 4 0"/><path d="M3 3l18 18"/>'),
  printer: evSvg('<path d="M7 8V3h10v5M7 17H3V8h18v9h-4"/><path d="M7 14h10v7H7z"/>'),
  audit: evSvg('<path d="M6 4h12v18H6z"/><path d="M9 2h6v4H9zM9 11h6M9 16h6"/>'),
  prod: evSvg('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>'),
  dark: evSvg('<path d="M9 18h6M10 22h4M8 15a7 7 0 1 1 8 0c-1 1-1 2-1 3H9c0-1 0-2-1-3z"/><path d="M3 3l18 18"/>'),
};

function buildSegs() {
  const n = taskNeed(G), segs = $('segs');
  segs.innerHTML = '';
  for (let i = 0; i < n; i++) segs.appendChild(document.createElement('i'));
  segs.dataset.n = n;
}
function renderHud() {
  const g = G, p = g.p;
  setText('hTime', clockStr(stageK(g)));
  $('hTime').classList.toggle('held', clockHeld(g));
  $('hpFill').style.width = (p.hp / p.max * 100) + '%';
  $('hpFill').className = p.hp / p.max < 0.3 ? 'low' : '';
  setText('hpNum', Math.ceil(Math.max(0, p.hp)) + ' / ' + p.max);
  const boss = g.boss;
  $('bossBar').hidden = !boss;
  $('meter').hidden = !!g.lock;
  if (boss) {
    setText('bossName', boss.def.name);
    $('bossFill').style.width = (boss.hp / boss.max * 100) + '%';
  }
  if (!g.lock) {
    if (+$('segs').dataset.n !== taskNeed(g)) buildSegs();
    const kids = $('segs').children;
    for (let i = 0; i < kids.length; i++) kids[i].className = i < g.taskProg ? 'on' : '';
    $('segs').classList.toggle('next', powerNext(g));
    const star = g.stage.promo ? '' : ' · ★ ' + Math.min(g.taskDone, g.stage.starGoal) + '/' + g.stage.starGoal;
    setText('hGoal', (g.doorOpen ? 'Door open' : 'Door ' + Math.min(g.taskDone, g.stage.taskGoal) + '/' + g.stage.taskGoal) + star);
  }
  const v = g.ev, bar = $('evBar');
  bar.hidden = !v;
  if (v) {
    if (bar.dataset.k !== v.k) {
      bar.dataset.k = v.k;
      bar.style.background = EVENTS[v.k].col;
      $('evIcon').innerHTML = EVENT_ICONS[v.k];
      setText('evText', (EVENTS[v.k].text + '   ★   ').repeat(8));
    }
    $('evFill').style.transform = 'scaleX(' + Math.max(0, v.left / EVENTS[v.k].len) + ')';
  }
  const hint = $('hint');
  if (g.hint) { setText('hint', g.hint); hint.hidden = false; } else hint.hidden = true;
  const say = $('say');
  if (g.sayT > 0) { setText('say', g.say); say.hidden = false; } else say.hidden = true;
}

/* ---------- main loop ---------- */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (story) {
    story.t += dt;
    if (story.i < story.lines.length - 1 && story.t > (story.hold || 2.2)) storyTap();
    story.draw(story.i, story.t);
  } else if (G) {
    if (!paused && G.phase !== 'dead' && G.phase !== 'won') {
      acc += dt * DEBUG.speed;
      let n = 0;
      const maxN = 6 * DEBUG.speed;
      while (acc >= STEP && n < maxN && G.phase !== 'dead' && G.phase !== 'won') {
        acc -= STEP;
        stepGame(G, DEBUG.bot ? botInput(G) : readInput());
        n++;
        if (G.events.length) handleEvents();
        if (!G) break;
      }
      if (n >= maxN) acc = 0;
      if (G && G.tut) trackTutorial();
    }
    if (G) {
      drawGame(G, joy);
      if (!$('hud').hidden) renderHud();
      if (wonAt && performance.now() - wonAt > 900) { wonAt = 0; endRun(true); }
    }
  } else {
    if ($('home').hidden && $('menu').hidden) drawIdle(now / 1000);
  }
  requestAnimationFrame(frame);
}

/* ---------- boot ---------- */
window.__co = { get g() { return G; }, get save() { return save; }, startStage, playStory, toMenu, toHome, renderResult, endRun };
function boot() {
  if (DEBUG.stage) startStage(Math.max(0, Math.min(STAGES.length - 1, DEBUG.stage - 1)), true);
  else if (DEBUG.bot) startStage(0, true);
  else if (!save.storySeen && !DEBUG.map) playStory(() => startStage(0, true));
  else if (DEBUG.map) openMenu();
  else openHome();
}
// In the EEA, UK and Switzerland the consent card comes first, until it has been answered once (C3).
const bootConsent = consentInfo();
if (bootConsent.region === 'gdpr' && !bootConsent.answer && !DEBUG.bot && !DEBUG.stage) openConsent(boot);
else boot();
requestAnimationFrame(frame);

// Local only (the artifact link drops query options): ?shot=<name> opens one screen for test/shot.sh.
const SHOTS = {
  pro: () => openPro(),
  proOwned: () => { setPro(true); openPro(); },
  deathFree: () => { startStage(1, true); showDeath(false); },
  deathOffline: () => { startStage(1, true); showDeath(true); },
  deathPro: () => { setPro(true); startStage(1, true); showDeath(false); },
  result: pro => { if (pro) setPro(true); startStage(1, true); G.result = { stars: [true, true, false], coins: 80, overtime: true, tasks: 6 }; finishGame(G, true); G.result.overtime = true; endRun(true); },
  resultPro: () => SHOTS.result(true),
  skins: () => { hideAll(); openBenefits('home'); openStoreTab('skins'); $('bList').scrollTop = 9999; },
  trayPro: () => { save.desk.lv.wall = [2, 1, 0, 0]; hideAll(); openHome(); openTray('wall'); deskEdit.pick = DESK_PRO; renderHome(); },
  trayProOwned: () => { setPro(true); SHOTS.trayPro(); },
  storeDesk: () => { hideAll(); openBenefits('home'); deskEdit = { slot: 'plant', pick: DESK_PRO }; storeTab = 'desk'; renderStoreTab(); },
  settings: () => { hideAll(); renderSettings(); show('settings'); },
  consent: () => { hideAll(); openConsent(); },
  promo: () => { hideAll(); showPromotion(1); },
  leave: () => { hideAll(); openHome(); openLeave(); },
  savePrompt: () => { hideAll(); showPromotion(1); $('prNext').onclick(); },
  cloudPick: () => { Object.assign(save, { at: Date.now(), coins: 9100, unlocked: 12, best: { 0: 3, 1: 2 } }); hideAll(); openHome(); hide('gift'); window.onCloudSave(JSON.stringify(Object.assign(freshSave(), { at: Date.now() - 864e5 * 3, coins: 4200, unlocked: 25, best: { 0: 3, 1: 3, 24: 2 }, skins: ['hoodie'] }))); },
  wearPro: () => { setPro(true); save.skin = heroSkin = 'rockstar'; for (const s of ['wall', 'plant', 'gadget', 'chair']) save.desk.on[s] = DESK_PRO; hideAll(); openHome(); },
};
// Store screenshots (D2). A mid-career save, then the bot plays stage n with a fixed seed. Pass 1 scores every step,
// pass 2 replays the same run to the best one, and the frame holds still. Run with ?fresh&bot&shot=st... so cut scenes
// are skipped and nothing is saved. ?seed= tries another run.
function storeSave() {
  Object.assign(save, { tutDone: true, storySeen: true, unlocked: 22, coins: 2840, up: { dmg: 2, hp: 4, speed: 2 } });
  for (let i = 0; i < 22; i++) save.best[i] = i % 4 === 2 ? 2 : 3;
  save.desk.lv = { desk: [1, 4, 3, 0], chair: [1, 3, 2, 0], monitor: [1, 5, 2, 0], plant: [1, 3, 0, 0], gadget: [1, 4, 2, 0], wall: [1, 2, 3, 0] };
  save.desk.on = { desk: 2, chair: 2, monitor: 2, plant: 1, gadget: 2, wall: 2 };
}
function storeRun(n, sec, setup, score, up) {
  let best = -Infinity, at = 0;
  for (const pass of [1, 2]) {
    storeSave();
    if (up) save.up = up;
    let r = +(params.get('seed') || 12345);
    Math.random = () => ((r = (r * 16807) % 2147483647) - 1) / 2147483646;
    startStage(n - 1, true);
    if (setup) { setup(G); calcStats(G); }
    const steps = pass === 1 ? sec / STEP : at;
    for (let i = 0; i < steps && G && G.phase !== 'dead' && G.phase !== 'won'; i++) {
      stepGame(G, botInput(G));
      if (pass === 1) { const v = score(G); if (v > best) { best = v; at = i + 1; } }
      if (G.events.length) handleEvents();
    }
  }
  DEBUG.speed = 0;
  console.log('store shot: best ' + best + ' at ' + (at * STEP).toFixed(1) + ' s');
}
const working = g => g.crew.filter(c => c.state === 'work').length;
const nearFoes = (g, R) => g.enemies.filter(e => e.hp > 0 && !(e.enter > 0) && dist2(e, g.p) < R * R).length;
const calm = g => !g.doorOpen && !g.boss && g.phase === 'play';
Object.assign(SHOTS, {
  stCrowd: () => storeRun(+(params.get('s') || 17), 300, null, g => calm(g) ? nearFoes(g, 280) : -1),
  stBoss: () => storeRun(40, 400, null, g => { const b = g.boss; return b && !(b.enter > 0) && b.hp < b.max * 0.8 && b.hp > b.max * 0.35 && Math.abs(b.x - g.p.x) < 150 && Math.abs(b.y - g.p.y) < 260 ? 10 + nearFoes(g, 280) : -1; }, { dmg: 7, hp: 8, speed: 4 }),
  stPowers: () => storeRun(22, 300, g => { g.powers.hotfix = 3; g.powers.duck = 2; }, g => calm(g) && g.events.includes('hotfix') ? nearFoes(g, 280) : -1),
  stCrew: () => storeRun(12, 300, g => { g.powers.crewup = 2; }, g => calm(g) ? working(g) * 8 + nearFoes(g, 280) : -1),
  stDoor: () => storeRun(+(params.get('s') || 33), 400, null, g => { const dy = g.p.y - g.door.y; return g.doorOpen && g.phase === 'play' && dy > 80 && dy < 190 && Math.abs(g.p.x - g.door.x) < 120 ? nearFoes(g, 300) : -1; }),
  stMap: () => { storeSave(); G = null; selStage = mapSeen = 22; hideAll(); openMenu(); hide('gift'); },
  stDesk: () => { storeSave(); save.desk.view = 'iso'; save.desk.tapped = true; G = null; hideAll(); openHome(); hide('gift'); },
});
const shot = params.get('shot');
if (shot && SHOTS[shot]) setTimeout(() => { try { SHOTS[shot](); } catch (e) { console.error('shot ' + shot + ': ' + e.message); } }, 300);
