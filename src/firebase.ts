import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import type { User as FirebaseUser, UserCredential } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

export const SUPER_ADMIN_EMAIL = 'pranjalchandrakar222@gmail.com';
export const FIRESTORE_QUOTA_UPGRADE_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;
export const FIRESTORE_PRICING_URL = 'https://firebase.google.com/pricing#cloud-firestore';

export function isAuthorizedAdmin(
  user: FirebaseUser | null | undefined
): boolean {
  if (!user || !user.email || !user.emailVerified) return false;
  return user.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
}

export const firebaseApp = initializeApp(firebaseConfig);

function createPersistentFirestore(): Firestore {
  try {
    return initializeFirestore(
      firebaseApp,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createPersistentFirestore();
export const auth = getAuth(firebaseApp);

// Persist Firebase Auth session across separate browser tabs and reloads
void setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn('Auth persistence setup warning:', err);
});

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  code?: string;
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

export function extractFirebaseErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object') return '';
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? code.trim().toLowerCase() : '';
}

export function isFirestoreQuotaError(error: unknown): boolean {
  const code = extractFirebaseErrorCode(error);
  const raw = error instanceof Error ? error.message : String(error || '');
  const lower = raw.toLowerCase();
  return (
    code === 'resource-exhausted' ||
    code === 'firestore/resource-exhausted' ||
    lower.includes('quota exceeded') ||
    lower.includes('quota limit exceeded') ||
    lower.includes('free daily read units') ||
    lower.includes('resource_exhausted')
  );
}

export function formatFirebaseErrorHindi(
  error: unknown,
  fallback = 'कार्रवाई पूरी नहीं हो सकी। कृपया पुनः प्रयास करें।'
): { code: string; message: string } {
  const code = extractFirebaseErrorCode(error);
  const rawMessage = error instanceof Error ? error.message : String(error || '');
  const lower = rawMessage.toLowerCase();

  // Firebase Auth errors
  if (code === 'auth/unauthorized-domain') {
    return {
      code,
      message:
        'यह डोमेन (mediamintnews.com) Firebase Authentication के Authorized Domains में अधिकृत नहीं है। कृपया Firebase Console → Authentication → Settings → Authorized domains में mediamintnews.com जोड़ें।',
    };
  }
  if (code === 'auth/popup-blocked') {
    return {
      code,
      message:
        'ब्राउज़र ने Google लॉगिन पॉपअप ब्लॉक कर दिया है। कृपया पॉपअप की अनुमति दें या रीडायरेक्ट लॉगिन पूरा होने की प्रतीक्षा करें।',
    };
  }
  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request'
  ) {
    return {
      code,
      message: 'Google लॉगिन विंडो बंद कर दी गई थी। कृपया पुनः लॉगिन करें।',
    };
  }
  if (code === 'auth/network-request-failed') {
    return {
      code,
      message:
        'नेटवर्क कनेक्शन त्रुटि के कारण Google साइन-इन पूरा नहीं हो सका। इंटरनेट कनेक्शन जांचें।',
    };
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return {
      code,
      message: 'यह ईमेल किसी अन्य लॉगिन विधि से पंजीकृत है।',
    };
  }

  // Firestore errors
  if (
    code === 'permission-denied' ||
    code === 'firestore/permission-denied' ||
    lower.includes('missing or insufficient permissions')
  ) {
    return {
      code: 'permission-denied',
      message:
        'Firestore अनुमति अस्वीकृत (permission-denied): सुनिश्चित करें कि आप अधिकृत सुपर एडमिन खाते (pranjalchandrakar222@gmail.com) से सत्यापित लॉगिन में हैं और सभी फ़ील्ड मान्य सीमा के भीतर हैं।',
    };
  }
  if (code === 'unauthenticated' || code === 'firestore/unauthenticated') {
    return {
      code: 'unauthenticated',
      message:
        'आपका एडमिन सत्र समाप्त हो गया है। कृपया पुनः Google खाते से लॉगिन करें।',
    };
  }
  if (isFirestoreQuotaError(error)) {
    return {
      code: 'resource-exhausted',
      message:
        'Firebase Free Tier की दैनिक रीड कोटा सीमा (50,000 reads/day) आज पूरी हो गई है। कोटा कल स्वतः रीसेट हो जाएगा या आप Firebase Console में प्लान अपग्रेड कर सकते हैं।',
    };
  }
  if (
    code === 'unavailable' ||
    lower.includes('the client is offline') ||
    lower.includes('network')
  ) {
    return {
      code: 'unavailable',
      message:
        'Firestore सर्वर अभी उपलब्ध नहीं है या इंटरनेट कनेक्शन ऑफलाइन है। कृपया कनेक्शन जांचकर पुनः प्रयास करें।',
    };
  }
  if (code === 'invalid-argument' || lower.includes('invalid')) {
    return {
      code: 'invalid-argument',
      message:
        'लेख के किसी फ़ील्ड का प्रारूप या आकार अमान्य है। कृपया हेडलाइन, तारीख और इमेज की जांच करें।',
    };
  }
  if (code === 'failed-precondition') {
    return {
      code: 'failed-precondition',
      message:
        'डेटाबेस प्री-कंडीशन त्रुटि आई है। कृपया पेज रीलोड कर पुनः प्रयास करें।',
    };
  }

  // If the error already carries a clean Hindi validation message, keep it
  if (/[\u0900-\u097F]/.test(rawMessage) && !rawMessage.startsWith('{')) {
    return { code, message: rawMessage };
  }

  return { code, message: fallback };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const { code, message } = formatFirebaseErrorHindi(
    error,
    'डेटाबेस में सहेजने के दौरान त्रुटि आई। कृपया पुनः प्रयास करें।'
  );
  const errInfo: FirestoreErrorInfo = {
    code: code || undefined,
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
  console.error('Firestore Error:', errInfo);
  const wrapped = new Error(message) as Error & { code?: string };
  if (code) wrapped.code = code;
  throw wrapped;
}

