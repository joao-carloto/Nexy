// Shared setup for every SQLite connection to nexyDB.sqlite.
//
// Three modules (app.mjs, utils.js, post_creator.js) each open their own
// connection to the same file at startup. WAL mode is a persistent property of
// the database file, so it only needs switching on once.
//
// Switching INTO WAL needs an exclusive lock. When the file was not yet in WAL
// (the seed bundle used to ship in rollback-journal mode) and the three
// connections all raced to convert it, SQLite could return SQLITE_BUSY
// immediately, without waiting out busy_timeout, because waiting could deadlock
// connections that each hold a shared lock. With no error callback on those
// PRAGMAs, node-sqlite3 turned that into an "Uncaught Exception: SQLITE_BUSY"
// dialog on a teacher's first launch.
//
// So the conversion now happens exactly once, on a single short-lived
// connection, before any of the three opens (ensureWalMode, awaited at the top
// level of paths.mjs, which every one of them imports first). Each connection
// then only reads the mode, and every PRAGMA has a callback: nothing here can
// throw. WAL is a performance setting; the app works without it.
import sqlite3 from 'sqlite3';

const BUSY_TIMEOUT_MS = 5000;
const WAL_MAX_ATTEMPTS = 10;

function setWal(db, label, attempt, done) {
  db.get('PRAGMA journal_mode = WAL', (err, row) => {
    if (!err) {
      if (row && String(row.journal_mode).toLowerCase() !== 'wal') {
        console.warn(`[db:${label}] Database stayed in "${row.journal_mode}" mode instead of WAL.`);
      }
      return done();
    }
    if (err.code === 'SQLITE_BUSY' && attempt < WAL_MAX_ATTEMPTS) {
      // Random backoff so concurrent callers don't retry in lockstep.
      setTimeout(() => setWal(db, label, attempt + 1, done), 50 + Math.random() * 150);
      return;
    }
    console.warn(`[db:${label}] Could not switch the database to WAL mode: ${err.message}`);
    done();
  });
}

// Switches the database file to WAL if it isn't already, then closes. Resolves
// in every case (errors are logged), so awaiting it can never block startup.
export function ensureWalMode(dbPath) {
  return new Promise((resolve) => {
    const db = new sqlite3.Database(dbPath, (openErr) => {
      if (openErr) {
        console.warn(`[db:setup] Could not open the database to check its mode: ${openErr.message}`);
        return resolve();
      }
      db.run(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`, () => {
        setWal(db, 'setup', 1, () => db.close(() => resolve()));
      });
    });
  });
}

// Per-connection setup for the long-lived connections. By the time these open,
// ensureWalMode has normally put the file in WAL, so this only reads the mode;
// the switch is a fallback for the unusual case where that didn't happen.
export function configureConnection(db, label) {
  db.run(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`, (err) => {
    if (err) console.warn(`[db:${label}] Could not set busy_timeout: ${err.message}`);
  });
  db.get('PRAGMA journal_mode', (err, row) => {
    if (err) return console.warn(`[db:${label}] Could not read the journal mode: ${err.message}`);
    if (!row || String(row.journal_mode).toLowerCase() !== 'wal') setWal(db, label, 1, () => {});
  });
}
