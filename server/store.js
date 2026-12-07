import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const DATA_DIR =
  process.env.CHESSVERSE_DATA_DIR || path.join(__dirname, 'data');

const DATA_FILE = path.join(DATA_DIR, 'store.json');

const EMPTY = {
  users: [],
  userHistory: {},
  guestHistory: {},
  matches: [],
  updatedAt: null,
};

function readState() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      userHistory:
        parsed.userHistory && typeof parsed.userHistory === 'object'
          ? parsed.userHistory
          : {},
      guestHistory:
        parsed.guestHistory && typeof parsed.guestHistory === 'object'
          ? parsed.guestHistory
          : {},
      matches: Array.isArray(parsed.matches) ? parsed.matches : [],
      updatedAt: parsed.updatedAt || null,
    };
  } catch {
    return { ...EMPTY };
  }
}

export const db = readState();

export function saveStore() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  db.updatedAt = new Date().toISOString();
  const temporary = `${DATA_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(temporary, DATA_FILE);
}

export function saveStoreSoon() {
  if (saveStoreSoon.timer) return;
  saveStoreSoon.timer = setTimeout(() => {
    saveStoreSoon.timer = null;
    saveStore();
  }, 120);
}

saveStoreSoon.timer = null;
