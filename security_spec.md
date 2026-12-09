# Security Specification — LiveChat Link Generator & Meta Pixel Engine

## 1. Data Invariants
1. **Strict Ownership on Creation**: Every `campaigns/{campaignId}` document must have `ownerId == request.auth.uid`, verified email (`request.auth.token.email_verified == true`), and initial counters `views == 0`, `clicks == 0`, `fbclidHits == 0` (or `views == 1` only when explicitly seeded? No: enforce `views == 0, clicks == 0, fbclidHits == 0` on creation for deterministic integrity).
2. **Immutable Identity & Creation Timestamp**: `ownerId` and `createdAt` can never be altered after creation.
3. **Public Landing Readability Without PII**: Public visitors (`?c=<campaignId>`) may `get` a single `campaigns/{campaignId}` document by ID, while `list` queries are strictly scoped to `resource.data.ownerId == request.auth.uid` (or verified admin).
4. **Telemetry-Only Public Increments**: Public visitors on `?c=<campaignId>` may only increment `views`, `clicks`, or `fbclidHits` by at most `+1` per write (`affectedKeys().hasOnly(['views', 'clicks', 'fbclidHits'])`), without touching `redirectUrl`, `pixelId`, `bubbles`, or `ownerId`.
5. **Bounded Strings & Arrays**: Every string field has strict `.size()` bounds, `bubbles` is bounded to `1..10` items with shape validation, and IDs match `^[a-zA-Z0-9_-]{1,64}$`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Create**: Create `/campaigns/20036233` with `auth == null` -> `PERMISSION_DENIED`.
2. **Identity Spoofing**: Authenticated user A creates `/campaigns/20036233` with `ownerId: "user-B"` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` creates `/campaigns/20036233` -> `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection**: Create `/campaigns/20036233` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
5. **Client Timestamp Forgery**: Create `/campaigns/20036233` with `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
6. **Public Redirect Hijack**: Unauthenticated visitor updates `redirectUrl` or `pixelId` on `/campaigns/20036233` -> `PERMISSION_DENIED`.
7. **Counter Tampering / Reset**: Public visitor updates `views: 999999` or decrements `clicks: 0` -> `PERMISSION_DENIED`.
8. **Cross-Owner Edit / Delete**: User B attempts to update `ctaLabel` or delete User A's `/campaigns/20036233` -> `PERMISSION_DENIED`.
9. **Owner Transfer Attempt**: User A attempts to update `ownerId` to `"user-B"` -> `PERMISSION_DENIED`.
10. **Blanket Collection Scrape**: Unauthenticated user or User B runs `list` on `/campaigns` without `where('ownerId', '==', uid)` -> `PERMISSION_DENIED`.
11. **ID Poisoning / Resource Exhaustion**: Create `/campaigns/<150-char-invalid-id>` or `bubbles` with 50 entries or 5KB string -> `PERMISSION_DENIED`.
12. **Unauthenticated Admin Escalation**: User tries to write `/admins/{uid}` -> `PERMISSION_DENIED`.
