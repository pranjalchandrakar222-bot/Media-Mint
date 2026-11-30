# MediaMintNews Security Specification

## 1. Data Invariants
1. Public readers may only read `published` articles, `active` breaking alerts, `approved` comments, enabled categories, active advertisements, active reporter profiles, and `/settings/global`.
2. Strictly ONE verified Super Admin (`pranjalchandrakar222@gmail.com`, case-insensitive match with `email_verified == true`) may access CMS admin collections and create, update, or delete articles, breaking alerts, categories, reporters, media, ads, settings, newsletter subscribers, or activity logs.
3. CMS `/media/{mediaId}` is strictly admin-only (`get`, `list`, `create`, `update`, `delete` require `isAdmin()`); public pages never list the CMS media library.
4. User PII (`/users/{userId}`) is strictly isolated to `isOwner(userId)` or `isAdmin()`. Users cannot self-assign `isBlocked` or create documents in `/admins/{uid}`.
5. Reader comments (`/comments/{commentId}`) and citizen submissions (`/citizenSubmissions/{submissionId}`) bind `authorUid`/`submitterUid == request.auth.uid`, enforce strict key allowlists (`hasAll`/`hasOnly`), length caps, immutable ownership fields, and require `status == 'pending'` on non-admin creation so all public submissions pass through moderation.
6. Public newsletter subscriptions (`/newsletterSubscribers/{subscriberId}`) allow unauthenticated `create` only with valid email, `consentAccepted == true`, `status == 'active'`, and deterministic non-PII `id == subscriberId`; reading, listing, updating, or deleting subscriber emails is strictly `isAdmin()`.
7. Every single-document operation validates document IDs via `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars).

## 2. Adversarial Payloads
1. Unverified email admin spoof (`email: pranjalchandrakar222@gmail.com`, `email_verified: false`) attempting article write -> DENIED.
2. Regular reader creating `/admins/{uid}` with `role: "Super Admin"` -> DENIED.
3. Non-owner reading `/users/{otherUid}` PII -> DENIED.
4. Reader updating own `/users/{uid}` with shadow field `isAdmin: true` or modifying `isBlocked: false` -> DENIED.
5. Unauthenticated visitor attempting `get` or `list` on draft/pending/scheduled article -> DENIED.
6. Authenticated reader posting comment with `status: "approved"` directly (bypassing moderation) or spoofed `authorUid` -> DENIED.
7. Authenticated reader injecting 50KB comment body -> DENIED.
8. Authenticated reader mutating immutable `authorUid` or `articleId` on comment update -> DENIED.
9. Attacker injecting malformed 200-char document ID (`../admin/hack`) -> DENIED.
10. Attacker submitting citizen report with `status: "published"` directly -> DENIED.
11. Unauthenticated visitor or regular reader listing `/media`, `/newsletterSubscribers`, or `/activityLogs` -> DENIED.
12. Non-admin modifying `/settings/global` -> DENIED.
13. Visitor submitting `/newsletterSubscribers/{id}` without `consentAccepted == true` or invalid email -> DENIED.
