import cors from 'cors';
import express from 'express';
import multer from 'multer';
import resumeRouter from './routes/resume.js';
import matchRouter from './routes/match.js';
import chatRouter from './routes/chat.js';

import { RequestError } from './http-errors.js';

export function createApp({ authenticate, embedResume, matchJob, chatResume, allowedOrigins = '*' }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: allowedOrigins }));
  app.use(express.json({ limit: '128kb' }));
  app.get('/health', (_, res) => res.json({ status: 'ok' }));
  app.use('/api/resume', resumeRouter(authenticate, embedResume));
  app.use('/api/match', matchRouter(authenticate, matchJob));
  app.use('/api/chat', chatRouter(authenticate, chatResume));

  app.use((_, res) => res.status(404).json({ error: 'Endpoint not found.' }));
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof RequestError) {
      return res.status(err.status).json({ error: err.message });
    }
    if (err instanceof multer.MulterError) {
      const tooLarge = err.code === 'LIMIT_FILE_SIZE';
      return res.status(tooLarge ? 413 : 400).json({
        error: tooLarge ? 'The PDF must be 5 MiB or smaller.' : 'Upload one resume PDF.',
      });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request is too large.' });
    }
    if (err.type === 'entity.parse.failed' || /^(Multipart:|Unexpected end of form)/.test(err.message)) {
      return res.status(400).json({ error: 'Malformed request.' });
    }
    console.error('CareerLens request failed', req.method, req.path, err.name, err.status ?? err.code ?? '');
    return res.status(500).json({ error: 'CareerLens could not complete the request. Please try again.' });
  });
  return app;
}
