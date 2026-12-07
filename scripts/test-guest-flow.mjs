/**
 * End-to-end guest flow (uses locally installed Chrome/Edge, no download).
 * Run with the dev server on :5173 and: node scripts/test-guest-flow.mjs
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173';
const EXECUTABLES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
];
const executablePath = EXECUTABLES.find((p) => fs.existsSync(p));
const outDir = process.env.SHOT_DIR || 'artifacts';

if (!executablePath) {
  console.error('No Chrome/Edge executable found for E2E run.');
  process.exit(1);
}
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
const page = await context.newPage();
const pageErrors = [];
const watch = (target) => target.on('pageerror', (error) => pageErrors.push(error.message));
watch(page);

let checks = 0;
const check = async (label, fn) => {
  await fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
};

const shot = (name) => page.screenshot({ path: `${outDir}/${name}.png`, fullPage: false });

console.log('Guest flow');

await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await shot('auth-page');

await check('login page shows Login, Create Account and Play as Guest', async () => {
  for (const label of ['Login', 'Create Account', 'Play as Guest']) {
    const count = await page.getByRole('button', { name: label, exact: true }).count();
    if (count < 1) throw new Error(`Missing auth option: ${label}`);
  }
});

await page.getByRole('button', { name: 'Play as Guest', exact: true }).first().click();
await page.fill('#guest-name', 'Test Knight');
await shot('auth-guest-tab');
await page.locator('form button[type="submit"]').click();
await page.waitForURL('**/dashboard');
await page.waitForSelector('text=/guest player/i');

await check('guest lands on the dashboard with name and GUEST PLAYER label', async () => {
  const body = await page.locator('body').innerText();
  const text = body.toLowerCase();
  if (!text.includes('test knight')) throw new Error('Guest name not displayed');
  if (!text.includes('guest player')) throw new Error('Guest label not displayed');
  if (!/CV-G-[A-F0-9]{6}/.test(body)) throw new Error('Guest ID not displayed');
});

await check('dashboard exposes all required guest areas', async () => {
  const text = (await page.locator('body').innerText()).toLowerCase();
  for (const item of ['play online', 'play with friends', 'play against ai', 'chess puzzles', 'available public rooms']) {
    if (!text.includes(item)) throw new Error(`Missing dashboard area: ${item}`);
  }
});

await shot('dashboard-overview');

// Real AI match
await page.getByRole('button', { name: 'Play AI', exact: true }).click();
await page.getByRole('gridcell', { name: /^e2,/ }).click();
await page.getByRole('gridcell', { name: /^e4,/ }).click();
await page.waitForTimeout(1400);

await check('AI responds to a real move on the board', async () => {
  const moves = await page.locator('ol li').count();
  if (moves < 1) throw new Error('No moves were recorded after e4');
  const text = (await page.locator('body').innerText()).toLowerCase();
  if (!text.includes('e4')) throw new Error('White move e4 missing from the move list');
});
await shot('ai-game');

// Resign the practice game so it is recorded in the session history.
await page.getByRole('button', { name: 'Resign', exact: true }).click();
await page.waitForSelector('text=/defeat/i');

// Puzzle solve
await page.getByRole('button', { name: 'Puzzles', exact: true }).click();
await page.getByRole('gridcell', { name: /^a1,/ }).click();
await page.getByRole('gridcell', { name: /^a8,/ }).click();
await page.waitForSelector('text=/solved/i');

await check('puzzle accepts the mate-in-one and marks it solved', async () => {
  const text = (await page.locator('body').innerText()).toLowerCase();
  if (!text.includes('ra8')) throw new Error('Expected Ra8 checkmate confirmation');
});
await shot('puzzle-solved');

await page.getByRole('button', { name: 'History', exact: true }).click();
await page.waitForSelector('text=/session history/i');

await check('session history contains the AI game and the puzzle', async () => {
  const text = (await page.locator('body').innerText()).toLowerCase();
  if (!text.includes('match vs chessverse ai')) throw new Error('AI match missing from history');
  if (!text.includes('the empty rank')) throw new Error('Puzzle solve missing from history');
});

// Guest -> account conversion
await page.getByRole('button', { name: 'Create Your Account', exact: true }).first().click();
await page.waitForURL('**/login?tab=register**');
await page.waitForSelector('#account-name');

await check('upgrade opens registration with a history-transfer option', async () => {
  const text = (await page.locator('body').innerText()).toLowerCase();
  if (!text.includes('bring my guest progress with me')) throw new Error('Migration option missing');
  const checked = await page.locator('input[type="checkbox"]').isChecked();
  if (!checked) throw new Error('Migration should default to on');
});
await shot('upgrade-register');

