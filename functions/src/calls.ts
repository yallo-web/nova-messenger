import * as admin from 'firebase-admin';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';

export const generateTurnCredentials = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Требуется авторизация Firebase');
  }
  const iceServers: Array<{ urls: string[]; username?: string; credential?: string }> = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  ];
  if (process.env.TURN_URL) {
    iceServers.push({
      urls: [process.env.TURN_URL],
      username: process.env.TURN_USERNAME,
      credential: process.env.TURN_CREDENTIAL,
    });
  }
  return { iceServers };
});

export const cleanupEndedCalls = onSchedule('every 24 hours', async () => {
  const cutoff = admin.firestore.Timestamp.fromMillis(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const oldCalls = await admin
    .firestore()
    .collection('calls')
    .where('status', 'in', ['ended', 'missed'])
    .where('createdAt', '<', cutoff)
    .limit(200)
    .get();

  const batch = admin.firestore().batch();
  oldCalls.docs.forEach((doc) => batch.delete(doc.ref));
  await batch.commit();
});
