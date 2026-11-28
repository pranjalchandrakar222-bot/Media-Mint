# MediaMintNews Security Specification

## 1. Data Invariants
1. Public readers may only read `published` articles, `active` breaking alerts, `approved` comments, enabled categories, active advertisements, public reporter bios, media items, and public site settings.
2. Only verified admins (bootstrapped Super Admin `pranjalchandrakar222@gmail.com` with `email_verified == true` or active staff listed in `/admins/{uid}`) may create, update, or delete articles, breaking alerts, categories, reporters, media, ads, settings, or activity logs.
3. User PII (`/users/{userId}`) is strictly isolated to `isOwner(userId)` or `isAdmin()`. Users cannot self-assign `isBlocked` or create documents in `/admins/{uid}`.
4. Comments and citizen submissions must bind `authorUid`/`submitterUid == request.auth.uid`, enforce strict key allowlists (`hasAll`/`hasOnly`), string length caps, and immutable ownership fields on update.
5. Every single-document operation (`get`, `create`, `update`, `delete`) validates document IDs via `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars).

## 2. Dirty Dozen Adversarial Payloads
1. Unverified email admin spoof (`email: pranjalchandrakar222@gmail.com`, `email_verified: false`) attempting article write -> DENIED.
2. Regular reader creating `/admins/{uid}` with `role: "Super Admin"` -> DENIED.
3. Non-owner reading `/users/{otherUid}` PII -> DENIED.
4. Reader updating own `/users/{uid}` with shadow field `isAdmin: true` or modifying `isBlocked: false` -> DENIED.
5. Unauthenticated visitor attempting `get` on draft article (`status: "draft"`) -> DENIED.
6. Authenticated reader posting comment with spoofed `authorUid: "other-uid"` -> DENIED.
7. Authenticated reader injecting 50KB comment body -> DENIED.
8. Authenticated reader mutating immutable `authorUid` or `articleId` on comment update -> DENIED.
9. Attacker injecting malformed 200-char document ID (`../admin/hack`) -> DENIED.
10. Attacker submitting citizen report with `status: "published"` directly -> DENIED.
11. Non-admin listing `/activityLogs` -> DENIED.
12. Non-admin modifying `/settings/global` -> DENIED.
