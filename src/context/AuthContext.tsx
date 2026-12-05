import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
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
import { RoleInvite, Student, Teacher, UserProfile, UserRole } from '../types/rapor';
import { useTenant } from './TenantContext';

export type AccessDeniedReason = 'unregistered' | 'inactive' | null;

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  activeViewRole: UserRole;
  setActiveViewRole: (role: UserRole) => void;
  loading: boolean;
  emailVerificationRequired: boolean;
  accessDeniedReason: AccessDeniedReason;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, displayName?: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthState: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const BOOTSTRAPPED_ADMIN_EMAIL = 'ichwan.laruku@gmail.com';

interface ResolvedAuthResult {
  profile: UserProfile | null;
  deniedReason: AccessDeniedReason;
}

async function findMatchingInvite(emailLower: string): Promise<RoleInvite | null> {
  if (!emailLower) return null;
  try {
    const q = query(collection(db, 'roleInvites'), where('email', '==', emailLower));
    const snap = await getDocs(q);
    return snap.empty ? null : (snap.docs[0].data() as RoleInvite);
  } catch {
    return null;
  }
}

async function findMatchingTeacher(emailLower: string): Promise<Teacher | null> {
  if (!emailLower) return null;
  try {
    const q = query(collection(db, 'teachers'), where('email', '==', emailLower));
    const snap = await getDocs(q);
    return snap.empty ? null : (snap.docs[0].data() as Teacher);
  } catch {
    return null;
  }
}

async function findMatchingStudent(uid: string, emailLower: string): Promise<Student | null> {
  try {
    if (emailLower) {
      const byEmail = await getDocs(
        query(collection(db, 'students'), where('userEmail', '==', emailLower))
      );
      if (!byEmail.empty) {
        return byEmail.docs[0].data() as Student;
      }
    }
    const byUid = await getDocs(
      query(collection(db, 'students'), where('studentUid', '==', uid))
    );
    if (!byUid.empty) {
      return byUid.docs[0].data() as Student;
    }
  } catch {
    // Ignore query errors if unlinked
  }
  return null;
}

