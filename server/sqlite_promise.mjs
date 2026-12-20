// Promise wrappers over the callback sqlite3 API, for code that opens its own
// short-lived connection (server/db_schema.mjs, server/packs.mjs) rather than
// using one of the server's long-lived ones.
import sqlite3 from 'sqlite3';

const BUSY_TIMEOUT_MS = 5000;

// Opens a connection that waits up to 5 s for a lock instead of failing at
// once: pack imports can run while the server is serving requests.
export function openDb(file, mode) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(file, mode ?? sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE, (err) => {
      if (err) return reject(err);
      db.run(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`, (pErr) => (pErr ? reject(pErr) : resolve(db)));
    });
  });
}

export function closeDb(db) {
  return new Promise((resolve) => db.close(() => resolve()));
}

// Resolves with { changes, lastID }.
export function run(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      resolve({ changes: this.changes, lastID: this.lastID });
    });
  });
}

export function get(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
  });
}

export function all(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows || [])));
  });
}

// Runs fn(db) inside BEGIN IMMEDIATE ... COMMIT, rolling back if it throws.
export async function inTransaction(db, fn) {
  await run(db, 'BEGIN IMMEDIATE');
  try {
    const result = await fn(db);
    await run(db, 'COMMIT');
    return result;
  } catch (err) {
    await run(db, 'ROLLBACK').catch(() => {});
    throw err;
  }
}
