import type { ViteDevServer } from 'vite';

/**
 * Vite plugin that adds an /api/chat endpoint to the dev server.
 * Handles JSON body parsing and delegates to the AI chat module.
 */
export function apiHandler() {
  return {
    name: 'api-handler',
    configureServer(server: ViteDevServer) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      server.middlewares.use('/api/chat', async (req: any, res: any) => {
        // Only handle POST
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          // Parse JSON body
          const body = await parseBody(req);
          const { message, gameState } = JSON.parse(body);

          if (!message || !gameState) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Missing message or gameState' }));
            return;
          }

          // Import chat module dynamically (server-side only)
          const { chatWithStella } = await import('../lib/ai/chat');
          const response = await chatWithStella(gameState, message);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(response));
        } catch (err: any) {
          console.error('[api/chat] Error:', err?.message || err);
          // Return a Stellar-interference-like fallback
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              reply: '...信号...干扰...听不清...',
              emotion: { fear: 5, trust: 0 },
              action: null,
            })
          );
        }
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      server.middlewares.use('/api/chat-split', async (req: any, res: any) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await parseBody(req);
          const { message, realState, fakeState } = JSON.parse(body);

          if (!message || !realState || !fakeState) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Missing message, realState, or fakeState' }));
            return;
          }

          const { chatWithStella, chatWithFakeStella } = await import('../lib/ai/chat');
          const [resultA, resultB] = await Promise.allSettled([
            chatWithStella(realState, message),
            chatWithFakeStella(fakeState, message),
          ]);

          const replyA = resultA.status === 'fulfilled' ? resultA.value.reply : null;
          const replyB = resultB.status === 'fulfilled' ? resultB.value.reply : null;

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ replyA, replyB }));
        } catch (err: any) {
          console.error('[api/chat-split] Error:', err?.message || err);
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ replyA: null, replyB: null }));
        }
      });
    },
  };
}

/** Parse JSON request body from incoming HTTP request */
function parseBody(req: any): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk: string) => {
      data += chunk;
    });
    req.on('end', () => resolve(data));
    req.on('error', (err: Error) => reject(err));
  });
}
