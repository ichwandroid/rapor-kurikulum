import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, Firestore, getDocFromServer, getFirestore } from 'firebase/firestore';
import { FirebaseStorage, getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import { TenantFirebaseConfig } from '../types/rapor';

export const centralApp: FirebaseApp = initializeApp(firebaseConfig);
export const centralDb: Firestore = firebaseConfig.firestoreDatabaseId
  ? getFirestore(centralApp, firebaseConfig.firestoreDatabaseId)
  : getFirestore(centralApp);
export const centralAuth: Auth = getAuth(centralApp);
export const centralStorage: FirebaseStorage = getStorage(centralApp);

export const CENTRAL_PROJECT_ID = firebaseConfig.projectId;
export const CENTRAL_ADMIN_EMAIL = 'ichwan.laruku@gmail.com';

export let app: FirebaseApp = centralApp;
export let db: Firestore = centralDb;
export let auth: Auth = centralAuth;
export let storage: FirebaseStorage = centralStorage;
export let googleProvider: GoogleAuthProvider = createGoogleProvider();

function createGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export function switchActiveTenantFirebase(
  schoolCode: string | null,
  config?: TenantFirebaseConfig
): void {
  if (!schoolCode || !config) {
    app = centralApp;
    db = centralDb;
    auth = centralAuth;
    storage = centralStorage;
    googleProvider = createGoogleProvider();
    return;
  }

  const appName = `tenant_${schoolCode}_${config.projectId}`;
  const existingApp = getApps().find((item) => item.name === appName);
  const targetApp =
    existingApp ||
    initializeApp(
      {
        apiKey: config.apiKey,
        authDomain: config.authDomain,
        projectId: config.projectId,
        appId: config.appId,
        ...(config.storageBucket ? { storageBucket: config.storageBucket } : {}),
        ...(config.messagingSenderId ? { messagingSenderId: config.messagingSenderId } : {}),
      },
      appName
    );

  const dbId = config.firestoreDatabaseId?.trim();
  app = targetApp;
  db = dbId ? getFirestore(targetApp, dbId) : getFirestore(targetApp);
  auth = getAuth(targetApp);
  storage = getStorage(targetApp);
  googleProvider = createGoogleProvider();
  void testConnection();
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
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

void testConnection();
