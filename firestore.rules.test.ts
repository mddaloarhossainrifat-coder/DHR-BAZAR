/**
 * DHR Bazar Firestore Security Rules Specification & Verification Matrix
 * Maps each Dirty Dozen adversarial payload from security_spec.md
 * to the exact rule guard that blocks it with PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  payload: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_SPECS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Self-Admin Escalation',
    collection: '/admins/{uid}',
    operation: 'create',
    payload: { uid: 'attacker_uid', role: 'super_admin', active: true },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'isSuperAdmin() required for /admins writes',
  },
  {
    id: 'DD-02',
    name: 'Unverified Email Spoof',
    collection: '/products/{productId}',
    operation: 'update',
    payload: { price: 1, email_verified: false },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'isSuperAdmin() & isAdmin() mandate request.auth.token.email_verified == true',
  },
  {
    id: 'DD-03',
    name: 'Shadow Field Injection on Order',
    collection: '/orders/{orderId}',
    operation: 'create',
    payload: { id: 'o1', isPaidOverride: true },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'isValidOrder() enforces data.keys().hasOnly([...])',
  },
  {
    id: 'DD-04',
    name: 'Orphan Tracking Lookup Injection',
    collection: '/trackingLookups/{lookupId}',
    operation: 'create',
    payload: { lookupKey: 'TRK-FAKE_0000', orderId: 'nonexistent' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'existsAfter(/databases/$(database)/documents/orders/$(incoming().orderId))',
  },
  {
    id: 'DD-05',
    name: 'Tracking Lookup Enumeration',
    collection: '/trackingLookups',
    operation: 'list',
    payload: {},
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'allow list: if isAdmin();',
  },
  {
    id: 'DD-06',
    name: 'Cross-Customer Order Read',
    collection: '/orders/{orderId}',
    operation: 'get',
    payload: { targetOrderUserId: 'other_uid' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'allow get: if isAdmin() || (isSignedIn() && existing().userId == request.auth.uid);',
  },
  {
    id: 'DD-07',
    name: 'Unscoped Orders Collection Scrape',
    collection: '/orders',
    operation: 'list',
    payload: {},
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'allow list: if isAdmin() || (isSignedIn() && resource.data.userId == request.auth.uid);',
  },
  {
    id: 'DD-08',
    name: 'Customer Order Status Forgery',
    collection: '/orders/{orderId}',
    operation: 'update',
    payload: { status: 'Delivered', total: 0 },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'allow update: if isAdmin() && isValidOrder(incoming());',
  },
  {
    id: 'DD-09',
    name: 'Product Price Tampering',
    collection: '/products/{productId}',
    operation: 'update',
    payload: { discountPrice: 1 },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'allow update: if isAdmin() && isValidProduct(incoming());',
  },
  {
    id: 'DD-10',
    name: 'Path ID Poisoning',
    collection: '/orders/{orderId}',
    operation: 'create',
    payload: { orderId: 'invalid$id*with>chars' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'isValidId(orderId) regex ^[a-zA-Z0-9_\\-]+$ and <= 128 chars',
  },
  {
    id: 'DD-11',
    name: 'Backdated Timestamp Forgery',
    collection: '/orders/{orderId}',
    operation: 'create',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    id: 'DD-12',
    name: 'Review Impersonation',
    collection: '/reviews/{reviewId}',
    operation: 'create',
    payload: { userId: 'victim_uid', rating: 5 },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'isSignedIn() && incoming().userId == request.auth.uid',
  },
  {
    id: 'DD-13',
    name: 'Cross-Admin AI Chat Snooping',
    collection: '/aiConversations/{convId}/messages/{msgId}',
    operation: 'get',
    payload: { adminUid: 'other_admin_uid' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'get(/databases/$(database)/documents/aiConversations/$(convId)).data.adminUid == request.auth.uid',
  },
  {
    id: 'DD-14',
    name: 'Staff Personal Memory Access',
    collection: '/aiMemories/{memoryId}',
    operation: 'create',
    payload: { ownerUid: 'staff_uid', scope: 'personal', category: 'goal', title: 'Private note' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: '(isSuperAdmin() || incoming().scope == "business") && incoming().ownerUid == request.auth.uid',
  },
];
