import crypto from 'node:crypto';
import * as webpush from 'web-push';
import {
  ApiHttpError,
  loadFirebaseMeta,
  verifyFirebaseBearerToken,
} from './firebaseAuthVerify.js';

const DEFAULT_CANONICAL_URL = 'https://dhr-bazar.vercel.app';
const DEFAULT_ADMIN_EMAIL = 'mddaloarhossainrifat@gmail.com';
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

// Bounded in-memory deduplication caches for the running server/instance lifecycle
const sentNewOrderEmails = new Set<string>();
const sentPushEvents = new Set<string>();
const MAX_CACHE_SIZE = 1000;

function rememberBounded(set: Set<string>, key: string) {
  if (set.size >= MAX_CACHE_SIZE) {
    const first = set.values().next().value;
    if (first) set.delete(first);
  }
  set.add(key);
}

function stripQuotes(value: string | undefined): string {
  const trimmed = (value || '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveSafeOrigin(rawOrigin?: string): string {
  const fromEnv = stripQuotes(process.env.CANONICAL_SITE_URL);
  const candidate = (fromEnv || rawOrigin || DEFAULT_CANONICAL_URL).replace(/\/+$/, '');
  try {
    const u = new URL(candidate);
    if (u.protocol === 'https:' || u.protocol === 'http:') {
      return u.origin;
    }
  } catch {
    // Fallback below
  }
  return DEFAULT_CANONICAL_URL;
}

/**
 * Validates that a Web Push subscription endpoint is HTTPS and belongs to a
 * recognized browser push service host (anti-SSRF guard).
 */
export function isAllowedPushEndpoint(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  const allowedSuffixes = [
    'fcm.googleapis.com',
    '.googleapis.com',
    '.push.services.mozilla.com',
    '.push.apple.com',
    'notify.windows.com',
    '.notify.windows.com',
    '.push.samsungosp.com',
    '.push.opera.com',
  ];
  return allowedSuffixes.some((suffix) =>
    suffix.startsWith('.') ? host.endsWith(suffix) : host === suffix
  );
}

function maskEmailAddress(email: string): string {
  const parts = email.trim().split('@');
  if (parts.length !== 2) return '';
  const local = parts[0];
  const domain = parts[1];
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

export function validateResendSender(rawFrom: string): {
  valid: boolean;
  address: string | null;
  reason: string | null;
} {
  const trimmed = stripQuotes(rawFrom);
  if (!trimmed) {
    return {
      valid: false,
      address: null,
      reason:
        'EMAIL_FROM is not configured. Set EMAIL_FROM to a verified Resend sender address (e.g., "DHR Bazar <orders@yourdomain.com>").',
    };
  }

  const angleMatch = trimmed.match(/<([^<>]+)>/);
  const candidateEmail = (angleMatch ? angleMatch[1] : trimmed).trim().toLowerCase();
  const emailRegex = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
  if (!emailRegex.test(candidateEmail)) {
    return {
      valid: false,
      address: null,
      reason: 'EMAIL_FROM is not a valid email address format.',
    };
  }

  const domain = candidateEmail.split('@')[1] || '';
  if (
    candidateEmail === 'onboarding@resend.dev' ||
    domain === 'resend.dev' ||
    domain === 'example.com' ||
    domain === 'yourdomain.com' ||
    domain === 'test.com'
  ) {
    return {
      valid: false,
      address: candidateEmail,
      reason:
        'EMAIL_FROM uses an unverified or placeholder sender domain (e.g., resend.dev). Verify your custom domain in Resend and set EMAIL_FROM before enabling email alerts.',
    };
  }

  return { valid: true, address: trimmed, reason: null };
}

export function getPushAndEmailConfigStatus() {
  const vapidPublicKey = stripQuotes(process.env.VAPID_PUBLIC_KEY);
  const vapidPrivateKey = stripQuotes(process.env.VAPID_PRIVATE_KEY);
  const vapidSubject =
    stripQuotes(process.env.VAPID_SUBJECT) || `mailto:${DEFAULT_ADMIN_EMAIL}`;
  const resendApiKey = stripQuotes(process.env.RESEND_API_KEY);
  const rawEmailFrom = stripQuotes(process.env.EMAIL_FROM);
  const senderCheck = validateResendSender(rawEmailFrom);
  const adminAlertEmail =
    stripQuotes(process.env.ADMIN_ALERT_EMAIL) || DEFAULT_ADMIN_EMAIL;

  const missingPushEnvVars: string[] = [];
  if (!vapidPublicKey) missingPushEnvVars.push('VAPID_PUBLIC_KEY');
  if (!vapidPrivateKey) missingPushEnvVars.push('VAPID_PRIVATE_KEY');

  const missingEmailEnvVars: string[] = [];
  if (!resendApiKey) missingEmailEnvVars.push('RESEND_API_KEY');
  if (!senderCheck.valid) missingEmailEnvVars.push('EMAIL_FROM');

  const pushConfigured = Boolean(vapidPublicKey && vapidPrivateKey);
  const emailConfigured = Boolean(resendApiKey && senderCheck.valid && adminAlertEmail);

  const emailWarning = emailConfigured
    ? null
    : !resendApiKey && !senderCheck.valid
    ? 'Email alerts are disabled because RESEND_API_KEY and a verified EMAIL_FROM sender are not configured yet. Order placement and in-app notifications continue normally, and ADMIN_ALERT_EMAIL remains saved.'
    : !senderCheck.valid
    ? `${senderCheck.reason} Order placement and in-app notifications continue normally, and ADMIN_ALERT_EMAIL remains saved.`
    : 'Email alerts are disabled because RESEND_API_KEY is not configured yet. Order placement and in-app notifications continue normally, and ADMIN_ALERT_EMAIL remains saved.';

  return {
    vapidPublicKey: vapidPublicKey || null,
    pushConfigured,
    emailConfigured,
    emailDisabledGracefully: !emailConfigured,
    emailWarning,
    vapidSubjectConfigured: Boolean(vapidSubject),
    adminAlertEmailConfigured: Boolean(adminAlertEmail),
    adminAlertEmailSaved: Boolean(adminAlertEmail),
    adminAlertEmailMasked: adminAlertEmail ? maskEmailAddress(adminAlertEmail) : null,
    emailFromConfigured: senderCheck.valid,
    emailFromReason: senderCheck.reason,
    missingPushEnvVars,
    missingEmailEnvVars,
  };
}

function getFirestoreBaseUrl(): string {
  const meta = loadFirebaseMeta();
  const dbId = meta.firestoreDatabaseId || '(default)';
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    meta.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents`;
}

function getFirestoreString(docFields: Record<string, any> | undefined, key: string): string {
  const v = docFields?.[key]?.stringValue;
  return typeof v === 'string' ? v : '';
}

function getFirestoreNumber(docFields: Record<string, any> | undefined, key: string): number {
  const intVal = docFields?.[key]?.integerValue;
  if (intVal !== undefined) return Number(intVal) || 0;
  const dblVal = docFields?.[key]?.doubleValue;
  if (dblVal !== undefined) return Number(dblVal) || 0;
  return 0;
}

function getFirestoreBool(docFields: Record<string, any> | undefined, key: string): boolean {
  return docFields?.[key]?.booleanValue === true;
}

interface NotifyNewOrderBody {
  orderId?: string;
  trackingId?: string;
  trackingToken?: string;
  customerName?: string;
  phone?: string;
  itemsSummaryText?: string;
  origin?: string;
}

/**
 * Sends a professional HTML email notification ("New Order – DHR Bazar")
 * to the configured Admin Alert Email when a real order is placed.
 * Cross-checks the public tracking lookup doc in Firestore so arbitrary spam
 * cannot forge fake order emails.
 */
export async function handleNewOrderEmailNotify(
  rawBody: NotifyNewOrderBody,
  requestOrigin?: string
) {
  const orderId = String(rawBody?.orderId || '').trim();
  const trackingId = String(rawBody?.trackingId || '').trim().toUpperCase();
  const trackingToken = String(rawBody?.trackingToken || '').trim();

  if (!SAFE_ID_RE.test(orderId) || !SAFE_ID_RE.test(trackingId)) {
    throw new ApiHttpError(400, 'Invalid orderId or trackingId.', 'INVALID_ORDER_PARAMS');
  }

  const resendApiKey = stripQuotes(process.env.RESEND_API_KEY);
  const adminAlertEmail =
    stripQuotes(process.env.ADMIN_ALERT_EMAIL) || DEFAULT_ADMIN_EMAIL;
  const senderCheck = validateResendSender(stripQuotes(process.env.EMAIL_FROM));

  if (!resendApiKey || !senderCheck.valid || !senderCheck.address) {
    const missingEnvVars: string[] = [];
    if (!resendApiKey) missingEnvVars.push('RESEND_API_KEY');
    if (!senderCheck.valid) missingEnvVars.push('EMAIL_FROM');

    return {
      ok: true,
      sent: false,
      configured: false,
      disabledGracefully: true,
      provider: 'resend',
      adminAlertEmailSaved: Boolean(adminAlertEmail),
      missingEnvVars,
      reason:
        senderCheck.reason ||
        'RESEND_API_KEY is not configured on the server. Email alerts are disabled gracefully without affecting order placement or in-app notifications.',
    };
  }
  const emailFrom = senderCheck.address;

  if (sentNewOrderEmails.has(orderId)) {
    return {
      ok: true,
      sent: false,
      duplicate: true,
      configured: true,
      provider: 'resend',
    };
  }

  // Verify the order genuinely exists via the non-PII public trackingLookup doc
  const lookupKey =
    trackingToken && SAFE_ID_RE.test(trackingToken) ? trackingToken : trackingId;
  const lookupUrl = `${getFirestoreBaseUrl()}/trackingLookups/${encodeURIComponent(lookupKey)}`;

  let lookupRes: Response;
  try {
    lookupRes = await fetch(lookupUrl, { signal: AbortSignal.timeout(8000) });
  } catch {
    throw new ApiHttpError(502, 'Unable to verify order in database.', 'ORDER_VERIFY_FAILED');
  }

  if (!lookupRes.ok) {
    throw new ApiHttpError(404, 'Order tracking record not found.', 'ORDER_NOT_FOUND');
  }

  const lookupJson = (await lookupRes.json()) as { fields?: Record<string, any> };
  const fields = lookupJson.fields;
  const verifiedOrderId = getFirestoreString(fields, 'orderId');
  const verifiedTrackingId = getFirestoreString(fields, 'trackingId');
  const verifiedTotal = getFirestoreNumber(fields, 'total');
  const verifiedItemCount = getFirestoreNumber(fields, 'itemCount');
  const verifiedDivision = getFirestoreString(fields, 'division');

  if (verifiedOrderId !== orderId || verifiedTrackingId !== trackingId) {
    throw new ApiHttpError(403, 'Order verification mismatch.', 'ORDER_MISMATCH');
  }

  const itemsList: Array<{ name: string; qty: number }> = [];
  const rawItems = fields?.itemsSummary?.arrayValue?.values;
  if (Array.isArray(rawItems)) {
    for (const entry of rawItems.slice(0, 15)) {
      const m = entry?.mapValue?.fields;
      if (m) {
        const name = getFirestoreString(m, 'nameEn') || getFirestoreString(m, 'nameBn') || 'Product';
        const qty = getFirestoreNumber(m, 'quantity') || 1;
        itemsList.push({ name, qty });
      }
    }
  }

  const origin = resolveSafeOrigin(rawBody?.origin || requestOrigin);
  const trackingUrl = `${origin}/track/${encodeURIComponent(lookupKey)}`;
  const adminOrderUrl = `${origin}/admin?tab=orders&orderId=${encodeURIComponent(orderId)}`;
  const customerName = String(rawBody?.customerName || 'Customer').trim().slice(0, 120);
  const phone = String(rawBody?.phone || '').trim().slice(0, 24);
  const orderDateText = new Date().toLocaleString('en-GB', {
    timeZone: 'Asia/Dhaka',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const itemsRowsHtml =
    itemsList.length > 0
      ? itemsList
          .map(
            (item) =>
              `<tr><td style="padding:6px 0;border-bottom:1px solid #eee;font-size:13px;color:#111827;">${escapeHtml(
                item.name
              )}</td><td style="padding:6px 0;border-bottom:1px solid #eee;font-size:13px;color:#374151;text-align:right;">× ${
                item.qty
              }</td></tr>`
          )
          .join('')
      : `<tr><td style="padding:6px 0;font-size:13px;color:#111827;">${escapeHtml(
          rawBody?.itemsSummaryText || `${verifiedItemCount} item(s)`
        )}</td><td style="padding:6px 0;font-size:13px;color:#374151;text-align:right;">× ${verifiedItemCount}</td></tr>`;

  const html = `
  <!doctype html>
  <html>
    <body style="margin:0;padding:0;background:#f5f5f4;font-family:Arial,Helvetica,sans-serif;">
      <div style="max-width:580px;margin:24px auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e7e5e4;">
        <div style="background:#18181b;color:#ffffff;padding:20px 24px;">
          <div style="font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#a1a1aa;">DHR Bazar • New Order Alert</div>
          <h1 style="margin:6px 0 0;font-size:20px;font-weight:700;">New Order Received — #${escapeHtml(orderId)}</h1>
        </div>
        <div style="padding:24px;">
          <table style="width:100%;border-collapse:collapse;font-size:13px;color:#1f2937;margin-bottom:18px;">
            <tr><td style="padding:5px 0;color:#6b7280;width:140px;">Order ID</td><td style="padding:5px 0;font-weight:700;">#${escapeHtml(orderId)}</td></tr>
            <tr><td style="padding:5px 0;color:#6b7280;">Tracking ID</td><td style="padding:5px 0;font-weight:700;">${escapeHtml(trackingId)}</td></tr>
            <tr><td style="padding:5px 0;color:#6b7280;">Customer</td><td style="padding:5px 0;font-weight:600;">${escapeHtml(customerName)}</td></tr>
            ${phone ? `<tr><td style="padding:5px 0;color:#6b7280;">Phone</td><td style="padding:5px 0;">${escapeHtml(phone)}</td></tr>` : ''}
            <tr><td style="padding:5px 0;color:#6b7280;">Division</td><td style="padding:5px 0;">${escapeHtml(verifiedDivision)}</td></tr>
            <tr><td style="padding:5px 0;color:#6b7280;">Order Date</td><td style="padding:5px 0;">${escapeHtml(orderDateText)} (BST)</td></tr>
            <tr><td style="padding:5px 0;color:#6b7280;">Total Payable</td><td style="padding:5px 0;font-size:16px;font-weight:700;color:#16a34a;">৳${verifiedTotal.toLocaleString('en-US')} (COD)</td></tr>
          </table>
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:#6b7280;margin-bottom:6px;">Products (${verifiedItemCount})</div>
          <table style="width:100%;border-collapse:collapse;margin-bottom:22px;">
            ${itemsRowsHtml}
          </table>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <a href="${escapeHtml(adminOrderUrl)}" style="display:inline-block;background:#7c3aed;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;padding:11px 18px;border-radius:10px;margin-right:8px;">Open Order in Admin</a>
            <a href="${escapeHtml(trackingUrl)}" style="display:inline-block;background:#f4f4f5;color:#18181b;text-decoration:none;font-size:13px;font-weight:700;padding:11px 18px;border-radius:10px;border:1px solid #d4d4d8;">Live Tracking Link</a>
          </div>
        </div>
        <div style="padding:14px 24px;background:#fafaf9;border-top:1px solid #e7e5e4;font-size:11px;color:#71717a;">
          This automated alert was generated by DHR Bazar Order System.
        </div>
      </div>
    </body>
  </html>`;

  let resendRes: Response;
  try {
    resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: emailFrom,
        to: [adminAlertEmail],
        subject: 'New Order – DHR Bazar',
        html,
      }),
      signal: AbortSignal.timeout(10000),
    });
  } catch (err) {
    console.warn('[DHR-EMAIL-DISABLED] Network error while sending order alert email:', err);
    return {
      ok: true,
      sent: false,
      configured: false,
      disabledGracefully: true,
      provider: 'resend',
      adminAlertEmailSaved: Boolean(adminAlertEmail),
      reason: 'Email provider unreachable. Order placement and notifications were not affected.',
    };
  }

  if (!resendRes.ok) {
    const errText = await resendRes.text().catch(() => '');
    console.warn(
      `[DHR-EMAIL-DISABLED] Resend rejected order email (${resendRes.status}): ${errText.slice(0, 160)}`
    );
    return {
      ok: true,
      sent: false,
      configured: false,
      disabledGracefully: true,
      provider: 'resend',
      adminAlertEmailSaved: Boolean(adminAlertEmail),
      reason: `Email sender rejected by Resend (${resendRes.status}). Verify EMAIL_FROM domain in Resend; orders and in-app notifications continue normally.`,
    };
  }

  rememberBounded(sentNewOrderEmails, orderId);
  return {
    ok: true,
    sent: true,
    configured: true,
    disabledGracefully: false,
    provider: 'resend',
    to: adminAlertEmail,
  };
}

interface SendOrderPushBody {
  orderId?: string;
  trackingId?: string;
  trackingToken?: string;
  title?: string;
  message?: string;
  eventId?: string;
  origin?: string;
}

/**
 * Admin-only Web Push dispatcher.
 * Uses the caller's verified Firebase Admin Bearer token to read orderPushSubscriptions
 * from Firestore REST API (zero service account needed!), sends Web Push messages
 * using VAPID keys, cleans up expired 404/410 subscriptions, and records an audit log.
 */
export async function handleSendOrderPush(
  authHeader: string | undefined,
  rawBody: SendOrderPushBody,
  requestOrigin?: string
) {
  const adminUser = await verifyFirebaseBearerToken(authHeader, { requireAdmin: true });

  const orderId = String(rawBody?.orderId || '').trim();
  const trackingId = String(rawBody?.trackingId || '').trim().toUpperCase();
  const trackingToken = String(rawBody?.trackingToken || '').trim();
  const title = String(rawBody?.title || '').trim().slice(0, 160);
  const message = String(rawBody?.message || '').trim().slice(0, 500);
  const eventId =
    String(rawBody?.eventId || '').trim().slice(0, 128) ||
    `evt_${orderId}_${Date.now()}`;

  if (!SAFE_ID_RE.test(orderId) || !SAFE_ID_RE.test(trackingId)) {
    throw new ApiHttpError(400, 'Invalid orderId or trackingId.', 'INVALID_ORDER_PARAMS');
  }
  if (!title || !message) {
    throw new ApiHttpError(400, 'Notification title and message are required.', 'MISSING_FIELDS');
  }

  const vapidPublicKey = stripQuotes(process.env.VAPID_PUBLIC_KEY);
  const vapidPrivateKey = stripQuotes(process.env.VAPID_PRIVATE_KEY);
  const vapidSubject =
    stripQuotes(process.env.VAPID_SUBJECT) || `mailto:${DEFAULT_ADMIN_EMAIL}`;

  if (!vapidPublicKey || !vapidPrivateKey) {
    return {
      ok: true,
      configured: false,
      sentCount: 0,
      failedCount: 0,
      expiredRemoved: 0,
      totalSubscribers: 0,
      provider: 'web-push',
      missingEnvVars: [
        ...(!vapidPublicKey ? ['VAPID_PUBLIC_KEY'] : []),
        ...(!vapidPrivateKey ? ['VAPID_PRIVATE_KEY'] : []),
      ],
      reason:
        'VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are not configured on the server yet. Generate free VAPID keys (`npx web-push generate-vapid-keys`) and add them to your server/Vercel environment variables.',
    };
  }

  const dedupKey = `${orderId}::${eventId}`;
  if (sentPushEvents.has(dedupKey)) {
    return {
      ok: true,
      configured: true,
      duplicate: true,
      sentCount: 0,
      failedCount: 0,
      expiredRemoved: 0,
      totalSubscribers: 0,
      provider: 'web-push',
    };
  }

  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

  // Query active subscriptions for this orderId using the verified Admin Bearer token
  const baseUrl = getFirestoreBaseUrl();
  const queryUrl = `${baseUrl}:runQuery`;

  const qRes = await fetch(queryUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${adminUser.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'orderPushSubscriptions' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'orderId' },
            op: 'EQUAL',
            value: { stringValue: orderId },
          },
        },
        limit: 50,
      },
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!qRes.ok) {
    throw new ApiHttpError(
      502,
      `Failed to load push subscriptions (${qRes.status}).`,
      'SUBSCRIPTION_QUERY_FAILED'
    );
  }

  const rows = (await qRes.json()) as Array<{
    document?: { name?: string; fields?: Record<string, any> };
  }>;

  const activeSubs = rows
    .map((r) => r.document)
    .filter((doc): doc is { name: string; fields: Record<string, any> } => {
      if (!doc?.name || !doc?.fields) return false;
      return getFirestoreBool(doc.fields, 'active');
    });

  const origin = resolveSafeOrigin(rawBody?.origin || requestOrigin);
  const trackUrlKey =
    trackingToken && SAFE_ID_RE.test(trackingToken) ? trackingToken : trackingId;
  const targetUrl = `${origin}/track/${encodeURIComponent(trackUrlKey)}`;

  let sentCount = 0;
  let failedCount = 0;
  let expiredRemoved = 0;

  const payloadStr = JSON.stringify({
    title,
    body: message,
    icon: '/android-chrome-192x192.png',
    badge: '/favicon-32x32.png',
    tag: `dhr-order-${orderId}-${eventId}`,
    data: {
      url: targetUrl,
      orderId,
      trackingId,
      eventId,
    },
  });

  for (const doc of activeSubs) {
    const f = doc.fields;
    const endpoint = getFirestoreString(f, 'endpoint');
    const p256dh = getFirestoreString(f, 'p256dh');
    const authKey = getFirestoreString(f, 'auth');

    if (!endpoint || !p256dh || !authKey || !isAllowedPushEndpoint(endpoint)) {
      failedCount++;
      continue;
    }

    try {
      await webpush.sendNotification(
        {
          endpoint,
          keys: { p256dh, auth: authKey },
        },
        payloadStr,
        { TTL: 86400 }
      );
      sentCount++;
    } catch (err: any) {
      const statusCode = Number(err?.statusCode || 0);
      if (statusCode === 404 || statusCode === 410) {
        // Clean up expired subscription document using Admin Bearer token
        expiredRemoved++;
        await fetch(`https://firestore.googleapis.com/v1/${doc.name}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${adminUser.token}` },
          signal: AbortSignal.timeout(5000),
        }).catch(() => {});
      } else {
        failedCount++;
      }
    }
  }

  rememberBounded(sentPushEvents, dedupKey);

  // Best-effort write to orderPushLogs using Admin Bearer token
  const logId = `plog_${crypto.randomBytes(6).toString('hex')}`;
  const nowIso = new Date().toISOString();
  const meta = loadFirebaseMeta();
  const dbId = meta.firestoreDatabaseId || '(default)';
  const logDocName = `projects/${meta.projectId}/databases/${dbId}/documents/orderPushLogs/${logId}`;

  await fetch(`${baseUrl}:commit`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${adminUser.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: logDocName,
            fields: {
              id: { stringValue: logId },
              orderId: { stringValue: orderId },
              trackingId: { stringValue: trackingId },
              eventId: { stringValue: eventId },
              title: { stringValue: title },
              message: { stringValue: message },
              sentCount: { integerValue: String(sentCount) },
              failedCount: { integerValue: String(failedCount) },
              expiredRemoved: { integerValue: String(expiredRemoved) },
              totalSubscribers: { integerValue: String(activeSubs.length) },
              provider: { stringValue: 'web-push' },
              sentByUid: { stringValue: adminUser.uid },
              sentByName: { stringValue: (adminUser.adminProfile?.name || adminUser.email || 'Admin').slice(0, 120) },
              createdAtIso: { stringValue: nowIso },
            },
          },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          ],
        },
      ],
    }),
    signal: AbortSignal.timeout(6000),
  }).catch(() => {});

  return {
    ok: true,
    configured: true,
    sentCount,
    failedCount,
    expiredRemoved,
    totalSubscribers: activeSubs.length,
    provider: 'web-push',
    eventId,
  };
}
