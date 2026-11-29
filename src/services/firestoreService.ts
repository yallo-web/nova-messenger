import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { generateNovaId } from '../utils/novaCore';
import {
  NovaCallRecord,
  NovaChat,
  NovaContact,
  NovaMessage,
  NovaUserProfile,
} from '../types/nova';

const OFFLINE_QUEUE_KEY = 'nova_offline_outbox_v1';

export interface QueuedMessage {
  chatId: string;
  messageId: string;
  senderId: string;
  senderName: string;
  type: NovaMessage['type'];
  text: string;
  gifUrl?: string;
  fileId?: string;
  fileName?: string;
  fileSize?: number;
  fileMime?: string;
  fileSha256?: string;
  fileUrl?: string;
  voiceDurationSec?: number;
}

export function enqueueOfflineMessage(item: QueuedMessage): void {
  try {
    const existing = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]') as QueuedMessage[];
    existing.push(item);
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(existing));
  } catch {
    // ignore storage errors
  }
}

export function readOfflineQueue(): QueuedMessage[] {
  try {
    return JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]') as QueuedMessage[];
  } catch {
    return [];
  }
}

export function clearOfflineQueue(): void {
  try {
    localStorage.removeItem(OFFLINE_QUEUE_KEY);
  } catch {
    // ignore
  }
}

export async function ensureUserProfile(firebaseUser: User): Promise<NovaUserProfile> {
  const uid = firebaseUser.uid;
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;

  let publicSnap;
  try {
    publicSnap = await getDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  const novaId = publicSnap?.exists()
    ? String(publicSnap.data().novaId)
    : generateNovaId(uid);

  if (!publicSnap?.exists()) {
    const nicknameBase = (firebaseUser.email?.split('@')[0] || 'nova_user')
      .replace(/[^a-zA-Z0-9_]/g, '_')
      .slice(0, 24);
    const displayName = (firebaseUser.displayName || nicknameBase || 'NOVA User').slice(0, 80);

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', uid), {
        uid,
        novaId,
        nickname: nicknameBase.length >= 2 ? nicknameBase : `nova_${uid.slice(0, 5)}`,
        displayName,
        photoUrl: firebaseUser.photoURL || '',
        status: 'На связи в NOVA',
        bio: 'Профиль NOVA MESSENGER',
        online: true,
        lastSeen: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'users', uid, 'private', 'info'), {
        uid,
        email: firebaseUser.email || `${uid}@nova.local`,
        hideOnline: false,
        hideLastSeen: false,
        allowCallsFrom: 'everyone',
        allowGroupInvites: 'everyone',
        theme: 'dark',
        language: 'ru',
        updatedAt: serverTimestamp(),
      });

      // Create personal Saved Messages chat atomically
      const savedChatId = `saved_${uid}`;
      batch.set(doc(db, 'chats', savedChatId), {
        chatId: savedChatId,
        type: 'saved',
        title: 'Избранное',
        description: 'Личное облако заметок и файлов',
        createdBy: uid,
        isPublic: false,
        lastMessageText: 'Добро пожаловать в Избранное',
        lastMessageType: 'text',
        lastMessageSenderId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'chats', savedChatId, 'members', uid), {
        uid,
        role: 'creator',
        canSendMessages: true,
        canSendFiles: true,
        joinedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', uid, 'chatRefs', savedChatId), {
        ownerUid: uid,
        chatId: savedChatId,
        type: 'saved',
        title: 'Избранное',
        pinned: true,
        archived: false,
        unreadCount: 0,
        lastMessageText: 'Добро пожаловать в Избранное',
        lastMessageType: 'text',
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, userPath);
    }
  } else {
    try {
      await updateDoc(doc(db, 'users', uid), {
        online: true,
        lastSeen: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // non-fatal presence update
    }
  }

  let freshPublic;
  let freshPrivate;
  try {
    freshPublic = await getDoc(doc(db, 'users', uid));
    freshPrivate = await getDoc(doc(db, 'users', uid, 'private', 'info'));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, privatePath);
  }

  const pubData = freshPublic?.data() || {};
  const privData = freshPrivate?.data() || {};

  return {
    uid,
    novaId: String(pubData.novaId || novaId),
    nickname: String(pubData.nickname || 'user'),
    displayName: String(pubData.displayName || firebaseUser.displayName || 'NOVA User'),
    email: String(privData.email || firebaseUser.email || ''),
    photoUrl: String(pubData.photoUrl || firebaseUser.photoURL || ''),
    status: String(pubData.status || 'На связи'),
    bio: String(pubData.bio || ''),
    online: Boolean(pubData.online ?? true),
    lastSeen: 'Только что',
    createdAt: new Date().toISOString().slice(0, 10),
    isAdmin: firebaseUser.email === 'danikvrublevskii@gmail.com',
    privacy: {
      hideOnline: Boolean(privData.hideOnline),
      hideLastSeen: Boolean(privData.hideLastSeen),
      allowCallsFrom: (privData.allowCallsFrom as 'everyone' | 'contacts' | 'nobody') || 'everyone',
      allowGroupInvites: (privData.allowGroupInvites as 'everyone' | 'contacts') || 'everyone',
      e2eeEnabled: true,
      e2eeFingerprint: 'ECDH-P256-LOCAL',
    },
    notifications: {
      enabled: true,
      directOnly: false,
      sound: true,
      vibration: true,
      preview: true,
    },
    appearance: {
      theme: (privData.theme as 'dark' | 'light' | 'amoled') || 'dark',
      language: (privData.language as NovaUserProfile['appearance']['language']) || 'ru',
      fontSize: 15,
      animations: true,
      chatBackground: 'default',
    },
    dataSettings: {
      autoDownloadPhotos: true,
      autoDownloadVideos: false,
      autoDownloadFiles: false,
      useMobileData: true,
    },
  };
}

