# DHR Bazar Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Admin Authority Isolation**: Only `mddaloarhossainrifat@gmail.com` (`email_verified == true`) is automatically authorized as `super_admin`. Additional admins must exist in `/admins/{uid}` with `active == true` and cannot self-elevate or mutate their own role.
2. **Order & PII Isolation**: `/orders/{orderId}` contains customer PII (`customerName`, `phone`, `detailedAddress`). Guests and unauthenticated visitors can NEVER `get`, `list`, `update`, or `delete` orders. Authenticated customers may only read orders where `resource.data.userId == request.auth.uid`.
3. **Zero-PII Public Order Tracking**: Public tracking uses `/trackingLookups/{trackingId_phoneLast4}` which supports `allow get` ONLY (never `allow list`), contains zero PII (no name, no phone, no street address), and must be created atomically alongside `/orders/{orderId}` using `existsAfter`.
4. **Catalog Integrity**: Only verified admins can create, update, or delete `/products`, `/categories`, `/banners`, `/coupons`, `/locations`, and `/settings`.
5. **Temporal & Volumetric Integrity**: All `createdAt`/`updatedAt` timestamps on server-validated writes match `request.time`, all IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and all strings/arrays enforce strict `.size()` bounds.
6. **AI Chat, Memory & Settings Isolation**: `/aiConversations/{convId}` and subcollection `/messages/{msgId}` are strictly scoped to the owning admin (`adminUid == request.auth.uid`). `/aiUsage/{uid}` and `/aiSettings/{uid}` may only be created/updated by the owning admin and listed only by `super_admin`. `/aiMemories/{memoryId}` enforces `ownerUid == request.auth.uid`, and `personal`-scoped memories are strictly gated to `isSuperAdmin()` so staff/managers can never read or inject owner personal memories.

## 2. The "Dirty Dozen+" Attack Payloads (Must Return PERMISSION_DENIED)
1. **Self-Admin Escalation**: Random signed-in user tries to `create` `/admins/{theirUid}` with `{ role: "super_admin", active: true }`.
2. **Unverified Admin Email Spoof**: User with `email == "mddaloarhossainrifat@gmail.com"` but `email_verified == false` tries to update `/products/p1`.
3. **Shadow Field Injection on Order**: Guest/Customer tries to create `/orders/o1` with an extra shadow field `{ isPaidOverride: true }`.
4. **Orphan Tracking Lookup Injection**: Attacker tries to create `/trackingLookups/FAKE_1234` without creating a matching `/orders/{orderId}` in the same atomic batch.
5. **Tracking Lookup Enumeration (`list`)**: Unauthenticated visitor runs `getDocs(collection(db, "trackingLookups"))` to scrape order statuses.
6. **Cross-Customer Order Read**: Signed-in Customer A attempts `getDoc(doc(db, "orders", "customer_b_order"))`.
7. **Orders Collection Scrape (`list`)**: Signed-in Customer A runs `getDocs(collection(db, "orders"))` without `where("userId", "==", uid)`.
8. **Guest Order Status Forgery**: Customer tries to `update` their own `/orders/{orderId}` to set `status: "Delivered"` or `total: 0`.
9. **Price Tampering on Product**: Non-admin user tries to `update` `/products/dhr-jkt-01` to set `discountPrice: 1`.
10. **Path ID Poisoning**: Attacker attempts to write `/orders/invalid$id*with>128chars...` violating `isValidId()`.
11. **Timestamp Forgery**: User submits `/orders/o1` with a backdated `createdAt` not equal to `request.time`.
12. **Review Approval Spoofing**: Customer submits `/reviews/r1` with `userId` belonging to another user or tries to delete someone else's review.
13. **Cross-Admin AI Chat Snooping**: Admin A tries to `get` or `create` a message under Admin B's `/aiConversations/{convId}/messages/{msgId}`.
14. **Staff Personal Memory Access**: Non-owner manager/staff tries to `get`, `list`, or `create` `/aiMemories/{memoryId}` with `scope: "personal"` or `ownerUid` belonging to the store owner.
