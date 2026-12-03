import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowRight, Building2, CheckCircle2, Lock, Mail, RefreshCw, ShieldCheck, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useTenant } from '../../context/TenantContext';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { SchoolCrest } from '../brand/SchoolCrest';

export function LoginView() {
  const {
    user,
    emailVerificationRequired,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    resendVerificationEmail,
    refreshAuthState,
    logout,
  } = useAuth();

  const { activeTenant, selectSchoolCode } = useTenant();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [providerHelpNeeded, setProviderHelpNeeded] = useState(false);
  const [showSchoolPicker, setShowSchoolPicker] = useState(false);
  const [schoolCodeInput, setSchoolCodeInput] = useState('');

  const schoolDisplayName = activeTenant?.namaSekolah || 'Sistem Rapor Kurikulum Merdeka';
  const schoolBadgeText = activeTenant
    ? activeTenant.namaSekolah
    : 'Portal Pusat · Sistem Rapor Kurikulum Merdeka';
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !cardRef.current) return;
    gsap.fromTo(
      cardRef.current,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' }
    );
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error('Masukkan email dan kata sandi terlebih dahulu.');
      return;
    }
    setSubmitting(true);
    setProviderHelpNeeded(false);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
        toast.success('Berhasil masuk ke sistem.');
      } else {
        if (!displayName.trim()) {
          toast.error('Masukkan nama lengkap Anda.');
          setSubmitting(false);
          return;
        }
        await registerWithEmail(email, password, displayName);
        toast.success('Akun dibuat. Silakan verifikasi email Anda melalui tautan yang dikirim.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/operation-not-allowed')) {
        setProviderHelpNeeded(true);
        toast.error('Provider Email/Password belum diaktifkan di Firebase Console.');
      } else if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
        toast.error('Email atau kata sandi tidak sesuai.');
      } else if (msg.includes('auth/email-already-in-use')) {
        toast.error('Email sudah terdaftar. Silakan masuk.');
      } else if (msg.includes('auth/weak-password')) {
        toast.error('Kata sandi minimal 6 karakter.');
      } else {
        toast.error('Gagal autentikasi. Silakan periksa kembali kredensial Anda.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setSubmitting(true);
    try {
      await loginWithGoogle();
      toast.success('Berhasil masuk dengan akun Google.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        toast.error('Gagal masuk dengan Google.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (emailVerificationRequired && user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8 space-y-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
              <Mail className="h-6 w-6 text-emerald-800" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-slate-900">Verifikasi Email Diperlukan</h1>
              <p className="text-sm text-slate-500 mt-1">
                Tautan verifikasi telah dikirim ke <span className="font-medium text-slate-800">{user.email}</span>
              </p>
            </div>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Demi keamanan data rapor peserta didik, setiap akun Email/Password wajib memverifikasi alamat emailnya terlebih dahulu sebelum mengakses database {schoolDisplayName}.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              onClick={async () => {
                await refreshAuthState();
                toast.info('Status verifikasi diperbarui.');
              }}
            >
              <RefreshCw className="h-4 w-4" />
              Saya Sudah Verifikasi
            </Button>
            <Button
              variant="outline"
              onClick={async () => {
                await resendVerificationEmail();
                toast.success('Email verifikasi dikirim ulang.');
              }}
            >
              Kirim Ulang Tautan
            </Button>
            <Button variant="ghost" onClick={logout}>
              Keluar
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 grid lg:grid-cols-12 items-stretch">
      {/* Left Brand & Campus Showcase */}
      <div className="hidden lg:flex lg:col-span-7 flex-col justify-between bg-emerald-950 text-white p-12 relative overflow-hidden">
        <div className="relative z-10 flex items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-white/95 p-1 flex items-center justify-center shrink-0">
            <SchoolCrest className="h-10 w-10" />
          </div>
          <div>
            <p className="text-base font-semibold tracking-tight">{schoolDisplayName}</p>
            <p className="text-xs text-emerald-200">
              {activeTenant
                ? 'Sistem Rapor Kurikulum Merdeka'
                : 'Platform Asesmen & Rapor Digital Terpadu'}
            </p>
          </div>
        </div>

        <div className="relative z-10 my-auto py-8 space-y-6 max-w-xl">
          <h1 className="text-3xl xl:text-4xl font-semibold tracking-tight leading-tight text-balance">
            Manajemen Asesmen dan Rapor Hasil Belajar Terpadu
          </h1>
          <p className="text-sm text-emerald-100/90 leading-relaxed max-w-lg">
            Platform resmi pengelolaan nilai sumatif, asesmen akhir semester (SAS), leger wali kelas, catatan ekstrakurikuler, hingga pencetakan rapor PDF standar Kurikulum Merdeka.
          </p>

          <div className="rounded-xl border border-emerald-800/80 bg-emerald-900/50 p-6 grid grid-cols-3 gap-4">
            <div className="space-y-1">
              <p className="text-xs text-emerald-300 font-medium">Kurikulum</p>
              <p className="text-base font-semibold text-white">Fase A · B · C</p>
              <p className="text-xs text-emerald-100/80">12 Mata Pelajaran SD</p>
            </div>
            <div className="space-y-1 border-l border-emerald-800/70 pl-4">
              <p className="text-xs text-emerald-300 font-medium">Penilaian</p>
              <p className="text-base font-semibold text-white font-mono tabular-nums">Sumatif + SAS</p>
              <p className="text-xs text-emerald-100/80">Capaian Kompetensi</p>
            </div>
            <div className="space-y-1 border-l border-emerald-800/70 pl-4">
              <p className="text-xs text-emerald-300 font-medium">Dokumen</p>
              <p className="text-base font-semibold text-white">Excel &amp; PDF A4</p>
              <p className="text-xs text-emerald-100/80">Leger &amp; Rapor Resmi</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2 text-xs text-emerald-100/90">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>Input Tujuan Pembelajaran &amp; deskripsi capaian kompetensi otomatis</span>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>Akses multi-peran Admin, Wali Kelas, Guru Mapel &amp; Siswa</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-3 text-xs text-emerald-200/80">
          {activeTenant ? (
            <>
              {activeTenant.npsn && (
                <>
                  <span>NPSN {activeTenant.npsn}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              {activeTenant.kota && (
                <>
                  <span>{activeTenant.kota}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>Tahun Ajaran 2026/2027</span>
            </>
          ) : (
            <>
              <span>Kurikulum Merdeka</span>
              <span aria-hidden="true">·</span>
              <span>Fase A, B &amp; C</span>
              <span aria-hidden="true">·</span>
              <span>Tahun Ajaran 2026/2027</span>
            </>
          )}
        </div>
      </div>

      {/* Right Multi-Role Login Form */}
      <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-10 bg-slate-50">
        <div
          ref={cardRef}
          className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 space-y-6"
        >
          <div className="space-y-2">
            <div className="flex items-center gap-3 lg:hidden pb-2">
              <SchoolCrest className="h-10 w-10 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-slate-900">{schoolDisplayName}</p>
                <p className="text-xs text-slate-500">
                  {activeTenant ? 'Sistem Rapor Kurikulum Merdeka' : 'Platform Asesmen & Rapor Digital'}
                </p>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="h-3.5 w-3.5 text-emerald-800 shrink-0" />
                <span className="font-medium text-slate-800 truncate">{schoolBadgeText}</span>
                {activeTenant && (
                  <span className="font-mono text-[11px] text-slate-500 truncate">
                    ({activeTenant.firebaseConfig.projectId})
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowSchoolPicker((prev) => !prev)}
                className="text-emerald-800 hover:text-emerald-950 font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                {showSchoolPicker ? 'Tutup' : activeTenant ? 'Ganti Sekolah' : 'Pilih Sekolah'}
              </button>
            </div>
            {showSchoolPicker && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  selectSchoolCode(schoolCodeInput.trim() || null);
                  setShowSchoolPicker(false);
                }}
                className="rounded-lg border border-slate-200 bg-white p-3 space-y-2"
              >
                <Label htmlFor="school-code-input" className="text-xs text-slate-700">
                  Masukkan Kode Sekolah Mitra (kosongkan untuk kembali ke portal bawaan)
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="school-code-input"
                    placeholder="Contoh: sdn01_malang"
                    value={schoolCodeInput}
                    onChange={(e) => setSchoolCodeInput(e.target.value)}
                    className="h-9 text-xs font-mono"
                  />
                  <Button type="submit" size="sm" className="shrink-0 whitespace-nowrap">
                    Hubungkan
                  </Button>
                </div>
                {activeTenant && (
                  <button
                    type="button"
                    onClick={() => {
                      selectSchoolCode(null);
                      setShowSchoolPicker(false);
                    }}
                    className="text-xs text-slate-500 hover:text-slate-900 underline cursor-pointer"
                  >
                    Kembali ke Portal Pusat
                  </button>
                )}
              </form>
            )}
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
              {mode === 'login' ? 'Masuk ke Portal Rapor' : 'Pendaftaran Akun Baru'}
            </h2>
            <p className="text-sm text-slate-500">
              Gunakan akun Google sekolah atau kredensial Email &amp; Kata Sandi Anda.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daftar Akun
            </button>
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full h-11 font-medium"
            onClick={handleGoogle}
            disabled={submitting}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            Masuk dengan Google (Terverifikasi Otomatis)
          </Button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-200" />
            <span className="shrink-0 mx-3 text-xs text-slate-400">atau gunakan Email/Password</span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {mode === 'register' && (
              <div className="space-y-1.5">
                <Label htmlFor="login-name">Nama Lengkap</Label>
                <Input
                  id="login-name"
                  type="text"
                  placeholder="Contoh: Budi Santoso, S.Pd."
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="login-email">Alamat Email</Label>
              <Input
                id="login-email"
                type="email"
                placeholder="nama@sekolah.sch.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password">Kata Sandi</Label>
              <div className="relative">
                <Input
                  id="login-password"
                  type="password"
                  placeholder="Minimal 6 karakter"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <Lock className="h-4 w-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
              </div>
            </div>

            {providerHelpNeeded && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 space-y-1.5">
                <p className="font-semibold">Panduan Aktivasi Email/Password Firebase</p>
                <p className="leading-relaxed">
                  Buka Firebase Console → pilih proyek Anda → <strong>Authentication</strong> → tab <strong>Sign-in method</strong> → klik <strong>Email/Password</strong> → aktifkan dan klik <strong>Save</strong>. Atau gunakan tombol Google di atas.
                </p>
              </div>
            )}

            <Button type="submit" className="w-full h-11" disabled={submitting}>
              {mode === 'login' ? (
                <>
                  Masuk ke Dashboard
                  <ArrowRight className="h-4 w-4" />
                </>
              ) : (
                <>
                  Buat Akun &amp; Kirim Verifikasi
                  <UserPlus className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
            <span>Peran: Admin · Wali Kelas · Guru Mapel · Siswa</span>
          </div>
        </div>
      </div>
    </div>
  );
}
