import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  FileUp,
  Pencil,
  Plus,
  Search,
  Server,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { DapodikSyncModal } from './DapodikSyncModal';
import {
  downloadStudentsTemplateExcel,
  exportClassesExcel,
  exportStudentsExcel,
  exportSubjectsExcel,
  exportTeachersExcel,
  parseClassesExcel,
  parseStudentsExcel,
  parseSubjectsExcel,
  parseTeachersExcel,
} from '../../lib/excel';
import { sanitizeId } from '../../lib/utils';
import {
  deleteRoleInvite,
  deleteSchoolClass,
  deleteStudent,
  deleteSubject,
  deleteTeacher,
  saveRoleInvite,
  saveSchoolClass,
  saveSchoolSetting,
  saveStudent,
  saveStudentsBatch,
  saveSubject,
  saveTeacher,
  seedMasterDataSDAnakSaleh,
} from '../../services/raporService';
import {
  FaseKurikulum,
  ROLE_LABELS,
  RoleInvite,
  SchoolClass,
  SchoolSetting,
  SemesterCode,
  Student,
  Subject,
  SubjectGroup,
  Teacher,
  UserRole,
} from '../../types/rapor';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Textarea } from '../ui/textarea';

interface AdminDashboardProps {
  schoolSetting: SchoolSetting;
  classes: SchoolClass[];
  subjects: Subject[];
  teachers: Teacher[];
  students: Student[];
  roleInvites: RoleInvite[];
  onRefresh: () => Promise<void>;
  onPreviewRapor: (student: Student) => void;
}

