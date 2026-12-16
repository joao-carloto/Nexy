// Started by Playwright (webServer in playwright.config.mjs): a mock OpenAI API
// and a Nexy server on a copy of the seed database, wired together, so the
// browser tests can use the AI features at no cost.
// Usage: node tests/support/e2e-server.mjs <port>
import { startMockOpenAI } from './mock-openai.mjs';
import { startNexy } from './nexy-server.mjs';

const port = Number(process.argv[2]) || 3123;

const mock = await startMockOpenAI();
const nexy = await startNexy({ port, openaiBaseURL: mock.url });
console.log(`Nexy test server ready at ${nexy.baseURL} (mock OpenAI at ${mock.url})`);

let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  await nexy.stop().catch(() => {});
  await mock.close().catch(() => {});
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
