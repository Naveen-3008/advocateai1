import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  deleteUser,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { SupportedLanguage, UserRole } from './data/indianLawData';

const app = initializeApp(firebaseConfig);
// Pass firestoreDatabaseId explicitly for Firestore Enterprise Edition
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const ADMIN_EMAIL = 'naveenuvuv@gmail.com';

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

// Startup connectivity validation (single call)
export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied simply means rules rejected the test read, which confirms live connectivity
    return true;
  }
}

export interface UserProfileData {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  barCouncilId?: string;
  preferredLanguage: SupportedLanguage;
  themePreference?: 'light' | 'dark' | 'system';
  dpdpConsent: boolean;
  dashboardWidgets?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export async function ensureUserProfile(
  user: User,
  defaults?: { displayName?: string; role?: UserRole; preferredLanguage?: SupportedLanguage }
): Promise<UserProfileData> {
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfileData;
    }
    const profile: UserProfileData = {
      uid: user.uid,
      email: (user.email || 'user@nyayaone.local').slice(0, 200),
      displayName: (defaults?.displayName || user.displayName || user.email?.split('@')[0] || 'Legal Professional').slice(0, 120),
      photoURL: (user.photoURL || '').slice(0, 600),
      role: defaults?.role || 'general_user',
      preferredLanguage: defaults?.preferredLanguage || 'English',
      themePreference: 'system',
      dpdpConsent: true,
      dashboardWidgets: 'cases,hearings,chats,drafts,judgments,tools',
    };
    await setDoc(ref, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<Pick<UserProfileData, 'displayName' | 'photoURL' | 'role' | 'barCouncilId' | 'preferredLanguage' | 'themePreference' | 'dpdpConsent' | 'dashboardWidgets'>>
) {
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export function isUserAdmin(user: User | null): boolean {
  return Boolean(user && user.emailVerified && user.email === ADMIN_EMAIL);
}

// Log lightweight usage metadata (never private legal content)
export async function logUsageEvent(uid: string, feature: string, model: string, status: 'ok' | 'error') {
  try {
    await addDoc(collection(db, 'usageLogs'), {
      ownerId: uid,
      feature: feature.slice(0, 60),
      model: model.slice(0, 80),
      status,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking telemetry metadata
  }
}

export async function logAuditEvent(actorId: string, action: string, resourceType: string) {
  try {
    await addDoc(collection(db, 'auditLogs'), {
      actorId,
      action: action.slice(0, 120),
      resourceType: resourceType.slice(0, 80),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit record
  }
}

// Full JSON user data export (DPDP Act portability support)
export async function exportAllUserData(uid: string): Promise<Record<string, unknown>> {
  const collectionsToExport = [
    'conversations',
    'cases',
    'clients',
    'hearings',
    'tasks',
    'drafts',
    'caseAnalyses',
    'savedJudgments',
    'notifications',
  ];
  const output: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    uid,
  };
  try {
    const profileSnap = await getDoc(doc(db, 'users', uid));
    output.profile = profileSnap.exists() ? profileSnap.data() : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }

  for (const colName of collectionsToExport) {
    try {
      const q = query(collection(db, colName), where('ownerId', '==', uid), limit(100));
      const snap = await getDocs(q);
      output[colName] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {
      output[colName] = [];
    }
  }
  return output;
}

// Delete user records & Auth account
export async function deleteAllUserDataAndAccount(user: User) {
  const uid = user.uid;
  const cols = [
    'conversations',
    'cases',
    'clients',
    'hearings',
    'tasks',
    'drafts',
    'caseAnalyses',
    'savedJudgments',
    'notifications',
  ];
  const batch = writeBatch(db);
  for (const c of cols) {
    const q = query(collection(db, c), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
  }
  batch.delete(doc(db, 'users', uid));
  await batch.commit();
  await deleteUser(user);
}

export {
  signInWithPopup,
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
};