export function AdminDashboard({
  schoolSetting,
  classes,
  subjects,
  teachers,
  students,
  roleInvites,
  onRefresh,
  onPreviewRapor,
}: AdminDashboardProps) {
  const { user } = useAuth();
  const [seeding, setSeeding] = useState(false);
  const [savingSetting, setSavingSetting] = useState(false);
  const [settingForm, setSettingForm] = useState<SchoolSetting>(schoolSetting);
  useEffect(() => {
    setSettingForm(schoolSetting);
  }, [schoolSetting]);
  const [searchStudent, setSearchStudent] = useState('');
  const [filterClassId, setFilterClassId] = useState<string>('ALL');

  // Modals
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [dapodikModalOpen, setDapodikModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [importStudentModalOpen, setImportStudentModalOpen] = useState(false);
  const [importStudentFile, setImportStudentFile] = useState<File | null>(null);
  const [parsedImportStudents, setParsedImportStudents] = useState<Student[]>([]);
  const [importStudentError, setImportStudentError] = useState<string | null>(null);
  const [importingStudents, setImportingStudents] = useState(false);
  const [isDraggingStudentFile, setIsDraggingStudentFile] = useState(false);
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<SchoolClass | null>(null);
  const [teacherModalOpen, setTeacherModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState<RoleInvite>({
    id: '',
    email: '',
    displayName: '',
    role: 'guru_mapel',
    assignedClassIds: [],
    assignedSubjectCodes: [],
    studentId: '',
    createdBy: user?.uid || '',
  });

  // File input refs
  const studentExcelRef = useRef<HTMLInputElement>(null);
  const classExcelRef = useRef<HTMLInputElement>(null);
  const teacherExcelRef = useRef<HTMLInputElement>(null);
  const subjectExcelRef = useRef<HTMLInputElement>(null);

  const handleSeedMaster = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      await seedMasterDataSDAnakSaleh(user.uid);
      await onRefresh();
      toast.success('Data master & contoh (Fase A, B, dan C) berhasil diinisialisasi ke Firestore.');
    } catch {
      toast.error('Gagal menginisialisasi data master.');
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveSetting = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSetting(true);
    try {
      await saveSchoolSetting(settingForm);
      await onRefresh();
      toast.success('Identitas sekolah dan periode semester diperbarui.');
    } catch {
      toast.error('Gagal menyimpan pengaturan sekolah.');
    } finally {
      setSavingSetting(false);
    }
  };

  const filteredStudents = students.filter((s) => {
    const matchClass = filterClassId === 'ALL' || s.classId === filterClassId;
    const q = searchStudent.trim().toLowerCase();
    const matchQuery =
      !q ||
      s.nama.toLowerCase().includes(q) ||
      s.nis.toLowerCase().includes(q) ||
      s.nisn.toLowerCase().includes(q);
    return matchClass && matchQuery;
  });

  const openNewStudent = () => {
    const defaultClass = classes[0];
    setEditingStudent({
      id: `stu_${Date.now()}`,
      nis: '',
      nisn: '',
      nama: '',
      jenisKelamin: 'L',
      tempatLahir: 'Malang',
      tanggalLahir: '',
      agama: 'Islam',
      pendidikanSebelumnya: '',
      alamat: '',
      namaAyah: '',
      namaIbu: '',
      pekerjaanAyah: '',
      pekerjaanIbu: '',
      alamatOrtu: '',
      namaWali: '',
      pekerjaanWali: '',
      classId: defaultClass?.id || 'kelas_4a',
      namaKelas: defaultClass?.namaKelas || 'IV-A',
      fase: defaultClass?.fase || 'B',
      userEmail: '',
    });
    setStudentModalOpen(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    try {
      const cls = classes.find((c) => c.id === editingStudent.classId);
      await saveStudent({
        ...editingStudent,
        namaKelas: cls?.namaKelas || editingStudent.namaKelas,
        fase: cls?.fase || editingStudent.fase,
      });
      setStudentModalOpen(false);
      await onRefresh();
      toast.success('Data peserta didik disimpan.');
    } catch {
      toast.error('Gagal menyimpan data peserta didik.');
    }
  };

  const resetImportStudentState = () => {
    setImportStudentFile(null);
    setParsedImportStudents([]);
    setImportStudentError(null);
    setIsDraggingStudentFile(false);
    if (studentExcelRef.current) {
      studentExcelRef.current.value = '';
    }
  };

  const openImportStudentModal = () => {
    resetImportStudentState();
    setImportStudentModalOpen(true);
  };

  const handleStudentFileSelected = async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'xlsx' && ext !== 'xls') {
      setImportStudentFile(file);
      setParsedImportStudents([]);
      setImportStudentError('Format file harus .xlsx atau .xls.');
      return;
    }

    setImportStudentFile(file);
    setImportStudentError(null);
    try {
      const parsed = await parseStudentsExcel(file, classes);
      setParsedImportStudents(parsed);
    } catch (err) {
      setParsedImportStudents([]);
      setImportStudentError(
        err instanceof Error ? err.message : 'Format file Excel siswa tidak valid.'
      );
    }
  };

  const handleImportStudentsInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleStudentFileSelected(file);
    e.target.value = '';
  };

  const handleConfirmImportStudents = async () => {
    if (parsedImportStudents.length === 0 || classes.length === 0) return;
    setImportingStudents(true);
    try {
      await saveStudentsBatch(parsedImportStudents);
      await onRefresh();
      toast.success(`${parsedImportStudents.length} data siswa berhasil diimpor dari Excel.`);
      setImportStudentModalOpen(false);
      resetImportStudentState();
    } catch {
      toast.error('Gagal menyimpan data impor siswa ke Firestore.');
    } finally {
      setImportingStudents(false);
    }
  };

  const handleImportClasses = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseClassesExcel(file, schoolSetting.tahunAjaran);
      for (const c of parsed) {
        await saveSchoolClass(c);
      }
      await onRefresh();
      toast.success(`${parsed.length} data kelas berhasil diimpor.`);
    } catch {
      toast.error('Format file Excel kelas tidak valid.');
    } finally {
      e.target.value = '';
    }
  };

  const handleImportTeachers = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseTeachersExcel(file);
      for (const t of parsed) {
        await saveTeacher(t);
      }
      await onRefresh();
      toast.success(`${parsed.length} data guru berhasil diimpor.`);
    } catch {
      toast.error('Format file Excel guru tidak valid.');
    } finally {
      e.target.value = '';
    }
  };

  const handleImportSubjects = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseSubjectsExcel(file);
      for (const sub of parsed) {
        await saveSubject(sub);
      }
      await onRefresh();
      toast.success(`${parsed.length} mata pelajaran berhasil diimpor.`);
    } catch {
      toast.error('Format file Excel mapel tidak valid.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Master Seed Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Dashboard Administrator Rapor
          </h1>
          <p className="text-sm text-slate-500">
            Kelola master data siswa, rombongan belajar, guru, mapping 12 mata pelajaran Kurikulum , dan import/export Excel.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => setDapodikModalOpen(true)}
          >
            <Server className="h-4 w-4" />
            Tarik Data Dapodik
          </Button>
          <Button
            variant={students.length === 0 ? 'default' : 'outline'}
            onClick={handleSeedMaster}
            disabled={seeding}
          >
            <Database className="h-4 w-4" />
            {seeding ? 'Menginisialisasi...' : 'Inisialisasi Data Contoh'}
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Peserta Didik Terdaftar</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {students.length}
          </p>
          <p className="text-xs text-slate-500">Aktif TA {schoolSetting.tahunAjaran}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Rombongan Belajar</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {classes.length}
          </p>
          <p className="text-xs text-slate-500">Fase A · Fase B · Fase C</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Mata Pelajaran</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {subjects.length}
          </p>
          <p className="text-xs text-slate-500">Wajib · Seni · Mulok</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Tenaga Pendidik</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {teachers.length}
          </p>
          <p className="text-xs text-slate-500">Wali Kelas &amp; Guru Mapel</p>
        </div>
      </div>

      <Tabs defaultValue="siswa" className="space-y-4">
        <TabsList>
          <TabsTrigger value="siswa">Data Siswa</TabsTrigger>
          <TabsTrigger value="kelas">Kelas &amp; Wali Kelas</TabsTrigger>
          <TabsTrigger value="mapel">Mapping Mapel &amp; TP</TabsTrigger>
          <TabsTrigger value="guru">Guru &amp; Akses Peran</TabsTrigger>
          <TabsTrigger value="sekolah">Identitas Sekolah</TabsTrigger>
        </TabsList>

        {/* TAB 1: SISWA */}
        <TabsContent value="siswa" className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 flex-1">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                  <Input
                    placeholder="Cari nama, NIS, atau NISN..."
                    value={searchStudent}
                    onChange={(e) => setSearchStudent(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <select
                  aria-label="Filter Kelas"
                  value={filterClassId}
                  onChange={(e) => setFilterClassId(e.target.value)}
                  className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800"
                >
                  <option value="ALL">Semua Kelas</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      Kelas {c.namaKelas} (Fase {c.fase})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={openImportStudentModal}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import Excel
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => exportStudentsExcel(students)}
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Excel
                </Button>
                <Button size="sm" onClick={openNewStudent}>
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Siswa
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">NIS / NISN</th>
                    <th className="px-4 py-3">Nama Peserta Didik</th>
                    <th className="px-4 py-3">JK</th>
                    <th className="px-4 py-3">Kelas &amp; Fase</th>
                    <th className="px-4 py-3">Orang Tua</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                        Belum ada data peserta didik. Klik &ldquo;Inisialisasi Data Contoh&rdquo; atau impor file Excel.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((stu) => (
                      <tr key={stu.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-700">
                          {stu.nis} / {stu.nisn}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          <div>{stu.nama}</div>
                          {stu.userEmail && (
                            <div className="text-xs text-slate-500 font-normal">{stu.userEmail}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{stu.jenisKelamin}</td>
                        <td className="px-4 py-3 text-slate-700">
                          {stu.namaKelas} · Fase {stu.fase}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {stu.namaAyah || '-'} / {stu.namaIbu || '-'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onPreviewRapor(stu)}
                            >
                              <FileText className="h-3.5 w-3.5" />
                              Rapor
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingStudent(stu);
                                setStudentModalOpen(true);
                              }}
                              aria-label="Edit siswa"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={async () => {
                                await deleteStudent(stu.id);
                                await onRefresh();
                                toast.success('Data siswa dihapus.');
                              }}
                              aria-label="Hapus siswa"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-red-600" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* TAB 2: KELAS */}
        <TabsContent value="kelas" className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Daftar Rombongan Belajar &amp; Wali Kelas
                </h2>
                <p className="text-xs text-slate-500">
                  Pengaturan kelas, fase Kurikulum  (A/B/C), dan wali kelas penanggung jawab rapor.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={classExcelRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleImportClasses}
                  className="hidden"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => classExcelRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import Excel
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => exportClassesExcel(classes)}
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Excel
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingClass({
                      id: `kelas_${Date.now()}`,
                      namaKelas: '',
                      fase: 'B',
                      tingkat: 4,
                      waliKelasNama: '',
                      waliKelasNip: '',
                      tahunAjaran: schoolSetting.tahunAjaran,
                    });
                    setClassModalOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Kelas
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Nama Kelas</th>
                    <th className="px-4 py-3">Tingkat / Fase</th>
                    <th className="px-4 py-3">Wali Kelas</th>
                    <th className="px-4 py-3">NIP Wali Kelas</th>
                    <th className="px-4 py-3">Jumlah Siswa</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {classes.map((cls) => {
                    const count = students.filter((s) => s.classId === cls.id).length;
                    return (
                      <tr key={cls.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 font-semibold text-slate-900">{cls.namaKelas}</td>
                        <td className="px-4 py-3 text-slate-700">
                          Kelas {cls.tingkat} · Fase {cls.fase}
                        </td>
                        <td className="px-4 py-3 text-slate-900">{cls.waliKelasNama}</td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600">
                          {cls.waliKelasNip || '-'}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                          {count} siswa
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingClass(cls);
                                setClassModalOpen(true);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={async () => {
                                await deleteSchoolClass(cls.id);
                                await onRefresh();
                                toast.success('Kelas dihapus.');
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-red-600" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* TAB 3: MAPPING MATA PELAJARAN */}
        <TabsContent value="mapel" className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Mapping Mata Pelajaran &amp; Tujuan Pembelajaran (TP1–TP10)
                </h2>
                <p className="text-xs text-slate-500">
                  PABP, Pancasila, Bahasa Indonesia, Matematika, IPAS, PJOK, Seni Musik/Tari/Rupa/Teater, Bahasa Inggris, dan Bahasa Jawa.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={subjectExcelRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleImportSubjects}
                  className="hidden"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => subjectExcelRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import Excel
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => exportSubjectsExcel(subjects)}
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Excel
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingSubject({
                      id: `mapel_${Date.now()}`,
                      kode: '',
                      nama: '',
                      kelompok: 'Wajib',
                      urutan: subjects.length + 1,
                      tpDescriptions: Array(10).fill(''),
                      activeClassIds: classes.map((c) => c.id),
                    });
                    setSubjectModalOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Mapel
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3 w-12">No</th>
                    <th className="px-4 py-3">Kode</th>
                    <th className="px-4 py-3">Nama Mata Pelajaran</th>
                    <th className="px-4 py-3">Kelompok</th>
                    <th className="px-4 py-3">Kelas Aktif</th>
                    <th className="px-4 py-3">TP Terisi</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {subjects.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-600">
                        {sub.urutan}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-emerald-900">
                        {sub.kode}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">{sub.nama}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{sub.kelompok}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {sub.activeClassIds
                          .map((cid) => classes.find((c) => c.id === cid)?.namaKelas || cid)
                          .join(' · ') || '-'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-700">
                        {sub.tpDescriptions.filter(Boolean).length} / 10 TP
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingSubject({
                                ...sub,
                                tpDescriptions: Array.from(
                                  { length: 10 },
                                  (_, i) => sub.tpDescriptions[i] || ''
                                ),
                              });
                              setSubjectModalOpen(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                              await deleteSubject(sub.id);
                              await onRefresh();
                              toast.success('Mata pelajaran dihapus.');
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-600" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* TAB 4: GURU & PENUGASAN PERAN RBAC */}
        <TabsContent value="guru" className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Master Data Guru &amp; Tenaga Pendidik
                </h2>
                <p className="text-xs text-slate-500">
                  Data guru kelas dan guru mata pelajaran beserta daftar kelas &amp; mapel yang diampu.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={teacherExcelRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleImportTeachers}
                  className="hidden"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => teacherExcelRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import Excel
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => exportTeachersExcel(teachers)}
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Excel
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingTeacher({
                      id: `guru_${Date.now()}`,
                      nama: '',
                      nip: '',
                      email: '',
                      peran: 'guru_mapel',
                      kelasIds: [],
                      mapelCodes: [],
                    });
                    setTeacherModalOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Guru
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Nama Guru</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Peran</th>
                    <th className="px-4 py-3">Mapel / Kelas</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {teachers.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{t.nama}</div>
                        <div className="text-xs font-mono text-slate-500">{t.nip || '-'}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">{t.email}</td>
                      <td className="px-4 py-3 text-xs font-medium text-emerald-900">
                        {ROLE_LABELS[t.peran]}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {(t.mapelCodes || []).join(', ') || '-'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingTeacher(t);
                              setTeacherModalOpen(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                              await deleteTeacher(t.id);
                              await onRefresh();
                              toast.success('Data guru dihapus.');
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-600" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Role Invites Section */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Otorisasi Peran Akun Firebase (RBAC)
                </h2>
                <p className="text-xs text-slate-500">
                  Daftarkan email guru atau siswa di sini agar saat pengguna masuk ke portal, peran RBAC otomatis terikat aman di Firestore.
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  setInviteForm({
                    id: `inv_${Date.now()}`,
                    email: '',
                    displayName: '',
                    role: 'guru_mapel',
                    assignedClassIds: classes.map((c) => c.id),
                    assignedSubjectCodes: [],
                    studentId: '',
                    createdBy: user?.uid || '',
                  });
                  setInviteModalOpen(true);
                }}
              >
                <UserCheck className="h-3.5 w-3.5" />
                Tetapkan Akses Email
              </Button>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Email Terdaftar</th>
                    <th className="px-4 py-3">Nama Tampilan</th>
                    <th className="px-4 py-3">Peran RBAC</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {roleInvites.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-xs text-slate-500">
                        Belum ada penetapan peran email tambahan.
                      </td>
                    </tr>
                  ) : (
                    roleInvites.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 text-xs font-medium text-slate-900">{inv.email}</td>
                        <td className="px-4 py-3 text-xs text-slate-700">{inv.displayName}</td>
                        <td className="px-4 py-3 text-xs font-medium text-emerald-900">
                          {ROLE_LABELS[inv.role]}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                              await deleteRoleInvite(inv.id);
                              await onRefresh();
                              toast.success('Otorisasi email dihapus.');
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-600" />
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* TAB 5: IDENTITAS SEKOLAH */}
        <TabsContent value="sekolah">
          <form
            onSubmit={handleSaveSetting}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Identitas Sekolah &amp; Konfigurasi Rapor Aktif
              </h2>
              <p className="text-xs text-slate-500">
                Data ini otomatis tercetak pada Sampul, Halaman Identitas, dan Blok Tanda Tangan Rapor PDF.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label>Nama Sekolah</Label>
                <Input
                  value={settingForm.namaSekolah}
                  onChange={(e) => setSettingForm({ ...settingForm, namaSekolah: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>NPSN</Label>
                <Input
                  value={settingForm.npsn}
                  onChange={(e) => setSettingForm({ ...settingForm, npsn: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Tahun Ajaran Aktif</Label>
                <Input
                  value={settingForm.tahunAjaran}
                  onChange={(e) => setSettingForm({ ...settingForm, tahunAjaran: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Semester Aktif</Label>
                <select
                  value={settingForm.semester}
                  onChange={(e) =>
                    setSettingForm({
                      ...settingForm,
                      semester: e.target.value as SemesterCode,
                    })
                  }
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="1">1 (Ganjil)</option>
                  <option value="2">2 (Genap)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Nama Kepala Sekolah</Label>
                <Input
                  value={settingForm.kepalaSekolah}
                  onChange={(e) => setSettingForm({ ...settingForm, kepalaSekolah: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>NIP Kepala Sekolah</Label>
                <Input
                  value={settingForm.nipKepalaSekolah}
                  onChange={(e) =>
                    setSettingForm({ ...settingForm, nipKepalaSekolah: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Tempat Tanda Tangan Rapor</Label>
                <Input
                  value={settingForm.tempatRapor}
                  onChange={(e) => setSettingForm({ ...settingForm, tempatRapor: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Tanggal Pembagian Rapor</Label>
                <Input
                  value={settingForm.tanggalRapor}
                  onChange={(e) => setSettingForm({ ...settingForm, tanggalRapor: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Alamat Jalan</Label>
                <Input
                  value={settingForm.alamat}
                  onChange={(e) => setSettingForm({ ...settingForm, alamat: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Kecamatan</Label>
                <Input
                  value={settingForm.kecamatan}
                  onChange={(e) => setSettingForm({ ...settingForm, kecamatan: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Kota / Kabupaten</Label>
                <Input
                  value={settingForm.kota}
                  onChange={(e) => setSettingForm({ ...settingForm, kota: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Provinsi</Label>
                <Input
                  value={settingForm.provinsi}
                  onChange={(e) => setSettingForm({ ...settingForm, provinsi: e.target.value })}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={savingSetting}>
                {savingSetting ? 'Menyimpan...' : 'Simpan Identitas Sekolah'}
              </Button>
            </div>
          </form>
        </TabsContent>

      </Tabs>

      {/* MODAL: STUDENT */}
      <Dialog open={studentModalOpen} onOpenChange={setStudentModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Data Peserta Didik</DialogTitle>
          </DialogHeader>
          {editingStudent && (
            <form onSubmit={handleSaveStudent} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Nama Lengkap</Label>
                  <Input
                    value={editingStudent.nama}
                    onChange={(e) =>
                      setEditingStudent({ ...editingStudent, nama: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Kelas</Label>
                  <select
                    value={editingStudent.classId}
                    onChange={(e) =>
                      setEditingStudent({ ...editingStudent, classId: e.target.value })
                    }
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.namaKelas} (Fase {c.fase})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>NIS</Label>
                  <Input
                    value={editingStudent.nis}
                    onChange={(e) => setEditingStudent({ ...editingStudent, nis: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>NISN</Label>
                  <Input
                    value={editingStudent.nisn}
                    onChange={(e) =>
                      setEditingStudent({ ...editingStudent, nisn: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Jenis Kelamin</Label>
                  <select
                    value={editingStudent.jenisKelamin}
                    onChange={(e) =>
                      setEditingStudent({
                        ...editingStudent,
                        jenisKelamin: e.target.value === 'P' ? 'P' : 'L',
                      })
                    }
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Email Akun Siswa / Orang Tua (Opsional)</Label>
                  <Input
                    type="email"
                    value={editingStudent.userEmail || ''}
                    onChange={(e) =>
                      setEditingStudent({ ...editingStudent, userEmail: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Tempat Lahir</Label>
                  <Input
                    value={editingStudent.tempatLahir || ''}
                    onChange={(e) =>
                      setEditingStudent({ ...editingStudent, tempatLahir: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Tanggal Lahir</Label>
                  <Input
                    placeholder="14 Juli 2016"
                    value={editingStudent.tanggalLahir || ''}
                    onChange={(e) =>
                      setEditingStudent({ ...editingStudent, tanggalLahir: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Nama Ayah</Label>
                  <Input
                    value={editingStudent.namaAyah || ''}
                    onChange={(e) =>
                      setEditingStudent({ ...editingStudent, namaAyah: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Nama Ibu</Label>
                  <Input
                    value={editingStudent.namaIbu || ''}
                    onChange={(e) =>
                      setEditingStudent({ ...editingStudent, namaIbu: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Alamat Peserta Didik</Label>
                <Input
                  value={editingStudent.alamat || ''}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, alamat: e.target.value })
                  }
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStudentModalOpen(false)}
                >
                  Batal
                </Button>
                <Button type="submit">Simpan Siswa</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL: CLASS */}
      <Dialog open={classModalOpen} onOpenChange={setClassModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Data Kelas &amp; Wali Kelas</DialogTitle>
          </DialogHeader>
          {editingClass && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveSchoolClass(editingClass);
                setClassModalOpen(false);
                await onRefresh();
                toast.success('Data kelas disimpan.');
              }}
              className="space-y-4"
            >
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Nama Kelas (mis. IV-A)</Label>
                  <Input
                    value={editingClass.namaKelas}
                    onChange={(e) =>
                      setEditingClass({ ...editingClass, namaKelas: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Tingkat (1–6)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={6}
                    value={editingClass.tingkat}
                    onChange={(e) => {
                      const t = Number(e.target.value) || 1;
                      const fase: FaseKurikulum = t <= 2 ? 'A' : t <= 4 ? 'B' : 'C';
                      setEditingClass({ ...editingClass, tingkat: t, fase });
                    }}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Fase Kurikulum </Label>
                  <select
                    value={editingClass.fase}
                    onChange={(e) =>
                      setEditingClass({
                        ...editingClass,
                        fase: e.target.value as FaseKurikulum,
                      })
                    }
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="A">Fase A (Kelas 1–2)</option>
                    <option value="B">Fase B (Kelas 3–4)</option>
                    <option value="C">Fase C (Kelas 5–6)</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Nama Wali Kelas</Label>
                  <Input
                    value={editingClass.waliKelasNama}
                    onChange={(e) =>
                      setEditingClass({ ...editingClass, waliKelasNama: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>NIP Wali Kelas</Label>
                  <Input
                    value={editingClass.waliKelasNip || ''}
                    onChange={(e) =>
                      setEditingClass({ ...editingClass, waliKelasNip: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setClassModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit">Simpan Kelas</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL: TEACHER */}
      <Dialog open={teacherModalOpen} onOpenChange={setTeacherModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Data Guru</DialogTitle>
          </DialogHeader>
          {editingTeacher && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveTeacher(editingTeacher);
                setTeacherModalOpen(false);
                await onRefresh();
                toast.success('Data guru disimpan.');
              }}
              className="space-y-4"
            >
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Nama Guru</Label>
                  <Input
                    value={editingTeacher.nama}
                    onChange={(e) =>
                      setEditingTeacher({ ...editingTeacher, nama: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={editingTeacher.email}
                    onChange={(e) =>
                      setEditingTeacher({ ...editingTeacher, email: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>NIP</Label>
                  <Input
                    value={editingTeacher.nip || ''}
                    onChange={(e) =>
                      setEditingTeacher({ ...editingTeacher, nip: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Peran</Label>
                  <select
                    value={editingTeacher.peran}
                    onChange={(e) =>
                      setEditingTeacher({
                        ...editingTeacher,
                        peran: e.target.value as Teacher['peran'],
                      })
                    }
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="guru_mapel">Guru Mata Pelajaran</option>
                    <option value="guru_kelas">Wali Kelas</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Kode Mapel Diampu (pisahkan koma, mis: PABP,MTK)</Label>
                <Input
                  value={(editingTeacher.mapelCodes || []).join(',')}
                  onChange={(e) =>
                    setEditingTeacher({
                      ...editingTeacher,
                      mapelCodes: e.target.value
                        .split(',')
                        .map((v) => v.trim().toUpperCase())
                        .filter(Boolean),
                    })
                  }
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setTeacherModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit">Simpan Guru</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL: SUBJECT */}
      <Dialog open={subjectModalOpen} onOpenChange={setSubjectModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Mapping Mata Pelajaran &amp; TP1–TP10</DialogTitle>
          </DialogHeader>
          {editingSubject && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveSubject(editingSubject);
                setSubjectModalOpen(false);
                await onRefresh();
                toast.success('Mata pelajaran & TP disimpan.');
              }}
              className="space-y-4"
            >
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label>Kode Mapel</Label>
                  <Input
                    value={editingSubject.kode}
                    onChange={(e) =>
                      setEditingSubject({
                        ...editingSubject,
                        kode: e.target.value.toUpperCase(),
                      })
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Nama Mata Pelajaran</Label>
                  <Input
                    value={editingSubject.nama}
                    onChange={(e) =>
                      setEditingSubject({ ...editingSubject, nama: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Kelompok</Label>
                  <select
                    value={editingSubject.kelompok}
                    onChange={(e) =>
                      setEditingSubject({
                        ...editingSubject,
                        kelompok: e.target.value as SubjectGroup,
                      })
                    }
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="Wajib">Wajib</option>
                    <option value="Seni & Budaya">Seni &amp; Budaya</option>
                    <option value="Muatan Lokal">Muatan Lokal</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Urutan Rapor</Label>
                  <Input
                    type="number"
                    min={1}
                    max={50}
                    value={editingSubject.urutan}
                    onChange={(e) =>
                      setEditingSubject({
                        ...editingSubject,
                        urutan: Number(e.target.value) || 1,
                      })
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Kelas Aktif</Label>
                <div className="flex flex-wrap gap-2">
                  {classes.map((c) => {
                    const checked = editingSubject.activeClassIds.includes(c.id);
                    return (
                      <label
                        key={c.id}
                        className="inline-flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-1.5 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...editingSubject.activeClassIds, c.id]
                              : editingSubject.activeClassIds.filter((id) => id !== c.id);
                            setEditingSubject({ ...editingSubject, activeClassIds: next });
                          }}
                        />
                        <span>{c.namaKelas}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Deskripsi Tujuan Pembelajaran (TP1–TP10)</Label>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {Array.from({ length: 10 }, (_, idx) => (
                    <div key={idx} className="space-y-1">
                      <span className="text-[11px] font-mono text-slate-500">TP {idx + 1}</span>
                      <Textarea
                        rows={2}
                        className="min-h-[54px] text-xs"
                        placeholder={`Deskripsi TP ${idx + 1}...`}
                        value={editingSubject.tpDescriptions[idx] || ''}
                        onChange={(e) => {
                          const next = [...editingSubject.tpDescriptions];
                          next[idx] = e.target.value;
                          setEditingSubject({ ...editingSubject, tpDescriptions: next });
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setSubjectModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit">Simpan Mapel</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL: ROLE INVITE */}
      <Dialog open={inviteModalOpen} onOpenChange={setInviteModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tetapkan Peran RBAC Berdasarkan Email</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await saveRoleInvite({
                ...inviteForm,
                id: sanitizeId(`inv_${inviteForm.email}`),
                createdBy: user?.uid || 'admin',
              });
              setInviteModalOpen(false);
              await onRefresh();
              toast.success('Otorisasi email berhasil disimpan.');
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>Email Pengguna</Label>
              <Input
                type="email"
                placeholder="guru@sdanaksaleh.sch.id"
                value={inviteForm.email}
                onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Nama Tampilan</Label>
              <Input
                value={inviteForm.displayName}
                onChange={(e) => setInviteForm({ ...inviteForm, displayName: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Peran Sistem</Label>
              <select
                value={inviteForm.role}
                onChange={(e) =>
                  setInviteForm({ ...inviteForm, role: e.target.value as UserRole })
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="guru_mapel">Guru Mata Pelajaran</option>
                <option value="guru_kelas">Wali Kelas</option>
                <option value="siswa">Peserta Didik / Orang Tua</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setInviteModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit">
                <FileSpreadsheet className="h-4 w-4" />
                Simpan Otorisasi
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: IMPORT DATA SISWA EXCEL */}
      <Dialog
        open={importStudentModalOpen}
        onOpenChange={(open) => {
          setImportStudentModalOpen(open);
          if (!open) resetImportStudentState();
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Import Data Siswa (Excel)</DialogTitle>
            <DialogDescription>
              Unduh file template resmi, lengkapi data peserta didik, lalu unggah file Excel pada area di bawah ini.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {classes.length === 0 && (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                <div>
                  <p className="font-semibold">Data kelas masih kosong</p>
                  <p className="text-amber-800 mt-0.5">
                    Tambahkan minimal 1 rombongan belajar di tab &ldquo;Kelas &amp; Wali Kelas&rdquo; atau klik &ldquo;Inisialisasi Data Contoh&rdquo; sebelum mengimpor data siswa.
                  </p>
                </div>
              </div>
            )}

            {/* Bagian 1: Template Excel */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-emerald-700 shrink-0">
                    <FileSpreadsheet className="h-5 w-5" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-slate-900">
                      1. Template File Data Siswa
                    </p>
                    <p className="text-xs text-slate-600">
                      Berisi contoh pengisian dan sheet petunjuk kolom (<span className="font-mono">Nama_Lengkap</span>, <span className="font-mono">NIS</span>, <span className="font-mono">NISN</span>, <span className="font-mono">JK</span>, <span className="font-mono">Nama_Kelas</span>, <span className="font-mono">Email_Siswa</span>).
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0 whitespace-nowrap bg-white"
                  onClick={() => downloadStudentsTemplateExcel(classes)}
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh Template (.xlsx)
                </Button>
              </div>
            </div>

            {/* Bagian 2: Letak Upload File */}
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-900">
                2. Unggah File Excel Data Siswa
              </Label>

              <input
                ref={studentExcelRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleImportStudentsInput}
                className="hidden"
              />

              <div
                role="button"
                tabIndex={0}
                onClick={() => studentExcelRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    studentExcelRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingStudentFile(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setIsDraggingStudentFile(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingStudentFile(false);
                  const droppedFile = e.dataTransfer.files?.[0];
                  if (droppedFile) {
                    void handleStudentFileSelected(droppedFile);
                  }
                }}
                className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                  isDraggingStudentFile
                    ? 'border-emerald-600 bg-emerald-50/70'
                    : 'border-slate-300 bg-white hover:border-emerald-600 hover:bg-slate-50/70'
                }`}
              >
                <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600">
                  <FileUp className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-slate-800">
                  Klik untuk memilih file atau seret &amp; lepas ke area ini
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Format yang didukung: <span className="font-mono">.xlsx</span> atau <span className="font-mono">.xls</span>
                </p>
              </div>

              {importStudentFile && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {importStudentError ? (
                      <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">
                        {importStudentFile.name}
                      </p>
                      <p className="text-slate-500 font-mono tabular-nums">
                        {(importStudentFile.size / 1024).toFixed(1)} KB
                        {parsedImportStudents.length > 0 &&
                          ` · ${parsedImportStudents.length} baris siswa siap diimpor`}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={resetImportStudentState}
                    aria-label="Hapus file terpilih"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}

              {importStudentError && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{importStudentError}</span>
                </div>
              )}

              {parsedImportStudents.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <p className="text-xs font-medium text-slate-700">
                    Pratinjau Data Terbaca ({parsedImportStudents.length} siswa)
                  </p>
                  <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                        <tr>
                          <th className="px-3 py-2 font-semibold">NIS</th>
                          <th className="px-3 py-2 font-semibold">Nama Lengkap</th>
                          <th className="px-3 py-2 font-semibold">JK</th>
                          <th className="px-3 py-2 font-semibold">Kelas</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {parsedImportStudents.slice(0, 8).map((stu) => (
                          <tr key={stu.id}>
                            <td className="px-3 py-1.5 font-mono tabular-nums text-slate-600">
                              {stu.nis}
                            </td>
                            <td className="px-3 py-1.5 font-medium text-slate-900">
                              {stu.nama}
                            </td>
                            <td className="px-3 py-1.5 text-slate-700">{stu.jenisKelamin}</td>
                            <td className="px-3 py-1.5 text-slate-700">
                              {stu.namaKelas} · Fase {stu.fase}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {parsedImportStudents.length > 8 && (
                      <div className="border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-500">
                        +{parsedImportStudents.length - 8} siswa lainnya akan ikut diimpor.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setImportStudentModalOpen(false);
                  resetImportStudentState();
                }}
              >
                Batal
              </Button>
              <Button
                type="button"
                disabled={
                  importingStudents ||
                  parsedImportStudents.length === 0 ||
                  classes.length === 0
                }
                onClick={handleConfirmImportStudents}
              >
                <Upload className="h-4 w-4" />
                {importingStudents
                  ? 'Mengimpor...'
                  : parsedImportStudents.length > 0
                    ? `Impor ${parsedImportStudents.length} Siswa`
                    : 'Impor Data Siswa'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <DapodikSyncModal
        open={dapodikModalOpen}
        onOpenChange={setDapodikModalOpen}
        schoolSetting={schoolSetting}
        onRefresh={onRefresh}
      />
    </div>
  );
}
