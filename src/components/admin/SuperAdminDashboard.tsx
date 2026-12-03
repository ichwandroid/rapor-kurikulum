import React, { useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../ui/button';
import { TenantLicensePanel } from './TenantLicensePanel';

interface SuperAdminDashboardProps {
  onOpenSchoolAdmin: () => void;
}

export function SuperAdminDashboard({ onOpenSchoolAdmin }: SuperAdminDashboardProps) {
  const { user } = useAuth();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const currentHost = typeof window !== 'undefined' ? window.location.host : 'domain-anda.web.app';
  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  const copyText = async (value: string, key: string, message: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success(message);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      toast.error('Gagal menyalin teks.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Super Admin */}
      <div className="bg-emerald-950 text-white rounded-xl p-6 lg:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            <span>Portal Pengelola Pusat (BYO-Firebase)</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Super Admin — Kontrol Lisensi &amp; Distribusi Sekolah
          </h1>
          <p className="text-sm text-emerald-100/85 max-w-2xl leading-relaxed">
            Kelola daftar sekolah mitra yang terhubung ke aplikasi pusat ini. Setiap sekolah menggunakan project Firebase sendiri sehingga biaya database ditanggung masing-masing sekolah, sementara pembaruan fitur cukup dilakukan sekali dari hosting pusat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            className="bg-white/10 border-emerald-700 text-white hover:bg-white/20 hover:text-white"
            onClick={onOpenSchoolAdmin}
          >
            <Users className="h-4 w-4" />
            Kelola Data Demo Pusat
          </Button>
        </div>
      </div>

      {/* Info Hosting Pusat & Domain Otorisasi */}
      <div className="grid md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-emerald-700" />
              Authorized Domain (Untuk Firebase Sekolah)
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() =>
                void copyText(
                  currentHost,
                  'host',
                  'Domain hosting pusat disalin. Tempel ke Authorized domains di Firebase sekolah.'
                )
              }
            >
              {copiedKey === 'host' ? (
                <Check className="h-3.5 w-3.5 text-emerald-700" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              Salin
            </Button>
          </div>
          <p className="font-mono text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-2 truncate">
            {currentHost}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">URL Portal Utama</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() =>
                void copyText(currentOrigin, 'origin', 'URL portal utama disalin.')
              }
            >
              {copiedKey === 'origin' ? (
                <Check className="h-3.5 w-3.5 text-emerald-700" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              Salin
            </Button>
          </div>
          <p className="font-mono text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-2 truncate">
            {currentOrigin}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
          <span className="text-xs font-medium text-slate-500 block">Akun Super Admin Pusat</span>
          <p className="font-mono text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-2 truncate">
            {user?.email}
          </p>
        </div>
      </div>

      {/* Panel Utama Manajemen Lisensi Sekolah */}
      <TenantLicensePanel />

      {/* Ringkasan Alur Onboarding Sekolah Baru */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Alur Singkat Menambahkan Sekolah Baru
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-1">
            <p className="font-semibold text-emerald-900">1. Sekolah Buat Firebase</p>
            <p className="text-slate-600 leading-relaxed">
              Sekolah membuat project Firebase gratis, menyalakan Firestore &amp; Auth (Google / Email), lalu mengirim <span className="font-mono">firebaseConfig</span>.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-1">
            <p className="font-semibold text-emerald-900">2. Daftarkan di Sini</p>
            <p className="text-slate-600 leading-relaxed">
              Klik <strong>Daftarkan Sekolah Baru</strong>, tentukan kode sekolah &amp; masa berlaku, lalu tempel potongan config-nya.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-1">
            <p className="font-semibold text-emerald-900">3. Pasang Rules &amp; Domain</p>
            <p className="text-slate-600 leading-relaxed">
              Klik tombol <strong>Rules</strong> pada baris sekolah untuk mengunduh aturan Firestore dan menambahkan domain hosting pusat ke Firebase sekolah.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-1">
            <p className="font-semibold text-emerald-900">4. Bagikan Link Sekolah</p>
            <p className="text-slate-600 leading-relaxed">
              Klik tombol <strong>Link</strong> (<span className="font-mono">/?sekolah=kode</span>) dan kirim ke sekolah. Anda tetap bisa memutus/mengaktifkan akses kapan saja.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
