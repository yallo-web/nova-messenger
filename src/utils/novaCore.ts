export const MAX_FILE_BYTES = 2_147_483_648; // Exact 2 GB = 2 * 1024^3 bytes
export const CHUNK_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB chunks

export type ThemeMode = 'dark' | 'light' | 'amoled';
export type LanguageCode = 'ru' | 'en' | 'it' | 'es' | 'de' | 'fr' | 'uk';
export type ChatFilter = 'all' | 'unread' | 'direct' | 'group' | 'saved' | 'files' | 'archived';

export interface ChatSummaryLike {
  chatId: string;
  type: 'direct' | 'group' | 'saved';
  title: string;
  lastMessageText: string;
  lastMessageType: string;
  unreadCount: number;
  pinned: boolean;
  archived: boolean;
  updatedAtMs: number;
}

export interface ParsedQrPayload {
  valid: boolean;
  kind: 'user' | 'group' | 'call' | 'invalid';
  identifier: string;
  displayUri: string;
  reason?: string;
}

const NOVA_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateNovaId(seed?: string): string {
  if (seed && seed.length > 0) {
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const chars: string[] = [];
    let state = hash >>> 0;
    for (let i = 0; i < 8; i++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      chars.push(NOVA_ALPHABET[state % NOVA_ALPHABET.length]);
    }
    return `NOVA-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}`;
  }
  const part = () =>
    Array.from({ length: 4 }, () => NOVA_ALPHABET[Math.floor(Math.random() * NOVA_ALPHABET.length)]).join('');
  return `NOVA-${part()}-${part()}`;
}

export function validateFileTransferSize(bytes: number): { ok: boolean; reason?: string } {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return { ok: false, reason: 'EMPTY_OR_INVALID_SIZE' };
  }
  if (bytes > MAX_FILE_BYTES) {
    return { ok: false, reason: 'EXCEEDS_2GB_LIMIT' };
  }
  return { ok: true };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 Б';
  const units = ['Б', 'КБ', 'МБ', 'ГБ'];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val >= 10 || idx === 0 ? val.toFixed(0) : val.toFixed(2)} ${units[idx]}`;
}

export function computeTransferEta(uploadedBytes: number, totalBytes: number, bytesPerSec: number): string {
  if (bytesPerSec <= 0 || uploadedBytes >= totalBytes) return '0 с';
  const remainingSec = Math.ceil((totalBytes - uploadedBytes) / bytesPerSec);
  if (remainingSec < 60) return `${remainingSec} с`;
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  if (mins < 60) return `${mins} м ${secs} с`;
  const hrs = Math.floor(mins / 60);
  return `${hrs} ч ${mins % 60} м`;
}

export function parseQrPayload(rawInput: string): ParsedQrPayload {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 256) {
    return { valid: false, kind: 'invalid', identifier: '', displayUri: '', reason: 'EMPTY_OR_TOO_LONG' };
  }

  // Reject unsafe schemes such as javascript:, data:, http:, https: external redirects
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return { valid: false, kind: 'invalid', identifier: '', displayUri: '', reason: 'UNSAFE_SCHEME' };
  }

  const directIdMatch = /^NOVA-([A-Z0-9]{4}-[A-Z0-9]{4})$/i.exec(trimmed);
  if (directIdMatch) {
    const id = `NOVA-${directIdMatch[1].toUpperCase()}`;
    return { valid: true, kind: 'user', identifier: id, displayUri: `nova://user/${id}` };
  }

  const userUriMatch = /^nova:\/\/user\/(NOVA-[A-Z0-9]{4}-[A-Z0-9]{4})$/i.exec(trimmed);
  if (userUriMatch) {
    const id = userUriMatch[1].toUpperCase();
    return { valid: true, kind: 'user', identifier: id, displayUri: `nova://user/${id}` };
  }

  const groupUriMatch = /^nova:\/\/group\/([a-zA-Z0-9_-]{3,64})$/.exec(trimmed);
  if (groupUriMatch) {
    return {
      valid: true,
      kind: 'group',
      identifier: groupUriMatch[1],
      displayUri: `nova://group/${groupUriMatch[1]}`,
    };
  }

  const callUriMatch = /^nova:\/\/call\/([a-zA-Z0-9_-]{3,64})$/.exec(trimmed);
  if (callUriMatch) {
    return {
      valid: true,
      kind: 'call',
      identifier: callUriMatch[1],
      displayUri: `nova://call/${callUriMatch[1]}`,
    };
  }

  return { valid: false, kind: 'invalid', identifier: '', displayUri: '', reason: 'UNRECOGNIZED_NOVA_QR' };
}

export function buildUserQrUri(novaId: string): string {
  return `nova://user/${novaId}`;
}

export function filterAndSortChats<T extends ChatSummaryLike>(
  chats: T[],
  filter: ChatFilter,
  query: string
): T[] {
  const q = query.trim().toLowerCase();
  return chats
    .filter((chat) => {
      if (filter === 'archived') {
        if (!chat.archived) return false;
      } else if (chat.archived) {
        return false;
      }

      if (filter === 'unread' && chat.unreadCount <= 0) return false;
      if (filter === 'direct' && chat.type !== 'direct') return false;
      if (filter === 'group' && chat.type !== 'group') return false;
      if (filter === 'saved' && chat.type !== 'saved') return false;
      if (filter === 'files' && !['file', 'image', 'video', 'audio'].includes(chat.lastMessageType)) {
        return false;
      }

      if (q) {
        const hay = `${chat.title} ${chat.lastMessageText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAtMs - a.updatedAtMs;
    });
}

export function sanitizeMessageText(text: string, maxLength = 4000): string {
  return text.replace(/\r\n/g, '\n').trim().slice(0, maxLength);
}
