import * as admin from 'firebase-admin';

admin.initializeApp();

export { onMessageCreatedNotify, onCallCreatedNotify } from './notifications';
export { cleanupEndedCalls, generateTurnCredentials } from './calls';
export { verifyFileTransferMetadata, cleanupExpiredTransfers } from './files';
export { giphyProxy } from './giphy';
