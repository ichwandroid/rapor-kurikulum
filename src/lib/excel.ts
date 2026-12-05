import * as XLSX from 'xlsx';
import {
  Assessment,
  FaseKurikulum,
  HomeroomRecord,
  SchoolClass,
  SemesterCode,
  Student,
  Subject,
  SubjectGroup,
  Teacher,
} from '../types/rapor';
import {
  buildAssessmentId,
  clampNumber,
  clampString,
  computeNilaiAkhir,
  generateCapaianDeskripsi,
  sanitizeId,
} from './utils';

export function exportStudentsExcel(students: Student[]): void {
  const rows = students.map((s) => ({
    ID: s.id,
    NIS: s.nis,
    NISN: s.nisn,
    Nama_Lengkap: s.nama,
    JK: s.jenisKelamin,
    Kelas_ID: s.classId,
    Nama_Kelas: s.namaKelas,
    Fase: s.fase,
    Tempat_Lahir: s.tempatLahir || '',
    Tanggal_Lahir: s.tanggalLahir || '',
    Agama: s.agama || 'Islam',
    Pendidikan_Sebelumnya: s.pendidikanSebelumnya || '',
    Alamat_Siswa: s.alamat || '',
    Nama_Ayah: s.namaAyah || '',
    Nama_Ibu: s.namaIbu || '',
    Pekerjaan_Ayah: s.pekerjaanAyah || '',
    Pekerjaan_Ibu: s.pekerjaanIbu || '',
    Alamat_Ortu: s.alamatOrtu || '',
    Email_Siswa: s.userEmail || '',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data_Siswa');
  XLSX.writeFile(wb, 'Master_Siswa_SD_Anak_Saleh.xlsx');
}

export function downloadStudentsTemplateExcel(classes: SchoolClass[]): void {
  const firstClass = classes[0];
  const secondClass = classes[1] || classes[0];

  const sampleRows = [
    {
      ID: 'stu_contoh_01',
      NIS: '20260401',
      NISN: '0164829101',
      Nama_Lengkap: 'Ahmad Zaki Al-Fatih',
      JK: 'L',
      Kelas_ID: firstClass?.id || 'kelas_4a',
      Nama_Kelas: firstClass?.namaKelas || 'IV-A',
      Fase: firstClass?.fase || 'B',
      Tempat_Lahir: 'Malang',
      Tanggal_Lahir: '14 Juli 2016',
      Agama: 'Islam',
      Pendidikan_Sebelumnya: 'TK Anak Saleh Malang',
      Alamat_Siswa: 'Jl. Arjuno No. 18, Malang',
      Nama_Ayah: 'Hendra Wijaya',
      Nama_Ibu: 'Siti Aminah',
      Pekerjaan_Ayah: 'Wiraswasta',
      Pekerjaan_Ibu: 'Guru',
      Alamat_Ortu: 'Jl. Arjuno No. 18, Malang',
      Email_Siswa: 'ahmad.zaki@siswa.sdanaksaleh.sch.id',
    },
    {
      ID: 'stu_contoh_02',
      NIS: '20260402',
      NISN: '0164829102',
      Nama_Lengkap: 'Nadia Putri Azzahra',
      JK: 'P',
      Kelas_ID: secondClass?.id || 'kelas_4a',
      Nama_Kelas: secondClass?.namaKelas || 'IV-A',
      Fase: secondClass?.fase || 'B',
      Tempat_Lahir: 'Malang',
      Tanggal_Lahir: '03 September 2016',
      Agama: 'Islam',
      Pendidikan_Sebelumnya: 'TK Muslimat NU Malang',
      Alamat_Siswa: 'Jl. Kawi Selatan No. 9, Malang',
      Nama_Ayah: 'Bambang Sutrisno',
      Nama_Ibu: 'Dewi Kartika',
      Pekerjaan_Ayah: 'Pegawai Swasta',
      Pekerjaan_Ibu: 'Ibu Rumah Tangga',
      Alamat_Ortu: 'Jl. Kawi Selatan No. 9, Malang',
      Email_Siswa: 'nadia.putri@siswa.sdanaksaleh.sch.id',
    },
  ];

  const wsData = XLSX.utils.json_to_sheet(sampleRows);
  wsData['!cols'] = [
    { wch: 16 },
    { wch: 12 },
    { wch: 14 },
    { wch: 28 },
    { wch: 5 },
    { wch: 14 },
    { wch: 12 },
    { wch: 6 },
    { wch: 15 },
    { wch: 18 },
    { wch: 10 },
    { wch: 24 },
    { wch: 28 },
    { wch: 20 },
    { wch: 20 },
    { wch: 18 },
    { wch: 18 },
    { wch: 28 },
    { wch: 34 },
  ];

  const availableClassList =
    classes.length > 0
      ? classes.map((c) => `${c.namaKelas} (ID: ${c.id}, Fase ${c.fase})`).join('; ')
      : 'Belum ada kelas terdaftar (tambahkan kelas di aplikasi terlebih dahulu)';

  const guideRows = [
    { Kolom: 'Nama_Lengkap', Wajib: 'Ya', Keterangan: 'Nama lengkap peserta didik sesuai akta/ijazah.' },
    { Kolom: 'NIS / NISN', Wajib: 'Ya', Keterangan: 'Nomor Induk Siswa dan Nomor Induk Siswa Nasional.' },
    { Kolom: 'JK', Wajib: 'Ya', Keterangan: 'Jenis kelamin: isi L (Laki-laki) atau P (Perempuan).' },
    {
      Kolom: 'Nama_Kelas / Kelas_ID',
      Wajib: 'Ya',
      Keterangan: `Sesuaikan dengan rombongan belajar aktif: ${availableClassList}`,
    },
    { Kolom: 'Fase', Wajib: 'Opsional', Keterangan: 'A (Kelas 1-2), B (Kelas 3-4), atau C (Kelas 5-6).' },
    { Kolom: 'ID', Wajib: 'Opsional', Keterangan: 'Kosongkan atau isi ID unik alfanumerik (otomatis dari NIS jika kosong).' },
    { Kolom: 'Email_Siswa', Wajib: 'Opsional', Keterangan: 'Email akun Google/login siswa atau orang tua untuk akses Rapor.' },
  ];
  const wsGuide = XLSX.utils.json_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 24 }, { wch: 10 }, { wch: 70 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsData, 'Data_Siswa');
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Petunjuk_Pengisian');
  XLSX.writeFile(wb, 'Template_Import_Siswa_SD_Anak_Saleh.xlsx');
}

export async function parseStudentsExcel(
  file: File,
  classes: SchoolClass[]
): Promise<Student[]> {
  if (classes.length === 0) {
    throw new Error('Data kelas belum tersedia. Tambahkan kelas atau jalankan inisialisasi master terlebih dahulu.');
  }

  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) {
    throw new Error('Sheet pertama pada file spreadsheet tidak ditemukan.');
  }
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

  const validRows = raw.filter((r) => {
    const nameVal = String(r.Nama_Lengkap || r.nama || r.Nama || '').trim();
    return Boolean(nameVal);
  });

  if (validRows.length === 0) {
    throw new Error('Tidak ada baris siswa valid. Pastikan kolom Nama_Lengkap terisi.');
  }

  return validRows.map((r, idx) => {
    const nama = clampString(String(r.Nama_Lengkap || r.Nama || r.nama || '').trim(), 120);
    const nis = clampString(String(r.NIS || r.nis || `NIS${Date.now()}${idx}`).trim(), 30);
    const nisn = clampString(String(r.NISN || r.nisn || `000000${idx}`).trim(), 30);
    const classRef = String(r.Kelas_ID || r.classId || '').trim();
    const classNameRef = String(r.Nama_Kelas || r.namaKelas || '').trim();
    const matchedClass =
      classes.find((c) => c.id === classRef) ||
      classes.find((c) => c.namaKelas.trim().toLowerCase() === classNameRef.toLowerCase()) ||
      classes[0];

    const jkRaw = String(r.JK || r.jenisKelamin || 'L').trim().toUpperCase();
    const jenisKelamin: 'L' | 'P' = jkRaw.startsWith('P') ? 'P' : 'L';
    const faseRaw = String(r.Fase || matchedClass.fase || 'B').trim().toUpperCase();
    const fase: FaseKurikulum = faseRaw === 'A' || faseRaw === 'C' ? faseRaw : 'B';

    return {
      id: sanitizeId(String(r.ID || `stu_${nis}`).trim()),
      nis,
      nisn,
      nama,
      jenisKelamin,
      tempatLahir: clampString(String(r.Tempat_Lahir || '').trim(), 80),
      tanggalLahir: clampString(String(r.Tanggal_Lahir || '').trim(), 40),
      agama: clampString(String(r.Agama || 'Islam').trim(), 40),
      pendidikanSebelumnya: clampString(String(r.Pendidikan_Sebelumnya || '').trim(), 100),
      alamat: clampString(String(r.Alamat_Siswa || '').trim(), 240),
      namaAyah: clampString(String(r.Nama_Ayah || '').trim(), 120),
      namaIbu: clampString(String(r.Nama_Ibu || '').trim(), 120),
      pekerjaanAyah: clampString(String(r.Pekerjaan_Ayah || '').trim(), 80),
      pekerjaanIbu: clampString(String(r.Pekerjaan_Ibu || '').trim(), 80),
      alamatOrtu: clampString(String(r.Alamat_Ortu || '').trim(), 240),
      namaWali: '',
      pekerjaanWali: '',
      classId: matchedClass.id,
      namaKelas: matchedClass.namaKelas,
      fase,
      userEmail: clampString(String(r.Email_Siswa || '').trim().toLowerCase(), 120),
    };
  });
}

export function exportClassesExcel(classes: SchoolClass[]): void {
  const rows = classes.map((c) => ({
    ID: c.id,
    Nama_Kelas: c.namaKelas,
    Tingkat: c.tingkat,
    Fase: c.fase,
    Wali_Kelas: c.waliKelasNama,
    NIP_Wali_Kelas: c.waliKelasNip || '',
    Tahun_Ajaran: c.tahunAjaran,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data_Kelas');
  XLSX.writeFile(wb, 'Master_Kelas_SD_Anak_Saleh.xlsx');
}

export async function parseClassesExcel(file: File, defaultYear: string): Promise<SchoolClass[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

  return raw
    .filter((r) => r.Nama_Kelas || r.namaKelas)
    .map((r) => {
      const namaKelas = clampString(String(r.Nama_Kelas || r.namaKelas), 40);
      const tingkat = clampNumber(r.Tingkat || r.tingkat, 1, 6, 4);
      const faseRaw = String(r.Fase || (tingkat <= 2 ? 'A' : tingkat <= 4 ? 'B' : 'C')).toUpperCase();
      const fase: FaseKurikulum = faseRaw === 'A' || faseRaw === 'C' ? faseRaw : 'B';
      return {
        id: sanitizeId(String(r.ID || `kelas_${namaKelas}`)),
        namaKelas,
        tingkat,
        fase,
        waliKelasNama: clampString(String(r.Wali_Kelas || r.waliKelasNama || '-'), 120),
        waliKelasNip: clampString(String(r.NIP_Wali_Kelas || ''), 40),
        tahunAjaran: clampString(String(r.Tahun_Ajaran || defaultYear), 20),
      };
    });
}

export function exportTeachersExcel(teachers: Teacher[]): void {
  const rows = teachers.map((t) => ({
    ID: t.id,
    Nama_Guru: t.nama,
    NIP: t.nip || '',
    Email: t.email,
    Peran: t.peran,
    Kelas_IDs: (t.kelasIds || []).join(','),
    Mapel_Codes: (t.mapelCodes || []).join(','),
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data_Guru');
  XLSX.writeFile(wb, 'Master_Guru_SD_Anak_Saleh.xlsx');
}

export async function parseTeachersExcel(file: File): Promise<Teacher[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

  return raw
    .filter((r) => r.Nama_Guru || r.nama)
    .map((r) => {
      const nama = clampString(String(r.Nama_Guru || r.nama), 120);
      const email = clampString(String(r.Email || r.email || '').trim().toLowerCase(), 120);
      const roleRaw = String(r.Peran || r.peran || 'guru_mapel');
      const peran: Teacher['peran'] =
        roleRaw === 'admin' || roleRaw === 'guru_kelas' ? roleRaw : 'guru_mapel';
      const kelasIds = String(r.Kelas_IDs || '')
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
        .slice(0, 12);
      const mapelCodes = String(r.Mapel_Codes || '')
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
        .slice(0, 20);
      return {
        id: sanitizeId(String(r.ID || `guru_${nama}`)),
        nama,
        nip: clampString(String(r.NIP || ''), 40),
        email,
        peran,
        kelasIds,
        mapelCodes,
      };
    });
}

export function exportSubjectsExcel(subjects: Subject[]): void {
  const rows = subjects.map((s) => ({
    ID: s.id,
    Kode: s.kode,
    Nama_Mapel: s.nama,
    Kelompok: s.kelompok,
    Urutan: s.urutan,
    Kelas_Aktif: s.activeClassIds.join(','),
    TP1: s.tpDescriptions[0] || '',
    TP2: s.tpDescriptions[1] || '',
    TP3: s.tpDescriptions[2] || '',
    TP4: s.tpDescriptions[3] || '',
    TP5: s.tpDescriptions[4] || '',
    TP6: s.tpDescriptions[5] || '',
    TP7: s.tpDescriptions[6] || '',
    TP8: s.tpDescriptions[7] || '',
    TP9: s.tpDescriptions[8] || '',
    TP10: s.tpDescriptions[9] || '',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Mapping_Mapel');
  XLSX.writeFile(wb, 'Master_Mapel_SD_Anak_Saleh.xlsx');
}

export async function parseSubjectsExcel(file: File): Promise<Subject[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

  return raw
    .filter((r) => r.Kode || r.kode)
    .map((r, idx) => {
      const kode = clampString(String(r.Kode || r.kode), 30).toUpperCase();
      const nama = clampString(String(r.Nama_Mapel || r.nama || kode), 120);
      const kelompokRaw = String(r.Kelompok || 'Wajib');
      const kelompok: SubjectGroup =
        kelompokRaw === 'Seni & Budaya' || kelompokRaw === 'Muatan Lokal' ? kelompokRaw : 'Wajib';
      const tpDescriptions = Array.from({ length: 10 }, (_, i) =>
        clampString(String(r[`TP${i + 1}`] || ''), 240)
      );
      const activeClassIds = String(r.Kelas_Aktif || '')
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
        .slice(0, 20);
      return {
        id: sanitizeId(String(r.ID || `mapel_${kode}`)),
        kode,
        nama,
        kelompok,
        urutan: clampNumber(r.Urutan, 1, 50, idx + 1),
        tpDescriptions,
        activeClassIds,
      };
    });
}

export function exportSubjectScoresExcel(
  students: Student[],
  assessments: Assessment[],
  subject: Subject,
  className: string
): void {
  const rows = students.map((stu) => {
    const a = assessments.find((item) => item.studentId === stu.id && item.subjectCode === subject.kode);
    const tp = a?.tpScores || Array(10).fill(-1);
    return {
      Student_ID: stu.id,
      NIS: stu.nis,
      Nama_Siswa: stu.nama,
      TP1: tp[0] >= 0 ? tp[0] : '',
      TP2: tp[1] >= 0 ? tp[1] : '',
      TP3: tp[2] >= 0 ? tp[2] : '',
      TP4: tp[3] >= 0 ? tp[3] : '',
      TP5: tp[4] >= 0 ? tp[4] : '',
      TP6: tp[5] >= 0 ? tp[5] : '',
      TP7: tp[6] >= 0 ? tp[6] : '',
      TP8: tp[7] >= 0 ? tp[7] : '',
      TP9: tp[8] >= 0 ? tp[8] : '',
      TP10: tp[9] >= 0 ? tp[9] : '',
      SAS: a && a.sasScore >= 0 ? a.sasScore : '',
      Nilai_Akhir: a?.nilaiAkhir ?? 0,
    };
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, subject.kode.slice(0, 25));
  XLSX.writeFile(wb, `Nilai_${subject.kode}_${className}.xlsx`);
}

export async function parseSubjectScoresExcel(
  file: File,
  students: Student[],
  subject: Subject,
  classId: string,
  tahunAjaran: string,
  semester: SemesterCode,
  teacherUid: string
): Promise<Assessment[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

  const results: Assessment[] = [];
  for (const row of raw) {
    const student =
      students.find((s) => s.id === String(row.Student_ID || '')) ||
      students.find((s) => s.nis === String(row.NIS || ''));
    if (!student) continue;

    const tpScores = Array.from({ length: 10 }, (_, idx) => {
      const val = row[`TP${idx + 1}`];
      if (val === '' || val === undefined || val === null) return -1;
      return clampNumber(val, 0, 100, -1);
    });
    const sasRaw = row.SAS;
    const sasScore =
      sasRaw === '' || sasRaw === undefined || sasRaw === null ? -1 : clampNumber(sasRaw, 0, 100, -1);
    const nilaiAkhir = computeNilaiAkhir(tpScores, sasScore);
    const desc = generateCapaianDeskripsi(student.nama, tpScores, subject.tpDescriptions);

    results.push({
      id: buildAssessmentId(tahunAjaran, semester, classId, subject.kode, student.id),
      studentId: student.id,
      studentEmail: student.userEmail || '',
      studentUid: student.studentUid || '',
      classId,
      subjectCode: subject.kode,
      tahunAjaran,
      semester,
      tpScores,
      sasScore,
      nilaiAkhir,
      deskripsiTertinggi: desc.tertinggi,
      deskripsiPerluBimbingan: desc.perluBimbingan,
      teacherUid,
    });
  }
  return results;
}

export function exportLegerExcel(
  schoolClass: SchoolClass,
  students: Student[],
  subjects: Subject[],
  assessments: Assessment[],
  homeroomRecords: HomeroomRecord[]
): void {
  const classSubjects = subjects
    .filter((s) => s.activeClassIds.includes(schoolClass.id))
    .sort((a, b) => a.urutan - b.urutan);

  const rows = students.map((stu) => {
    const row: Record<string, unknown> = {
      NIS: stu.nis,
      NISN: stu.nisn,
      Nama_Siswa: stu.nama,
      JK: stu.jenisKelamin,
    };

    let total = 0;
    let count = 0;
    for (const sub of classSubjects) {
      const a = assessments.find(
        (item) => item.studentId === stu.id && item.subjectCode === sub.kode
      );
      const score = a?.nilaiAkhir ?? 0;
      row[sub.kode] = score;
      if (a && a.nilaiAkhir > 0) {
        total += score;
        count += 1;
      }
    }

    const hr = homeroomRecords.find((r) => r.studentId === stu.id);
    row.Total = total;
    row.Rata_Rata = count > 0 ? Number((total / count).toFixed(1)) : 0;
    row.Sakit = hr?.sakit ?? 0;
    row.Izin = hr?.izin ?? 0;
    row.Alpha = hr?.alpha ?? 0;
    return row;
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `Leger_${schoolClass.namaKelas}`);
  XLSX.writeFile(wb, `Leger_Kelas_${schoolClass.namaKelas}_${schoolClass.tahunAjaran.replace('/', '-')}.xlsx`);
}
