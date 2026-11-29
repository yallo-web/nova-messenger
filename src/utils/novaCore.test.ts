import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_FILE_BYTES,
  generateNovaId,
  validateFileTransferSize,
  formatFileSize,
  computeTransferEta,
  parseQrPayload,
  filterAndSortChats,
  sanitizeMessageText,
} from './novaCore';

test('generateNovaId produces deterministic valid format from seed', () => {
  const id1 = generateNovaId('user_uid_123');
  const id2 = generateNovaId('user_uid_123');
  assert.equal(id1, id2);
  assert.match(id1, /^NOVA-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
});

test('validateFileTransferSize enforces exact 2GB limit (2,147,483,648 bytes)', () => {
  assert.equal(MAX_FILE_BYTES, 2147483648);
  assert.equal(validateFileTransferSize(1024).ok, true);
  assert.equal(validateFileTransferSize(MAX_FILE_BYTES).ok, true);
  assert.equal(validateFileTransferSize(MAX_FILE_BYTES + 1).ok, false);
  assert.equal(validateFileTransferSize(0).ok, false);
  assert.equal(validateFileTransferSize(-5).ok, false);
});

test('formatFileSize and computeTransferEta format Russian units accurately', () => {
  assert.equal(formatFileSize(512), '512 Б');
  assert.equal(formatFileSize(1024 * 1024 * 5), '5.00 МБ');
  assert.equal(formatFileSize(MAX_FILE_BYTES), '2.00 ГБ');
  assert.equal(computeTransferEta(500, 1500, 500), '2 с');
  assert.equal(computeTransferEta(0, 12000, 100), '2 м 0 с');
});

test('parseQrPayload accepts valid NOVA URIs and blocks unsafe links', () => {
  const userQr = parseQrPayload('nova://user/NOVA-7K2M-9P4Q');
  assert.equal(userQr.valid, true);
  assert.equal(userQr.kind, 'user');
  assert.equal(userQr.identifier, 'NOVA-7K2M-9P4Q');

  const rawId = parseQrPayload('nova-ab12-cd34');
  assert.equal(rawId.valid, true);
  assert.equal(rawId.identifier, 'NOVA-AB12-CD34');

  const groupQr = parseQrPayload('nova://group/nova_dev_team');
  assert.equal(groupQr.valid, true);
  assert.equal(groupQr.kind, 'group');

  const xssAttempt = parseQrPayload('javascript:alert(1)');
  assert.equal(xssAttempt.valid, false);
  assert.equal(xssAttempt.reason, 'UNSAFE_SCHEME');

  const phishingUrl = parseQrPayload('https://evil.example.com/login');
  assert.equal(phishingUrl.valid, false);
});

test('filterAndSortChats prioritizes pinned chats and respects archive & search filters', () => {
  const sample = [
    {
      chatId: 'c1',
      type: 'direct' as const,
      title: 'Алина Соколова',
      lastMessageText: 'Отправила архив проекта',
      lastMessageType: 'file',
      unreadCount: 2,
      pinned: false,
      archived: false,
      updatedAtMs: 1000,
    },
    {
      chatId: 'c2',
      type: 'group' as const,
      title: 'NOVA Core Team',
      lastMessageText: 'Созвон в 18:00 по WebRTC',
      lastMessageType: 'text',
      unreadCount: 0,
      pinned: true,
      archived: false,
      updatedAtMs: 500,
    },
    {
      chatId: 'c3',
      type: 'direct' as const,
      title: 'Архивный контакт',
      lastMessageText: 'Старое сообщение',
      lastMessageType: 'text',
      unreadCount: 1,
      pinned: false,
      archived: true,
      updatedAtMs: 2000,
    },
  ];

  const allActive = filterAndSortChats(sample, 'all', '');
  assert.equal(allActive.length, 2);
  assert.equal(allActive[0].chatId, 'c2'); // pinned comes first

  const unread = filterAndSortChats(sample, 'unread', '');
  assert.equal(unread.length, 1);
  assert.equal(unread[0].chatId, 'c1');

  const archived = filterAndSortChats(sample, 'archived', '');
  assert.equal(archived.length, 1);
  assert.equal(archived[0].chatId, 'c3');

  const searched = filterAndSortChats(sample, 'all', 'webrtc');
  assert.equal(searched.length, 1);
  assert.equal(searched[0].chatId, 'c2');
});

test('sanitizeMessageText trims and bounds payload to 4000 chars', () => {
  assert.equal(sanitizeMessageText('  Привет\r\nмир  '), 'Привет\nмир');
  assert.equal(sanitizeMessageText('a'.repeat(5000)).length, 4000);
});
