// e2e-live.mjs — smoke test the live deployed game with real Chromium.
// Opens the URL, watches for page/console/network errors, taps through
// menu → worlds → level, checks the HUD appears, and saves a screenshot.
import { chromium } from 'playwright';

const url = process.env.LIVE_URL || 'https://sudip-ufx.github.io/shadow-switch-3d/';
const problems = [];
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 400, height: 800 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});

page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error') problems.push('console.error: ' + m.text());
});
page.on('requestfailed', (r) => problems.push('requestfailed: ' + r.url() + ' -> ' + (r.failure()?.errorText || '')));

try {
  await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 });
  await page.waitForTimeout(4000);

  // main menu visible?
  const menuVisible = await page.locator('#menuScreen').isVisible();
  console.log('main menu visible:', menuVisible);
  if (!menuVisible) problems.push('main menu not visible');

  // go: Worlds -> first unlocked level
  await page.click('#worldsBtn');
  await page.waitForTimeout(600);
  const worldCards = await page.locator('#worldGrid .worldCard').count();
  console.log('world cards:', worldCards);
  if (worldCards < 3) problems.push('expected 3 world cards, saw ' + worldCards);
  await page.click('#worldGrid .worldCard:not(.locked)');
  await page.waitForTimeout(600);
  const levelCards = await page.locator('#levelGrid .lvlCard:not(.locked)').count();
  console.log('unlocked level cards:', levelCards);
  if (levelCards < 1) problems.push('no unlocked level cards');
  await page.click('#levelGrid .lvlCard:not(.locked)');
  await page.waitForTimeout(2500);

  // HUD & canvas state
  const hudOn = await page.locator('#hud.on').count();
  const entChip = await page.locator('#entChip').textContent().catch(() => '');
  const timeText = await page.locator('#timeLabel').textContent().catch(() => '');
  const errToastVisible = await page.locator('#errToast').isVisible().catch(() => false);
  console.log('HUD on:', hudOn > 0, '| entity chip:', entChip.trim(), '| timer:', timeText, '| error toast:', errToastVisible);
  if (hudOn === 0) problems.push('HUD did not appear during gameplay');
  if (errToastVisible) problems.push('error toast is visible');

  // press switch & jump buttons (they should not crash)
  await page.click('#switchBtn');
  await page.waitForTimeout(300);
  await page.click('#jumpBtn');
  await page.waitForTimeout(700);

  // use the joystick zone (tap-drag) then pause
  const joy = await page.locator('#joyZone').boundingBox();
  if (joy) {
    await page.mouse.move(joy.x + joy.width * 0.3, joy.y + joy.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(joy.x + joy.width * 0.6, joy.y + joy.height * 0.5, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(800);
  }
  // verify the WebGL canvas has actually painted 3D content
  const pixels = await page.evaluate(() => {
    const canvas = document.getElementById('gl');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return null;
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const samples = [];
    const read = (x, y) => {
      const px = new Uint8Array(4);
      gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return [px[0], px[1], px[2], px[3]];
    };
    for (const [fx, fy] of [[0.5, 0.5], [0.3, 0.3], [0.7, 0.7], [0.2, 0.8], [0.8, 0.2]]) {
      samples.push(read(Math.floor(w * fx), Math.floor(h * fy)));
    }
    return { w, h, samples, lastError: window.__ssLastError || null };
  });
  console.log('canvas:', JSON.stringify(pixels));
  if (!pixels) problems.push('WebGL context unavailable');
  else if (pixels.lastError) problems.push('frame loop error: ' + pixels.lastError);
  else if (pixels.samples.every((s) => s[0] + s[1] + s[2] + s[3] === 0)) problems.push('canvas is blank (all sampled pixels zero)');

  // timer should be progressing (frame loop alive)
  const t1 = parseFloat(await page.locator('#timeLabel').textContent());
  await page.waitForTimeout(1200);
  const t2 = parseFloat(await page.locator('#timeLabel').textContent());
  console.log('timer progression:', t1, '->', t2);
  if (!(t2 > t1)) problems.push('game timer is not advancing (frame loop likely dead)');

  await page.click('#pauseBtn');
  await page.waitForTimeout(400);
  const pauseVisible = await page.locator('#pauseOverlay').isVisible();
  console.log('pause overlay visible:', pauseVisible);
  if (!pauseVisible) problems.push('pause overlay did not appear');
  await page.click('#resumeBtn');
  await page.waitForTimeout(400);
} catch (e) {
  problems.push('thrown: ' + e.message);
}

await page.screenshot({ path: 'tests/live-game.png' });

if (problems.length) {
  console.log('PROBLEMS:\n' + problems.join('\n'));
  await browser.close();
  process.exit(1);
}
console.log('E2E OK');
await browser.close();
