/**
 * Chessboard geometry checks.
 *
 * Verifies the shared board exposes 64 identical square cells, a 1:1 shell and
 * grid, fully visible pieces, and no horizontal overflow at desktop, laptop,
 * tablet, and mobile widths.
 *
 * Run with the dev server on :5173 and: npm run test:board
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173';
const EXECUTABLES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
];
const executablePath = EXECUTABLES.find((entry) => fs.existsSync(entry));
const outDir = process.env.SHOT_DIR || 'artifacts';
const WIDTHS = [1440, 1024, 768, 390, 320];
const TOLERANCE = 0.75;

if (!executablePath) {
  console.error('No Chrome/Edge executable found for the board test.');
  process.exit(1);
}
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(error.message));

function near(value, expected, label) {
  assert.ok(
    Math.abs(value - expected) <= TOLERANCE,
    `${label}: expected ${expected}, received ${value}`,
  );
}

try {
  await page.goto(`${BASE}/login?tab=guest`, { waitUntil: 'networkidle' });
  await page.fill('#guest-name', 'Board Geometry');
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL('**/dashboard');
  await page.waitForSelector('text=/good to see you/i');
  await page.getByRole('button', { name: 'Play AI', exact: true }).click();
  await page.waitForSelector('.board-grid');
  await page.waitForTimeout(1800);
  await page.evaluate(() => document.fonts.ready);

  console.log('Chessboard geometry');

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: width <= 390 ? 844 : 1000 });
    await page.waitForTimeout(250);

    const metrics = await page.evaluate(() => {
      const shell = document.querySelector('.board-shell');
      const grid = document.querySelector('.board-grid');
      const squares = [...document.querySelectorAll('.board-square')];
      const pieces = [...document.querySelectorAll('.board-piece')];
      const rect = (element) => {
        const box = element.getBoundingClientRect();
        return { w: box.width, h: box.height, x: box.x, y: box.y };
      };
      const squareRects = squares.map(rect);
      const glyphRects = pieces.map((piece) => {
        const range = document.createRange();
        range.selectNodeContents(piece);
        return { ...rect(piece), glyph: range.getBoundingClientRect() };
      });
      const gridStyle = getComputedStyle(grid);
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        shell: rect(shell),
        grid: rect(grid),
        rows: gridStyle.gridTemplateRows.trim().split(/\s+/),
        columns: gridStyle.gridTemplateColumns.trim().split(/\s+/),
        squares: squareRects,
        glyphs: glyphRects,
      };
    });

    near(metrics.shell.w, metrics.shell.h, `${width}px shell aspect ratio`);
    near(metrics.grid.w, metrics.grid.h, `${width}px grid aspect ratio`);
    assert.equal(metrics.squares.length, 64, `${width}px should render 64 squares`);
    assert.equal(metrics.rows.length, 8, `${width}px grid should have 8 rows`);
    assert.equal(metrics.columns.length, 8, `${width}px grid should have 8 columns`);
    assert.ok(
      metrics.scrollWidth <= metrics.innerWidth + 1,
      `${width}px overflows horizontally (${metrics.scrollWidth} > ${metrics.innerWidth})`,
    );

    const squareWidth = metrics.squares[0].w;
    const squareHeight = metrics.squares[0].h;
    near(squareWidth, squareHeight, `${width}px square aspect ratio`);
    for (const square of metrics.squares) {
      near(square.w, squareWidth, `${width}px square width`);
      near(square.h, squareHeight, `${width}px square height`);
    }
    for (const glyph of metrics.glyphs) {
      const box = glyph.glyph;
      assert.ok(box.width > 0 && box.height > 0, `${width}px piece glyph is invisible`);
      assert.ok(
        box.left >= glyph.x - TOLERANCE &&
          box.top >= glyph.y - TOLERANCE &&
          box.right <= glyph.x + glyph.w + TOLERANCE &&
          box.bottom <= glyph.y + glyph.h + TOLERANCE,
        `${width}px piece glyph spills outside its square: ` +
          `cell ${glyph.x.toFixed(2)},${glyph.y.toFixed(2)} ${glyph.w.toFixed(2)}x${glyph.h.toFixed(2)}; ` +
          `glyph ${box.left.toFixed(2)},${box.top.toFixed(2)} ${box.width.toFixed(2)}x${box.height.toFixed(2)}`,
      );
    }

    console.log(
      `  ✓ ${width}px: board ${metrics.shell.w.toFixed(1)}×${metrics.shell.h.toFixed(1)}, ` +
        `squares ${squareWidth.toFixed(2)}×${squareHeight.toFixed(2)}`,
    );
  }

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${outDir}/board-square-1440.png` });
  await page.setViewportSize({ width: 320, height: 844 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${outDir}/board-square-320.png` });

  assert.equal(pageErrors.length, 0, pageErrors.join(' | '));
  console.log(`\n${WIDTHS.length} responsive board checks passed.\n`);
} finally {
  await browser.close();
}
