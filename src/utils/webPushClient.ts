export interface PushEnvironmentInfo {
  supported: boolean;
  isIos: boolean;
  isStandalonePwa: boolean;
  permission: NotificationPermission | 'unsupported';
  reasonCode: 'ok' | 'ios_safari_tab' | 'no_api' | 'insecure_context' | 'denied';
}

export interface ServerPushConfig {
  vapidPublicKey: string | null;
  pushConfigured: boolean;
  emailConfigured: boolean;
  missingPushEnvVars: string[];
  missingEmailEnvVars: string[];
}

const DEVICE_ID_STORAGE_KEY = 'dhr_push_device_id';
const ORDER_SUB_PREFIX = 'dhr_push_sub_';

export function getOrCreatePushDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{12,64}$/.test(existing)) {
      return existing;
    }
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    const created = `dev_${Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')}`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return `dev_${Date.now().toString(36)}`;
  }
}

export function getLocalOrderSubActive(trackingToken: string): boolean {
  try {
    return localStorage.getItem(`${ORDER_SUB_PREFIX}${trackingToken}`) === '1';
  } catch {
    return false;
  }
}

export function setLocalOrderSubActive(trackingToken: string, active: boolean) {
  try {
    if (active) {
      localStorage.setItem(`${ORDER_SUB_PREFIX}${trackingToken}`, '1');
    } else {
      localStorage.removeItem(`${ORDER_SUB_PREFIX}${trackingToken}`);
    }
  } catch {
    // ignore storage errors
  }
}

export function detectPushEnvironment(): PushEnvironmentInfo {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      supported: false,
      isIos: false,
      isStandalonePwa: false,
      permission: 'unsupported',
      reasonCode: 'no_api',
    };
  }

  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
  const isStandalonePwa =
    Boolean((navigator as any).standalone) ||
    Boolean(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);

  if (!window.isSecureContext) {
    return {
      supported: false,
      isIos,
      isStandalonePwa,
      permission: 'unsupported',
      reasonCode: 'insecure_context',
    };
  }

  const hasApis =
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window;

  if (!hasApis) {
    return {
      supported: false,
      isIos,
      isStandalonePwa,
      permission: 'unsupported',
      reasonCode: isIos && !isStandalonePwa ? 'ios_safari_tab' : 'no_api',
    };
  }

  const perm = Notification.permission;
  return {
    supported: true,
    isIos,
    isStandalonePwa,
    permission: perm,
    reasonCode: perm === 'denied' ? 'denied' : 'ok',
  };
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputBuffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(outputBuffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function fetchServerPushConfig(): Promise<ServerPushConfig> {
  const res = await fetch('/api/push/config', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Unable to load push notification configuration.');
  }
  return (await res.json()) as ServerPushConfig;
}

export async function subscribeBrowserToWebPush(vapidPublicKey: string): Promise<{
  endpoint: string;
  p256dh: string;
  auth: string;
  platform: string;
  userAgent: string;
}> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    const err = new Error(
      permission === 'denied'
        ? 'PERMISSION_DENIED'
        : 'PERMISSION_DISMISSED'
    );
    throw err;
  }

  const registration = await navigator.serviceWorker.register('/sw-push.js', { scope: '/' });
  await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    });
  }

  const json = subscription.toJSON();
  const endpoint = json.endpoint || '';
  const p256dh = json.keys?.p256dh || '';
  const auth = json.keys?.auth || '';

  if (!endpoint || !p256dh || !auth) {
    throw new Error('Invalid push subscription returned by browser.');
  }

  const ua = navigator.userAgent || '';
  let platform = 'Desktop Browser';
  if (/Android/i.test(ua)) platform = 'Android Chrome/Browser';
  else if (/iPhone|iPad|iPod/i.test(ua)) platform = 'iOS Safari PWA';
  else if (/Windows/i.test(ua)) platform = 'Windows Desktop';
  else if (/Mac OS/i.test(ua)) platform = 'macOS Desktop';
  else if (/Linux/i.test(ua)) platform = 'Linux Desktop';

  return {
    endpoint,
    p256dh,
    auth,
    platform,
    userAgent: ua.slice(0, 280),
  };
}
