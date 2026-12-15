import 'dotenv/config';
import { createApp } from './app.js';
import { initializeFirebase, verifyFirebaseToken } from './middleware/verifyFirebaseToken.js';
import { embedResume } from './services/embedResume.js';
import { matchJob } from './services/matchJob.js';
import { chatResume } from './services/chatResume.js';

initializeFirebase();

const app = createApp({
  authenticate: verifyFirebaseToken,
  embedResume,
  matchJob,
  chatResume,
  allowedOrigins: process.env.CORS_ORIGINS?.split(',').map((origin) => origin.trim()).filter(Boolean) || '*',
});
const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`CareerLens backend running on port ${port}`));