export function subscribeUserChats(
  uid: string,
  onChats: (chats: NovaChat[]) => void
): () => void {
  const path = `users/${uid}/chatRefs`;
  const q = query(collection(db, 'users', uid, 'chatRefs'), orderBy('updatedAt', 'desc'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items: NovaChat[] = snap.docs.map((d) => {
        const data = d.data();
        const updatedAt = data.updatedAt?.toMillis ? data.updatedAt.toMillis() : Date.now();
        return {
          chatId: String(data.chatId || d.id),
          type: (data.type as NovaChat['type']) || 'direct',
          title: String(data.title || 'Чат'),
          avatarUrl: data.avatarUrl ? String(data.avatarUrl) : undefined,
          pinned: Boolean(data.pinned),
          archived: Boolean(data.archived),
          muted: false,
          unreadCount: Number(data.unreadCount || 0),
          lastMessageText: String(data.lastMessageText || ''),
          lastMessageType: (data.lastMessageType as NovaMessage['type']) || 'text',
          updatedAtMs: updatedAt,
        };
      });
      onChats(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeChatMessages(
  chatId: string,
  onMessages: (messages: NovaMessage[]) => void
): () => void {
  const path = `chats/${chatId}/messages`;
  const q = query(collection(db, 'chats', chatId, 'messages'), orderBy('createdAt', 'asc'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const items: NovaMessage[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          messageId: String(data.messageId || d.id),
          chatId: String(data.chatId || chatId),
          senderId: String(data.senderId || ''),
          senderName: String(data.senderName || 'Пользователь'),
          type: (data.type as NovaMessage['type']) || 'text',
          text: String(data.text || ''),
          replyToId: data.replyToId ? String(data.replyToId) : undefined,
          forwardedFrom: data.forwardedFrom ? String(data.forwardedFrom) : undefined,
          reactions: {},
          edited: Boolean(data.edited),
          deleted: Boolean(data.deleted),
          pinned: Boolean(data.pinned),
          gifUrl: data.gifUrl ? String(data.gifUrl) : undefined,
          fileId: data.fileId ? String(data.fileId) : undefined,
          fileName: data.fileName ? String(data.fileName) : undefined,
          fileSize: typeof data.fileSize === 'number' ? data.fileSize : undefined,
          fileMime: data.fileMime ? String(data.fileMime) : undefined,
          fileSha256: data.fileSha256 ? String(data.fileSha256) : undefined,
          fileUrl: data.fileUrl ? String(data.fileUrl) : undefined,
          voiceDurationSec: typeof data.voiceDurationSec === 'number' ? data.voiceDurationSec : undefined,
          status: (data.status as NovaMessage['status']) || 'sent',
          createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
        };
      });
      onMessages(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeContacts(
  uid: string,
  onContacts: (contacts: NovaContact[]) => void
): () => void {
  const path = `users/${uid}/contacts`;
  const q = query(collection(db, 'users', uid, 'contacts'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: NovaContact[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.contactUid || d.id),
          novaId: String(data.novaId || ''),
          nickname: String(data.nickname || ''),
          displayName: String(data.displayName || 'Контакт'),
          photoUrl: String(data.photoUrl || ''),
          status: 'В контактах',
          online: true,
          lastSeen: 'Недавно',
          favorite: Boolean(data.favorite),
          blocked: Boolean(data.blocked),
        };
      });
      onContacts(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function sendFirestoreMessage(
  uid: string,
  payload: QueuedMessage
): Promise<void> {
  const msgPath = `chats/${payload.chatId}/messages/${payload.messageId}`;
  const docData: Record<string, unknown> = {
    messageId: payload.messageId,
    chatId: payload.chatId,
    senderId: payload.senderId,
    senderName: payload.senderName.slice(0, 80),
    type: payload.type,
    text: payload.text.slice(0, 4000),
    edited: false,
    deleted: false,
    pinned: false,
    status: 'sent',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (payload.gifUrl) docData.gifUrl = payload.gifUrl.slice(0, 1000);
  if (payload.fileId) docData.fileId = payload.fileId.slice(0, 128);
  if (payload.fileName) docData.fileName = payload.fileName.slice(0, 255);
  if (typeof payload.fileSize === 'number') docData.fileSize = payload.fileSize;
  if (payload.fileMime) docData.fileMime = payload.fileMime.slice(0, 128);
  if (payload.fileSha256) docData.fileSha256 = payload.fileSha256.slice(0, 128);
  if (payload.fileUrl) docData.fileUrl = payload.fileUrl.slice(0, 1000);
  if (typeof payload.voiceDurationSec === 'number') docData.voiceDurationSec = payload.voiceDurationSec;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'chats', payload.chatId, 'messages', payload.messageId), docData);
    batch.update(doc(db, 'chats', payload.chatId), {
      lastMessageText: (payload.text || payload.fileName || payload.type).slice(0, 500),
      lastMessageType: payload.type,
      lastMessageSenderId: uid,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid, 'chatRefs', payload.chatId), {
      lastMessageText: (payload.text || payload.fileName || payload.type).slice(0, 300),
      lastMessageType: payload.type,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, msgPath);
  }
}

export async function findPublicUserByNovaId(novaId: string): Promise<NovaContact | null> {
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), where('novaId', '==', novaId.trim().toUpperCase()), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0].data();
    return {
      uid: String(d.uid),
      novaId: String(d.novaId),
      nickname: String(d.nickname || ''),
      displayName: String(d.displayName || 'Пользователь'),
      photoUrl: String(d.photoUrl || ''),
      status: String(d.status || ''),
      online: Boolean(d.online),
      lastSeen: 'В сети',
      favorite: false,
      blocked: false,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addFirestoreContact(ownerUid: string, contact: NovaContact): Promise<void> {
  const path = `users/${ownerUid}/contacts/${contact.uid}`;
  try {
    await setDoc(doc(db, 'users', ownerUid, 'contacts', contact.uid), {
      ownerUid,
      contactUid: contact.uid,
      novaId: contact.novaId,
      nickname: contact.nickname,
      displayName: contact.displayName,
      photoUrl: contact.photoUrl,
      favorite: false,
      blocked: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createFirestoreGroup(
  creatorUid: string,
  title: string,
  description: string,
  isPublic: boolean
): Promise<string> {
  const chatId = `grp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `chats/${chatId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'chats', chatId), {
      chatId,
      type: 'group',
      title: title.slice(0, 120),
      description: description.slice(0, 400),
      createdBy: creatorUid,
      isPublic,
      lastMessageText: 'Группа создана',
      lastMessageType: 'text',
      lastMessageSenderId: creatorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'chats', chatId, 'members', creatorUid), {
      uid: creatorUid,
      role: 'creator',
      canSendMessages: true,
      canSendFiles: true,
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', creatorUid, 'chatRefs', chatId), {
      ownerUid: creatorUid,
      chatId,
      type: 'group',
      title: title.slice(0, 120),
      pinned: false,
      archived: false,
      unreadCount: 0,
      lastMessageText: 'Группа создана',
      lastMessageType: 'text',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return chatId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateProfileFields(
  uid: string,
  updates: { displayName: string; nickname: string; status: string; bio: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: updates.displayName.slice(0, 80),
      nickname: updates.nickname.slice(0, 40),
      status: updates.status.slice(0, 140),
      bio: updates.bio.slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateUserThemeAndLang(
  uid: string,
  theme: 'dark' | 'light' | 'amoled',
  language: string
): Promise<void> {
  const path = `users/${uid}/private/info`;
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'info'), {
      theme,
      language,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteAccountData(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'private', 'info'));
    await deleteDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}

export async function createFirestoreCall(
  callerUid: string,
  callerName: string,
  chatId: string,
  type: NovaCallRecord['type'],
  offerSdp?: string
): Promise<string> {
  const callId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `calls/${callId}`;
  try {
    await setDoc(doc(db, 'calls', callId), {
      callId,
      chatId,
      callerId: callerUid,
      callerName: callerName.slice(0, 80),
      type,
      status: 'active',
      isScreenSharing: false,
      offerSdp: offerSdp ? offerSdp.slice(0, 20000) : '',
      durationSec: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return callId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
