// Inspect the actual WebGL pose and normal theatre controls for Show XVIII.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const root = resolve(import.meta.dirname, '..');
const out = resolve(root, '../productions/leve-me-a-casa/render/qa');
mkdirSync(out, { recursive: true });
const server = await createServer({
  root,
  configFile: join(root, 'vite.config.ts'),
  logLevel: 'error',
  server: { port: 0, hmr: false, watch: null },
});
await server.listen();
const origin = `http://localhost:${server.httpServer.address().port}`;
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=d3d11'],
});
const errors = [];
const report = {};

try {
  const stage = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  stage.on('pageerror', (error) => errors.push(error.message));
  await stage.route('**/__lisbon-qa', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<html><body><div id="stage"></div></body></html>',
    }),
  );
  await stage.goto(`${origin}/__lisbon-qa`);
  report.stage = await stage.evaluate(async () => {
    const { Theatre } = await import('/src/theatre.ts');
    const { STAGE } = await import('/src/stage/piece.ts');
    const { repertoire } = await import('/src/productions.ts');
    const show = await repertoire.find((entry) => entry.id === 'leve-me-a-casa').load();
    const previous = await repertoire.find((entry) => entry.id === 'el-ultimo-surco').load();
    const th = new Theatre(document.getElementById('stage'), 1280, 720, 1, { en: true, py: false });
    await th.init('/house/house.glb');
    await th.load(show);
    const actorIds = ['rosa', 'rosaOld', 'manuel', 'manuelOld'];
    const chunk = (id) => th.pieces.get(id);
    const piece = (id, t) => {
      th.frame(t);
      return chunk(id);
    };
    const xy = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const chain = (actor, target) => actor.spec.puppet.chains.find((c) => c.target === target);
    const atEnd = (id, target) => {
      const a = chunk(id),
        c = chain(a, target);
      return a.point(c.lower, c.end);
    };
    const visible = (time, id) => piece(id, time).root.visible;
    const repr = (t) => {
      th.frame(t);
      return JSON.stringify(
        [...th.pieces]
          .filter(([id, p]) => !id.startsWith('old/') && p.root.visible)
          .map(([id, p]) => [
            id,
            p.root.position.toArray().map((n) => n.toFixed(5)),
            Object.keys(p.joints ?? {})
              .sort()
              .map((k) => p.joints[k].rotation.z.toFixed(5)),
          ]),
      );
    };
    const titleMatches = show.master.lines.every((l) => {
      th.frame((l.start + l.end) / 2);
      return (
        document.querySelector('.surtitles .main').textContent === l.pt &&
        document.querySelector('.surtitles .second').textContent === l.id &&
        document.querySelector('.surtitles .en').textContent === l.en
      );
    });
    const pins = {},
      steps = {};
    for (const t of [
      5, 8, 13, 21, 24.8, 29, 33, 35, 42, 55, 69, 71, 86, 93, 95.5, 99, 124.8, 127.7, 134, 142, 145, 154.5, 158, 165,
      169.8, 169.85, 171, 175, 179,
    ]) {
      th.frame(t);
      for (const [id, p] of th.pieces) {
        if (!p.root.visible || !p.spec.grip || th.tl.value(id + '.held', t) < 1) continue;
        const g = p.spec.grip;
        const gap = xy(p.point('body', g.pin), chunk(g.piece).point(g.part, g.point));
        pins[id] = Math.max(pins[id] || 0, gap);
      }
    }
    for (const [start, end] of [
      [51, 55],
      [132, 137],
      [174, 179],
    ]) {
      const sample = {};
      for (let t = start; t <= end; t += 0.08) {
        th.frame(t);
        for (const id of actorIds.filter((id) => chunk(id).root.visible)) {
          const feet = ['footA', 'footB'].map((name) => atEnd(id, name).y - STAGE.floor - 0.144);
          const actor = (sample[id] ??= { peak: 0, ungrounded: 0 });
          actor.peak = Math.max(...feet, actor.peak);
          actor.ungrounded = Math.max(actor.ungrounded, Math.abs(Math.min(...feet)));
        }
      }
      steps[start] = sample;
    }
    function hands(t, a, b) {
      th.frame(t);
      return xy(atEnd(a, 'handA'), atEnd(b, 'handA'));
    }
    const joined = hands(42, 'rosa', 'manuel');
    const withdrawn = hands(99.8, 'rosaOld', 'manuelOld');
    const exchange = hands(169.83, 'rosaOld', 'manuelOld');
    const change =
      visible(70.5, 'veil2') &&
      visible(70.49, 'day') &&
      !visible(70.49, 'night') &&
      visible(70.5, 'night') &&
      visible(70.5, 'rosaOld') &&
      !visible(70.5, 'rosa');
    const closed =
      visible(141.5, 'key') &&
      visible(146, 'hook') &&
      !visible(155, 'hook') &&
      visible(155, 'give') &&
      !visible(169.9, 'give') &&
      visible(169.9, 'take') &&
      visible(181, 'take');
    const dx = Math.abs(piece('door1', 120).root.position.x - piece('door2', 140).root.position.x);
    const snapshot = repr(168.87);
    repr(19);
    repr(181);
    const seek = repr(168.87) === snapshot;
    await th.load(previous, { production: show, at: 175 });
    repr(th.start + 3);
    await th.load(show, { production: previous, at: 115 });
    repr(th.start + 1);
    const changeover = repr(168.87) === snapshot;
    await th.load(show, { production: show, at: 175 });
    repr(th.start + 4);
    const encore = repr(168.87) === snapshot;
    return {
      repertoire: repertoire.length,
      lines: show.master.lines.length,
      titleMatches,
      pins,
      steps,
      joined,
      withdrawn,
      exchange,
      change,
      closed,
      dx,
      seek,
      changeover,
      encore,
    };
  });
  await stage.close();
  writeFileSync(join(out, 'stage.json'), JSON.stringify(report.stage, null, 2));
  console.log('Stage:', JSON.stringify(report.stage));

  const desktop = await browser.newPage({ viewport: { width: 1380, height: 920 } });
  desktop.on('pageerror', (error) => errors.push(error.message));
  await desktop.addInitScript(() => {
    const AudioElement = window.Audio;
    window.Audio = function (...args) {
      return (window.qaAudio = new AudioElement(...args));
    };
  });
  await desktop.goto(`${origin}/?p=leve-me-a-casa`);
  await desktop.locator('#enter:not([disabled])').waitFor({ timeout: 120000 });
  await desktop.locator('#enter').click();
  await desktop.waitForFunction(() => document.querySelector('#bill-en')?.textContent === 'Leve-me a Casa');
  await desktop.locator('#bill-en-toggle').click();
  await desktop.locator('#raise').click();
  await desktop.waitForFunction(() => window.qaAudio?.currentTime > 0.1, null, { timeout: 40000 });
  report.audio = await desktop.evaluate(() => ({
    duration: window.qaAudio.duration,
    ready: window.qaAudio.readyState,
  }));
  await desktop.evaluate(() => {
    window.qaAudio.currentTime = 167.9;
  });
  await desktop.waitForFunction(
    () => document.querySelector('.surtitles .main')?.textContent === 'Ajuda-me a procurá-lo?',
  );
  await desktop.keyboard.press('Space');
  await desktop.locator('#interval.on').waitFor();
  await desktop.keyboard.press('Escape');
  await desktop.waitForFunction(() => document.body.classList.contains('at-wall'));
  await desktop.waitForTimeout(2050); // Wall camera move takes 1.8 seconds.
  await desktop.screenshot({ path: join(out, 'poster-wall.png') });
  await desktop.locator('#wall .poster[data-id="leve-me-a-casa"]').click();
  report.resume = await desktop.locator('#raise').textContent();
  await desktop.close();

  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  phone.on('pageerror', (error) => errors.push(error.message));
  await phone.goto(`${origin}/?p=leve-me-a-casa`);
  await phone.locator('#enter:not([disabled])').waitFor({ timeout: 120000 });
  await phone.locator('#enter').click();
  await phone.locator('#lobby:not(.away)').waitFor();
  await phone.waitForFunction(() => document.querySelector('#bill-en')?.textContent === 'Leve-me a Casa');
  await phone.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      document
        .querySelector('#lobby')
        .getAnimations({ subtree: true })
        .filter((a) => a.effect.getTiming().iterations !== Infinity)
        .map((a) => a.finished),
    );
  });
  report.mobile = await phone.locator('.billwrap').evaluate((el) => {
    const { left, right, top, bottom } = el.getBoundingClientRect();
    const cast = el.querySelector('.cast');
    return {
      fits: left >= -0.5 && top >= -0.5 && right <= innerWidth + 0.5 && bottom <= innerHeight + 0.5,
      castFits: cast.scrollWidth <= cast.clientWidth + 1,
      titlesFit: ['#bill-no', '#bill-zh', '#bill-en'].every((selector) => {
        const title = el.querySelector(selector);
        return title.offsetHeight <= parseFloat(getComputedStyle(title).lineHeight) + 1;
      }),
    };
  });
  await phone.screenshot({ path: join(out, 'phone-programme.png') });
  report.errors = errors;
  writeFileSync(join(out, 'runtime.json'), JSON.stringify(report, null, 2));
  console.log(
    'Playback:',
    JSON.stringify({ audio: report.audio, resume: report.resume, mobile: report.mobile, errors }),
  );
  const s = report.stage;
  assert(s.repertoire >= 18 && s.lines === 28 && s.titleMatches);
  assert(s.seek && s.changeover && s.encore);
  assert(s.joined < 0.03 && s.withdrawn > 0.4 && s.exchange < 0.03);
  assert(s.change && s.closed && s.dx < 0.001);
  for (const gap of Object.values(s.pins)) assert(gap < 0.001);
  for (const walk of Object.values(s.steps)) {
    assert.equal(Object.keys(walk).length, 2);
    for (const actor of Object.values(walk)) assert(actor.peak > 0.03 && actor.ungrounded < 0.015);
  }
  assert(Math.abs(report.audio.duration - 176.715) < 0.06);
  assert.equal(report.resume, 'Resume the Play');
  assert(report.mobile.fits && report.mobile.castFits && report.mobile.titlesFit);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
