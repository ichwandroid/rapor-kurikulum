import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  buildSampleAssessments,
  buildSampleHomeroomRecords,
  DEFAULT_SCHOOL_SETTING,
  MASTER_CLASSES,
  MASTER_STUDENTS,
  MASTER_SUBJECTS,
  MASTER_TEACHERS,
} from '../lib/seedData';
import { clampNumber, clampString, sanitizeId } from '../lib/utils';
import {
  Assessment,
  FIELD_LIMITS,
  HomeroomRecord,
  RoleInvite,
  SchoolClass,
  SchoolSetting,
  Student,
  Subject,
  Teacher,
  UserProfile,
} from '../types/rapor';

export async function fetchSchoolSetting(): Promise<SchoolSetting> {
  const path = 'schoolSettings/active';
  try {
    const snap = await getDoc(doc(db, 'schoolSettings', 'active'));
    if (snap.exists()) {
      return snap.data() as SchoolSetting;
    }
    return DEFAULT_SCHOOL_SETTING;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSchoolSetting(setting: SchoolSetting): Promise<void> {
  const path = 'schoolSettings/active';
  try {
    const payload = {
      namaSekolah: clampString(setting.namaSekolah, FIELD_LIMITS.NAME_MAX) || 'Sekolah Kurikulum ',
      npsn: clampString(setting.npsn, 20),
      alamat: clampString(setting.alamat, FIELD_LIMITS.ADDR_MAX),
      kelurahan: clampString(setting.kelurahan, 80),
      kecamatan: clampString(setting.kecamatan, 80),
      kota: clampString(setting.kota, 80),
      provinsi: clampString(setting.provinsi, 80),
      kodePos: clampString(setting.kodePos, 12),
      telepon: clampString(setting.telepon, 30),
      email: clampString(setting.email, FIELD_LIMITS.NAME_MAX),
      website: clampString(setting.website, FIELD_LIMITS.NAME_MAX),
      kepalaSekolah: clampString(setting.kepalaSekolah, FIELD_LIMITS.NAME_MAX) || '-',
      nipKepalaSekolah: clampString(setting.nipKepalaSekolah, FIELD_LIMITS.SHORT_MAX),
      tahunAjaran: clampString(setting.tahunAjaran, 20) || '2026/2027',
      semester: setting.semester === '2' ? '2' : '1',
      tanggalRapor: clampString(setting.tanggalRapor, 60),
      tempatRapor: clampString(setting.tempatRapor, 80),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'schoolSettings', 'active'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchClasses(): Promise<SchoolClass[]> {
  const path = 'classes';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d) => d.data() as SchoolClass)
      .sort((a, b) => a.tingkat - b.tingkat || a.namaKelas.localeCompare(b.namaKelas));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSchoolClass(item: SchoolClass): Promise<void> {
  const id = sanitizeId(item.id);
  const path = `classes/${id}`;
  try {
    await setDoc(doc(db, 'classes', id), {
      id,
      namaKelas: clampString(item.namaKelas, FIELD_LIMITS.SHORT_MAX),
      fase: item.fase,
      tingkat: clampNumber(item.tingkat, 1, 6, 4),
      waliKelasUid: clampString(item.waliKelasUid || '', FIELD_LIMITS.ID_MAX),
      waliKelasNama: clampString(item.waliKelasNama, FIELD_LIMITS.NAME_MAX),
      waliKelasNip: clampString(item.waliKelasNip || '', FIELD_LIMITS.SHORT_MAX),
      tahunAjaran: clampString(item.tahunAjaran, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSchoolClass(id: string): Promise<void> {
  const path = `classes/${id}`;
  try {
    await deleteDoc(doc(db, 'classes', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchSubjects(): Promise<Subject[]> {
  const path = 'subjects';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d) => d.data() as Subject)
      .sort((a, b) => a.urutan - b.urutan);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSubject(item: Subject): Promise<void> {
  const id = sanitizeId(item.id);
  const path = `subjects/${id}`;
  try {
    await setDoc(doc(db, 'subjects', id), {
      id,
      kode: clampString(item.kode, FIELD_LIMITS.CODE_MAX).toUpperCase(),
      nama: clampString(item.nama, FIELD_LIMITS.NAME_MAX),
      kelompok: item.kelompok,
      urutan: clampNumber(item.urutan, 1, 50, 1),
      tpDescriptions: (item.tpDescriptions || []).slice(0, FIELD_LIMITS.TP_MAX_COUNT).map((v) => clampString(v, 240)),
      activeClassIds: (item.activeClassIds || []).slice(0, 20),
      guruMapelUids: (item.guruMapelUids || []).slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSubject(id: string): Promise<void> {
  const path = `subjects/${id}`;
  try {
    await deleteDoc(doc(db, 'subjects', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchTeachers(): Promise<Teacher[]> {
  const path = 'teachers';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d) => d.data() as Teacher)
      .sort((a, b) => a.nama.localeCompare(b.nama));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveTeacher(item: Teacher): Promise<void> {
  const id = sanitizeId(item.id);
  const path = `teachers/${id}`;
  try {
    await setDoc(doc(db, 'teachers', id), {
      id,
      uid: clampString(item.uid || '', FIELD_LIMITS.ID_MAX),
      nama: clampString(item.nama, FIELD_LIMITS.NAME_MAX),
      nip: clampString(item.nip || '', FIELD_LIMITS.SHORT_MAX),
      email: clampString(item.email, FIELD_LIMITS.NAME_MAX),
      peran: item.peran,
      kelasIds: (item.kelasIds || []).slice(0, FIELD_LIMITS.CLASS_LIST_MAX),
      mapelCodes: (item.mapelCodes || []).slice(0, FIELD_LIMITS.SUBJECT_LIST_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTeacher(id: string): Promise<void> {
  const path = `teachers/${id}`;
  try {
    await deleteDoc(doc(db, 'teachers', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchStudents(userEmail?: string, role?: string): Promise<Student[]> {
  const path = 'students';
  try {
    if (role === 'siswa' && userEmail) {
      const q = query(collection(db, path), where('userEmail', '==', userEmail));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as Student);
    }
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d) => d.data() as Student)
      .sort((a, b) => a.namaKelas.localeCompare(b.namaKelas) || a.nama.localeCompare(b.nama));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveStudent(item: Student): Promise<void> {
  const id = sanitizeId(item.id);
  const path = `students/${id}`;
  try {
    await setDoc(doc(db, 'students', id), {
      id,
      nis: clampString(item.nis, 30),
      nisn: clampString(item.nisn, 30),
      nama: clampString(item.nama, FIELD_LIMITS.NAME_MAX),
      jenisKelamin: item.jenisKelamin === 'P' ? 'P' : 'L',
      tempatLahir: clampString(item.tempatLahir || '', 80),
      tanggalLahir: clampString(item.tanggalLahir || '', 40),
      agama: clampString(item.agama || 'Islam', 40),
      pendidikanSebelumnya: clampString(item.pendidikanSebelumnya || '', 100),
      alamat: clampString(item.alamat || '', FIELD_LIMITS.ADDR_MAX),
      namaAyah: clampString(item.namaAyah || '', FIELD_LIMITS.NAME_MAX),
      namaIbu: clampString(item.namaIbu || '', FIELD_LIMITS.NAME_MAX),
      pekerjaanAyah: clampString(item.pekerjaanAyah || '', 80),
      pekerjaanIbu: clampString(item.pekerjaanIbu || '', 80),
      alamatOrtu: clampString(item.alamatOrtu || '', FIELD_LIMITS.ADDR_MAX),
      namaWali: clampString(item.namaWali || '', FIELD_LIMITS.NAME_MAX),
      pekerjaanWali: clampString(item.pekerjaanWali || '', 80),
      classId: sanitizeId(item.classId),
      namaKelas: clampString(item.namaKelas, FIELD_LIMITS.SHORT_MAX),
      fase: item.fase,
      userEmail: clampString((item.userEmail || '').trim().toLowerCase(), FIELD_LIMITS.NAME_MAX),
      studentUid: clampString(item.studentUid || '', FIELD_LIMITS.ID_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveStudentsBatch(items: Student[]): Promise<void> {
  if (items.length === 0) return;
  const path = 'students';
  // Each student write triggers exists(/classes/{classId}) in Firestore rules (max 20 unique lookups per batch).
  const CHUNK_SIZE = 10;
  try {
    for (let i = 0; i < items.length; i += CHUNK_SIZE) {
      const chunk = items.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const id = sanitizeId(item.id);
        batch.set(doc(db, 'students', id), {
          id,
          nis: clampString(item.nis, 30),
          nisn: clampString(item.nisn, 30),
          nama: clampString(item.nama, FIELD_LIMITS.NAME_MAX),
          jenisKelamin: item.jenisKelamin === 'P' ? 'P' : 'L',
          tempatLahir: clampString(item.tempatLahir || '', 80),
          tanggalLahir: clampString(item.tanggalLahir || '', 40),
          agama: clampString(item.agama || 'Islam', 40),
          pendidikanSebelumnya: clampString(item.pendidikanSebelumnya || '', 100),
          alamat: clampString(item.alamat || '', FIELD_LIMITS.ADDR_MAX),
          namaAyah: clampString(item.namaAyah || '', FIELD_LIMITS.NAME_MAX),
          namaIbu: clampString(item.namaIbu || '', FIELD_LIMITS.NAME_MAX),
          pekerjaanAyah: clampString(item.pekerjaanAyah || '', 80),
          pekerjaanIbu: clampString(item.pekerjaanIbu || '', 80),
          alamatOrtu: clampString(item.alamatOrtu || '', FIELD_LIMITS.ADDR_MAX),
          namaWali: clampString(item.namaWali || '', FIELD_LIMITS.NAME_MAX),
          pekerjaanWali: clampString(item.pekerjaanWali || '', 80),
          classId: sanitizeId(item.classId),
          namaKelas: clampString(item.namaKelas, FIELD_LIMITS.SHORT_MAX),
          fase: item.fase,
          userEmail: clampString((item.userEmail || '').trim().toLowerCase(), FIELD_LIMITS.NAME_MAX),
          studentUid: clampString(item.studentUid || '', FIELD_LIMITS.ID_MAX),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStudent(id: string): Promise<void> {
  const path = `students/${id}`;
  try {
    await deleteDoc(doc(db, 'students', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAssessments(params: {
  tahunAjaran: string;
  semester: string;
  userEmail?: string;
  role?: string;
}): Promise<Assessment[]> {
  const path = 'assessments';
  try {
    if (params.role === 'siswa' && params.userEmail) {
      const q = query(
        collection(db, path),
        where('studentEmail', '==', params.userEmail),
        where('tahunAjaran', '==', params.tahunAjaran),
        where('semester', '==', params.semester)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as Assessment);
    }
    const q = query(
      collection(db, path),
      where('tahunAjaran', '==', params.tahunAjaran),
      where('semester', '==', params.semester)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Assessment);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAssessmentsBatch(items: Assessment[]): Promise<void> {
  if (items.length === 0) return;
  const path = 'assessments';
  // Each assessment write triggers exists(/students/{id}) + exists(/classes/{id}) in Firestore rules (max 20 unique lookups per batch).
  const CHUNK_SIZE = 8;
  try {
    for (let i = 0; i < items.length; i += CHUNK_SIZE) {
      const chunk = items.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const id = sanitizeId(item.id);
        batch.set(doc(db, 'assessments', id), {
          id,
          studentId: sanitizeId(item.studentId),
          studentEmail: clampString((item.studentEmail || '').trim().toLowerCase(), FIELD_LIMITS.NAME_MAX),
          studentUid: clampString(item.studentUid || '', FIELD_LIMITS.ID_MAX),
          classId: sanitizeId(item.classId),
          subjectCode: clampString(item.subjectCode, FIELD_LIMITS.CODE_MAX),
          tahunAjaran: clampString(item.tahunAjaran, 20),
          semester: item.semester === '2' ? '2' : '1',
          tpScores: (item.tpScores || []).slice(0, FIELD_LIMITS.TP_MAX_COUNT).map((n) => clampNumber(n, -1, 100, -1)),
          sasScore: clampNumber(item.sasScore, -1, 100, -1),
          nilaiAkhir: clampNumber(item.nilaiAkhir, 0, 100, 0),
          deskripsiTertinggi: clampString(item.deskripsiTertinggi || '', FIELD_LIMITS.DESC_MAX),
          deskripsiPerluBimbingan: clampString(item.deskripsiPerluBimbingan || '', FIELD_LIMITS.DESC_MAX),
          teacherUid: sanitizeId(item.teacherUid),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchHomeroomRecords(params: {
  tahunAjaran: string;
  semester: string;
  userEmail?: string;
  role?: string;
}): Promise<HomeroomRecord[]> {
  const path = 'homeroomRecords';
  try {
    if (params.role === 'siswa' && params.userEmail) {
      const q = query(
        collection(db, path),
        where('studentEmail', '==', params.userEmail),
        where('tahunAjaran', '==', params.tahunAjaran),
        where('semester', '==', params.semester)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as HomeroomRecord);
    }
    const q = query(
      collection(db, path),
      where('tahunAjaran', '==', params.tahunAjaran),
      where('semester', '==', params.semester)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as HomeroomRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveHomeroomRecord(item: HomeroomRecord): Promise<void> {
  const id = sanitizeId(item.id);
  const path = `homeroomRecords/${id}`;
  try {
    await setDoc(doc(db, 'homeroomRecords', id), {
      id,
      studentId: sanitizeId(item.studentId),
      studentEmail: clampString((item.studentEmail || '').trim().toLowerCase(), FIELD_LIMITS.NAME_MAX),
      studentUid: clampString(item.studentUid || '', FIELD_LIMITS.ID_MAX),
      classId: sanitizeId(item.classId),
      tahunAjaran: clampString(item.tahunAjaran, 20),
      semester: item.semester === '2' ? '2' : '1',
      sakit: clampNumber(item.sakit, 0, 180, 0),
      izin: clampNumber(item.izin, 0, 180, 0),
      alpha: clampNumber(item.alpha, 0, 180, 0),
      catatanWaliKelas: clampString(item.catatanWaliKelas || '', FIELD_LIMITS.NOTE_MAX),
      keputusanNaikKelas: clampString(item.keputusanNaikKelas || '', 120),
      ekstrakurikuler: (item.ekstrakurikuler || []).slice(0, FIELD_LIMITS.EXTRA_MAX_COUNT).map((ek) => ({
        nama: clampString(ek.nama, 80),
        predikat: clampString(ek.predikat, 40),
        keterangan: clampString(ek.keterangan, 240),
      })),
      waliKelasUid: sanitizeId(item.waliKelasUid),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchRoleInvites(): Promise<RoleInvite[]> {
  const path = 'roleInvites';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => d.data() as RoleInvite);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveRoleInvite(invite: RoleInvite): Promise<void> {
  const id = sanitizeId(invite.id);
  const path = `roleInvites/${id}`;
  try {
    await setDoc(doc(db, 'roleInvites', id), {
      id,
      email: clampString(invite.email.toLowerCase(), FIELD_LIMITS.NAME_MAX),
      displayName: clampString(invite.displayName, FIELD_LIMITS.NAME_MAX),
      role: invite.role,
      assignedClassIds: (invite.assignedClassIds || []).slice(0, FIELD_LIMITS.CLASS_LIST_MAX),
      assignedSubjectCodes: (invite.assignedSubjectCodes || []).slice(0, FIELD_LIMITS.SUBJECT_LIST_MAX),
      studentId: clampString(invite.studentId || '', FIELD_LIMITS.ID_MAX),
      createdBy: sanitizeId(invite.createdBy),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteRoleInvite(id: string): Promise<void> {
  const path = `roleInvites/${id}`;
  try {
    await deleteDoc(doc(db, 'roleInvites', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateUserRoleByAdmin(profile: UserProfile): Promise<void> {
  const path = `users/${profile.uid}`;
  try {
    await setDoc(doc(db, 'users', profile.uid), {
      ...profile,
      assignedClassIds: (profile.assignedClassIds || []).slice(0, FIELD_LIMITS.CLASS_LIST_MAX),
      assignedSubjectCodes: (profile.assignedSubjectCodes || []).slice(0, FIELD_LIMITS.SUBJECT_LIST_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedMasterDataSDAnakSaleh(adminUid: string): Promise<void> {
  // Batch 1: School settings, classes, subjects, and teachers must commit first
  // so Firestore security rules' exists() checks on students/assessments succeed.
  try {
    const batch1 = writeBatch(db);

    batch1.set(doc(db, 'schoolSettings', 'active'), {
      ...DEFAULT_SCHOOL_SETTING,
      updatedAt: serverTimestamp(),
    });

    for (const cls of MASTER_CLASSES) {
      batch1.set(doc(db, 'classes', cls.id), {
        ...cls,
        updatedAt: serverTimestamp(),
      });
    }

    for (const sub of MASTER_SUBJECTS) {
      batch1.set(doc(db, 'subjects', sub.id), {
        ...sub,
        updatedAt: serverTimestamp(),
      });
    }

    for (const t of MASTER_TEACHERS) {
      batch1.set(doc(db, 'teachers', t.id), {
        ...t,
        updatedAt: serverTimestamp(),
      });
    }

    await batch1.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedMasterData/batch1_master');
  }

  // Batch 2: Students (depends on classes existing in Firestore)
  const STUDENT_BATCH_SIZE = 10;
  try {
    for (let i = 0; i < MASTER_STUDENTS.length; i += STUDENT_BATCH_SIZE) {
      const chunk = MASTER_STUDENTS.slice(i, i + STUDENT_BATCH_SIZE);
      const batch2 = writeBatch(db);
      for (const stu of chunk) {
        batch2.set(doc(db, 'students', stu.id), {
          ...stu,
          updatedAt: serverTimestamp(),
        });
      }
      await batch2.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedMasterData/batch2_students');
  }

  // Batch 3: Assessments & Homeroom records (depends on classes and students existing)
  // Firestore limits multi-document batches to 20 unique get()/exists() rule lookups per batch.
  // Grouping by max 6 students per batch keeps unique student+class exists() lookups <= 12.
  try {
    const assessments = buildSampleAssessments(adminUid);
    const homeroomRecords = buildSampleHomeroomRecords(adminUid);
    const STUDENTS_PER_GRADE_BATCH = 6;

    for (let i = 0; i < MASTER_STUDENTS.length; i += STUDENTS_PER_GRADE_BATCH) {
      const studentSliceIds = new Set(
        MASTER_STUDENTS.slice(i, i + STUDENTS_PER_GRADE_BATCH).map((s) => s.id)
      );
      const batch3 = writeBatch(db);

      for (const a of assessments) {
        if (studentSliceIds.has(a.studentId)) {
          batch3.set(doc(db, 'assessments', a.id), {
            ...a,
            updatedAt: serverTimestamp(),
          });
        }
      }

      for (const hr of homeroomRecords) {
        if (studentSliceIds.has(hr.studentId)) {
          batch3.set(doc(db, 'homeroomRecords', hr.id), {
            ...hr,
            updatedAt: serverTimestamp(),
          });
        }
      }

      await batch3.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedMasterData/batch3_grades');
  }
}
