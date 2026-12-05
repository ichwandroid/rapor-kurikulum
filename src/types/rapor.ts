export type UserRole = 'admin' | 'guru_kelas' | 'guru_mapel' | 'siswa';

export type SemesterCode = '1' | '2';

export type FaseKurikulum = 'A' | 'B' | 'C';

export type SubjectGroup = 'Wajib' | 'Seni & Budaya' | 'Muatan Lokal';

export interface SchoolSetting {
  namaSekolah: string;
  npsn: string;
  alamat: string;
  kelurahan: string;
  kecamatan: string;
  kota: string;
  provinsi: string;
  kodePos: string;
  telepon: string;
  email: string;
  website: string;
  kepalaSekolah: string;
  nipKepalaSekolah: string;
  tahunAjaran: string;
  semester: SemesterCode;
  tanggalRapor: string;
  tempatRapor: string;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  nip?: string;
  nisn?: string;
  studentId?: string;
  assignedClassIds?: string[];
  assignedSubjectCodes?: string[];
  inviteId?: string;
  teacherId?: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RoleInvite {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  assignedClassIds?: string[];
  assignedSubjectCodes?: string[];
  studentId?: string;
  createdBy: string;
  updatedAt?: unknown;
}

export interface SchoolClass {
  id: string;
  namaKelas: string;
  fase: FaseKurikulum;
  tingkat: number;
  waliKelasUid?: string;
  waliKelasNama: string;
  waliKelasNip?: string;
  tahunAjaran: string;
  updatedAt?: unknown;
}

export interface Subject {
  id: string;
  kode: string;
  nama: string;
  kelompok: SubjectGroup;
  urutan: number;
  tpDescriptions: string[];
  activeClassIds: string[];
  guruMapelUids?: string[];
  updatedAt?: unknown;
}

export interface Teacher {
  id: string;
  uid?: string;
  nama: string;
  nip?: string;
  email: string;
  peran: 'admin' | 'guru_kelas' | 'guru_mapel';
  kelasIds?: string[];
  mapelCodes?: string[];
  updatedAt?: unknown;
}

export interface Student {
  id: string;
  nis: string;
  nisn: string;
  nama: string;
  jenisKelamin: 'L' | 'P';
  tempatLahir?: string;
  tanggalLahir?: string;
  agama?: string;
  pendidikanSebelumnya?: string;
  alamat?: string;
  namaAyah?: string;
  namaIbu?: string;
  pekerjaanAyah?: string;
  pekerjaanIbu?: string;
  alamatOrtu?: string;
  namaWali?: string;
  pekerjaanWali?: string;
  classId: string;
  namaKelas: string;
  fase: FaseKurikulum;
  userEmail?: string;
  studentUid?: string;
  updatedAt?: unknown;
}

export interface Assessment {
  id: string;
  studentId: string;
  studentEmail?: string;
  studentUid?: string;
  classId: string;
  subjectCode: string;
  tahunAjaran: string;
  semester: SemesterCode;
  tpScores: number[];
  sasScore: number;
  nilaiAkhir: number;
  deskripsiTertinggi?: string;
  deskripsiPerluBimbingan?: string;
  teacherUid: string;
  updatedAt?: unknown;
}

export interface ExtracurricularEntry {
  nama: string;
  predikat: string;
  keterangan: string;
}

export interface HomeroomRecord {
  id: string;
  studentId: string;
  studentEmail?: string;
  studentUid?: string;
  classId: string;
  tahunAjaran: string;
  semester: SemesterCode;
  sakit: number;
  izin: number;
  alpha: number;
  catatanWaliKelas?: string;
  keputusanNaikKelas?: string;
  ekstrakurikuler: ExtracurricularEntry[];
  waliKelasUid: string;
  updatedAt?: unknown;
}

export const FIELD_LIMITS = {
  ID_MAX: 128,
  NAME_MAX: 120,
  SHORT_MAX: 40,
  CODE_MAX: 30,
  ADDR_MAX: 240,
  DESC_MAX: 600,
  NOTE_MAX: 1000,
  TP_MAX_COUNT: 10,
  EXTRA_MAX_COUNT: 6,
  CLASS_LIST_MAX: 12,
  SUBJECT_LIST_MAX: 20,
} as const;

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  guru_kelas: 'Wali Kelas',
  guru_mapel: 'Guru Mata Pelajaran',
  siswa: 'Peserta Didik / Orang Tua',
};

export type TenantStatus = 'active' | 'suspended';

export interface TenantFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  firestoreDatabaseId?: string;
}

export interface SchoolTenant {
  id: string;
  schoolCode: string;
  namaSekolah: string;
  npsn?: string;
  kota?: string;
  status: TenantStatus;
  expiresAt: string;
  planLabel?: string;
  firebaseConfig: TenantFirebaseConfig;
  updatedAt?: unknown;
}
