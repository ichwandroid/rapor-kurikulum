import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { centralDb, handleFirestoreError, OperationType } from '../lib/firebase';
import { clampString, sanitizeId } from '../lib/utils';
import { SchoolTenant, TenantFirebaseConfig } from '../types/rapor';

export async function fetchSchoolTenantByCode(
  schoolCode: string
): Promise<SchoolTenant | null> {
  const code = sanitizeId(schoolCode.toLowerCase());
  const path = `schoolTenants/${code}`;
  try {
    const snap = await getDoc(doc(centralDb, 'schoolTenants', code));
    if (!snap.exists()) return null;
    return snap.data() as SchoolTenant;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAllSchoolTenants(): Promise<SchoolTenant[]> {
  const path = 'schoolTenants';
  try {
    const snap = await getDocs(collection(centralDb, path));
    return snap.docs
      .map((d) => d.data() as SchoolTenant)
      .sort((a, b) => a.namaSekolah.localeCompare(b.namaSekolah));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSchoolTenant(tenant: SchoolTenant): Promise<void> {
  const code = sanitizeId(tenant.schoolCode.toLowerCase());
  const path = `schoolTenants/${code}`;
  const cfg = tenant.firebaseConfig;

  const cleanConfig: TenantFirebaseConfig = {
    apiKey: clampString(cfg.apiKey, 120),
    authDomain: clampString(cfg.authDomain, 160),
    projectId: clampString(cfg.projectId, 120),
    appId: clampString(cfg.appId, 160),
    ...(cfg.storageBucket?.trim()
      ? { storageBucket: clampString(cfg.storageBucket, 160) }
      : {}),
    ...(cfg.messagingSenderId?.trim()
      ? { messagingSenderId: clampString(cfg.messagingSenderId, 40) }
      : {}),
    ...(cfg.firestoreDatabaseId?.trim()
      ? { firestoreDatabaseId: clampString(cfg.firestoreDatabaseId, 128) }
      : {}),
  };

  try {
    await setDoc(doc(centralDb, 'schoolTenants', code), {
      id: code,
      schoolCode: code,
      namaSekolah: clampString(tenant.namaSekolah, 120),
      npsn: clampString(tenant.npsn || '', 20),
      kota: clampString(tenant.kota || '', 80),
      status: tenant.status === 'suspended' ? 'suspended' : 'active',
      expiresAt: clampString(tenant.expiresAt || '2027-12-31', 20),
      planLabel: clampString(tenant.planLabel || 'Mandiri Spark', 40),
      firebaseConfig: cleanConfig,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSchoolTenant(schoolCode: string): Promise<void> {
  const code = sanitizeId(schoolCode.toLowerCase());
  const path = `schoolTenants/${code}`;
  try {
    await deleteDoc(doc(centralDb, 'schoolTenants', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function isTenantExpired(expiresAt: string): boolean {
  if (!expiresAt) return false;
  const trimmed = expiresAt.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const today = new Date().toISOString().slice(0, 10);
  return today > trimmed;
}

export function parseFirebaseConfigSnippet(
  raw: string
): Partial<TenantFirebaseConfig> | null {
  const keys: (keyof TenantFirebaseConfig)[] = [
    'apiKey',
    'authDomain',
    'projectId',
    'storageBucket',
    'messagingSenderId',
    'appId',
    'firestoreDatabaseId',
  ];

  // Try direct JSON parse first
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed && typeof parsed === 'object') {
      const result: Partial<TenantFirebaseConfig> = {};
      for (const key of keys) {
        if (typeof parsed[key] === 'string' && parsed[key].trim()) {
          result[key] = parsed[key].trim();
        }
      }
      if (result.apiKey || result.projectId) return result;
    }
  } catch {
    // Fallback to regex extraction from JS object literal snippet
  }

  const extracted: Partial<TenantFirebaseConfig> = {};
  for (const key of keys) {
    const regex = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
    const match = raw.match(regex);
    if (match?.[1]) {
      extracted[key] = match[1].trim();
    }
  }

  return extracted.apiKey || extracted.projectId ? extracted : null;
}

export function generateSchoolFirestoreRules(schoolAdminEmail: string): string {
  const cleanEmail = (schoolAdminEmail || 'admin@sekolah.sch.id').trim().toLowerCase();
  return `rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {

    match /{document=**} {
      allow read, write: if false;
    }

    function isValidId(id) {
      return id is string && id.size() >= 1 && id.size() <= 128 && id.matches('^[a-zA-Z0-9_\\\\-]+$');
    }

    function incoming() {
      return request.resource.data;
    }

    function existing() {
      return resource.data;
    }

    function isSignedIn() {
      return request.auth != null;
    }

    function isVerified() {
      return isSignedIn() && request.auth.token.email_verified == true;
    }

    function isOwner(uid) {
      return isSignedIn() && request.auth.uid == uid;
    }

    function isBootstrappedAdmin() {
      return isVerified() && request.auth.token.email == '${cleanEmail}';
    }

    function isAdmin() {
      return isBootstrappedAdmin() || (isVerified() && exists(/databases/$(database)/documents/admins/$(request.auth.uid)));
    }

    function hasUserDoc() {
      return isSignedIn() && exists(/databases/$(database)/documents/users/$(request.auth.uid));
    }

    function userRole() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role;
    }

    function isEducator() {
      return isAdmin() || (isVerified() && hasUserDoc() && (userRole() == 'guru_kelas' || userRole() == 'guru_mapel' || userRole() == 'admin'));
    }

    function isWaliKelasOrAdmin() {
      return isAdmin() || (isVerified() && hasUserDoc() && (userRole() == 'guru_kelas' || userRole() == 'admin'));
    }

    function isNonEmptyString(val, maxLen) {
      return val is string && val.size() >= 1 && val.size() <= maxLen;
    }

    function isBoundedString(val, maxLen) {
      return val is string && val.size() <= maxLen;
    }

    function isBoundedStringList(arr, maxLen) {
      return arr is list && arr.size() <= maxLen && (arr.size() == 0 || arr[0] is string);
    }

    function isValidSchoolSetting(data) {
      return data.keys().hasAll(['namaSekolah', 'kepalaSekolah', 'tahunAjaran', 'semester', 'updatedAt'])
        && data.keys().hasOnly([
          'namaSekolah', 'npsn', 'alamat', 'kelurahan', 'kecamatan', 'kota', 'provinsi',
          'kodePos', 'telepon', 'email', 'website', 'kepalaSekolah', 'nipKepalaSekolah',
          'tahunAjaran', 'semester', 'tanggalRapor', 'tempatRapor', 'updatedAt'
        ])
        && isNonEmptyString(data.namaSekolah, 120)
        && (!('npsn' in data) || isBoundedString(data.npsn, 20))
        && (!('alamat' in data) || isBoundedString(data.alamat, 240))
        && (!('kelurahan' in data) || isBoundedString(data.kelurahan, 80))
        && (!('kecamatan' in data) || isBoundedString(data.kecamatan, 80))
        && (!('kota' in data) || isBoundedString(data.kota, 80))
        && (!('provinsi' in data) || isBoundedString(data.provinsi, 80))
        && (!('kodePos' in data) || isBoundedString(data.kodePos, 12))
        && (!('telepon' in data) || isBoundedString(data.telepon, 30))
        && (!('email' in data) || isBoundedString(data.email, 120))
        && (!('website' in data) || isBoundedString(data.website, 120))
        && isNonEmptyString(data.kepalaSekolah, 120)
        && (!('nipKepalaSekolah' in data) || isBoundedString(data.nipKepalaSekolah, 40))
        && isNonEmptyString(data.tahunAjaran, 20)
        && (data.semester == '1' || data.semester == '2')
        && (!('tanggalRapor' in data) || isBoundedString(data.tanggalRapor, 60))
        && (!('tempatRapor' in data) || isBoundedString(data.tempatRapor, 80))
        && data.updatedAt is timestamp;
    }

    function isValidAdminRegistry(data, docId) {
      return data.keys().hasAll(['uid', 'email', 'grantedAt'])
        && data.keys().hasOnly(['uid', 'email', 'grantedAt'])
        && isValidId(data.uid)
        && data.uid == docId
        && isNonEmptyString(data.email, 120)
        && data.grantedAt is timestamp;
    }

    function isValidUserProfile(data, docId) {
      return data.keys().hasAll(['uid', 'email', 'displayName', 'role', 'isActive', 'createdAt', 'updatedAt'])
        && data.keys().hasOnly([
          'uid', 'email', 'displayName', 'role', 'nip', 'nisn', 'studentId',
          'assignedClassIds', 'assignedSubjectCodes', 'inviteId', 'teacherId', 'isActive', 'createdAt', 'updatedAt'
        ])
        && isValidId(data.uid)
        && data.uid == docId
        && isNonEmptyString(data.email, 120)
        && isNonEmptyString(data.displayName, 120)
        && (data.role in ['admin', 'guru_kelas', 'guru_mapel', 'siswa'])
        && (!('nip' in data) || isBoundedString(data.nip, 40))
        && (!('nisn' in data) || isBoundedString(data.nisn, 30))
        && (!('studentId' in data) || isBoundedString(data.studentId, 128))
        && (!('assignedClassIds' in data) || isBoundedStringList(data.assignedClassIds, 12))
        && (!('assignedSubjectCodes' in data) || isBoundedStringList(data.assignedSubjectCodes, 20))
        && (!('inviteId' in data) || isBoundedString(data.inviteId, 128))
        && (!('teacherId' in data) || isBoundedString(data.teacherId, 128))
        && data.isActive is bool
        && data.createdAt is timestamp
        && data.updatedAt is timestamp;
    }

    function isValidRoleInvite(data, docId) {
      return data.keys().hasAll(['id', 'email', 'displayName', 'role', 'createdBy', 'updatedAt'])
        && data.keys().hasOnly([
          'id', 'email', 'displayName', 'role', 'assignedClassIds',
          'assignedSubjectCodes', 'studentId', 'createdBy', 'updatedAt'
        ])
        && isValidId(data.id)
        && data.id == docId
        && isNonEmptyString(data.email, 120)
        && isNonEmptyString(data.displayName, 120)
        && (data.role in ['admin', 'guru_kelas', 'guru_mapel', 'siswa'])
        && (!('assignedClassIds' in data) || isBoundedStringList(data.assignedClassIds, 12))
        && (!('assignedSubjectCodes' in data) || isBoundedStringList(data.assignedSubjectCodes, 20))
        && (!('studentId' in data) || isBoundedString(data.studentId, 128))
        && isValidId(data.createdBy)
        && data.updatedAt is timestamp;
    }

    function isValidSchoolClass(data, docId) {
      return data.keys().hasAll(['id', 'namaKelas', 'fase', 'tingkat', 'waliKelasNama', 'tahunAjaran', 'updatedAt'])
        && data.keys().hasOnly([
          'id', 'namaKelas', 'fase', 'tingkat', 'waliKelasUid',
          'waliKelasNama', 'waliKelasNip', 'tahunAjaran', 'updatedAt'
        ])
        && isValidId(data.id)
        && data.id == docId
        && isNonEmptyString(data.namaKelas, 40)
        && (data.fase in ['A', 'B', 'C'])
        && data.tingkat is number && data.tingkat >= 1 && data.tingkat <= 6
        && (!('waliKelasUid' in data) || isBoundedString(data.waliKelasUid, 128))
        && isBoundedString(data.waliKelasNama, 120)
        && (!('waliKelasNip' in data) || isBoundedString(data.waliKelasNip, 40))
        && isNonEmptyString(data.tahunAjaran, 20)
        && data.updatedAt is timestamp;
    }

    function isValidSubject(data, docId) {
      return data.keys().hasAll(['id', 'kode', 'nama', 'kelompok', 'urutan', 'tpDescriptions', 'activeClassIds', 'updatedAt'])
        && data.keys().hasOnly([
          'id', 'kode', 'nama', 'kelompok', 'urutan',
          'tpDescriptions', 'activeClassIds', 'guruMapelUids', 'updatedAt'
        ])
        && isValidId(data.id)
        && data.id == docId
        && isNonEmptyString(data.kode, 30)
        && isNonEmptyString(data.nama, 120)
        && (data.kelompok in ['Wajib', 'Seni & Budaya', 'Muatan Lokal'])
        && data.urutan is number && data.urutan >= 1 && data.urutan <= 50
        && isBoundedStringList(data.tpDescriptions, 10)
        && isBoundedStringList(data.activeClassIds, 20)
        && (!('guruMapelUids' in data) || isBoundedStringList(data.guruMapelUids, 20))
        && data.updatedAt is timestamp;
    }

    function isValidTeacher(data, docId) {
      return data.keys().hasAll(['id', 'nama', 'email', 'peran', 'updatedAt'])
        && data.keys().hasOnly([
          'id', 'uid', 'nama', 'nip', 'email', 'peran', 'kelasIds', 'mapelCodes', 'updatedAt'
        ])
        && isValidId(data.id)
        && data.id == docId
        && (!('uid' in data) || isBoundedString(data.uid, 128))
        && isNonEmptyString(data.nama, 120)
        && (!('nip' in data) || isBoundedString(data.nip, 40))
        && isNonEmptyString(data.email, 120)
        && (data.peran in ['admin', 'guru_kelas', 'guru_mapel'])
        && (!('kelasIds' in data) || isBoundedStringList(data.kelasIds, 12))
        && (!('mapelCodes' in data) || isBoundedStringList(data.mapelCodes, 20))
        && data.updatedAt is timestamp;
    }

    function isValidStudent(data, docId) {
      return data.keys().hasAll(['id', 'nis', 'nisn', 'nama', 'jenisKelamin', 'classId', 'namaKelas', 'fase', 'updatedAt'])
        && data.keys().hasOnly([
          'id', 'nis', 'nisn', 'nama', 'jenisKelamin', 'tempatLahir', 'tanggalLahir',
          'agama', 'pendidikanSebelumnya', 'alamat', 'namaAyah', 'namaIbu',
          'pekerjaanAyah', 'pekerjaanIbu', 'alamatOrtu', 'namaWali', 'pekerjaanWali',
          'classId', 'namaKelas', 'fase', 'userEmail', 'studentUid', 'updatedAt'
        ])
        && isValidId(data.id)
        && data.id == docId
        && isNonEmptyString(data.nis, 30)
        && isNonEmptyString(data.nisn, 30)
        && isNonEmptyString(data.nama, 120)
        && (data.jenisKelamin in ['L', 'P'])
        && (!('tempatLahir' in data) || isBoundedString(data.tempatLahir, 80))
        && (!('tanggalLahir' in data) || isBoundedString(data.tanggalLahir, 40))
        && (!('agama' in data) || isBoundedString(data.agama, 40))
        && (!('pendidikanSebelumnya' in data) || isBoundedString(data.pendidikanSebelumnya, 100))
        && (!('alamat' in data) || isBoundedString(data.alamat, 240))
        && (!('namaAyah' in data) || isBoundedString(data.namaAyah, 120))
        && (!('namaIbu' in data) || isBoundedString(data.namaIbu, 120))
        && (!('pekerjaanAyah' in data) || isBoundedString(data.pekerjaanAyah, 80))
        && (!('pekerjaanIbu' in data) || isBoundedString(data.pekerjaanIbu, 80))
        && (!('alamatOrtu' in data) || isBoundedString(data.alamatOrtu, 240))
        && (!('namaWali' in data) || isBoundedString(data.namaWali, 120))
        && (!('pekerjaanWali' in data) || isBoundedString(data.pekerjaanWali, 80))
        && isValidId(data.classId)
        && isNonEmptyString(data.namaKelas, 40)
        && (data.fase in ['A', 'B', 'C'])
        && (!('userEmail' in data) || isBoundedString(data.userEmail, 120))
        && (!('studentUid' in data) || isBoundedString(data.studentUid, 128))
        && data.updatedAt is timestamp;
    }

    function isValidAssessment(data, docId) {
      return data.keys().hasAll([
          'id', 'studentId', 'classId', 'subjectCode', 'tahunAjaran', 'semester',
          'tpScores', 'sasScore', 'nilaiAkhir', 'teacherUid', 'updatedAt'
        ])
        && data.keys().hasOnly([
          'id', 'studentId', 'studentEmail', 'studentUid', 'classId', 'subjectCode', 'tahunAjaran', 'semester',
          'tpScores', 'sasScore', 'nilaiAkhir', 'deskripsiTertinggi',
          'deskripsiPerluBimbingan', 'teacherUid', 'updatedAt'
        ])
        && isValidId(data.id)
        && data.id == docId
        && isValidId(data.studentId)
        && (!('studentEmail' in data) || isBoundedString(data.studentEmail, 120))
        && (!('studentUid' in data) || isBoundedString(data.studentUid, 128))
        && isValidId(data.classId)
        && isNonEmptyString(data.subjectCode, 30)
        && isNonEmptyString(data.tahunAjaran, 20)
        && (data.semester in ['1', '2'])
        && data.tpScores is list && data.tpScores.size() <= 10
        && (data.tpScores.size() == 0 || (data.tpScores[0] is number && data.tpScores[0] >= -1 && data.tpScores[0] <= 100))
        && data.sasScore is number && data.sasScore >= -1 && data.sasScore <= 100
        && data.nilaiAkhir is number && data.nilaiAkhir >= 0 && data.nilaiAkhir <= 100
        && (!('deskripsiTertinggi' in data) || isBoundedString(data.deskripsiTertinggi, 600))
        && (!('deskripsiPerluBimbingan' in data) || isBoundedString(data.deskripsiPerluBimbingan, 600))
        && isValidId(data.teacherUid)
        && data.updatedAt is timestamp;
    }

    function isValidHomeroomRecord(data, docId) {
      return data.keys().hasAll([
          'id', 'studentId', 'classId', 'tahunAjaran', 'semester',
          'sakit', 'izin', 'alpha', 'ekstrakurikuler', 'waliKelasUid', 'updatedAt'
        ])
        && data.keys().hasOnly([
          'id', 'studentId', 'studentEmail', 'studentUid', 'classId', 'tahunAjaran', 'semester',
          'sakit', 'izin', 'alpha', 'catatanWaliKelas', 'keputusanNaikKelas',
          'ekstrakurikuler', 'waliKelasUid', 'updatedAt'
        ])
        && isValidId(data.id)
        && data.id == docId
        && isValidId(data.studentId)
        && (!('studentEmail' in data) || isBoundedString(data.studentEmail, 120))
        && (!('studentUid' in data) || isBoundedString(data.studentUid, 128))
        && isValidId(data.classId)
        && isNonEmptyString(data.tahunAjaran, 20)
        && (data.semester in ['1', '2'])
        && data.sakit is number && data.sakit >= 0 && data.sakit <= 180
        && data.izin is number && data.izin >= 0 && data.izin <= 180
        && data.alpha is number && data.alpha >= 0 && data.alpha <= 180
        && (!('catatanWaliKelas' in data) || isBoundedString(data.catatanWaliKelas, 1000))
        && (!('keputusanNaikKelas' in data) || isBoundedString(data.keputusanNaikKelas, 120))
        && data.ekstrakurikuler is list && data.ekstrakurikuler.size() <= 6
        && (data.ekstrakurikuler.size() == 0 || data.ekstrakurikuler[0] is map)
        && isValidId(data.waliKelasUid)
        && data.updatedAt is timestamp;
    }

    match /schoolSettings/{settingId} {
      allow get: if isValidId(settingId) && (isAdmin() || (isVerified() && hasUserDoc()));
      allow list: if isAdmin() || isEducator();
      allow create: if isAdmin()
        && isValidId(settingId)
        && isValidSchoolSetting(incoming())
        && incoming().updatedAt == request.time;
      allow update: if isAdmin()
        && isValidId(settingId)
        && isValidSchoolSetting(incoming())
        && incoming().updatedAt == request.time;
      allow delete: if false;
    }

    match /admins/{uid} {
      allow get: if isValidId(uid) && (isOwner(uid) || isAdmin());
      allow list: if isAdmin();
      allow create: if isAdmin()
        && isValidId(uid)
        && isValidAdminRegistry(incoming(), uid)
        && incoming().grantedAt == request.time;
      allow update: if false;
      allow delete: if isAdmin() && isValidId(uid) && uid != request.auth.uid;
    }

    match /users/{uid} {
      allow get: if isValidId(uid) && (isOwner(uid) || isAdmin());
      allow list: if isAdmin() || (isSignedIn() && resource.data.uid == request.auth.uid);
      allow create: if isVerified()
        && isValidId(uid)
        && isValidUserProfile(incoming(), uid)
        && incoming().createdAt == request.time
        && incoming().updatedAt == request.time
        && (
          isAdmin() ||
          (isOwner(uid)
            && incoming().role == 'siswa'
            && ('studentId' in incoming())
            && isValidId(incoming().studentId)
            && exists(/databases/$(database)/documents/students/$(incoming().studentId))
            && get(/databases/$(database)/documents/students/$(incoming().studentId)).data.userEmail == request.auth.token.email) ||
          (isOwner(uid)
            && ('inviteId' in incoming())
            && isValidId(incoming().inviteId)
            && exists(/databases/$(database)/documents/roleInvites/$(incoming().inviteId))
            && get(/databases/$(database)/documents/roleInvites/$(incoming().inviteId)).data.email == request.auth.token.email
            && get(/databases/$(database)/documents/roleInvites/$(incoming().inviteId)).data.role == incoming().role) ||
          (isOwner(uid)
            && ('teacherId' in incoming())
            && isValidId(incoming().teacherId)
            && exists(/databases/$(database)/documents/teachers/$(incoming().teacherId))
            && get(/databases/$(database)/documents/teachers/$(incoming().teacherId)).data.email == request.auth.token.email
            && get(/databases/$(database)/documents/teachers/$(incoming().teacherId)).data.peran == incoming().role)
        );
      allow update: if isVerified()
        && isValidId(uid)
        && isValidUserProfile(incoming(), uid)
        && incoming().uid == existing().uid
        && incoming().createdAt == existing().createdAt
        && incoming().updatedAt == request.time
        && (
          isAdmin() ||
          (isOwner(uid)
            && incoming().role == existing().role
            && incoming().isActive == existing().isActive
            && incoming().diff(existing()).affectedKeys().hasOnly(['displayName', 'updatedAt']))
        );
      allow delete: if isAdmin() && isValidId(uid) && uid != request.auth.uid;
    }

    match /roleInvites/{inviteId} {
      allow get: if isValidId(inviteId) && (isAdmin() || (isVerified() && existing().email == request.auth.token.email));
      allow list: if isAdmin() || (isVerified() && resource.data.email == request.auth.token.email);
      allow create: if isAdmin()
        && isValidId(inviteId)
        && isValidRoleInvite(incoming(), inviteId)
        && incoming().createdBy == request.auth.uid
        && incoming().updatedAt == request.time;
      allow update: if isAdmin()
        && isValidId(inviteId)
        && isValidRoleInvite(incoming(), inviteId)
        && incoming().createdBy == existing().createdBy
        && incoming().updatedAt == request.time;
      allow delete: if isAdmin() && isValidId(inviteId);
    }

    match /classes/{classId} {
      allow get: if isValidId(classId) && (isAdmin() || (isVerified() && hasUserDoc()));
      allow list: if isAdmin() || isEducator() || (isVerified() && hasUserDoc() && resource.data.tahunAjaran != '');
      allow create: if isAdmin()
        && isValidId(classId)
        && isValidSchoolClass(incoming(), classId)
        && incoming().updatedAt == request.time;
      allow update: if isAdmin()
        && isValidId(classId)
        && isValidSchoolClass(incoming(), classId)
        && incoming().id == existing().id
        && incoming().updatedAt == request.time;
      allow delete: if isAdmin() && isValidId(classId);
    }

    match /subjects/{subjectId} {
      allow get: if isValidId(subjectId) && (isAdmin() || (isVerified() && hasUserDoc()));
      allow list: if isAdmin() || isEducator() || (isVerified() && hasUserDoc() && resource.data.urutan >= 1);
      allow create: if isAdmin()
        && isValidId(subjectId)
        && isValidSubject(incoming(), subjectId)
        && incoming().updatedAt == request.time;
      allow update: if isAdmin()
        && isValidId(subjectId)
        && isValidSubject(incoming(), subjectId)
        && incoming().id == existing().id
        && incoming().updatedAt == request.time;
      allow delete: if isAdmin() && isValidId(subjectId);
    }

    match /teachers/{teacherId} {
      allow get: if isValidId(teacherId) && (isAdmin() || (isVerified() && existing().email == request.auth.token.email));
      allow list: if isAdmin() || (isVerified() && resource.data.email == request.auth.token.email);
      allow create: if isAdmin()
        && isValidId(teacherId)
        && isValidTeacher(incoming(), teacherId)
        && incoming().updatedAt == request.time;
      allow update: if isAdmin()
        && isValidId(teacherId)
        && isValidTeacher(incoming(), teacherId)
        && incoming().id == existing().id
        && incoming().updatedAt == request.time;
      allow delete: if isAdmin() && isValidId(teacherId);
    }

    match /students/{studentId} {
      allow get: if isValidId(studentId) && (
        isAdmin() ||
        isEducator() ||
        (isVerified() && (existing().studentUid == request.auth.uid || existing().userEmail == request.auth.token.email))
      );
      allow list: if isAdmin() || isEducator() || (isVerified() && (resource.data.studentUid == request.auth.uid || resource.data.userEmail == request.auth.token.email));
      allow create: if isAdmin()
        && isValidId(studentId)
        && isValidStudent(incoming(), studentId)
        && exists(/databases/$(database)/documents/classes/$(incoming().classId))
        && incoming().updatedAt == request.time;
      allow update: if isAdmin()
        && isValidId(studentId)
        && isValidStudent(incoming(), studentId)
        && incoming().id == existing().id
        && exists(/databases/$(database)/documents/classes/$(incoming().classId))
        && incoming().updatedAt == request.time;
      allow delete: if isAdmin() && isValidId(studentId);
    }

    match /assessments/{assessmentId} {
      allow get: if isValidId(assessmentId) && (
        isAdmin() ||
        isEducator() ||
        (isVerified() && (existing().studentUid == request.auth.uid || existing().studentEmail == request.auth.token.email))
      );
      allow list: if isAdmin() || isEducator() || (isVerified() && (resource.data.studentUid == request.auth.uid || resource.data.studentEmail == request.auth.token.email));
      allow create: if isEducator()
        && isValidId(assessmentId)
        && isValidAssessment(incoming(), assessmentId)
        && incoming().teacherUid == request.auth.uid
        && exists(/databases/$(database)/documents/students/$(incoming().studentId))
        && exists(/databases/$(database)/documents/classes/$(incoming().classId))
        && incoming().updatedAt == request.time;
      allow update: if isEducator()
        && isValidId(assessmentId)
        && isValidAssessment(incoming(), assessmentId)
        && incoming().id == existing().id
        && incoming().studentId == existing().studentId
        && incoming().classId == existing().classId
        && incoming().subjectCode == existing().subjectCode
        && incoming().updatedAt == request.time
        && (
          isAdmin() ||
          (incoming().teacherUid == request.auth.uid
            && incoming().diff(existing()).affectedKeys().hasOnly([
              'tpScores', 'sasScore', 'nilaiAkhir', 'deskripsiTertinggi',
              'deskripsiPerluBimbingan', 'studentEmail', 'studentUid', 'teacherUid', 'updatedAt'
            ]))
        );
      allow delete: if isAdmin() && isValidId(assessmentId);
    }

    match /homeroomRecords/{recordId} {
      allow get: if isValidId(recordId) && (
        isAdmin() ||
        isEducator() ||
        (isVerified() && (existing().studentUid == request.auth.uid || existing().studentEmail == request.auth.token.email))
      );
      allow list: if isAdmin() || isEducator() || (isVerified() && (resource.data.studentUid == request.auth.uid || resource.data.studentEmail == request.auth.token.email));
      allow create: if isWaliKelasOrAdmin()
        && isValidId(recordId)
        && isValidHomeroomRecord(incoming(), recordId)
        && incoming().waliKelasUid == request.auth.uid
        && exists(/databases/$(database)/documents/students/$(incoming().studentId))
        && exists(/databases/$(database)/documents/classes/$(incoming().classId))
        && incoming().updatedAt == request.time;
      allow update: if isWaliKelasOrAdmin()
        && isValidId(recordId)
        && isValidHomeroomRecord(incoming(), recordId)
        && incoming().id == existing().id
        && incoming().studentId == existing().studentId
        && incoming().classId == existing().classId
        && incoming().updatedAt == request.time
        && (
          isAdmin() ||
          (incoming().waliKelasUid == request.auth.uid
            && incoming().diff(existing()).affectedKeys().hasOnly([
              'sakit', 'izin', 'alpha', 'catatanWaliKelas',
              'keputusanNaikKelas', 'ekstrakurikuler', 'studentEmail', 'studentUid', 'waliKelasUid', 'updatedAt'
            ]))
        );
      allow delete: if isAdmin() && isValidId(recordId);
    }
  }
}
`;
}
