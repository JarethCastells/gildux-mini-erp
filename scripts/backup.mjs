#!/usr/bin/env node
/**
 * GILDUX Restoration Gallery Mini ERP — Automated Daily Backup with 7-Day Rotation
 * Usage: node scripts/backup.mjs
 * Ready for Windows Task Scheduler or Linux cron (e.g. daily at 23:00).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const dbFile = path.join(rootDir, 'server', 'data', 'gildux_erp.sqlite');
const dailyDir = path.join(rootDir, 'backups', 'daily');
const KEEP_LAST = 7;

if (!fs.existsSync(dbFile)) {
  console.error(`[backup] SQLite database not found at ${dbFile}`);
  process.exit(1);
}

fs.mkdirSync(dailyDir, { recursive: true });

const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
const sqliteTarget = path.join(dailyDir, `gildux_erp_${stamp}.sqlite`);
const jsonTarget = path.join(dailyDir, `gildux_erp_${stamp}.json`);

// Copy physical SQLite file
fs.copyFileSync(dbFile, sqliteTarget);

// Export full JSON snapshot of all tables
const db = new DatabaseSync(dbFile, { readOnly: true });
const tables = db
  .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
  .all()
  .map((r) => r.name);

const snapshot = {
  exported_at: new Date().toISOString(),
  source: 'scripts/backup.mjs',
  tables: {}
};

for (const table of tables) {
  snapshot.tables[table] = db.prepare(`SELECT * FROM "${table}"`).all();
}
db.close();

fs.writeFileSync(jsonTarget, JSON.stringify(snapshot, null, 2), 'utf8');

// Also refresh latest canonical backups
fs.copyFileSync(sqliteTarget, path.join(rootDir, 'backups', 'gildux_erp_backup.sqlite'));
fs.copyFileSync(jsonTarget, path.join(rootDir, 'backups', 'gildux_erp_backup.json'));

// Rotate daily backups: keep only the newest KEEP_LAST for each extension
for (const ext of ['.sqlite', '.json']) {
  const files = fs
    .readdirSync(dailyDir)
    .filter((f) => f.startsWith('gildux_erp_') && f.endsWith(ext))
    .sort()
    .reverse();

  for (const oldFile of files.slice(KEEP_LAST)) {
    fs.unlinkSync(path.join(dailyDir, oldFile));
  }
}

console.log(`[backup] OK: ${path.basename(sqliteTarget)} & ${path.basename(jsonTarget)} (${tables.length} tables, retention=${KEEP_LAST})`);
