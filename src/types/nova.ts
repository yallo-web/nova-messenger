import { LanguageCode, ThemeMode } from '../utils/novaCore';

export interface NovaUserProfile {
  uid: string;
  novaId: string;
  nickname: string;
  displayName: string;
  email: string;
  photoUrl: string;
  status: string;
  bio: string;
  online: boolean;
  lastSeen: string;
  createdAt: string;
  isAdmin: boolean;
  privacy: {
    hideOnline: boolean;
    hideLastSeen: boolean;
    allowCallsFrom: 'everyone' | 'contacts' | 'nobody';
    allowGroupInvites: 'everyone' | 'contacts';
    e2eeEnabled: boolean;
    e2eeFingerprint: string;
  };
  notifications: {
    enabled: boolean;
    directOnly: boolean;
    sound: boolean;
    vibration: boolean;
    preview: boolean;
  };
  appearance: {
    theme: ThemeMode;
    language: LanguageCode;
    fontSize: 14 | 15 | 16;
    animations: boolean;
    chatBackground: 'default' | 'nebula' | 'aurora' | 'carbon';
  };
  dataSettings: {
    autoDownloadPhotos: boolean;
    autoDownloadVideos: boolean;
    autoDownloadFiles: boolean;
    useMobileData: boolean;
  };
}

export interface NovaContact {
  uid: string;
  novaId: string;
  nickname: string;
  displayName: string;
  photoUrl: string;
  status: string;
  online: boolean;
  lastSeen: string;
  favorite: boolean;
  blocked: boolean;
  recent?: boolean;
}

export type MessageKind =
  | 'text'
  | 'gif'
  | 'image'
  | 'video'
  | 'audio'
  | 'voice'
  | 'file'
  | 'location'
  | 'contact'
  | 'sticker';

export type MessageDeliveryStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'error';

export interface NovaMessage {
  messageId: string;
  chatId: string;
  senderId: string;
  senderName: string;
  type: MessageKind;
  text: string;
  replyToId?: string;
  replyPreview?: string;
  forwardedFrom?: string;
  mentions?: string[];
  reactions: Record<string, string[]>;
  edited: boolean;
  deleted: boolean;
  pinned: boolean;
  favorite?: boolean;
  gifUrl?: string;
  fileId?: string;
  fileName?: string;
  fileSize?: number;
  fileMime?: string;
  fileSha256?: string;
  fileUrl?: string;
  voiceDurationSec?: number;
  waveform?: number[];
  location?: { lat: number; lng: number; label: string };
  sharedContact?: { novaId: string; displayName: string };
  scheduledAt?: number;
  expiresInSec?: number;
  status: MessageDeliveryStatus;
  createdAtMs: number;
}

export type GroupRole = 'creator' | 'admin' | 'moderator' | 'member';

export interface NovaGroupMember {
  uid: string;
  displayName: string;
  novaId: string;
  role: GroupRole;
  canSendMessages: boolean;
  canSendFiles: boolean;
  online: boolean;
}

export interface NovaChat {
  chatId: string;
  type: 'direct' | 'group' | 'saved';
  title: string;
  description?: string;
  avatarUrl?: string;
  peerUid?: string;
  peerNovaId?: string;
  online?: boolean;
  isPublic?: boolean;
  inviteCode?: string;
  pinned: boolean;
  archived: boolean;
  muted: boolean;
  unreadCount: number;
  lastMessageText: string;
  lastMessageType: MessageKind;
  updatedAtMs: number;
  members?: NovaGroupMember[];
  historyLog?: string[];
}

export interface NovaCallRecord {
  callId: string;
  chatId: string;
  peerName: string;
  peerNovaId: string;
  type: 'audio' | 'video' | 'group';
  direction: 'incoming' | 'outgoing' | 'missed';
  durationSec: number;
  isScreenSharing?: boolean;
  createdAtMs: number;
}

export interface ActiveTransfer {
  uploadId: string;
  chatId: string;
  file: File;
  fileName: string;
  sizeBytes: number;
  mimeType: string;
  uploadedBytes: number;
  uploadedChunks: number;
  totalChunks: number;
  speedBps: number;
  eta: string;
  sha256: string;
  state: 'hashing' | 'uploading' | 'paused' | 'completed' | 'error' | 'cancelled';
  error?: string;
}

export interface AdminReport {
  reportId: string;
  reporterName: string;
  targetName: string;
  targetUid: string;
  reason: string;
  status: 'open' | 'reviewed' | 'resolved';
  createdAtMs: number;
}
