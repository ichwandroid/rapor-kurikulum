import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { clampString, sanitizeId } from '../lib/utils';
import { RoleInvite, UserProfile, UserRole } from '../types/rapor';
import { useTenant } from './TenantContext';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  activeViewRole: UserRole;
  setActiveViewRole: (role: UserRole) => void;
  loading: boolean;
  emailVerificationRequired: boolean;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthState: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const BOOTSTRAPPED_ADMIN_EMAIL = 'ichwan.laruku@gmail.com';

async function resolveOrCreateUserProfile(
  firebaseUser: User,
  isCentralWorkspace: boolean
): Promise<UserProfile> {
  const userDocRef = doc(db, 'users', firebaseUser.uid);
  const path = `users/${firebaseUser.uid}`;

  try {
    const snap = await getDoc(userDocRef);
    const tokenResult = await firebaseUser.getIdTokenResult();
    const tokenClaimRole = tokenResult.claims?.role as UserRole | undefined;
    const isBootstrappedCentral =
      isCentralWorkspace &&
      firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL &&
      firebaseUser.emailVerified;

    if (snap.exists()) {
      const existing = snap.data() as UserProfile;
      if (isBootstrappedCentral && existing.role !== 'admin') {
        const updated: UserProfile = {
          ...existing,
          role: 'admin',
          updatedAt: serverTimestamp(),
        };
        await setDoc(userDocRef, updated, { merge: true });
        return { ...existing, role: 'admin' };
      }
      return existing;
    }

    // Check if an admin pre-assigned a role invite for this email
    let matchedInvite: RoleInvite | null = null;
    if (firebaseUser.email && firebaseUser.emailVerified) {
      try {
        const q = query(
          collection(db, 'roleInvites'),
          where('email', '==', firebaseUser.email.toLowerCase())
        );
        const inviteSnap = await getDocs(q);
        if (!inviteSnap.empty) {
          matchedInvite = inviteSnap.docs[0].data() as RoleInvite;
        }
      } catch {
        // Ignore if no invite matched
      }
    }

    // On partner school Firebase projects, verify if this user is the school's bootstrapped admin in firestore.rules
    let verifiedProjectAdmin = isBootstrappedCentral;
    if (!verifiedProjectAdmin && !matchedInvite && firebaseUser.emailVerified) {
      try {
        const adminRef = doc(db, 'admins', firebaseUser.uid);
        await setDoc(adminRef, {
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          grantedAt: serverTimestamp(),
        });
        verifiedProjectAdmin = true;
      } catch {
        // Non-admin user: Firestore rules deny admins/{uid} creation, fallback to invite/siswa
      }
    }

    const resolvedRole: UserRole = verifiedProjectAdmin
      ? 'admin'
      : matchedInvite?.role ||
        (tokenClaimRole && ['admin', 'guru_kelas', 'guru_mapel', 'siswa'].includes(tokenClaimRole)
          ? tokenClaimRole
          : 'siswa');

    const newProfile: UserProfile = {
      uid: sanitizeId(firebaseUser.uid),
      email: clampString(firebaseUser.email || '', 120),
      displayName: clampString(
        matchedInvite?.displayName || firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Pengguna',
        120
      ),
      role: resolvedRole,
      assignedClassIds: matchedInvite?.assignedClassIds || [],
      assignedSubjectCodes: matchedInvite?.assignedSubjectCodes || [],
      studentId: matchedInvite?.studentId || '',
      ...(matchedInvite ? { inviteId: matchedInvite.id } : {}),
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (firebaseUser.emailVerified) {
      await setDoc(userDocRef, newProfile);
      if (isBootstrappedCentral) {
        const adminRef = doc(db, 'admins', firebaseUser.uid);
        const adminSnap = await getDoc(adminRef);
        if (!adminSnap.exists()) {
          await setDoc(adminRef, {
            uid: firebaseUser.uid,
            email: firebaseUser.email || BOOTSTRAPPED_ADMIN_EMAIL,
            grantedAt: serverTimestamp(),
          });
        }
      }
    }

    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { activeTenant, tenantSessionKey } = useTenant();
  const isCentralWorkspace = !activeTenant;
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeViewRole, setActiveViewRole] = useState<UserRole>('admin');
  const [loading, setLoading] = useState(true);

  const syncUser = async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return;
    }

    setUser(firebaseUser);
    if (!firebaseUser.emailVerified) {
      setProfile(null);
      setLoading(false);
      return;
    }

    try {
      const resolved = await resolveOrCreateUserProfile(firebaseUser, isCentralWorkspace);
      setProfile(resolved);
      setActiveViewRole(resolved.role);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      void syncUser(firebaseUser);
    });
    return () => unsub();
  }, [tenantSessionKey]);

  const loginWithGoogle = async () => {
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setLoading(false);
      throw error;
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (error) {
      setLoading(false);
      throw error;
    }
  };

  const registerWithEmail = async (email: string, password: string, displayName: string) => {
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: displayName.trim() });
      await sendEmailVerification(cred.user);
      await syncUser(cred.user);
    } catch (error) {
      setLoading(false);
      throw error;
    }
  };

  const resendVerificationEmail = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const refreshAuthState = async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload();
      await syncUser(auth.currentUser);
    }
  };

  const logout = async () => {
    await signOut(auth);
    setUser(null);
    setProfile(null);
  };

  const emailVerificationRequired = Boolean(user && !user.emailVerified);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        activeViewRole: profile?.role === 'admin' ? activeViewRole : profile?.role || 'siswa',
        setActiveViewRole,
        loading,
        emailVerificationRequired,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        resendVerificationEmail,
        refreshAuthState,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
