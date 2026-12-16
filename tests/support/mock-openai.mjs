// A fake OpenAI API for tests: the real SDK in server/ talks to it through
// OPENAI_BASE_URL, so the code under test is exactly what runs in production,
// with no cost, no network and predictable answers.
//
// Handles the three endpoints Nexy uses:
// - POST /v1/responses           text (posts, comments, bot replies, names, bios)
// - POST /v1/images/generations  post images and bot profile pictures
// - POST /v1/images/edits        edited images for human posts
//
// Every request is recorded in `requests`, so tests can check what the server
// asked for (model, cost settings, prompt contents).
import http from 'node:http';
import sharp from 'sharp';

export const DEFAULT_TEXT_REPLY = 'This is a mock reply from the test model.';

export async function startMockOpenAI() {
  const pngBase64 = (
    await sharp({ create: { width: 64, height: 64, channels: 3, background: { r: 40, g: 110, b: 190 } } })
      .png()
      .toBuffer()
  ).toString('base64');

  const requests = [];
  let textReply = () => DEFAULT_TEXT_REPLY;
  let failWith = null;

  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks);
    const isJson = (req.headers['content-type'] || '').includes('application/json');
    const body = isJson && raw.length ? JSON.parse(raw.toString('utf8')) : null;
    // Multipart requests (image edits) are kept as raw text, to check their fields.
    const rawText = isJson ? null : raw.toString('latin1');
    const entry = { method: req.method, path: req.url, headers: req.headers, body, rawText };
    requests.push(entry);

    const send = (status, payload) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(payload));
    };

    if (failWith) {
      return send(failWith, { error: { message: 'Mock OpenAI failure', type: 'server_error' } });
    }

    if (req.method === 'POST' && req.url === '/v1/responses') {
      return send(200, {
        id: `resp_mock_${requests.length}`,
        object: 'response',
        created_at: Math.floor(Date.now() / 1000),
        status: 'completed',
        model: body?.model,
        output: [
          {
            id: `msg_mock_${requests.length}`,
            type: 'message',
            role: 'assistant',
            status: 'completed',
            content: [{ type: 'output_text', text: textReply(entry), annotations: [] }],
          },
        ],
        usage: { input_tokens: 10, output_tokens: 10, total_tokens: 20 },
      });
    }

    if (req.method === 'POST' && (req.url === '/v1/images/generations' || req.url === '/v1/images/edits')) {
      return send(200, { created: Math.floor(Date.now() / 1000), data: [{ b64_json: pngBase64 }] });
    }

    send(404, { error: { message: `The mock has no handler for ${req.method} ${req.url}` } });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  return {
    url: `http://127.0.0.1:${port}/v1`,
    requests,
    // fn(request) returns the text the "model" answers with.
    setTextReply(fn) {
      textReply = fn;
    },
    // Answer every request with this HTTP status (e.g. 500), or null to stop.
    setFailure(status) {
      failWith = status;
    },
    reset() {
      requests.length = 0;
      textReply = () => DEFAULT_TEXT_REPLY;
      failWith = null;
    },
    close() {
      return new Promise((resolve) => server.close(resolve));
    },
  };
}
