import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesContent = fs.readFileSync(new URL('./DRAFT_firestore.rules', import.meta.url), 'utf8');

test('Dirty Dozen & Eight Pillars structural invariants are enforced in rules', () => {
  assert.match(rulesContent, /rules_version = '2';/);
  assert.match(rulesContent, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
  assert.match(rulesContent, /function isValidId\(id\)/);
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /match \/private\/\{docId\}/);
  assert.match(rulesContent, /data\.fileSize <= 2147483648/);
  assert.match(rulesContent, /existing\(\)\.status != 'ended' && existing\(\)\.status != 'missed'/);
  assert.match(rulesContent, /existing\(\)\.status != 'resolved'/);
  assert.doesNotMatch(rulesContent, /allow read, write: if true/);
  assert.doesNotMatch(rulesContent, /allow list: if isSignedIn\(\);/);
});
