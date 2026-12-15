import { existsSync, readFileSync } from 'node:fs';
import { getApps, initializeApp, applicationDefault, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export function initializeFirebase() {
  if (getApps().length) return;
  const path = process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
    (existsSync('serviceAccountKey.json') ? 'serviceAccountKey.json' : null);
  const credential = path ? cert(JSON.parse(readFileSync(path, 'utf8'))) : applicationDefault();
  initializeApp({ credential });
}

export async function verifyFirebaseToken(req, res, next) {
  const token = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization || '')?.[1];
  if (!token) return res.status(401).json({ error: 'Sign in to continue.' });

  try {
    req.user = await getAuth().verifyIdToken(token);
  } catch {
    return res.status(401).json({ error: 'Your session has expired. Sign in again.' });
  }
  next();
}
