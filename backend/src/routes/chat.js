import express from 'express';
import { RequestError, requiredText } from '../http-errors.js';

export default function chatRouter(authenticate, chatResume) {
  const router = express.Router();
  router.post('/', authenticate, async (req, res, next) => {
    try {
      const question = requiredText(req.body?.question, 'Question', 4000);
      const conversationId = req.body?.conversationId ?? 'default';
      if (typeof conversationId !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(conversationId)) {
        throw new RequestError(400, 'Invalid conversation ID.');
      }
      const answer = await chatResume(question, req.user.uid, conversationId);
      res.json({ success: true, answer });
    } catch (err) {
      next(err);
    }
  });
  return router;
}