async function resolveOrCreateUserProfile(
  firebaseUser: User,
  isCentralWorkspace: boolean
): Promise<ResolvedAuthResult> {
  const userDocRef = doc(db, 'users', firebaseUser.uid);
  const path = `users/${firebaseUser.uid}`;
  const emailLower = (firebaseUser.email || '').trim().toLowerCase();

  try {
    const snap = await getDoc(userDocRef);
    const tokenResult = await firebaseUser.getIdTokenResult();
    const tokenClaimRole = tokenResult.claims?.role as UserRole | undefined;
    const hasValidClaimRole = Boolean(
      tokenClaimRole && ['admin', 'guru_kelas', 'guru_mapel', 'siswa'].includes(tokenClaimRole)
    );
    const isBootstrappedCentral =
      isCentralWorkspace &&
      emailLower === BOOTSTRAPPED_ADMIN_EMAIL &&
      firebaseUser.emailVerified;

    if (snap.exists()) {
      const existing = snap.data() as UserProfile;
      if (isBootstrappedCentral && existing.role !== 'admin') {
        const updated: UserProfile = {
          ...existing,
          role: 'admin',
          isActive: true,
          updatedAt: serverTimestamp(),
        };
        await setDoc(userDocRef, updated, { merge: true });
        return { profile: { ...existing, role: 'admin', isActive: true }, deniedReason: null };
      }

      if (existing.isActive === false) {
        return { profile: null, deniedReason: 'inactive' };
      }

      if (existing.role === 'siswa' && !isBootstrappedCentral && !hasValidClaimRole) {
        const [matchedInvite, matchedStudent] = await Promise.all([
          findMatchingInvite(emailLower),
          findMatchingStudent(firebaseUser.uid, emailLower),
        ]);
        if (!matchedInvite && !matchedStudent) {
          return { profile: null, deniedReason: 'unregistered' };
        }
      }

      return { profile: existing, deniedReason: null };
    }

    if (!firebaseUser.emailVerified) {
      return { profile: null, deniedReason: null };
    }

    // Check if an admin pre-assigned a role invite or registered this email in Master Data Guru
    const matchedInvite = await findMatchingInvite(emailLower);
    const matchedTeacher = !matchedInvite ? await findMatchingTeacher(emailLower) : null;

    // On partner school Firebase projects, verify if this user is the school's bootstrapped admin in firestore.rules
    let verifiedProjectAdmin = isBootstrappedCentral;
    if (!verifiedProjectAdmin && !matchedInvite && !matchedTeacher) {
      try {
        const adminRef = doc(db, 'admins', firebaseUser.uid);
        await setDoc(adminRef, {
          uid: firebaseUser.uid,
          email: emailLower,
          grantedAt: serverTimestamp(),
        });
        verifiedProjectAdmin = true;
      } catch {
        // Non-admin user: Firestore rules deny admins/{uid} creation
      }
    }

    const matchedStudent =
      !verifiedProjectAdmin && !matchedInvite && !matchedTeacher
        ? await findMatchingStudent(firebaseUser.uid, emailLower)
        : null;

    // Reject completely unregistered users (no admin, no roleInvite, no teacher, no linked student, no custom claim)
    if (
      !verifiedProjectAdmin &&
      !matchedInvite &&
      !matchedTeacher &&
      !matchedStudent &&
      !hasValidClaimRole
    ) {
      return { profile: null, deniedReason: 'unregistered' };
    }

    const resolvedRole: UserRole = verifiedProjectAdmin
      ? 'admin'
      : matchedInvite?.role ||
        matchedTeacher?.peran ||
        (matchedStudent ? 'siswa' : (tokenClaimRole as UserRole));

    const newProfile: UserProfile = {
      uid: sanitizeId(firebaseUser.uid),
      email: clampString(emailLower, 120),
      displayName: clampString(
        matchedInvite?.displayName ||
          matchedTeacher?.nama ||
          matchedStudent?.nama ||
          firebaseUser.displayName ||
          emailLower.split('@')[0] ||
          'Pengguna',
        120
      ),
      role: resolvedRole,
      ...(matchedTeacher?.nip ? { nip: clampString(matchedTeacher.nip, 40) } : {}),
      assignedClassIds: matchedInvite?.assignedClassIds || matchedTeacher?.kelasIds || [],
      assignedSubjectCodes: matchedInvite?.assignedSubjectCodes || matchedTeacher?.mapelCodes || [],
      studentId: matchedInvite?.studentId || matchedStudent?.id || '',
      ...(matchedInvite ? { inviteId: matchedInvite.id } : {}),
      ...(matchedTeacher && !matchedInvite && !verifiedProjectAdmin
        ? { teacherId: matchedTeacher.id }
        : {}),
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userDocRef, newProfile);
    if (isBootstrappedCentral) {
      const adminRef = doc(db, 'admins', firebaseUser.uid);
      const adminSnap = await getDoc(adminRef);
      if (!adminSnap.exists()) {
        await setDoc(adminRef, {
          uid: firebaseUser.uid,
          email: emailLower || BOOTSTRAPPED_ADMIN_EMAIL,
          grantedAt: serverTimestamp(),
        });
      }
    }

    return { profile: newProfile, deniedReason: null };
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
  const [accessDeniedReason, setAccessDeniedReason] = useState<AccessDeniedReason>(null);

  const syncUser = async (firebaseUser: User | null) => {
    setAccessDeniedReason(null);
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
      const result = await resolveOrCreateUserProfile(firebaseUser, isCentralWorkspace);
      if (result.deniedReason || !result.profile) {
        setProfile(null);
        setAccessDeniedReason(result.deniedReason || 'unregistered');
      } else {
        setProfile(result.profile);
        setActiveViewRole(result.profile.role);
      }
    } catch {
      setProfile(null);
      setAccessDeniedReason('unregistered');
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

  const registerWithEmail = async (email: string, password: string, displayName?: string) => {
    setLoading(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      if (displayName && displayName.trim()) {
        await updateProfile(cred.user, { displayName: displayName.trim() });
      }
      await sendEmailVerification(cred.user);
      await syncUser(cred.user);
    } catch (error) {
      setLoading(false);
      throw error;
    }
  };

  const resetPassword = async (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    await sendPasswordResetEmail(auth, cleanEmail);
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
    setAccessDeniedReason(null);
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
        accessDeniedReason,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        resetPassword,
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
