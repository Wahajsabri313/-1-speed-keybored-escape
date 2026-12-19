# Security Specification & Invariants

## Data Invariants
1. `/admin_state/{docId}` (`global`) can ONLY be created, updated, or deleted by the verified owner account `biguncwahajsabri@gmail.com` (`request.auth.token.email_verified == true && request.auth.token.email == 'biguncwahajsabri@gmail.com'`).
2. Players may only `get` `/admin_state/global` to synchronize live announcements, Raining Tacos events, Win X, 1M Luck, and Admin Abuse Treadmill state. `list` is forbidden.
3. `/users/{userId}` can ONLY be read (`get`), created, or updated by `request.auth.uid == userId` with `email_verified == true` (or the owner admin), and `uid` and `createdAt` remain immutable after creation.
4. No unauthenticated or unverified user can perform any write to any collection.
5. Every string field enforces strict `.size()` bounds; every ID matches `^[a-zA-Z0-9_\-]+$`; `updatedAt` and `createdAt` are enforced with `request.time`.

## Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated write to `/admin_state/global`.
2. Signed-in non-owner (`other@gmail.com`) write to `/admin_state/global`.
3. Owner email `biguncwahajsabri@gmail.com` with `email_verified: false` attempting write to `/admin_state/global`.
4. Owner write to `/admin_state/global` with extra ghost field `isHacked: true`.
5. Owner write to `/admin_state/global` with oversized `announcementMessage` (> 200 chars).
6. Owner write to `/admin_state/global` with forged `updatedByUid` != `request.auth.uid`.
7. Owner write to `/admin_state/global` with client-provided `updatedAt` instead of `request.time`.
8. Player A attempting `get` on `/users/playerB`.
9. Player A attempting `list` on `/users` or `/admin_state`.
10. Player A attempting `create` on `/users/playerA` with `uid: "playerB"`.
11. Player A attempting `update` on `/users/playerA` changing `createdAt` or `uid`.
12. Player A attempting `create` on `/users/playerA` with ghost field `isAdmin: true`.
