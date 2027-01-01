import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { getFirestore, initializeFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseAppletConfig from '../firebase-applet-config.json';

const firebaseConfig = {
  ...firebaseAppletConfig,
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || firebaseAppletConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || firebaseAppletConfig.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || firebaseAppletConfig.projectId,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseAppletConfig.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || firebaseAppletConfig.appId,
  firestoreDatabaseId:
    import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
    firebaseAppletConfig.firestoreDatabaseId,
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

function createFirestoreInstance() {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        ignoreUndefinedProperties: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);

export const SUPER_ADMIN_EMAIL = 'mddaloarhossainrifat@gmail.com';

export function isSuperAdminEmail(email?: string | null): boolean {
  return typeof email === 'string' && email.trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    console.warn('Device appears offline; Firestore will reconnect automatically when back online.');
    return false;
  }

  const delays = [1000, 2500];
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      return true;
    } catch (error) {
      const code = (error as { code?: string } | null)?.code || '';
      const msg = error instanceof Error ? error.message : String(error);
      const isTransientOffline =
        code === 'unavailable' ||
        msg.includes('the client is offline') ||
        msg.includes('unavailable') ||
        msg.includes('Could not reach Cloud Firestore');

      if (isTransientOffline && attempt < delays.length) {
        await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
        continue;
      }

      if (code === 'invalid-argument' || code === 'failed-precondition' || code === 'not-found') {
        console.error('Please check your Firebase configuration.', code || msg);
      } else if (isTransientOffline) {
        console.warn(
          'Firestore backend temporarily unreachable; app continues in offline cache mode and will sync when connectivity resumes.'
        );
      }
      return false;
    }
  }
  return false;
}

if (typeof window !== 'undefined') {
  window.setTimeout(() => {
    void testConnection();
  }, 400);
}

export async function signInWithGooglePopup() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provider);
}

export function phoneToStaffAuthEmail(phone: string): string {
  const cleaned = phone.replace(/[^0-9]/g, '');
  return `${cleaned}@staff.dhrbazar.app`;
}

export function customerPhoneToAuthEmail(phone: string): string {
  const cleaned = phone.replace(/[^0-9]/g, '');
  return `${cleaned}@customer.dhrbazar.app`;
}

export async function signInCustomerWithEmailPassword(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email, password);
}

export async function signInStaffWithMobilePassword(phone: string, password: string) {
  const syntheticEmail = phoneToStaffAuthEmail(phone);
  return signInWithEmailAndPassword(auth, syntheticEmail, password);
}

/**
 * Creates a Firebase Auth account for a staff admin on an isolated secondary app instance
 * so the currently signed-in Super Admin is never signed out.
 */
export async function createStaffAuthAccount(phone: string, password: string): Promise<string> {
  const secondaryName = 'staff-provisioner';
  const secondaryApp = getApps().some((a) => a.name === secondaryName)
    ? getApp(secondaryName)
    : initializeApp(firebaseConfig, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);
  const syntheticEmail = phoneToStaffAuthEmail(phone);
  const cred = await createUserWithEmailAndPassword(secondaryAuth, syntheticEmail, password);
  const newUid = cred.user.uid;
  await signOut(secondaryAuth);
  return newUid;
}

export { firebaseConfig };