export async function signInWithGoogle(): Promise<UserCredential | null> {
  try {
    await setPersistence(auth, browserLocalPersistence);
    return await signInWithPopup(auth, googleProvider);
  } catch (err) {
    const code = extractFirebaseErrorCode(err);
    if (code === 'auth/popup-blocked') {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    const formatted = formatFirebaseErrorHindi(
      err,
      'Google साइन-इन पूरा नहीं हो सका। कृपया पुनः प्रयास करें।'
    );
    const wrapped = new Error(formatted.message) as Error & { code?: string };
    if (formatted.code) wrapped.code = formatted.code;
    throw wrapped;
  }
}

export async function signInWithGoogleRedirect(): Promise<void> {
  try {
    await setPersistence(auth, browserLocalPersistence);
    await signInWithRedirect(auth, googleProvider);
  } catch (err) {
    const formatted = formatFirebaseErrorHindi(
      err,
      'Google रीडायरेक्ट साइन-इन शुरू नहीं हो सका। कृपया पुनः प्रयास करें।'
    );
    const wrapped = new Error(formatted.message) as Error & { code?: string };
    if (formatted.code) wrapped.code = formatted.code;
    throw wrapped;
  }
}

export async function consumeGoogleRedirectResult(): Promise<UserCredential | null> {
  try {
    return await getRedirectResult(auth);
  } catch (err) {
    console.warn('Google redirect result warning:', err);
    return null;
  }
}

export async function logoutUser() {
  return signOut(auth);
}

const CONN_CHECK_KEY = 'mmn_fs_conn_checked_v1';

async function testConnection() {
  try {
    if (typeof window !== 'undefined') {
      try {
        if (window.sessionStorage.getItem(CONN_CHECK_KEY) === '1') {
          return;
        }
        window.sessionStorage.setItem(CONN_CHECK_KEY, '1');
      } catch {
        // Ignore sessionStorage restrictions
      }
    }
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();
