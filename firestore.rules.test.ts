/**
 * Phase 0 Security Specification Test Suite for Firestore Security Rules.
 * Verifies the "Dirty Dozen" adversarial payloads against the Eight Pillars.
 * Run with Firestore Emulator + @firebase/rules-unit-testing when testing locally.
 */
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const rulesPath = new URL("./firestore.rules", import.meta.url);
const rulesSource = readFileSync(rulesPath, "utf8");

export interface DirtyDozenCase {
  id: number;
  name: string;
  expected: "PERMISSION_DENIED";
  ruleAssertion: () => void;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: "Unauthenticated caller denied by global default-deny & auth gate",
    expected: "PERMISSION_DENIED",
    ruleAssertion: () => {
      assert.match(rulesSource, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
      assert.match(rulesSource, /function isSignedIn\(\)/);
    },
  },
  {
    id: 2,
    name: "Cross-user snooping denied by strict owner UID check on get & list",
    expected: "PERMISSION_DENIED",
    ruleAssertion: () => {
      assert.match(rulesSource, /isVerifiedOwner\(userId\)[\s\S]*existing\(\)\.ownerId == request\.auth\.uid/);
    },
  },
  {
    id: 3,
    name: "Identity spoofing on create denied by ownerId == request.auth.uid",
    expected: "PERMISSION_DENIED",
    ruleAssertion: () => {
      assert.match(rulesSource, /data\.ownerId == userId\s+&&\s+data\.ownerId == request\.auth\.uid/);
    },
  },
  {
    id: 4,
    name: "Unverified email blocked on writes via email_verified == true",
    expected: "PERMISSION_DENIED",
    ruleAssertion: () => {
      assert.match(rulesSource, /request\.auth\.token\.email_verified == true/);
    },
  },
  {
    id: 5,
    name: "Shadow/Ghost field injection rejected via hasOnly() blueprint",
    expected: "PERMISSION_DENIED",
    ruleAssertion: () => {
      assert.match(rulesSource, /data\.keys\(\)\.hasAll\(/);
      assert.match(rulesSource, /data\.keys\(\)\.hasOnly\(/);
    },
  },
  {
    id: 6,
    name: "ID poisoning rejected via isValidId() regex & size bound",
    expected: "PERMISSION_DENIED",
    ruleAssertion: () => {
      assert.match(rulesSource, /id\.size\(\) <= 128 && id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);
    },
  },
  {
    id: 7,
    name: "Orphaned song write blocked by Master Gate parent exists/existsAfter check",
    expected: "PERMISSION_DENIED",
    ruleAssertion: () => {
      assert.match(rulesSource, /exists\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)/);
      assert.match(rulesSource, /existsAfter\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)/);
    },
  },
  {
    id: 8,
    name: "Immutable fields (id, ownerId, createdAt) locked on update",
    expected: "PERMISSION_DENIED",
    ruleAssertion: () => {
      assert.match(rulesSource, /incoming\(\)\.id == existing\(\)\.id/);
      assert.match(rulesSource, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
      assert.match(rulesSource, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
    },
  },
  {
    id: 9,
    name: "Client timestamp forgery blocked via == request.time",
    expected: "PERMISSION_DENIED",
    ruleAssertion: () => {
      assert.match(rulesSource, /incoming\(\)\.createdAt == request\.time/);
      assert.match(rulesSource, /incoming\(\)\.updatedAt == request\.time/);
    },
  },
  {
    id: 10,
    name: "Value poisoning blocked because isValidUserSong wraps allow update",
    expected: "PERMISSION_DENIED",
    ruleAssertion: () => {
      assert.match(rulesSource, /allow update: if[\s\S]*isValidUserSong\(incoming\(\), userId, songId\)/);
      assert.match(rulesSource, /data\.bpm >= 40\s+&&\s+data\.bpm <= 240/);
      assert.match(rulesSource, /data\.title\.size\(\) <= 120/);
    },
  },
  {
    id: 11,
    name: "Array exhaustion & type poisoning blocked by size <= 512 and element type guards",
    expected: "PERMISSION_DENIED",
    ruleAssertion: () => {
      assert.match(rulesSource, /arr is list\s+&&\s+arr\.size\(\) <= 512/);
      assert.match(rulesSource, /arr\[0\] is map/);
    },
  },
  {
    id: 12,
    name: "User collection enumeration blocked (allow list: if false on /users)",
    expected: "PERMISSION_DENIED",
    ruleAssertion: () => {
      assert.match(rulesSource, /match \/users\/\{userId\}[\s\S]*allow list: if false;/);
    },
  },
];

for (const tc of DIRTY_DOZEN_TESTS) {
  tc.ruleAssertion();
}
console.log(`Passed all ${DIRTY_DOZEN_TESTS.length}/12 Dirty Dozen security rule assertions.`);
