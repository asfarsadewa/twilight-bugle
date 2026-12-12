// Inspect the actual WebGL pose and normal theatre controls for Show XVII.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const root = resolve(import.meta.dirname, '..');
const out = resolve(root, '../productions/el-ultimo-surco/render/qa');
mkdirSync(out, { recursive: true });
const server = await createServer({ root, configFile: join(root, 'vite.config.ts'), logLevel: 'error',
  server: { port: 0, hmr: false, watch: null } });
await server.listen();
const origin = `http://localhost:${server.httpServer.address().port}`;
const browser = await chromium.launch({ channel: 'chrome', headless: true,
  args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=d3d11'] });
const errors = [];
const report = {};

try {
  const stage = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  stage.on('pageerror', (error) => errors.push(error.message));
  await stage.route('**/__surco-qa', (route) => route.fulfill({ contentType: 'text/html',
    body: '<html><head><link rel="stylesheet" href="/src/style.css"></head><body><div id="stage"></div></body></html>' }));
  await stage.goto(`${origin}/__surco-qa`);
  report.stage = await stage.evaluate(async () => {
    const { Theatre } = await import('/src/theatre.ts');
    const { STAGE } = await import('/src/stage/piece.ts');
    const { repertoire } = await import('/src/productions.ts');
    const show = await repertoire.find((entry) => entry.id === 'el-ultimo-surco').load();
    const previous = await repertoire.find((entry) => entry.id === 'un-dernier-salut').load();
    const th = new Theatre(document.getElementById('stage'), 1280, 720, 1, { en: true, py: false });
    await th.init('/house/house.glb');
    await th.load(show);
    const actorIds = ['tomas', 'child', 'ines', 'mora', 'buyer'];
    const chunk = (id) => th.pieces.get(id);
    const piece = (id, t) => { th.frame(t); return chunk(id); };
    const xy = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const chain = (actor, target) => actor.spec.puppet.chains.find((c) => c.target === target);
    const atEnd = (id, target) => { const a = chunk(id), c = chain(a, target); return a.point(c.lower, c.end); };
    const visible = (time, id) => piece(id, time).root.visible;
    const repr = (t) => {
      th.frame(t);
      return JSON.stringify([...th.pieces].filter(([id, p]) => !id.startsWith('old/') && p.root.visible).map(([id, p]) =>
        [id, p.root.position.toArray().map((n) => n.toFixed(5)), Object.keys(p.joints ?? {}).sort().map((k) => p.joints[k].rotation.z.toFixed(5))]));
    };
    const titleMatches = show.master.lines.every((l) => {
      th.frame((l.start + l.end) / 2);
      return document.querySelector('.surtitles .main').textContent === l.es &&
        document.querySelector('.surtitles .second').textContent === l.id && document.querySelector('.surtitles .en').textContent === l.en;
    });
    const clearance = {};
    const contact = {};
    const motion = {};
    for (let t = 1; t < 321.5; t += .25) {
      th.frame(t);
      for (const id of actorIds) {
        const a = chunk(id);
        const turn = th.tl.value(`${id}.turn`, t);
        const out = th.tl.value(`${id}.out`, t, a.spec.startIn ? 0 : 1);
        if (!a.root.visible || out > .001) continue;
        const sample = motion[id] ??= { frames: 0, range: [Infinity, -Infinity] };
        sample.frames++;
        sample.range[0] = Math.min(sample.range[0], a.root.position.x);
        sample.range[1] = Math.max(sample.range[1], a.root.position.x);
        if (turn > .01 && turn < .99) continue;
        for (const c of a.spec.puppet.chains) {
          const current = atEnd(id, c.target);
          const want = { x: th.tl.value(`${id}.${c.target}x`, t), y: STAGE.floor + th.tl.value(`${id}.${c.target}y`, t) };
          const error = xy(current, want);
          const name = `${id}.${c.target}`;
          if (error > (contact[name]?.error ?? -1)) contact[name] = { error, at: t };
          if ((c.grounded || c.target.startsWith('foot')) && current.y - STAGE.floor < (clearance[name]?.y ?? Infinity)) {
            clearance[name] = { y: current.y - STAGE.floor, at: t };
          }
        }
      }
    }
    th.frame(185.43);
    const exchangeGap = xy(atEnd('tomas', 'handB'), atEnd('buyer', 'handB'));
    th.frame(189.0);
    const rampHoof = atEnd('mora', 'handA').toArray();
    const rampHind = atEnd('mora', 'footA').toArray();
    const showMoves = {
      barnRaised: !visible(0, 'wall') && visible(28, 'wall') && !visible(169, 'wall') && visible(230, 'wall'),
      yearsPass: visible(88, 'child') && !visible(103, 'child') && visible(103, 'ines'),
      ropeChangesHands: visible(184.9, 'fatherLead') && !visible(186.6, 'fatherLead') && visible(186.6, 'buyerLead'),
      loadedMareLeaves: visible(206, 'mora') && !visible(213, 'mora') && !visible(318, 'mora'),
      samePadding: visible(71, 'moraPad') && visible(274.5, 'tomasPad') && visible(318, 'tomasPad'),
      finalFurrow: visible(318, 'furrow2') && visible(318, 'humanTrace'),
    };
    const snapshot = repr(185.43);
    repr(318); repr(19); repr(234);
    const seek = repr(185.43) === snapshot;
    await th.load(previous, { production: show, at: 285 });
    repr(th.start + 2.7);
    await th.load(show, { production: previous, at: 150 });
    repr(th.start + 1.4);
    const changeover = repr(185.43) === snapshot;
    await th.load(show, { production: show, at: 285 });
    repr(th.start + 3.5);
    const encore = repr(185.43) === snapshot;
    return { duration: show.master.duration, lines: show.master.lines.length, titleMatches, showMoves, motion, contact,
      clearance, exchangeGap, rampHoofAboveFloor: rampHoof[1] - STAGE.floor,
      rampHindAboveFloor: rampHind[1] - STAGE.floor, seek, changeover, encore, repertoire: repertoire.length };
  });
  await stage.close();
  writeFileSync(join(out, 'stage.json'), JSON.stringify(report.stage, null, 2));
  console.log('Stage:', JSON.stringify(report.stage));

  const desktop = await browser.newPage({ viewport: { width: 1380, height: 920 } });
  desktop.on('pageerror', (error) => errors.push(error.message));
  await desktop.addInitScript(() => {
    const AudioElement = window.Audio;
    window.Audio = function (...args) { return window.qaAudio = new AudioElement(...args); };
  });
  await desktop.goto(`${origin}/?p=el-ultimo-surco`);
  await desktop.locator('#enter:not([disabled])').waitFor({ timeout: 120000 });
  await desktop.locator('#enter').click();
  await desktop.waitForFunction(() => document.querySelector('#bill-en')?.textContent === 'El último surco');
  await desktop.locator('#bill-en-toggle').click();
  await desktop.locator('#raise').click();
  await desktop.waitForFunction(() => window.qaAudio?.currentTime > .1, null, { timeout: 40000 });
  report.audio = await desktop.evaluate(() => ({ duration: window.qaAudio.duration, ready: window.qaAudio.readyState }));
  await desktop.evaluate(() => { window.qaAudio.currentTime = 279.8; });
  await desktop.waitForFunction(() => document.querySelector('.surtitles .main')?.textContent === 'Despacio, padre, despacio.');
  await desktop.keyboard.press('Space');
  await desktop.locator('#interval.on').waitFor();
  await desktop.keyboard.press('Escape');
  await desktop.waitForFunction(() => document.body.classList.contains('at-wall'));
  await desktop.locator('#wall .poster[data-id="el-ultimo-surco"]').click();
  report.resume = await desktop.locator('#raise').textContent();
  await desktop.close();

  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  phone.on('pageerror', (error) => errors.push(error.message));
  await phone.goto(`${origin}/?p=el-ultimo-surco`);
  await phone.locator('#enter:not([disabled])').waitFor({ timeout: 120000 });
  await phone.locator('#enter').click();
  await phone.locator('#lobby:not(.away)').waitFor();
  await phone.waitForFunction(() => document.querySelector('#bill-en')?.textContent === 'El último surco');
  report.mobile = await phone.locator('.billwrap').evaluate((el) => {
    const { left, right, top, bottom } = el.getBoundingClientRect();
    const cast = el.querySelector('.cast');
    return { fits: left >= -.5 && top >= -.5 && right <= innerWidth + .5 && bottom <= innerHeight + .5,
      castFits: cast.scrollWidth <= cast.clientWidth + 1 };
  });
  await phone.screenshot({ path: join(out, 'phone-programme.png') });
  report.errors = errors;
  writeFileSync(join(out, 'runtime.json'), JSON.stringify(report, null, 2));
  console.log('Playback:', JSON.stringify({ audio: report.audio, resume: report.resume, mobile: report.mobile, errors }));
  assert(report.stage.repertoire >= 17);
  assert.equal(report.stage.lines, 56);
  assert(report.stage.titleMatches && Object.values(report.stage.showMoves).every(Boolean));
  assert(report.stage.seek && report.stage.changeover && report.stage.encore);
  assert(report.stage.exchangeGap < .055, 'The lead does not pass palm to palm');
  assert(report.stage.rampHoofAboveFloor > report.stage.rampHindAboveFloor + .10, 'The mare did not test the ramp above the floor');
  assert.equal(report.audio.duration, 322);
  assert.equal(report.resume, 'Resume the Play');
  assert(report.mobile.fits && report.mobile.castFits);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
