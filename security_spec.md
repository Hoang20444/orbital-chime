# Security Specification — Private Per-User Song Library

## 1. Data Invariants
1. **Strict Personal Isolation**: Every `/users/{userId}` and `/users/{userId}/songs/{songId}` document is strictly readable and writable ONLY by the verified authenticated user whose `request.auth.uid == userId`. No community user can list, read, create, update, or delete another user's private songs.
2. **Parent Master Gate**: A `/users/{userId}/songs/{songId}` document cannot exist or be modified unless the parent `/users/{userId}` document exists (or is created atomically in the same batch via `existsAfter`).
3. **Zero PII Exposure**: No email addresses, phone numbers, or addresses are persisted in Firestore documents, and `/users` explicitly denies `list`.
4. **Strict Schema & Volumetric Bounds**: All fields are allowlisted (`hasAll` + `hasOnly`), string lengths and numeric ranges are bounded, IDs match `^[a-zA-Z0-9_\-]+$`, note arrays are bounded to `<= 512` items with element type validation, and timestamps strictly match `request.time`.
5. **Immutability**: `uid`, `id`, `ownerId`, and `createdAt` cannot be modified after creation.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return `PERMISSION_DENIED`)
1. **Unauthenticated Song Read/List**: Anonymous caller attempts `get` or `list` on `/users/alice/songs`.
2. **Cross-User Snooping**: Authenticated user `bob` attempts `get` or `list` on `/users/alice/songs`.
3. **Identity Spoofing on Create**: Authenticated user `bob` attempts to create `/users/bob/songs/song_1` with `ownerId: "alice"`.
4. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create or update `/users/alice/songs/song_1`.
5. **Shadow / Ghost Field Injection**: Owner `alice` sends valid song payload plus ghost field `isAdmin: true`.
6. **ID Poisoning**: Owner `alice` attempts to create `/users/alice/songs/../../evil$id` or a 200-character document ID.
7. **Orphaned Subcollection Write**: Owner `alice` attempts to create `/users/alice/songs/song_1` when parent `/users/alice` does not exist and is not created in the same batch.
8. **Immutable Field Tampering**: Owner `alice` attempts to update `ownerId`, `id`, or `createdAt` on an existing song.
9. **Client Timestamp Forgery**: Owner `alice` attempts to create a song with a forged past timestamp instead of `serverTimestamp()` (`request.time`).
10. **Value Poisoning (Out-of-Bounds BPM/Title)**: Owner `alice` updates `bpm: 9999` or `title: "A".repeat(500)` on an allowlisted update field.
11. **Array Type / Size Exhaustion**: Owner `alice` sends `melodyNotes` with 600 items or non-map element `["bad"]`.
12. **User Enumeration**: Authenticated user attempts `list` on `/users` collection to scrape user profiles.
