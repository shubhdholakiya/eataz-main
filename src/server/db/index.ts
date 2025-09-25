import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

import * as schema from './schema';

const MIGRATIONS_TABLE = '__drizzle_migrations';

let sqliteInstance: Database | null = null;
let dbInstance: BetterSQLite3Database<typeof schema> | null = null;

const resolveDbPath = () => {
  const configuredPath = process.env.EATAZ_DB_PATH;
  if (configuredPath && configuredPath.trim().length > 0) {
    return configuredPath.trim();
  }

  const defaultPath = path.resolve(process.cwd(), 'drizzle', 'eataz.sqlite');
  const dir = path.dirname(defaultPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return defaultPath;
};

const getMigrationsDir = () => path.resolve(process.cwd(), 'drizzle');

const ensureMigrationsTable = (sqlite: Database) => {
  sqlite
    .prepare(
      `CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
        id TEXT PRIMARY KEY,
        run_at INTEGER NOT NULL
      )`,
    )
    .run();
};

const getAppliedMigrations = (sqlite: Database): Set<string> => {
  ensureMigrationsTable(sqlite);
  const rows = sqlite.prepare(`SELECT id FROM ${MIGRATIONS_TABLE}`).all() as { id: string }[];
  return new Set(rows.map((row) => row.id));
};

const applyMigrations = (sqlite: Database) => {
  const migrationsDir = getMigrationsDir();
  if (!fs.existsSync(migrationsDir)) {
    return;
  }

  const migrationFiles = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  if (migrationFiles.length === 0) {
    return;
  }

  const applied = getAppliedMigrations(sqlite);

  for (const file of migrationFiles) {
    if (applied.has(file)) {
      continue;
    }

    const fullPath = path.join(migrationsDir, file);
    const sql = fs.readFileSync(fullPath, 'utf8');

    sqlite.exec('BEGIN');
    try {
      sqlite.exec(sql);
      sqlite
        .prepare(`INSERT INTO ${MIGRATIONS_TABLE} (id, run_at) VALUES (?, ?)`)
        .run(file, Date.now());
      sqlite.exec('COMMIT');
    } catch (error) {
      sqlite.exec('ROLLBACK');
      throw error;
    }
  }
};

export const getDb = (): BetterSQLite3Database<typeof schema> => {
  if (dbInstance) {
    return dbInstance;
  }

  const dbPath = resolveDbPath();
  const sqlite = new Database(dbPath);
  sqlite.pragma('journal_mode = WAL');

  applyMigrations(sqlite);

  sqliteInstance = sqlite;
  dbInstance = drizzle(sqlite, { schema });

  return dbInstance;
};

export const closeDb = (): void => {
  if (sqliteInstance) {
    sqliteInstance.close();
  }
  sqliteInstance = null;
  dbInstance = null;
};

export { schema };



