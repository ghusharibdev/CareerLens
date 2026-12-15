import express from 'express';
import { requiredText } from '../http-errors.js';

export default function matchRouter(authenticate, matchJob) {
  const router = express.Router();
  router.post('/', authenticate, async (req, res, next) => {
    try {
      const description = requiredText(req.body?.jobDescription, 'Job description', 20000);
      const result = await matchJob(description, req.user.uid);
      res.json({ success: true, result });
    } catch (err) {
      next(err);
    }
  });
  return router;
}