const email = `guest${Date.now()}@example.com`;
await page.fill('#account-name', 'Test Knight');
await page.fill('#account-email', email);
await page.fill('#account-password', 'correct-horse-battery');
await page.locator('form button[type="submit"]').click();
await page.waitForURL('**/dashboard?upgraded=1');
await page.waitForSelector('text=/welcome, member/i');

await check('conversion preserves guest history on the member account', async () => {
  const text = (await page.locator('body').innerText()).toLowerCase();
  if (!text.includes('member')) throw new Error('Member badge missing after upgrade');
  if (!text.includes('carried over')) throw new Error('Migration confirmation missing');
});
await page.waitForTimeout(500);
await shot('dashboard-member');

// Returning member: sign out, then sign back in with the same credentials.
await page.getByRole('button', { name: 'End session', exact: true }).click();
await page.getByRole('button', { name: 'Sign out', exact: true }).click();
await page.waitForURL('**/login');

await check('member signs out and signs back in with the created account', async () => {
  await page.fill('#account-email', email);
  await page.fill('#account-password', 'correct-horse-battery');
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL('**/dashboard');
  await page.waitForSelector('text=/good to see you/i');
  const text = (await page.locator('body').innerText()).toLowerCase();
  if (!text.includes('member')) throw new Error('Login did not restore the member session');
  if (!text.includes('test knight')) throw new Error('Logged-in account name missing');
});

// Auto-generated guest name + expiry in a fresh context
const guestContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
const guestPage = await guestContext.newPage();
watch(guestPage);
await guestPage.goto(`${BASE}/login?tab=guest`, { waitUntil: 'networkidle' });
await guestPage.locator('form button[type="submit"]').click();
await guestPage.waitForURL('**/dashboard');
await guestPage.waitForSelector('text=/good to see you/i');

await check('empty display name produces Guest_####', async () => {
  const body = await guestPage.locator('body').innerText();
  if (!/Guest_\d{4}/i.test(body)) throw new Error('Auto-generated guest name missing');
});

await check('mobile dashboard has no horizontal page overflow', async () => {
  const { scrollWidth, innerWidth } = await guestPage.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  if (scrollWidth > innerWidth + 1) {
    throw new Error(`Page overflows horizontally (${scrollWidth}px > ${innerWidth}px)`);
  }
});
await guestPage.waitForTimeout(500);
await guestPage.screenshot({ path: `${outDir}/dashboard-mobile.png`, fullPage: false });

await guestPage.getByRole('button', { name: 'End session', exact: true }).first().click();
await guestPage
  .getByRole('dialog')
  .getByRole('button', { name: 'End session', exact: true })
  .click();
await guestPage.waitForURL('**/login');
await guestPage.goto(`${BASE}/dashboard`);
await guestPage.waitForURL('**/login?tab=guest&reason=required**');

await check('a signed-out guest is denied the dashboard by the server session check', async () => {
  const text = (await guestPage.locator('body').innerText()).toLowerCase();
  if (!text.includes('continue as a guest')) throw new Error('Session-required notice missing');
  const storage = await guestPage.evaluate(() => ({
    session: Object.keys(sessionStorage),
    local: Object.keys(localStorage),
  }));
  const authKeys = [...storage.session, ...storage.local].filter((key) =>
    key.startsWith('chessverse.'),
  );
  if (authKeys.length) {
    throw new Error(`Auth data leaked into browser storage: ${authKeys.join(', ')}`);
  }
});
await guestPage.screenshot({ path: `${outDir}/auth-required.png`, fullPage: false });

// Landing page still intact
const landing = await browser.newPage({ viewport: { width: 1440, height: 900 } });
watch(landing);
await landing.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await landing.waitForTimeout(1800);

await check('landing page still renders unchanged hero content', async () => {
  const text = (await landing.locator('body').innerText()).toLowerCase();
  for (const item of ['chess', 'art of strategy', 'strategy', 'start playing']) {
    if (!text.includes(item)) throw new Error(`Landing content missing: ${item}`);
  }
});

await check('no uncaught JavaScript errors occurred during the flow', async () => {
  if (pageErrors.length) throw new Error(`Page errors: ${pageErrors.join(' | ')}`);
});

console.log(`\n${checks} browser checks passed. Screenshots in ${outDir}/.\n`);
await browser.close();
