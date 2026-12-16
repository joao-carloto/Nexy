// Starts a real Nexy server (server/app.mjs) for tests, isolated from the
// developer's own data and from the real OpenAI API.
//
// - Data: a copy of the seed database in a fresh temp folder, passed to the
//   server through NEXY_USER_DATA (the same variable Electron uses). Tests can
//   create and delete freely; the repo's server/data is never written.
// - Uploaded images are not copied (about 190 MB): API responses don't need
//   them, and the pages hide images that fail to load.
// - .env: the server runs with its working directory in the temp folder, so
//   dotenv finds no .env and a developer's real OPENAI_API_KEY is never used.
// - OpenAI: with no openaiBaseURL the key is empty (AI routes return 503) and
//   the base URL points at a closed port, so a bug can never reach the real
//   API. With openaiBaseURL (see mock-openai.mjs) a fake key is set and every
//   call goes to the mock.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SEED_DB = path.join(REPO_ROOT, 'server', 'data', 'nexyDB.sqlite');
const UNREACHABLE_OPENAI = 'http://127.0.0.1:9/v1';

export const TEST_ADMIN_PASSWORD = 'test-admin-password';
export const TEST_ADMIN_TOKEN_SECRET = 'test-admin-token-secret';

export function getFreePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

const TEMP_PREFIX = 'nexy-test-';

// Playwright stops its web server abruptly on Windows, so the e2e server's
// temp folder can't always delete itself. Each start removes leftovers older
// than an hour (never the folders of tests running right now).
function removeStaleTestFolders() {
  const cutoff = Date.now() - 60 * 60 * 1000;
  for (const name of fs.readdirSync(os.tmpdir())) {
    if (!name.startsWith(TEMP_PREFIX)) continue;
    const folder = path.join(os.tmpdir(), name);
    try {
      if (fs.statSync(folder).mtimeMs < cutoff) fs.rmSync(folder, { recursive: true, force: true });
    } catch {
      // In use or already gone: try again next time.
    }
  }
}

// openaiApiKey: a real key, for the live suite (tests/live) only. The server
// then talks to the real OpenAI API, and each test costs real money.
export async function startNexy({ openaiBaseURL = null, openaiApiKey = null, port = null } = {}) {
  removeStaleTestFolders();
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), TEMP_PREFIX));
  const dataDir = path.join(userData, 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.copyFileSync(SEED_DB, path.join(dataDir, 'nexyDB.sqlite'));

  const serverPort = port ?? (await getFreePort());
  const env = {
    ...process.env,
    NEXY_USER_DATA: userData,
    PORT: String(serverPort),
    HOST: '127.0.0.1',
    ADMIN_PASSWORD: TEST_ADMIN_PASSWORD,
    ADMIN_TOKEN_SECRET: TEST_ADMIN_TOKEN_SECRET,
    OPENAI_API_KEY: openaiBaseURL ? 'test-key' : '',
    OPENAI_BASE_URL: openaiBaseURL ?? UNREACHABLE_OPENAI,
  };
  delete env.OPENAI_ORG_ID;
  delete env.OPENAI_PROJECT_ID;
  if (openaiApiKey) {
    env.OPENAI_API_KEY = openaiApiKey;
    delete env.OPENAI_BASE_URL;
  }

  const child = spawn(process.execPath, [path.join(REPO_ROOT, 'server', 'app.mjs')], {
    cwd: userData,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let output = '';
  const collect = (chunk) => {
    output = (output + chunk).slice(-20000);
  };
  child.stderr.on('data', collect);

  const exited = new Promise((resolve) => child.once('exit', resolve));

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Nexy did not start within 20 s.\n${output}`)), 20000);
    child.stdout.on('data', (chunk) => {
      collect(chunk);
      if (output.includes('Server is running')) {
        clearTimeout(timer);
        resolve();
      }
    });
    exited.then((code) => {
      clearTimeout(timer);
      reject(new Error(`Nexy exited (code ${code}) before it started.\n${output}`));
    });
  });

  return {
    baseURL: `http://127.0.0.1:${serverPort}`,
    dataDir,
    logs: () => output,
    async stop() {
      if (child.exitCode === null) {
        child.kill();
        await exited;
      }
      // SQLite can hold the file for a moment after the process exits on Windows.
      fs.rmSync(userData, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    },
  };
}
