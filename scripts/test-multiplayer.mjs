/**
 * Two-player browser test for real-time multiplayer.
 *
 * Run with the dev server on :5173 and: npm run test:multiplayer
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173';
const EXECUTABLES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
];
const executablePath = EXECUTABLES.find((entry) => fs.existsSync(entry));
const outDir = process.env.SHOT_DIR || 'artifacts';

if (!executablePath) {
  console.error('No Chrome/Edge executable found for the multiplayer test.');
  process.exit(1);
}
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const contexts = [];
const pages = [];
const pageErrors = [];

function watch(page, label) {
  page.on('pageerror', (error) => pageErrors.push(`${label}: ${error.message}`));
}

let checks = 0;
const check = async (label, fn) => {
  await fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
};

async function newGuest(name) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  contexts.push(context);
  const page = await context.newPage();
  pages.push(page);
  watch(page, name);
  await page.goto(`${BASE}/login?tab=guest`, { waitUntil: 'networkidle' });
  await page.fill('#guest-name', name);
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL('**/dashboard');
  await page.waitForSelector('text=/good to see you/i');
  return page;
}

async function openRooms(page) {
  await page.getByRole('button', { name: 'Online & Rooms', exact: true }).click();
  await page.waitForSelector('text=/live public rooms/i');
  await page.waitForFunction(
    () =>
      document.body.innerText.includes('Connected —') ||
      document.body.innerText.includes('Server unreachable') ||
      document.body.innerText.includes('Session expired'),
    { timeout: 12_000 },
  );
  const body = await page.locator('body').innerText();
  if (!body.includes('Connected —')) {
    throw new Error(`Multiplayer did not connect: ${body.slice(0, 500)}`);
  }
}

async function waitForText(page, pattern, timeout = 10_000) {
  await page.waitForFunction(
    (source) => new RegExp(source, 'i').test(document.body.innerText),
    pattern,
    { timeout },
  );
}

console.log('Multiplayer flow');

const host = await newGuest('E2E Host');
const challenger = await newGuest('E2E Challenger');
const spectator = await newGuest('E2E Spectator');

await check('both guests open a live authenticated lobby', async () => {
  await openRooms(host);
  await openRooms(challenger);
});

let roomCode;

await check('host creates a real private room with a server invitation code', async () => {
  await host.getByLabel('Room name').fill('E2E Gold Room');
  await host.getByLabel('Time control').selectOption('5+3');
  await host.getByLabel('Visibility').selectOption('private');
  await host.getByRole('button', { name: 'Create room', exact: true }).click();
  await host.waitForSelector('button[title="Copy invitation code"]', { timeout: 10_000 });
  const body = await host.locator('body').innerText();
  if (!body.toLowerCase().includes('e2e gold room')) throw new Error('Room name missing');
  if (!body.includes('Waiting for an opponent')) {
    throw new Error('Host did not enter the waiting room state');
  }
  roomCode = (await host.locator('button[title="Copy invitation code"]').innerText()).trim();
  if (!/^[A-Z0-9]{6}$/.test(roomCode)) {
    throw new Error(`Unexpected invitation code: ${roomCode}`);
  }
});
await host.screenshot({ path: `${outDir}/multiplayer-room-waiting.png`, fullPage: false });

await check('second player joins by code and both see the live board', async () => {
  await challenger.getByLabel('Private room invitation code').fill(roomCode);
  await challenger.getByRole('button', { name: 'Join room', exact: true }).click();
  await challenger.waitForSelector('text=/You play black/i', { timeout: 10_000 });
  await host.waitForSelector('text=/You play white/i', { timeout: 10_000 });
  await host.waitForSelector('text=/Your move/i');
  await waitForText(host, 'E2E Challenger');
  await waitForText(challenger, 'E2E Host');
});
await challenger.screenshot({ path: `${outDir}/multiplayer-game-start.png`, fullPage: false });

