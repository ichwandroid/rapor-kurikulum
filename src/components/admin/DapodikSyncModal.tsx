import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  RefreshCw,
  Server,
  UploadCloud,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  checkDapodikBridgeHealth,
  DapodikSyncPreview,
  downloadDapodikBridgeBat,
  pullDapodikPreview,
} from '../../services/dapodikService';
import {
  saveSchoolClass,
  saveSchoolSetting,
  saveStudentsBatch,
  saveTeacher,
} from '../../services/raporService';
import { SchoolSetting } from '../../types/rapor';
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

interface DapodikSyncModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schoolSetting: SchoolSetting;
  onRefresh: () => Promise<void>;
}

export function DapodikSyncModal({
  open,
  onOpenChange,
  schoolSetting,
  onRefresh,
}: DapodikSyncModalProps) {
  const [npsn, setNpsn] = useState(
    schoolSetting.npsn && schoolSetting.npsn !== '-' ? schoolSetting.npsn : ''
  );
  const [token, setToken] = useState('');
  const [dapodikUrl, setDapodikUrl] = useState('http://localhost:5774');
  const [bridgeStatus, setBridgeStatus] = useState<'idle' | 'checking' | 'connected' | 'offline'>('idle');
  const [pulling, setPulling] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState<DapodikSyncPreview | null>(null);

  const [syncSchool, setSyncSchool] = useState(true);
  const [syncClasses, setSyncClasses] = useState(true);
  const [syncTeachers, setSyncTeachers] = useState(true);
  const [syncStudents, setSyncStudents] = useState(true);

  const handleCheckBridge = async () => {
    setBridgeStatus('checking');
    setErrorMsg(null);
    const ok = await checkDapodikBridgeHealth();
    setBridgeStatus(ok ? 'connected' : 'offline');
    if (ok) {
      toast.success('DapodikBridge.bat terdeteksi aktif di port 5780.');
    } else {
      toast.error('DapodikBridge.bat belum aktif. Silakan unduh dan jalankan terlebih dahulu.');
    }
  };

  const handlePull = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!npsn.trim() || !token.trim()) {
      toast.error('Masukkan NPSN dan Token Web Service Dapodik terlebih dahulu.');
      return;
    }

    setPulling(true);
    setErrorMsg(null);
    try {
      const result = await pullDapodikPreview({
        npsn,
        token,
        dapodikUrl,
        currentSetting: schoolSetting,
      });
      setPreview(result);
      setBridgeStatus('connected');
      toast.success(
        `Berhasil menarik ${result.classes.length} kelas, ${result.teachers.length} guru, dan ${result.students.length} siswa dari Dapodik.`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menarik data dari Dapodik.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setPulling(false);
    }
  };

  const handleSaveToFirestore = async () => {
    if (!preview) return;
    setSaving(true);
    try {
      if (syncSchool) {
        await saveSchoolSetting(preview.schoolSetting);
      }

      // Save classes before students so Firestore rules exists(/classes/{classId}) passes
      if (syncClasses || syncStudents) {
        const chunkSize = 8;
        for (let i = 0; i < preview.classes.length; i += chunkSize) {
          await Promise.all(
            preview.classes.slice(i, i + chunkSize).map((cls) => saveSchoolClass(cls))
          );
        }
      }

      if (syncTeachers) {
        const chunkSize = 8;
        for (let i = 0; i < preview.teachers.length; i += chunkSize) {
          await Promise.all(
            preview.teachers.slice(i, i + chunkSize).map((tch) => saveTeacher(tch))
          );
        }
      }

      if (syncStudents && preview.students.length > 0) {
        await saveStudentsBatch(preview.students);
      }

      await onRefresh();
      toast.success('Data Dapodik berhasil disimpan ke database sekolah.');
      onOpenChange(false);
    } catch {
      toast.error('Sebagian data gagal disimpan ke database. Periksa izin akun Admin Anda.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Sinkronisasi Data dari Web Service Dapodik</DialogTitle>
          <DialogDescription>
            Tarik data identitas sekolah, rombongan belajar, GTK, dan peserta didik dari Dapodik lokal melalui DapodikBridge.bat.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Langkah 1: Bridge Lokal Windows */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  1. Jalankan Penghubung Lokal (Windows)
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Unduh <span className="font-mono font-medium">DapodikBridge.bat</span> lalu klik 2 kali di komputer Dapodik (jika muncul Windows SmartScreen, pilih <strong>More info → Run anyway</strong>). Biarkan jendela tetap terbuka saat menarik data.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={downloadDapodikBridgeBat}
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh .bat
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCheckBridge}
                  disabled={bridgeStatus === 'checking'}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${bridgeStatus === 'checking' ? 'animate-spin' : ''}`} />
                  Cek Bridge
                </Button>
              </div>
            </div>

            {bridgeStatus === 'connected' && (
              <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>DapodikBridge.bat aktif di http://localhost:5780.</span>
              </div>
            )}
            {bridgeStatus === 'offline' && (
              <div className="flex items-center gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Bridge belum terdeteksi. Pastikan file DapodikBridge.bat sudah dibuka dan bertuliskan [AKTIF].</span>
              </div>
            )}
          </div>

          {/* Langkah 2: Form NPSN & Token Dapodik */}
          <form onSubmit={handlePull} className="space-y-3 rounded-xl border border-slate-200 p-4 bg-white">
            <p className="text-sm font-semibold text-slate-900">
              2. Masukkan NPSN &amp; Token Web Service Dapodik
            </p>
            <div className="grid sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label htmlFor="dapodik-npsn" className="text-xs">NPSN Sekolah *</Label>
                <Input
                  id="dapodik-npsn"
                  placeholder="20533814"
                  value={npsn}
                  onChange={(e) => setNpsn(e.target.value)}
                  className="font-mono text-xs"
                  required
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="dapodik-token" className="text-xs">
                  Token / Key Web Service (Pengaturan → Web Service di Dapodik) *
                </Label>
                <Input
                  id="dapodik-token"
                  type="password"
                  placeholder="Tempel token Web Service Dapodik..."
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="font-mono text-xs"
                  required
                />
              </div>
              <div className="space-y-1 sm:col-span-3">
                <Label htmlFor="dapodik-url" className="text-xs">
                  Alamat Server Dapodik (ubah jika Dapodik ada di PC lain dalam 1 jaringan LAN)
                </Label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    id="dapodik-url"
                    value={dapodikUrl}
                    onChange={(e) => setDapodikUrl(e.target.value)}
                    className="font-mono text-xs"
                  />
                  <Button type="submit" disabled={pulling} className="shrink-0 whitespace-nowrap">
                    <Server className="h-4 w-4" />
                    {pulling ? 'Menarik Data...' : 'Tarik Data dari Dapodik'}
                  </Button>
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
          </form>

          {/* Langkah 3: Pratinjau Hasil */}
          {preview && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    3. Pratinjau Data Terbaca — {preview.schoolSetting.namaSekolah}
                  </p>
                  <p className="text-xs text-slate-600">
                    Pilih bagian data yang ingin disimpan ke database sekolah.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncSchool}
                    onChange={(e) => setSyncSchool(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Identitas Sekolah</span>
                </label>
                <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncClasses}
                    onChange={(e) => setSyncClasses(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>{preview.classes.length} Kelas</span>
                </label>
                <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncTeachers}
                    onChange={(e) => setSyncTeachers(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>{preview.teachers.length} Guru/GTK</span>
                </label>
                <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncStudents}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setSyncStudents(checked);
                      if (checked) setSyncClasses(true);
                    }}
                    className="rounded border-slate-300"
                  />
                  <span>{preview.students.length} Siswa</span>
                </label>
              </div>

              {preview.students.length > 0 && (
                <div className="overflow-x-auto border border-slate-200 rounded-lg bg-white">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-3 py-2">NIS / NISN</th>
                        <th className="px-3 py-2">Nama Siswa</th>
                        <th className="px-3 py-2">JK</th>
                        <th className="px-3 py-2">Kelas &amp; Fase</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {preview.students.slice(0, 6).map((s) => (
                        <tr key={s.id}>
                          <td className="px-3 py-1.5 font-mono text-slate-700">
                            {s.nis} / {s.nisn}
                          </td>
                          <td className="px-3 py-1.5 font-medium text-slate-900">{s.nama}</td>
                          <td className="px-3 py-1.5 text-slate-700">{s.jenisKelamin}</td>
                          <td className="px-3 py-1.5 text-slate-700">
                            {s.namaKelas} · Fase {s.fase}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {preview.students.length > 6 && (
                    <div className="px-3 py-1.5 text-[11px] text-slate-500 border-t border-slate-200 bg-slate-50">
                      +{preview.students.length - 6} peserta didik lainnya siap disimpan.
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                >
                  Tutup
                </Button>
                <Button
                  type="button"
                  onClick={handleSaveToFirestore}
                  disabled={saving}
                >
                  <UploadCloud className="h-4 w-4" />
                  {saving ? 'Menyimpan ke Database...' : 'Simpan Data ke Database Sekolah'}
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
