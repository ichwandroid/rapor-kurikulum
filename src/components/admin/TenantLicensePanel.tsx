import React, { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  LogIn,
  Pencil,
  Plus,
  Power,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTenant } from '../../context/TenantContext';
import { sanitizeId } from '../../lib/utils';
import {
  deleteSchoolTenant,
  fetchAllSchoolTenants,
  generateSchoolFirestoreRules,
  isTenantExpired,
  parseFirebaseConfigSnippet,
  saveSchoolTenant,
} from '../../services/tenantService';
import { SchoolTenant, TenantStatus } from '../../types/rapor';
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
import { Textarea } from '../ui/textarea';

function createEmptyTenant(): SchoolTenant {
  const nextYear = new Date();
  nextYear.setFullYear(nextYear.getFullYear() + 1);
  return {
    id: '',
    schoolCode: '',
    namaSekolah: '',
    npsn: '',
    kota: '',
    status: 'active',
    expiresAt: nextYear.toISOString().slice(0, 10),
    planLabel: 'Mandiri Spark',
    firebaseConfig: {
      apiKey: '',
      authDomain: '',
      projectId: '',
      storageBucket: '',
      messagingSenderId: '',
      appId: '',
      firestoreDatabaseId: '',
    },
  };
}

export function TenantLicensePanel() {
  const { selectSchoolCode } = useTenant();
  const [tenants, setTenants] = useState<SchoolTenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'suspended' | 'expired'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SchoolTenant | null>(null);
  const [isNewTenant, setIsNewTenant] = useState(true);
  const [configSnippet, setConfigSnippet] = useState('');
  const [saving, setSaving] = useState(false);

  // Rules & Setup Modal
  const [setupTenant, setSetupTenant] = useState<SchoolTenant | null>(null);
  const [schoolAdminEmail, setSchoolAdminEmail] = useState('admin@sekolah.sch.id');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadTenants = async () => {
    setLoading(true);
    try {
      const list = await fetchAllSchoolTenants();
      setTenants(list);
    } catch {
      toast.error('Gagal memuat daftar lisensi sekolah.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTenants();
  }, []);

  const handleCopy = async (text: string, key: string, successLabel: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(successLabel);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      toast.error('Gagal menyalin ke clipboard.');
    }
  };

  const handleParseSnippet = (raw: string) => {
    setConfigSnippet(raw);
    if (!editing || !raw.trim()) return;
    const parsed = parseFirebaseConfigSnippet(raw);
    if (parsed) {
      setEditing({
        ...editing,
        firebaseConfig: {
          ...editing.firebaseConfig,
          ...parsed,
        },
      });
      toast.success('Konfigurasi Firebase berhasil diekstrak otomatis.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const cleanCode = sanitizeId(editing.schoolCode.toLowerCase());
    if (cleanCode.length < 2) {
      toast.error('Kode sekolah minimal 2 karakter (huruf, angka, atau garis bawah).');
      return;
    }
    if (
      !editing.firebaseConfig.apiKey ||
      !editing.firebaseConfig.authDomain ||
      !editing.firebaseConfig.projectId ||
      !editing.firebaseConfig.appId
    ) {
      toast.error('Lengkapi apiKey, authDomain, projectId, dan appId Firebase sekolah.');
      return;
    }

    setSaving(true);
    try {
      await saveSchoolTenant({
        ...editing,
        id: cleanCode,
        schoolCode: cleanCode,
      });
      setModalOpen(false);
      await loadTenants();
      toast.success(`Lisensi sekolah ${editing.namaSekolah} disimpan.`);
    } catch {
      toast.error('Gagal menyimpan lisensi sekolah.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (tenant: SchoolTenant) => {
    const nextStatus: TenantStatus = tenant.status === 'active' ? 'suspended' : 'active';
    try {
      await saveSchoolTenant({
        ...tenant,
        status: nextStatus,
      });
      await loadTenants();
      toast.success(
        nextStatus === 'active'
          ? `Akses ${tenant.namaSekolah} diaktifkan kembali.`
          : `Akses ${tenant.namaSekolah} ditangguhkan.`
      );
    } catch {
      toast.error('Gagal mengubah status lisensi.');
    }
  };

  const activeCount = tenants.filter(
    (t) => t.status === 'active' && !isTenantExpired(t.expiresAt)
  ).length;
  const blockedCount = tenants.length - activeCount;

  const filteredTenants = tenants.filter((t) => {
    const expired = isTenantExpired(t.expiresAt);
    const effectiveStatus = t.status === 'suspended' ? 'suspended' : expired ? 'expired' : 'active';
    const matchesStatus = statusFilter === 'ALL' || effectiveStatus === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      t.namaSekolah.toLowerCase().includes(q) ||
      t.schoolCode.toLowerCase().includes(q) ||
      (t.kota || '').toLowerCase().includes(q) ||
      t.firebaseConfig.projectId.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const currentHost = typeof window !== 'undefined' ? window.location.host : 'domain-anda.web.app';
  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  const generatedRules = setupTenant
    ? generateSchoolFirestoreRules(schoolAdminEmail)
    : '';

  const handleDownloadRules = () => {
    if (!setupTenant) return;
    const blob = new Blob([generatedRules], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `firestore_${setupTenant.schoolCode}.rules`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Header & Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">
              Kontrol Lisensi Sekolah Mitra (BYO-Firebase)
            </h2>
            <p className="text-xs text-slate-500 max-w-2xl">
              Aplikasi berjalan dari 1 hosting pusat ini agar mudah di-update sekali untuk semua sekolah, sementara database Firestore dan biaya operasional ditanggung project Firebase masing-masing sekolah.
            </p>
          </div>
          <Button
            size="sm"
            className="shrink-0 whitespace-nowrap"
            onClick={() => {
              setIsNewTenant(true);
              setConfigSnippet('');
              setEditing(createEmptyTenant());
              setModalOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Daftarkan Sekolah Baru
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-3 pt-1">
          <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/60">
            <p className="text-xs text-slate-500 font-medium">Total Sekolah Terdaftar</p>
            <p className="text-xl font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
              {tenants.length}
            </p>
          </div>
          <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/60">
            <p className="text-xs text-slate-500 font-medium">Lisensi Aktif</p>
            <p className="text-xl font-semibold text-emerald-800 font-mono tabular-nums mt-0.5">
              {activeCount}
            </p>
          </div>
          <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/60">
            <p className="text-xs text-slate-500 font-medium">Nonaktif / Kadaluarsa</p>
            <p className="text-xl font-semibold text-amber-700 font-mono tabular-nums mt-0.5">
              {blockedCount}
            </p>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <Input
              placeholder="Cari nama sekolah, kode, kota, atau projectId..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <select
            aria-label="Filter Status Lisensi"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'ALL' | 'active' | 'suspended' | 'expired')
            }
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800"
          >
            <option value="ALL">Semua Status ({tenants.length})</option>
            <option value="active">Aktif ({activeCount})</option>
            <option value="suspended">Ditangguhkan</option>
            <option value="expired">Kadaluarsa</option>
          </select>
        </div>

        {/* Table */}
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Kode &amp; Nama Sekolah</th>
                <th className="px-4 py-3">Firebase Project Sekolah</th>
                <th className="px-4 py-3">Masa Berlaku</th>
                <th className="px-4 py-3">Status Akses</th>
                <th className="px-4 py-3 text-right">Kontrol</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">
                    Memuat registri sekolah mitra...
                  </td>
                </tr>
              ) : filteredTenants.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-xs text-slate-500">
                    {tenants.length === 0
                      ? 'Belum ada sekolah mitra terdaftar. Klik "Daftarkan Sekolah Baru" untuk menghubungkan project Firebase sekolah lain ke portal ini.'
                      : 'Tidak ada sekolah mitra yang sesuai dengan filter pencarian.'}
                  </td>
                </tr>
              ) : (
                filteredTenants.map((t) => {
                  const expired = isTenantExpired(t.expiresAt);
                  const effectiveActive = t.status === 'active' && !expired;
                  const shareUrl = `${currentOrigin}/?sekolah=${t.schoolCode}`;

                  return (
                    <tr key={t.schoolCode} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{t.namaSekolah}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          ?sekolah={t.schoolCode}
                          {t.kota ? ` · ${t.kota}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-mono text-slate-800">
                          {t.firebaseConfig.projectId}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          DB: {t.firebaseConfig.firestoreDatabaseId || '(default)'}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-700">
                        <div>{t.expiresAt}</div>
                        {t.planLabel && (
                          <div className="text-[11px] font-sans text-slate-500">{t.planLabel}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {effectiveActive ? (
                          <span className="text-emerald-700">Aktif</span>
                        ) : expired ? (
                          <span className="text-amber-700">Kadaluarsa</span>
                        ) : (
                          <span className="text-red-700">Ditangguhkan</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => selectSchoolCode(t.schoolCode)}
                            title="Buka Portal Sekolah Ini"
                          >
                            <LogIn className="h-3.5 w-3.5" />
                            Buka
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              void handleCopy(
                                shareUrl,
                                `url_${t.schoolCode}`,
                                `Tautan sekolah ${t.schoolCode} disalin.`
                              )
                            }
                            title="Salin Tautan Akses Sekolah"
                          >
                            {copiedKey === `url_${t.schoolCode}` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-700" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            Link
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSetupTenant(t);
                              setSchoolAdminEmail(`admin@${t.schoolCode.replace(/_/g, '')}.sch.id`);
                            }}
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Rules
                          </Button>
                          <Button
                            variant={t.status === 'active' ? 'outline' : 'default'}
                            size="sm"
                            onClick={() => void handleToggleStatus(t)}
                            title={
                              t.status === 'active'
                                ? 'Tangguhkan akses sekolah'
                                : 'Aktifkan kembali akses sekolah'
                            }
                          >
                            <Power className="h-3.5 w-3.5" />
                            {t.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setIsNewTenant(false);
                              setConfigSnippet('');
                              setEditing(t);
                              setModalOpen(true);
                            }}
                            aria-label="Edit sekolah mitra"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                              await deleteSchoolTenant(t.schoolCode);
                              await loadTenants();
                              toast.success(`Sekolah ${t.namaSekolah} dihapus dari registri.`);
                            }}
                            aria-label="Hapus sekolah mitra"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-600" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL: ADD / EDIT SCHOOL TENANT */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {isNewTenant ? 'Daftarkan Sekolah Mitra Baru' : 'Edit Lisensi & Koneksi Sekolah'}
            </DialogTitle>
            <DialogDescription>
              Sambungkan project Firebase milik sekolah agar biaya database ditanggung sekolah, sementara lisensi &amp; update tetap dikontrol dari pusat.
            </DialogDescription>
          </DialogHeader>

          {editing && (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Kode Sekolah (Slug URL)</Label>
                  <Input
                    placeholder="sdn01_malang"
                    value={editing.schoolCode}
                    disabled={!isNewTenant}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        schoolCode: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''),
                      })
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Nama Sekolah</Label>
                  <Input
                    placeholder="SDN Percobaan 1 Malang"
                    value={editing.namaSekolah}
                    onChange={(e) => setEditing({ ...editing, namaSekolah: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>NPSN</Label>
                  <Input
                    value={editing.npsn || ''}
                    onChange={(e) => setEditing({ ...editing, npsn: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Kota / Kabupaten</Label>
                  <Input
                    value={editing.kota || ''}
                    onChange={(e) => setEditing({ ...editing, kota: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Status Lisensi</Label>
                  <select
                    value={editing.status}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        status: e.target.value === 'suspended' ? 'suspended' : 'active',
                      })
                    }
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="active">Aktif (Diizinkan Mengakses)</option>
                    <option value="suspended">Ditangguhkan (Blokir Akses)</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Berlaku Sampai (YYYY-MM-DD)</Label>
                  <Input
                    type="date"
                    value={editing.expiresAt}
                    onChange={(e) => setEditing({ ...editing, expiresAt: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Label Paket / Catatan</Label>
                  <Input
                    placeholder="Mandiri Spark / Paket Tahunan"
                    value={editing.planLabel || ''}
                    onChange={(e) => setEditing({ ...editing, planLabel: e.target.value })}
                  />
                </div>
              </div>

              {/* Smart Paste firebaseConfig */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs font-semibold text-slate-800">
                    Tempel Potongan <span className="font-mono">firebaseConfig</span> dari Firebase Console Sekolah (Isi Otomatis)
                  </Label>
                </div>
                <Textarea
                  rows={3}
                  className="font-mono text-xs bg-white"
                  placeholder={`const firebaseConfig = {\n  apiKey: "AIza...",\n  authDomain: "sekolah-x.firebaseapp.com",\n  projectId: "sekolah-x",\n  appId: "1:..."\n};`}
                  value={configSnippet}
                  onChange={(e) => handleParseSnippet(e.target.value)}
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">apiKey *</Label>
                  <Input
                    className="font-mono text-xs"
                    value={editing.firebaseConfig.apiKey}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        firebaseConfig: { ...editing.firebaseConfig, apiKey: e.target.value },
                      })
                    }
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">projectId *</Label>
                  <Input
                    className="font-mono text-xs"
                    value={editing.firebaseConfig.projectId}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        firebaseConfig: { ...editing.firebaseConfig, projectId: e.target.value },
                      })
                    }
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">authDomain *</Label>
                  <Input
                    className="font-mono text-xs"
                    value={editing.firebaseConfig.authDomain}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        firebaseConfig: { ...editing.firebaseConfig, authDomain: e.target.value },
                      })
                    }
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">appId *</Label>
                  <Input
                    className="font-mono text-xs"
                    value={editing.firebaseConfig.appId}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        firebaseConfig: { ...editing.firebaseConfig, appId: e.target.value },
                      })
                    }
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">storageBucket (Opsional)</Label>
                  <Input
                    className="font-mono text-xs"
                    value={editing.firebaseConfig.storageBucket || ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        firebaseConfig: {
                          ...editing.firebaseConfig,
                          storageBucket: e.target.value,
                        },
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">firestoreDatabaseId (Kosongkan jika (default))</Label>
                  <Input
                    className="font-mono text-xs"
                    placeholder="(default)"
                    value={editing.firebaseConfig.firestoreDatabaseId || ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        firebaseConfig: {
                          ...editing.firebaseConfig,
                          firestoreDatabaseId: e.target.value,
                        },
                      })
                    }
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" disabled={saving}>
                  <Building2 className="h-4 w-4" />
                  {saving ? 'Menyimpan...' : 'Simpan Sekolah Mitra'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL: SCHOOL SETUP GUIDE & FIRESTORE RULES GENERATOR */}
      <Dialog open={Boolean(setupTenant)} onOpenChange={(open) => !open && setSetupTenant(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Panduan Setup &amp; Aturan Keamanan — {setupTenant?.namaSekolah}
            </DialogTitle>
            <DialogDescription>
              Langkah satu kali di Firebase Console milik sekolah ({setupTenant?.firebaseConfig.projectId}) agar siap terhubung ke hosting pusat ini.
            </DialogDescription>
          </DialogHeader>

          {setupTenant && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-xs text-slate-700">
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  <span>Checklist Setup Project Firebase Sekolah</span>
                </div>
                <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                  <li>
                    Aktifkan <strong>Cloud Firestore</strong> (mode standar) &amp; <strong>Authentication</strong> (Google &amp; Email/Password) di project <span className="font-mono font-semibold">{setupTenant.firebaseConfig.projectId}</span>.
                  </li>
                  <li>
                    Di menu <strong>Authentication → Settings → Authorized domains</strong>, tambahkan domain hosting pusat ini:{' '}
                    <code className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-slate-900">
                      {currentHost}
                    </code>
                  </li>
                  <li>
                    Isi email Admin utama sekolah di bawah ini, lalu salin &amp; publikasikan ke tab <strong>Firestore Database → Rules</strong>.
                  </li>
                  <li>
                    Bagikan tautan portal sekolah:{' '}
                    <a
                      href={`${currentOrigin}/?sekolah=${setupTenant.schoolCode}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-emerald-800 underline inline-flex items-center gap-1"
                    >
                      /?sekolah={setupTenant.schoolCode}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </li>
                </ol>
              </div>

              <div className="space-y-1.5">
                <Label>Email Admin Utama Sekolah (Otomatis Diberi Hak Admin di Rules)</Label>
                <Input
                  type="email"
                  value={schoolAdminEmail}
                  onChange={(e) => setSchoolAdminEmail(e.target.value)}
                  placeholder="operator@sekolah.sch.id"
                />
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="text-xs font-semibold text-slate-800">
                    Template <span className="font-mono">firestore.rules</span> Siap Pakai
                  </Label>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        void handleCopy(
                          generatedRules,
                          'rules_copy',
                          'Isi firestore.rules disalin ke clipboard.'
                        )
                      }
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Salin Rules
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={handleDownloadRules}>
                      <Download className="h-3.5 w-3.5" />
                      Unduh .rules
                    </Button>
                  </div>
                </div>
                <Textarea
                  readOnly
                  rows={10}
                  value={generatedRules}
                  className="font-mono text-[11px] leading-relaxed bg-slate-50"
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
