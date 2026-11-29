import * as admin from 'firebase-admin';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';

export const onMessageCreatedNotify = onDocumentCreated(
  'chats/{chatId}/messages/{messageId}',
  async (event) => {
    const data = event.data?.data();
    if (!data) return;
    const chatId = event.params.chatId;
    const senderId = String(data.senderId || '');
    const senderName = String(data.senderName || 'NOVA');
    const preview = String(data.text || data.fileName || data.type || 'Новое сообщение').slice(0, 120);

    const membersSnap = await admin.firestore().collection(`chats/${chatId}/members`).get();
    const targetUids = membersSnap.docs
      .map((d) => d.id)
      .filter((uid) => uid !== senderId);

    if (targetUids.length === 0) return;

    const tokens: string[] = [];
    for (const uid of targetUids) {
      const devicesSnap = await admin.firestore().collection(`users/${uid}/devices`).get();
      devicesSnap.forEach((doc) => {
        const fcmToken = doc.data().fcmToken;
        if (typeof fcmToken === 'string' && fcmToken.length > 0) {
          tokens.push(fcmToken);
        }
      });
    }

    if (tokens.length === 0) return;

    await admin.messaging().sendEachForMulticast({
      tokens,
      notification: {
        title: senderName,
        body: preview,
      },
      data: {
        type: 'chat_message',
        chatId,
        messageId: event.params.messageId,
      },
      android: {
        priority: 'high',
        notification: { channelId: 'nova_messages' },
      },
    });
  }
);

export const onCallCreatedNotify = onDocumentCreated(
  'calls/{callId}',
  async (event) => {
    const data = event.data?.data();
    if (!data) return;
    const calleeId = String(data.calleeId || '');
    if (!calleeId) return;

    const devicesSnap = await admin.firestore().collection(`users/${calleeId}/devices`).get();
    const tokens: string[] = [];
    devicesSnap.forEach((doc) => {
      const tok = doc.data().fcmToken;
      if (typeof tok === 'string' && tok) tokens.push(tok);
    });

    if (tokens.length === 0) return;

    await admin.messaging().sendEachForMulticast({
      tokens,
      data: {
        type: 'incoming_call',
        callId: event.params.callId,
        callerName: String(data.callerName || 'NOVA'),
        callType: String(data.type || 'video'),
      },
      android: { priority: 'high' },
    });
  }
);
