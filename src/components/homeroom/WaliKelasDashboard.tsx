import React, { useEffect, useMemo, useState } from 'react';
import { Download, FileText, Plus, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { exportLegerExcel } from '../../lib/excel';
import { buildHomeroomId, clampNumber } from '../../lib/utils';
import { saveHomeroomRecord } from '../../services/raporService';
import {
  Assessment,
  ExtracurricularEntry,
  HomeroomRecord,
  SchoolClass,
  SchoolSetting,
  Student,
  Subject,
} from '../../types/rapor';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Textarea } from '../ui/textarea';

interface WaliKelasDashboardProps {
  schoolSetting: SchoolSetting;
  classes: SchoolClass[];
  subjects: Subject[];
  students: Student[];
  assessments: Assessment[];
  homeroomRecords: HomeroomRecord[];
  onRefresh: () => Promise<void>;
  onPreviewRapor: (student: Student) => void;
}

export function WaliKelasDashboard({
  schoolSetting,
  classes,
  subjects,
  students,
  assessments,
  homeroomRecords,
  onRefresh,
  onPreviewRapor,
}: WaliKelasDashboardProps) {
  const { user } = useAuth();
  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0]?.id || '');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [drafts, setDrafts] = useState<Record<string, HomeroomRecord>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedClassId && classes[0]) setSelectedClassId(classes[0].id);
  }, [classes, selectedClassId]);

  const activeClass = classes.find((c) => c.id === selectedClassId);
  const classStudents = useMemo(
    () => students.filter((s) => s.classId === selectedClassId),
    [students, selectedClassId]
  );

  const classSubjects = useMemo(
    () =>
      subjects
        .filter((s) => s.activeClassIds.includes(selectedClassId))
        .sort((a, b) => a.urutan - b.urutan),
    [subjects, selectedClassId]
  );

  useEffect(() => {
    if (classStudents.length > 0 && !classStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(classStudents[0].id);
    }
  }, [classStudents, selectedStudentId]);

  useEffect(() => {
    const next: Record<string, HomeroomRecord> = {};
    for (const stu of classStudents) {
      const existing = homeroomRecords.find(
        (r) => r.studentId === stu.id && r.classId === selectedClassId
      );
      next[stu.id] = existing || {
        id: buildHomeroomId(
          schoolSetting.tahunAjaran,
          schoolSetting.semester,
          selectedClassId,
          stu.id
        ),
        studentId: stu.id,
        studentEmail: stu.userEmail || '',
        studentUid: stu.studentUid || '',
        classId: selectedClassId,
        tahunAjaran: schoolSetting.tahunAjaran,
        semester: schoolSetting.semester,
        sakit: 0,
        izin: 0,
        alpha: 0,
        catatanWaliKelas: '',
        keputusanNaikKelas: '',
        ekstrakurikuler: [],
        waliKelasUid: user?.uid || 'wali',
      };
    }
    setDrafts(next);
  }, [classStudents, homeroomRecords, selectedClassId, schoolSetting, user]);

  const handleSaveRecord = async (studentId: string) => {
    const record = drafts[studentId];
    if (!record || !user) return;
    setSavingId(studentId);
    try {
      await saveHomeroomRecord({
        ...record,
        waliKelasUid: user.uid,
      });
      await onRefresh();
      toast.success('Data wali kelas siswa disimpan.');
    } catch {
      toast.error('Gagal menyimpan data wali kelas.');
    } finally {
      setSavingId(null);
    }
  };

  const activeDraft = drafts[selectedStudentId];
  const activeStudent = classStudents.find((s) => s.id === selectedStudentId);

  const addEkskul = () => {
    if (!activeDraft || activeDraft.ekstrakurikuler.length >= 6) {
      toast.error('Maksimal 6 kegiatan ekstrakurikuler per siswa.');
      return;
    }
    const nextEk: ExtracurricularEntry = {
      nama: 'Pramuka',
      predikat: 'Baik',
      keterangan: '',
    };
    setDrafts((prev) => ({
      ...prev,
      [selectedStudentId]: {
        ...activeDraft,
        ekstrakurikuler: [...activeDraft.ekstrakurikuler, nextEk],
      },
    }));
  };

  // Compute Leger rows with ranking
  const legerRows = useMemo(() => {
    const computed = classStudents.map((stu) => {
      const scoresBySubject: Record<string, number> = {};
      let total = 0;
      let count = 0;

      for (const sub of classSubjects) {
        const a = assessments.find(
          (item) => item.studentId === stu.id && item.subjectCode === sub.kode
        );
        const val = a?.nilaiAkhir ?? 0;
        scoresBySubject[sub.kode] = val;
        if (a && a.nilaiAkhir > 0) {
          total += val;
          count += 1;
        }
      }

      const avg = count > 0 ? Number((total / count).toFixed(1)) : 0;
      const hr = homeroomRecords.find((r) => r.studentId === stu.id);
      return {
        student: stu,
        scoresBySubject,
        total,
        avg,
        sakit: hr?.sakit ?? 0,
        izin: hr?.izin ?? 0,
        alpha: hr?.alpha ?? 0,
      };
    });

    const sortedTotals = [...computed]
      .map((r) => r.total)
      .sort((a, b) => b - a);

    return computed.map((row) => ({
      ...row,
      rank: row.total > 0 ? sortedTotals.indexOf(row.total) + 1 : '-',
    }));
  }, [classStudents, classSubjects, assessments, homeroomRecords]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Dashboard Wali Kelas &amp; Leger Nilai
          </h1>
          <p className="text-sm text-slate-500">
            Kelola kehadiran, kegiatan ekstrakurikuler, catatan wali kelas, rekapitulasi leger, dan cetak rapor PDF siswa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Pilih Kelas Wali"
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                Kelas {c.namaKelas} · {c.waliKelasNama}
              </option>
            ))}
          </select>

          {activeClass && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                exportLegerExcel(
                  activeClass,
                  classStudents,
                  subjects,
                  assessments.filter((a) => a.classId === selectedClassId),
                  homeroomRecords.filter((r) => r.classId === selectedClassId)
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              Export Leger Excel
            </Button>
          )}
        </div>
      </div>

      <Tabs defaultValue="absensi" className="space-y-4">
        <TabsList>
          <TabsTrigger value="absensi">Kehadiran &amp; Catatan</TabsTrigger>
          <TabsTrigger value="ekskul">Ekstrakurikuler</TabsTrigger>
          <TabsTrigger value="leger">Leger Kelas &amp; Cetak Rapor</TabsTrigger>
        </TabsList>

        {/* TAB 1: ABSENSI & CATATAN WALI KELAS */}
        <TabsContent value="absensi">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3 min-w-[200px]">Peserta Didik</th>
                    <th className="px-2 py-3 w-20 text-center">Sakit</th>
                    <th className="px-2 py-3 w-20 text-center">Izin</th>
                    <th className="px-2 py-3 w-20 text-center">Alpa</th>
                    <th className="px-4 py-3 min-w-[300px]">Catatan Wali Kelas</th>
                    {schoolSetting.semester === '2' && (
                      <th className="px-3 py-3 min-w-[180px]">Keputusan Kenaikan</th>
                    )}
                    <th className="px-4 py-3 text-right">Simpan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {classStudents.map((stu) => {
                    const rec = drafts[stu.id];
                    if (!rec) return null;
                    return (
                      <tr key={stu.id} className="align-top hover:bg-slate-50/60">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{stu.nama}</div>
                          <div className="font-mono text-xs text-slate-500 tabular-nums">
                            NIS {stu.nis}
                          </div>
                        </td>
                        <td className="px-2 py-2.5">
                          <Input
                            type="number"
                            min={0}
                            max={180}
                            value={rec.sakit}
                            onChange={(e) =>
                              setDrafts((p) => ({
                                ...p,
                                [stu.id]: {
                                  ...rec,
                                  sakit: clampNumber(e.target.value, 0, 180, 0),
                                },
                              }))
                            }
                            className="h-9 text-center font-mono tabular-nums"
                          />
                        </td>
                        <td className="px-2 py-2.5">
                          <Input
                            type="number"
                            min={0}
                            max={180}
                            value={rec.izin}
                            onChange={(e) =>
                              setDrafts((p) => ({
                                ...p,
                                [stu.id]: {
                                  ...rec,
                                  izin: clampNumber(e.target.value, 0, 180, 0),
                                },
                              }))
                            }
                            className="h-9 text-center font-mono tabular-nums"
                          />
                        </td>
                        <td className="px-2 py-2.5">
                          <Input
                            type="number"
                            min={0}
                            max={180}
                            value={rec.alpha}
                            onChange={(e) =>
                              setDrafts((p) => ({
                                ...p,
                                [stu.id]: {
                                  ...rec,
                                  alpha: clampNumber(e.target.value, 0, 180, 0),
                                },
                              }))
                            }
                            className="h-9 text-center font-mono tabular-nums"
                          />
                        </td>
                        <td className="px-4 py-2.5">
                          <Textarea
                            rows={2}
                            className="min-h-[56px] text-xs"
                            placeholder="Catatan perkembangan sikap dan belajar siswa..."
                            value={rec.catatanWaliKelas || ''}
                            onChange={(e) =>
                              setDrafts((p) => ({
                                ...p,
                                [stu.id]: {
                                  ...rec,
                                  catatanWaliKelas: e.target.value,
                                },
                              }))
                            }
                          />
                        </td>
                        {schoolSetting.semester === '2' && (
                          <td className="px-3 py-2.5">
                            <Input
                              placeholder="Naik ke Kelas V / Lulus"
                              value={rec.keputusanNaikKelas || ''}
                              onChange={(e) =>
                                setDrafts((p) => ({
                                  ...p,
                                  [stu.id]: {
                                    ...rec,
                                    keputusanNaikKelas: e.target.value,
                                  },
                                }))
                              }
                              className="h-9 text-xs"
                            />
                          </td>
                        )}
                        <td className="px-4 py-2.5 text-right">
                          <Button
                            size="sm"
                            onClick={() => handleSaveRecord(stu.id)}
                            disabled={savingId === stu.id}
                          >
                            <Save className="h-3.5 w-3.5" />
                            {savingId === stu.id ? '...' : 'Simpan'}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* TAB 2: EKSTRAKURIKULER */}
        <TabsContent value="ekskul">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5 flex-1 max-w-md">
                <Label htmlFor="ekskul-student">Pilih Peserta Didik</Label>
                <select
                  id="ekskul-student"
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  {classStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama} (NIS {s.nis})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={addEkskul} disabled={!activeDraft}>
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Ekstrakurikuler
                </Button>
                <Button
                  size="sm"
                  onClick={() => activeStudent && handleSaveRecord(activeStudent.id)}
                  disabled={!activeDraft || savingId === activeStudent?.id}
                >
                  <Save className="h-3.5 w-3.5" />
                  Simpan Ekskul
                </Button>
              </div>
            </div>

            {activeDraft && (
              <div className="space-y-3">
                {activeDraft.ekstrakurikuler.length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center border border-dashed border-slate-200 rounded-lg">
                    Belum ada kegiatan ekstrakurikuler untuk {activeStudent?.nama}. Klik &ldquo;Tambah Ekstrakurikuler&rdquo;.
                  </p>
                ) : (
                  activeDraft.ekstrakurikuler.map((ek, idx) => (
                    <div
                      key={idx}
                      className="grid sm:grid-cols-12 gap-3 items-start border border-slate-200 rounded-lg p-4 bg-slate-50/50"
                    >
                      <div className="sm:col-span-4 space-y-1">
                        <Label>Nama Ekstrakurikuler</Label>
                        <Input
                          value={ek.nama}
                          onChange={(e) => {
                            const next = [...activeDraft.ekstrakurikuler];
                            next[idx] = { ...ek, nama: e.target.value };
                            setDrafts((p) => ({
                              ...p,
                              [selectedStudentId]: { ...activeDraft, ekstrakurikuler: next },
                            }));
                          }}
                        />
                      </div>
                      <div className="sm:col-span-2 space-y-1">
                        <Label>Predikat</Label>
                        <select
                          value={ek.predikat}
                          onChange={(e) => {
                            const next = [...activeDraft.ekstrakurikuler];
                            next[idx] = { ...ek, predikat: e.target.value };
                            setDrafts((p) => ({
                              ...p,
                              [selectedStudentId]: { ...activeDraft, ekstrakurikuler: next },
                            }));
                          }}
                          className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                        >
                          <option value="Sangat Baik">Sangat Baik</option>
                          <option value="Baik">Baik</option>
                          <option value="Cukup">Cukup</option>
                        </select>
                      </div>
                      <div className="sm:col-span-5 space-y-1">
                        <Label>Keterangan</Label>
                        <Input
                          value={ek.keterangan}
                          placeholder="Deskripsi keaktifan dan capaian..."
                          onChange={(e) => {
                            const next = [...activeDraft.ekstrakurikuler];
                            next[idx] = { ...ek, keterangan: e.target.value };
                            setDrafts((p) => ({
                              ...p,
                              [selectedStudentId]: { ...activeDraft, ekstrakurikuler: next },
                            }));
                          }}
                        />
                      </div>
                      <div className="sm:col-span-1 pt-5 flex justify-end">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            const next = activeDraft.ekstrakurikuler.filter((_, i) => i !== idx);
                            setDrafts((p) => ({
                              ...p,
                              [selectedStudentId]: { ...activeDraft, ekstrakurikuler: next },
                            }));
                          }}
                          aria-label="Hapus ekstrakurikuler"
                        >
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </TabsContent>

        {/* TAB 3: LEGER KELAS & CETAK RAPOR */}
        <TabsContent value="leger">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
                  <tr>
                    <th className="px-3 py-3 sticky left-0 bg-slate-50 z-10 border-r border-slate-200 min-w-[180px]">
                      Nama Siswa
                    </th>
                    {classSubjects.map((sub) => (
                      <th key={sub.id} className="px-2 py-3 text-center font-mono whitespace-nowrap">
                        {sub.kode}
                      </th>
                    ))}
                    <th className="px-3 py-3 text-center font-mono bg-slate-100">Total</th>
                    <th className="px-3 py-3 text-center font-mono bg-emerald-50 text-emerald-950">
                      Rata²
                    </th>
                    <th className="px-2 py-3 text-center font-mono">S/I/A</th>
                    <th className="px-2 py-3 text-center font-mono">Rank</th>
                    <th className="px-3 py-3 text-right">Cetak Rapor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {legerRows.map((row) => (
                    <tr key={row.student.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-3 sticky left-0 bg-white z-10 border-r border-slate-200">
                        <div className="font-medium text-slate-900">{row.student.nama}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          NIS {row.student.nis}
                        </div>
                      </td>
                      {classSubjects.map((sub) => {
                        const score = row.scoresBySubject[sub.kode] ?? 0;
                        return (
                          <td
                            key={sub.id}
                            className={`px-2 py-3 text-center font-mono tabular-nums ${
                              score > 0 && score < 75 ? 'text-amber-700 font-semibold' : 'text-slate-700'
                            }`}
                          >
                            {score > 0 ? score : '-'}
                          </td>
                        );
                      })}
                      <td className="px-3 py-3 text-center font-mono font-semibold tabular-nums bg-slate-50">
                        {row.total}
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-bold tabular-nums bg-emerald-50/60 text-emerald-900">
                        {row.avg}
                      </td>
                      <td className="px-2 py-3 text-center font-mono tabular-nums text-slate-600">
                        {row.sakit}/{row.izin}/{row.alpha}
                      </td>
                      <td className="px-2 py-3 text-center font-mono font-semibold tabular-nums">
                        {row.rank}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onPreviewRapor(row.student)}
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Rapor PDF
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
