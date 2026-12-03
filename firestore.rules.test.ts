/**
 * Security Rules Test Specification for Rapor Kurikulum Merdeka SD Anak Saleh.
 * Verifies the "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'delete' | 'get' | 'list';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-Privilege Escalation on users create',
    collection: 'users/attacker_uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'attacker_uid', email: 'attacker@example.com', displayName: 'Attacker', role: 'admin', isActive: true }
  },
  {
    id: 2,
    name: 'Shadow Field Injection on students',
    collection: 'students/stu_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'stu_1', nis: '1001', nisn: '001234', nama: 'Budi', ghostField: true }
  },
  {
    id: 3,
    name: 'Unverified Email Spoofing on schoolSettings',
    collection: 'schoolSettings/active',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { namaSekolah: 'Hacked School' }
  },
  {
    id: 4,
    name: 'Path ID Poisoning on assessments',
    collection: 'assessments/invalid id $$$',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'invalid id $$$' }
  },
  {
    id: 5,
    name: 'Assessment Score Overflow',
    collection: 'assessments/assess_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { nilaiAkhir: 999, sasScore: 250 }
  },
  {
    id: 6,
    name: 'Student Tampering with Assessments',
    collection: 'assessments/assess_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { nilaiAkhir: 100 }
  },
  {
    id: 7,
    name: 'Teacher Impersonation on Assessment Create',
    collection: 'assessments/assess_2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { teacherUid: 'other_teacher_uid' }
  },
  {
    id: 8,
    name: 'Blanket User Scraping on users list',
    collection: 'users',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: {}
  },
  {
    id: 9,
    name: 'Client Timestamp Forgery on assessments',
    collection: 'assessments/assess_3',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { updatedAt: '2020-01-01T00:00:00Z' }
  },
  {
    id: 10,
    name: 'Homeroom Attendance Negative Value',
    collection: 'homeroomRecords/hr_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { sakit: -5, izin: 0, alpha: 0 }
  },
  {
    id: 11,
    name: 'Non-Admin Class Deletion',
    collection: 'classes/kelas-4a',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    payload: {}
  },
  {
    id: 12,
    name: 'Immutable createdAt Mutation on users',
    collection: 'users/user_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '1999-01-01T00:00:00Z' }
  }
];
