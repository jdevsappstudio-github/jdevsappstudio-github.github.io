// Browser demo: stage 1 only, then a link to Google Play. Loaded after src/ui.js and only by web/build.mjs,
// so the Android app never contains it. It replaces a few functions of ui.js and leaves the game rules alone.
'use strict';
(() => {
  const PKG = 'com.jdevsappstudio.clockout.officesurvivor';
  const source = /itch/.test(location.hostname) ? 'itch' : 'website';
  const playUrl = place => 'https://play.google.com/store/apps/details?id=' + PKG
    + '&referrer=' + encodeURIComponent('utm_source=' + source + '&utm_medium=demo&utm_campaign=' + place);
  const mouse = matchMedia('(hover:hover) and (pointer:fine)').matches;

  const make = (tag, props, parent, before) => {
    const e = Object.assign(document.createElement(tag), props);
    if (parent) parent.insertBefore(e, before || null);
    return e;
  };
  const playLink = (place, parent, before) =>
    make('a', { className: 'cta go demoPlay', href: playUrl(place), target: '_blank', rel: 'noopener', textContent: 'Get it on Google Play' }, parent, before);
  const play = () => startStage(0, true);

  /* Someone who comes back starts here instead of at the app's desk. */
  const start = make('section', { id: 'demoStart', className: 'screen dim', hidden: true }, document.body);
  const card = make('div', { className: 'panel' }, start);
  make('h2', { textContent: 'Desk Rush' }, card);
  make('p', { textContent: 'The door opens at 5 PM. Make it out.' }, card);
  make('button', { className: 'cta go', textContent: 'Clock in', onclick: play }, card);
  make('a', { className: 'demoText', href: playUrl('start'), target: '_blank', rel: 'noopener', textContent: 'Full game on Google Play' }, card);
  SCREENS.push('demoStart');
  toHome = toMenu = openHome = openMenu = () => { G = null; hideAll(); show('demoStart'); };

  /* The result card: no shop, no ads, no next stage. */
  const next = $('resNext'), panel = next.parentNode;
  const more = make('p', { id: 'demoMore' }, panel, next);
  const get = playLink('result', panel, next);
  const small = make('a', { className: 'demoText', href: playUrl('loss'), target: '_blank', rel: 'noopener', textContent: 'Full game on Google Play' }, panel, next.nextSibling);
  const qr = make('div', { id: 'demoQr' }, panel, small.nextSibling);
  make('img', { src: 'play-qr.svg', alt: 'QR code for Desk Rush on Google Play', width: 92, height: 92 }, qr);
  make('span', { textContent: 'Scan it with your Android phone.' }, qr);
  const appEnd = endRun;
  endRun = (win, how) => {
    appEnd(win, how);
    for (const id of ['resEasy', 'resDouble', 'resBoost', 'resPro', 'resAdsOn', 'resStockRow']) hide(id);
    more.textContent = 'Shift one done. Next you build desks to stop the pings, and then you meet your bosses. The full game is free on Android.';
    more.hidden = get.hidden = !win;
    small.hidden = win;
    qr.hidden = !win || !mouse;
    next.className = win ? 'quiet' : 'cta go';
    setText('resNext', win ? 'Play again' : 'Try again');
    next.onclick = play;
  };

  /* One free revive, as in the app, without the ad. */
  showDeath = () => {
    setText('revive', 'Revive');
    $('revive').disabled = false;
    for (const id of ['deathOffline', 'deathAdsOn', 'deathPro']) hide(id);
    show('death');
  };

  /* Settings is out of reach here, so sound goes on the pause card. */
  const sound = make('button', { id: 'demoSound' }, $('quit').parentNode, $('quit'));
  const soundText = () => { sound.textContent = 'Sound: ' + (save.sound ? 'On' : 'Off'); };
  sound.onclick = () => { save.sound = !save.sound; persist(); initAudio(); soundText(); };
  soundText();

  /* A keyboard player needs to know the keys. */
  const appHud = renderHud;
  if (mouse) renderHud = () => { appHud(); if (G && G.hint === 'Drag to move') setText('hint', 'Arrow keys, or drag'); };

  // ui.js has already started: a first visit is in the story, a return visit is on the app's desk.
  if (!story && !G) openHome();
})();
