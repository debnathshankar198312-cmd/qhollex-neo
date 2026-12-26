import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { IS_PROD, MAX_BODY_SIZE, PORT } from './server/config.ts';
import { redactSecrets, securityHeaders } from './server/security.ts';
import { metaRouter } from './server/routes/meta.ts';
import { chatRouter } from './server/routes/chat.ts';
import { mediaRouter } from './server/routes/media.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(securityHeaders);
  const defaultJsonParser = express.json({ limit: MAX_BODY_SIZE });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/api/audio/transcribe') {
      next();
      return;
    }
    defaultJsonParser(req, res, next);
  });

  // Reject malformed JSON or oversized payloads cleanly without stack traces
  app.use((err: { type?: string }, _req: Request, res: Response, next: NextFunction) => {
    if (err && err.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    if (err && err.type === 'entity.too.large') {
      res.status(413).json({ error: `Request exceeds the ${MAX_BODY_SIZE} limit.` });
      return;
    }
    next(err);
  });

  app.use('/api', metaRouter);
  app.use('/api', chatRouter);
  app.use('/api', mediaRouter);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Qholax Neo server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', redactSecrets(String(err)));
  process.exit(1);
});
