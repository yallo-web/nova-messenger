import * as admin from 'firebase-admin';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';

const MAX_FILE_BYTES = 2_147_483_648; // 2 GB

export const verifyFileTransferMetadata = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Требуется вход в аккаунт');
  }
  const { chatId, fileName, sizeBytes, sha256 } = request.data as {
    chatId?: string;
    fileName?: string;
    sizeBytes?: number;
    sha256?: string;
  };
  if (!chatId || !fileName || typeof sizeBytes !== 'number') {
    throw new HttpsError('invalid-argument', 'Некорректные метаданные файла');
  }
  if (sizeBytes <= 0 || sizeBytes > MAX_FILE_BYTES) {
    throw new HttpsError('out-of-range', 'Файл превышает лимит 2 ГБ (2 147 483 648 байт)');
  }
  const memberDoc = await admin
    .firestore()
    .doc(`chats/${chatId}/members/${request.auth.uid}`)
    .get();
  if (!memberDoc.exists || memberDoc.data()?.canSendFiles === false) {
    throw new HttpsError('permission-denied', 'Нет прав на отправку файлов в этот чат');
  }
  return { allowed: true, maxBytes: MAX_FILE_BYTES, verifiedSha256: sha256 || null };
});

export const cleanupExpiredTransfers = onSchedule('every 12 hours', async () => {
  const bucket = admin.storage().bucket();
  const [files] = await bucket.getFiles({ prefix: 'tmp_uploads/' });
  const cutoffMs = Date.now() - 24 * 60 * 60 * 1000;
  for (const file of files) {
    const updated = new Date(file.metadata.updated || 0).getTime();
    if (updated > 0 && updated < cutoffMs) {
      await file.delete().catch(() => {});
    }
  }
});
