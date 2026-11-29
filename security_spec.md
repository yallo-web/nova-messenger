# Security Specification & Payload-First TDD — NOVA MESSENGER

## 1. Data Invariants
1. **PII Isolation**: Public user profiles (`/users/{uid}`) never store `email` or private settings. All PII (`email`, `allowCallsFrom`, `hideOnline`) is isolated in `/users/{uid}/private/{docId}` readable only by the owner or verified admin.
2. **Master Gate Membership**: Messages (`/chats/{chatId}/messages/{messageId}`) and chat metadata (`/chats/{chatId}`) are accessible exclusively if `/chats/{chatId}/members/{request.auth.uid}` exists.
3. **Author Identity Integrity**: Message `senderId`, Contact `ownerUid`, Report `reporterId`, and Call `callerId` must match `request.auth.uid` on create and remain immutable on update.
4. **Terminal State Locking**: Once a call reaches `status == 'ended'` or `'missed'`, or a report reaches `'resolved'`, non-admin clients cannot transition it back to `'active'` or `'open'`.
5. **Temporal Integrity & Path Hardening**: Every document ID path variable is validated with `isValidId()`, strings are bounded with `.size()`, and `createdAt`/`updatedAt` timestamps must equal `request.time`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Identity Spoofing on Message**: `{ senderId: "victim_uid", ... }` by attacker -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on User**: `{ uid: attacker, ..., isAdmin: true }` -> `PERMISSION_DENIED` (`hasOnly` rejects ghost key).
3. **Unverified Email Bypass**: Admin email with `email_verified: false` -> `PERMISSION_DENIED`.
4. **PII Blanket Read**: Non-owner attempting `get(/users/victim/private/info)` -> `PERMISSION_DENIED`.
5. **Orphaned Message Write**: Writing to `/chats/nonexistent_chat/messages/m1` where user is not a member -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Document ID > 128 chars or containing `$` / `/` -> `PERMISSION_DENIED` (`isValidId`).
7. **Text Resource Exhaustion**: Message `text` of 50,000 chars -> `PERMISSION_DENIED` (`<= 4000`).
8. **Immutable Field Mutation**: Updating `senderId` or `createdAt` on an existing message -> `PERMISSION_DENIED`.
9. **Terminal State Re-open**: Updating a call from `status: "ended"` back to `"active"` -> `PERMISSION_DENIED`.
10. **Self-Assigned Group Role Escalation**: Non-creator adding themselves to `/chats/{chatId}/members/{uid}` with `role: "creator"` on existing group -> `PERMISSION_DENIED`.
11. **Oversized File Metadata**: Message with `fileSize: 3000000000` (> 2 GB = 2147483648) -> `PERMISSION_DENIED`.
12. **Blanket List Query Scraping**: Listing `/reports` or `/calls` without matching `reporterId` / `callerId` / `calleeId` -> `PERMISSION_DENIED`.
