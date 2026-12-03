import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Save, Sparkles, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { exportSubjectScoresExcel, parseSubjectScoresExcel } from '../../lib/excel';
import {
  buildAssessmentId,
  clampNumber,
  computeNilaiAkhir,
  generateCapaianDeskripsi,
} from '../../lib/utils';
import { saveAssessmentsBatch } from '../../services/raporService';
import {
  Assessment,
  SchoolClass,
  SchoolSetting,
  Student,
  Subject,
} from '../../types/rapor';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';

interface GuruMapelDashboardProps {
  schoolSetting: SchoolSetting;
  classes: SchoolClass[];
  subjects: Subject[];
  students: Student[];
  assessments: Assessment[];
  onRefresh: () => Promise<void>;
}

interface DraftGradeRow {
  student: Student;
  tpScores: number[];
  sasScore: number;
  nilaiAkhir: number;
  deskripsiTertinggi: string;
  deskripsiPerluBimbingan: string;
}

export function GuruMapelDashboard({
  schoolSetting,
  classes,
  subjects,
  students,
  assessments,
  onRefresh,
}: GuruMapelDashboardProps) {
  const { user } = useAuth();
  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0]?.id || '');
  const [selectedSubjectCode, setSelectedSubjectCode] = useState<string>(
    subjects[0]?.kode || ''
  );
  const [drafts, setDrafts] = useState<Record<string, DraftGradeRow>>({});
  const [saving, setSaving] = useState(false);
  const excelInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!selectedClassId && classes[0]) setSelectedClassId(classes[0].id);
  }, [classes, selectedClassId]);

  const classSubjects = useMemo(() => {
    const filtered = subjects.filter(
      (s) => !selectedClassId || s.activeClassIds.includes(selectedClassId)
    );
    return filtered.length > 0 ? filtered : subjects;
  }, [subjects, selectedClassId]);

  useEffect(() => {
    if (
      classSubjects.length > 0 &&
      !classSubjects.some((s) => s.kode === selectedSubjectCode)
    ) {
      setSelectedSubjectCode(classSubjects[0].kode);
    }
  }, [classSubjects, selectedSubjectCode]);

  const activeSubject = subjects.find((s) => s.kode === selectedSubjectCode) || classSubjects[0];
  const activeClass = classes.find((c) => c.id === selectedClassId);
  const classStudents = useMemo(
    () => students.filter((s) => s.classId === selectedClassId),
    [students, selectedClassId]
  );

  useEffect(() => {
    if (!activeSubject) return;
    const next: Record<string, DraftGradeRow> = {};
    for (const stu of classStudents) {
      const existing = assessments.find(
        (a) =>
          a.studentId === stu.id &&
          a.classId === selectedClassId &&
          a.subjectCode === activeSubject.kode
      );
      const tpScores = Array.from({ length: 10 }, (_, idx) =>
        existing?.tpScores?.[idx] !== undefined ? existing.tpScores[idx] : -1
      );
      const sasScore = existing?.sasScore !== undefined ? existing.sasScore : -1;
      const nilaiAkhir = computeNilaiAkhir(tpScores, sasScore);
      const generated = generateCapaianDeskripsi(
        stu.nama,
        tpScores,
        activeSubject.tpDescriptions
      );
      next[stu.id] = {
        student: stu,
        tpScores,
        sasScore,
        nilaiAkhir,
        deskripsiTertinggi: existing?.deskripsiTertinggi || generated.tertinggi,
        deskripsiPerluBimbingan:
          existing?.deskripsiPerluBimbingan || generated.perluBimbingan,
      };
    }
    setDrafts(next);
  }, [classStudents, assessments, selectedClassId, activeSubject]);

  const updateTp = (studentId: string, tpIndex: number, rawVal: string) => {
    if (!activeSubject) return;
    setDrafts((prev) => {
      const current = prev[studentId];
      if (!current) return prev;
      const nextTp = [...current.tpScores];
      nextTp[tpIndex] = rawVal === '' ? -1 : clampNumber(rawVal, 0, 100, -1);
      const nilaiAkhir = computeNilaiAkhir(nextTp, current.sasScore);
      const autoDesc = generateCapaianDeskripsi(
        current.student.nama,
        nextTp,
        activeSubject.tpDescriptions
      );
      return {
        ...prev,
        [studentId]: {
          ...current,
          tpScores: nextTp,
          nilaiAkhir,
          deskripsiTertinggi: autoDesc.tertinggi,
          deskripsiPerluBimbingan: autoDesc.perluBimbingan,
        },
      };
    });
  };

  const updateSas = (studentId: string, rawVal: string) => {
    setDrafts((prev) => {
      const current = prev[studentId];
      if (!current) return prev;
      const sasScore = rawVal === '' ? -1 : clampNumber(rawVal, 0, 100, -1);
      const nilaiAkhir = computeNilaiAkhir(current.tpScores, sasScore);
      return {
        ...prev,
        [studentId]: {
          ...current,
          sasScore,
          nilaiAkhir,
        },
      };
    });
  };

  const regenerateAllDescriptions = () => {
    if (!activeSubject) return;
    setDrafts((prev) => {
      const next = { ...prev };
      for (const id of Object.keys(next)) {
        const row = next[id];
        const desc = generateCapaianDeskripsi(
          row.student.nama,
          row.tpScores,
          activeSubject.tpDescriptions
        );
        next[id] = {
          ...row,
          deskripsiTertinggi: desc.tertinggi,
          deskripsiPerluBimbingan: desc.perluBimbingan,
        };
      }
      return next;
    });
    toast.success('Deskripsi capaian kompetensi diperbarui otomatis dari skor TP.');
  };

  const handleSaveAll = async () => {
    if (!user || !activeSubject || !selectedClassId) return;
    setSaving(true);
    try {
      const payload: Assessment[] = Object.values(drafts).map((row) => ({
        id: buildAssessmentId(
          schoolSetting.tahunAjaran,
          schoolSetting.semester,
          selectedClassId,
          activeSubject.kode,
          row.student.id
        ),
        studentId: row.student.id,
        studentEmail: row.student.userEmail || '',
        studentUid: row.student.studentUid || '',
        classId: selectedClassId,
        subjectCode: activeSubject.kode,
        tahunAjaran: schoolSetting.tahunAjaran,
        semester: schoolSetting.semester,
        tpScores: row.tpScores,
        sasScore: row.sasScore,
        nilaiAkhir: row.nilaiAkhir,
        deskripsiTertinggi: row.deskripsiTertinggi,
        deskripsiPerluBimbingan: row.deskripsiPerluBimbingan,
        teacherUid: user.uid,
      }));
      await saveAssessmentsBatch(payload);
      await onRefresh();
      toast.success(
        `Nilai ${activeSubject.nama} kelas ${activeClass?.namaKelas || ''} berhasil disimpan.`
      );
    } catch {
      toast.error('Gagal menyimpan nilai ke Firestore.');
    } finally {
      setSaving(false);
    }
  };

  const handleImportScores = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user || !activeSubject) return;
    try {
      const imported = await parseSubjectScoresExcel(
        file,
        classStudents,
        activeSubject,
        selectedClassId,
        schoolSetting.tahunAjaran,
        schoolSetting.semester,
        user.uid
      );
      await saveAssessmentsBatch(imported);
      await onRefresh();
      toast.success(`${imported.length} nilai siswa diimpor dari Excel.`);
    } catch {
      toast.error('Format file Excel nilai tidak valid.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Input Nilai Asesmen Sumatif (TP1–TP10 &amp; SAS)
          </h1>
          <p className="text-sm text-slate-500">
            Nilai Akhir dihitung otomatis (70% rata-rata TP terisi + 30% SAS) beserta deskripsi capaian kompetensi rapor.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <input
            ref={excelInputRef}
            type="file"
            accept=".xlsx,.xls"
            onChange={handleImportScores}
            className="hidden"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => excelInputRef.current?.click()}
            disabled={!activeSubject || classStudents.length === 0}
          >
            <Upload className="h-3.5 w-3.5" />
            Import Nilai Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              activeSubject &&
              exportSubjectScoresExcel(
                classStudents,
                assessments.filter((a) => a.classId === selectedClassId),
                activeSubject,
                activeClass?.namaKelas || selectedClassId
              )
            }
            disabled={!activeSubject || classStudents.length === 0}
          >
            <Download className="h-3.5 w-3.5" />
            Export Template Excel
          </Button>
          <Button
            size="sm"
            onClick={handleSaveAll}
            disabled={saving || classStudents.length === 0}
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Menyimpan...' : 'Simpan Semua Nilai'}
          </Button>
        </div>
      </div>

      {/* Filter Selectors */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 grid sm:grid-cols-3 gap-4 items-end">
        <div className="space-y-1.5">
          <Label htmlFor="mapel-kelas">Pilih Rombongan Belajar</Label>
          <select
            id="mapel-kelas"
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                Kelas {c.namaKelas} (Fase {c.fase})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mapel-subject">Pilih Mata Pelajaran</Label>
          <select
            id="mapel-subject"
            value={activeSubject?.kode || ''}
            onChange={(e) => setSelectedSubjectCode(e.target.value)}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900"
          >
            {classSubjects.map((s) => (
              <option key={s.id} value={s.kode}>
                {s.kode} — {s.nama}
              </option>
            ))}
          </select>
        </div>

        <div className="flex justify-start sm:justify-end">
          <Button variant="secondary" size="sm" onClick={regenerateAllDescriptions}>
            <Sparkles className="h-3.5 w-3.5" />
            Generate Ulang Deskripsi Capaian
          </Button>
        </div>
      </div>

      {/* Active TP Reference Strip */}
      {activeSubject && activeSubject.tpDescriptions.some(Boolean) && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <p className="text-xs font-semibold text-slate-700">
            Referensi Tujuan Pembelajaran ({activeSubject.nama})
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2 text-xs">
            {activeSubject.tpDescriptions.map(
              (tp, i) =>
                tp && (
                  <div
                    key={i}
                    className="border border-slate-200 rounded-lg p-2.5 bg-slate-50/70"
                  >
                    <span className="font-mono font-semibold text-emerald-900">
                      TP{i + 1}:{' '}
                    </span>
                    <span className="text-slate-600 line-clamp-2">{tp}</span>
                  </div>
                )
            )}
          </div>
        </div>
      )}

      {/* Gradebook Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
              <tr>
                <th className="px-3 py-3 min-w-[190px] sticky left-0 bg-slate-50 z-10 border-r border-slate-200">
                  Peserta Didik
                </th>
                {Array.from({ length: 10 }, (_, idx) => (
                  <th key={idx} className="px-1.5 py-3 text-center w-16 font-mono">
                    TP{idx + 1}
                  </th>
                ))}
                <th className="px-2 py-3 text-center w-20 font-mono bg-emerald-50/70 text-emerald-950">
                  SAS
                </th>
                <th className="px-3 py-3 text-center w-20 font-mono bg-emerald-100/70 text-emerald-950">
                  NA
                </th>
                <th className="px-3 py-3 min-w-[260px]">Capaian Kompetensi Rapor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {classStudents.length === 0 ? (
                <tr>
                  <td colSpan={14} className="px-4 py-10 text-center text-sm text-slate-500">
                    Tidak ada peserta didik pada kelas ini.
                  </td>
                </tr>
              ) : (
                classStudents.map((stu) => {
                  const row = drafts[stu.id];
                  if (!row) return null;
                  return (
                    <tr key={stu.id} className="align-top hover:bg-slate-50/60">
                      <td className="px-3 py-3 sticky left-0 bg-white z-10 border-r border-slate-200">
                        <div className="font-medium text-slate-900 text-sm">{stu.nama}</div>
                        <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                          NIS {stu.nis}
                        </div>
                      </td>

                      {row.tpScores.map((score, idx) => (
                        <td key={idx} className="px-1 py-2.5 text-center">
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            aria-label={`TP ${idx + 1} ${stu.nama}`}
                            value={score >= 0 ? score : ''}
                            onChange={(e) => updateTp(stu.id, idx, e.target.value)}
                            className="h-8 w-14 text-center px-1 font-mono text-xs tabular-nums"
                          />
                        </td>
                      ))}

                      <td className="px-1.5 py-2.5 text-center bg-emerald-50/30">
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          aria-label={`SAS ${stu.nama}`}
                          value={row.sasScore >= 0 ? row.sasScore : ''}
                          onChange={(e) => updateSas(stu.id, e.target.value)}
                          className="h-8 w-16 text-center px-1 font-mono text-xs font-semibold tabular-nums border-emerald-200"
                        />
                      </td>

                      <td className="px-3 py-3.5 text-center font-mono text-sm font-bold tabular-nums text-emerald-900 bg-emerald-50/60">
                        {row.nilaiAkhir}
                      </td>

                      <td className="px-3 py-2.5 space-y-1.5">
                        <Textarea
                          rows={2}
                          placeholder="Capaian tertinggi..."
                          value={row.deskripsiTertinggi}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [stu.id]: {
                                ...prev[stu.id],
                                deskripsiTertinggi: e.target.value,
                              },
                            }))
                          }
                          className="min-h-[48px] text-xs"
                        />
                        <Textarea
                          rows={2}
                          placeholder="Perlu pendampingan..."
                          value={row.deskripsiPerluBimbingan}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [stu.id]: {
                                ...prev[stu.id],
                                deskripsiPerluBimbingan: e.target.value,
                              },
                            }))
                          }
                          className="min-h-[48px] text-xs"
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
