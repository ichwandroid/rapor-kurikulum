import React, { useMemo, useState } from 'react';
import { FileText } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  Assessment,
  HomeroomRecord,
  SchoolSetting,
  Student,
  Subject,
} from '../../types/rapor';
import { Button } from '../ui/button';
import { Select } from '../ui/select';

interface SiswaDashboardProps {
  schoolSetting: SchoolSetting;
  students: Student[];
  subjects: Subject[];
  assessments: Assessment[];
  homeroomRecords: HomeroomRecord[];
  onPreviewRapor: (student: Student) => void;
}

export function SiswaDashboard({
  schoolSetting,
  students,
  subjects,
  assessments,
  homeroomRecords,
  onPreviewRapor,
}: SiswaDashboardProps) {
  const { user, profile } = useAuth();
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');

  const myStudent = useMemo(() => {
    if (profile?.role === 'admin') {
      return students.find((s) => s.id === selectedStudentId) || students[0] || null;
    }
    return (
      students.find(
        (s) =>
          (user?.email && s.userEmail?.toLowerCase() === user.email.toLowerCase()) ||
          s.studentUid === user?.uid ||
          s.id === profile?.studentId
      ) || null
    );
  }, [students, profile, user, selectedStudentId]);

  if (!myStudent) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-3 max-w-2xl">
        <h1 className="text-xl font-semibold text-slate-900">
          Profil Peserta Didik Belum Tertaut
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Akun email Anda (<span className="font-medium">{user?.email}</span>) belum ditautkan ke data induk peserta didik di {schoolSetting.namaSekolah || 'sekolah Anda'}. Silakan hubungi Administrator atau Wali Kelas untuk menautkan email Anda pada data siswa.
        </p>
      </div>
    );
  }

  const classSubjects = subjects
    .filter((s) => s.activeClassIds.includes(myStudent.classId))
    .sort((a, b) => a.urutan - b.urutan);

  const studentAssessments = assessments.filter((a) => a.studentId === myStudent.id);
  const homeroom = homeroomRecords.find((r) => r.studentId === myStudent.id);

  const gradedValues = studentAssessments
    .map((a) => a.nilaiAkhir)
    .filter((v) => v > 0);
  const avgScore =
    gradedValues.length > 0
      ? (gradedValues.reduce((a, b) => a + b, 0) / gradedValues.length).toFixed(1)
      : '0';

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Laporan Hasil Belajar — {myStudent.nama}
          </h1>
          <p className="text-sm text-slate-500">
            Kelas {myStudent.namaKelas} · Fase {myStudent.fase} · NIS {myStudent.nis} · Tahun Ajaran {schoolSetting.tahunAjaran} Semester {schoolSetting.semester}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {profile?.role === 'admin' && students.length > 0 && (
            <Select
              aria-label="Pratinjau Siswa"
              wrapperClassName="w-full sm:w-auto sm:min-w-[230px]"
              value={myStudent.id}
              onChange={(e) => setSelectedStudentId(e.target.value)}
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama} ({s.namaKelas})
                </option>
              ))}
            </Select>
          )}
          <Button onClick={() => onPreviewRapor(myStudent)}>
            <FileText className="h-4 w-4" />
            Pratinjau &amp; Cetak Rapor PDF
          </Button>
        </div>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500 font-medium">Rata-Rata Nilai Rapor</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#1967d2]">
            {avgScore}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500 font-medium">Sakit</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {homeroom?.sakit ?? 0} hari
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500 font-medium">Izin</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {homeroom?.izin ?? 0} hari
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500 font-medium">Tanpa Keterangan</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {homeroom?.alpha ?? 0} hari
          </p>
        </div>
      </div>

      {/* Tabel Nilai & Capaian */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Nilai Mata Pelajaran &amp; Capaian Kompetensi
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3 w-12 text-center">No</th>
                <th className="px-4 py-3 w-64">Mata Pelajaran</th>
                <th className="px-4 py-3 w-24 text-center">Nilai Akhir</th>
                <th className="px-4 py-3">Capaian Kompetensi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {classSubjects.map((sub, idx) => {
                const a = studentAssessments.find((item) => item.subjectCode === sub.kode);
                return (
                  <tr key={sub.id} className="align-top">
                    <td className="px-4 py-3 text-center font-mono tabular-nums text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{sub.nama}</td>
                    <td className="px-4 py-3 text-center font-mono font-semibold tabular-nums text-[#1967d2]">
                      {a ? a.nilaiAkhir : '-'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 space-y-1.5 leading-relaxed">
                      <p>{a?.deskripsiTertinggi || 'Belum dinilai.'}</p>
                      {a?.deskripsiPerluBimbingan && (
                        <p className="text-slate-500">{a.deskripsiPerluBimbingan}</p>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Catatan Wali Kelas & Ekskul */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Ekstrakurikuler</h2>
          {homeroom && homeroom.ekstrakurikuler.length > 0 ? (
            <div className="divide-y divide-slate-200">
              {homeroom.ekstrakurikuler.map((ek, idx) => (
                <div key={idx} className="py-2.5 space-y-0.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-900">{ek.nama}</span>
                    <span className="text-xs font-medium text-[#1967d2]">{ek.predikat}</span>
                  </div>
                  <p className="text-xs text-slate-500">{ek.keterangan}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">Belum ada catatan ekstrakurikuler.</p>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Catatan Wali Kelas</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            {homeroom?.catatanWaliKelas ||
              'Belum ada catatan wali kelas untuk semester ini.'}
          </p>
        </div>
      </div>
    </div>
  );
}
