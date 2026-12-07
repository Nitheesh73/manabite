import * as SQLite from 'expo-sqlite';

// Lightweight read-through cache for previously loaded group data (restaurant
// lists, details, dish recommendations) so the app is useful with weak signal.
// Scoped by user id; wiped on sign-out / account switch.
let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;
function db() {
  dbPromise ??= SQLite.openDatabaseAsync('manabite-cache.db').then(async (d) => {
    await d.execAsync('PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS cache (user_id TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (user_id, key));');
    return d;
  });
  return dbPromise;
}

export async function cacheSet(userId: string, key: string, value: unknown) {
  try {
    const d = await db();
    await d.runAsync('INSERT OR REPLACE INTO cache (user_id, key, value, updated_at) VALUES (?, ?, ?, ?)', userId, key, JSON.stringify(value), Date.now());
  } catch {
    // cache is best-effort
  }
}

export async function cacheGet<T>(userId: string, key: string): Promise<T | null> {
  try {
    const d = await db();
    const row = await d.getFirstAsync<{ value: string }>('SELECT value FROM cache WHERE user_id = ? AND key = ?', userId, key);
    return row ? (JSON.parse(row.value) as T) : null;
  } catch {
    return null;
  }
}

export async function clearOfflineCache() {
  try {
    const d = await db();
    await d.execAsync('DELETE FROM cache;');
  } catch {
    // ignore
  }
}
