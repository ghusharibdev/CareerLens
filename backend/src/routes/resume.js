import express from 'express';
import multer from 'multer';
import { RequestError, requiredText } from '../http-errors.js';

const maxResumeBytes = 5 * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxResumeBytes + 1, files: 1, fields: 0 },
});

export default function resumeRouter(authenticate, embedResume) {
  const router = express.Router();
  router.post('/embed', authenticate, upload.single('resume'), async (req, res, next) => {
    try {
      if (!req.file) throw new RequestError(400, 'Upload a resume PDF.');
      if (req.file.size > maxResumeBytes) {
        throw new RequestError(413, 'The PDF must be 5 MiB or smaller.');
      }
      const fileName = requiredText(req.file.originalname, 'File name', 255);
      await embedResume(req.file.buffer, req.user.uid, fileName);
      res.json({ success: true, message: 'Resume embedded successfully.' });
    } catch (err) {
      next(err);
    }
  });
  return router;
}
