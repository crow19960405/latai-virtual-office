import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const password = process.env.APP_PASSWORD;
const port = process.env.PORT || '8099';
const outDir = process.env.SHOT_DIR || '/tmp/office-preview';

if (!password) {
  console.error('APP_PASSWORD is required');
  process.exit(1);
}

await mkdir(outDir, { recursive: true });

const child = spawn(process.execPath, ['server/index.js'], {
  env: { ...process.env, PORT: port },
  stdio: ['ignore', 'pipe', 'pipe'],
});
child.stdout.on('data', (chunk) => process.stdout.write(chunk));
child.stderr.on('data', (chunk) => process.stderr.write(chunk));

const base = `http://127.0.0.1:${port}`;
const deadline = Date.now() + 15000;
let ready = false;
while (Date.now() < deadline) {
  try {
    const res = await fetch(`${base}/api/health`);
    if (res.ok) {
      ready = true;
      break;
    }
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}
if (!ready) {
  child.kill();
  throw new Error('server did not become healthy');
}

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(20000);
  await page.goto(`${base}/login`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, 'login.png') });

  await page.fill('#password', password);
  await page.click('button[type="submit"]');
  await page.waitForFunction(() => window.__office?.ready === true && window.__office.agentCount() === 14);
  await page.waitForFunction(() => window.__office.isErrorLightOn());
  await page.waitForTimeout(400);
  const point = await page.evaluate(() => window.__office.screenPositionOf('私域轉換與數據主管'));
  if (!point) throw new Error('manager is not on screen');
  await page.mouse.move(point.x, point.y);
  await page.waitForFunction(() => {
    const tip = document.querySelector('#tooltip');
    return tip && !tip.hidden && tip.textContent.includes('私域轉換與數據主管') && tip.textContent.includes('部門主管');
  });
  const quality = await page.locator('#quality-pill').textContent();
  if (!quality?.includes('畫質')) throw new Error(`missing quality label: ${quality}`);
  await page.screenshot({ path: path.join(outDir, 'desktop-office.png') });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await page.mouse.move(20, 20);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, 'mobile-office.png') });
  console.log(`screenshots saved in ${outDir}`);
} finally {
  await browser.close();
  child.kill('SIGTERM');
}