await check('server-synchronised moves appear on both boards', async () => {
  await host.getByRole('gridcell', { name: /^e2,/ }).click();
  await host.getByRole('gridcell', { name: /^e4,/ }).click();
  await waitForText(challenger, 'e4');
  await challenger.getByRole('gridcell', { name: /^e7,/ }).click();
  await challenger.getByRole('gridcell', { name: /^e5,/ }).click();
  await waitForText(host, 'e5');
  const body = await host.locator('body').innerText();
  if (!body.includes('e4') || !body.includes('e5')) {
    throw new Error('Move list did not sync e4/e5');
  }
});

await check('live chat is delivered between the two players', async () => {
  await challenger.getByLabel('Match chat message').fill('Good luck — sharp reply!');
  await challenger.getByRole('button', { name: 'Send chat message' }).click();
  await waitForText(host, 'Good luck — sharp reply');
  const body = await host.locator('body').innerText();
  if (!body.includes('E2E Challenger')) throw new Error('Chat author missing');
});

await check('draw offer and acceptance end the game for both sides', async () => {
  await host.getByRole('button', { name: 'Offer draw', exact: true }).click();
  await waitForText(challenger, 'offers a draw');
  await challenger.getByRole('button', { name: 'Accept draw', exact: true }).click();
  await waitForText(host, 'draw agreed');
  await waitForText(challenger, 'draw agreed');
});
await host.screenshot({ path: `${outDir}/multiplayer-draw.png`, fullPage: false });

await check('rematch requires both players and swaps colours', async () => {
  await host.getByRole('button', { name: 'Rematch', exact: true }).click();
  await challenger.waitForSelector('button:has-text("Accept rematch")', { timeout: 10_000 });
  await challenger.getByRole('button', { name: 'Accept rematch', exact: true }).click();
  await waitForText(host, 'Round 2');
  await waitForText(challenger, 'Round 2');
  await waitForText(host, 'You play black');
  await waitForText(challenger, 'You play white');
  const body = await host.locator('body').innerText();
  if (body.includes('e4') && body.includes('e5')) {
    throw new Error('Rematch board was not reset');
  }
});

await check('a spectator can watch the rematch through the invitation code', async () => {
  await openRooms(spectator);
  await spectator.getByLabel('Private room invitation code').fill(roomCode);
  await spectator.getByRole('button', { name: 'Join room', exact: true }).click();
  await spectator.waitForSelector('text=/Spectator/i', { timeout: 10_000 });
  await waitForText(spectator, 'Spectating');
  await challenger.getByRole('gridcell', { name: /^d2,/ }).click();
  await challenger.getByRole('gridcell', { name: /^d4,/ }).click();
  await waitForText(spectator, 'd4');
});
await spectator.screenshot({ path: `${outDir}/multiplayer-spectator.png`, fullPage: false });

await check('resignation is recorded as a real result for the opponent', async () => {
  await challenger.getByRole('button', { name: 'Resign', exact: true }).click();
  await challenger.getByRole('button', { name: 'Confirm resign', exact: true }).click();
  await waitForText(host, 'Victory');
  await waitForText(challenger, 'Defeat');
  await waitForText(spectator, 'Host won');
});

await check('completed online games appear in server-backed history', async () => {
  const remote = await host.evaluate(async () => {
    const response = await fetch('/api/history', { credentials: 'include' });
    return response.json();
  });
  if (!Array.isArray(remote.entries) || remote.entries.length < 2) {
    throw new Error('The server did not persist both online results');
  }
  await host.getByRole('button', { name: 'History', exact: true }).click();
  await waitForText(host, 'online match');
  const body = await host.locator('body').innerText();
  if (!body.includes('E2E Challenger')) throw new Error('Opponent name missing from history');
  const lower = body.toLowerCase();
  if (!lower.includes('draw') || !lower.includes('win')) {
    throw new Error('Both online results were not recorded');
  }
});
await host.screenshot({ path: `${outDir}/multiplayer-history.png`, fullPage: false });

await check('no uncaught JavaScript errors occurred in either session', async () => {
  if (pageErrors.length) throw new Error(pageErrors.join(' | '));
});

console.log(`\n${checks} multiplayer browser checks passed. Screenshots in ${outDir}/.\n`);
await browser.close();
