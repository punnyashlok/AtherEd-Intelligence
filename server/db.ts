import fs from 'fs';
import path from 'path';
import type { PlatformDatabase } from '../src/types/platform.ts';
import { buildSeedDatabase } from './seedData.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'platform-db.json');

let cachedDb: PlatformDatabase | null = null;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function getDb(): PlatformDatabase {
  if (cachedDb) return cachedDb;
  ensureDataDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      cachedDb = JSON.parse(raw) as PlatformDatabase;
      return cachedDb;
    } catch (err) {
      console.error('Failed to read persisted database, initializing fresh seed:', err);
    }
  }
  cachedDb = buildSeedDatabase();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: PlatformDatabase): void {
  ensureDataDir();
  cachedDb = db;
  const tmpPath = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_FILE);
}

export function resetDemoDatabase(): PlatformDatabase {
  const fresh = buildSeedDatabase();
  saveDb(fresh);
  return fresh;
}
