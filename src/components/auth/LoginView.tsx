import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  MessageCircle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useTenant } from '../../context/TenantContext';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { SchoolCrest } from '../brand/SchoolCrest';

const HELPDESK_WA_URL =
  'https://wa.me/6283100107000?text=Halo%20Helpdesk%20Sistem%20Rapor%20Kurikulum%2C%20saya%20memerlukan%20bantuan.';

function GlassAtmosphere() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute -top-32 -left-24 h-[28rem] w-[28rem] rounded-full bg-[#4285f4]/20 blur-3xl" />
      <div className="absolute top-1/4 -right-24 h-[24rem] w-[24rem] rounded-full bg-[#34a853]/15 blur-3xl" />
      <div className="absolute -bottom-32 left-1/4 h-[24rem] w-[24rem] rounded-full bg-[#fbbc04]/15 blur-3xl" />
      <div className="absolute bottom-1/4 right-1/3 h-[20rem] w-[20rem] rounded-full bg-[#ea4335]/10 blur-3xl" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(26,115,232,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(26,115,232,0.035)_1px,transparent_1px)] bg-[size:48px_48px]" />
    </div>
  );
}

function GoogleAccentBar() {
  return (
    <div
      className="h-1 w-full bg-[linear-gradient(90deg,#4285f4_0%,#4285f4_25%,#ea4335_25%,#ea4335_50%,#fbbc04_50%,#fbbc04_75%,#34a853_75%,#34a853_100%)]"
      aria-hidden="true"
    />
  );
}

export function LoginView() {
  const {
    user,
    emailVerificationRequired,
    accessDeniedReason,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    resetPassword,
    resendVerificationEmail,
    refreshAuthState,
    logout,
  } = useAuth();

  const { activeTenant } = useTenant();
  const [authMode, setAuthMode] = useState<'login' | 'activate'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resetSending, setResetSending] = useState(false);
  const [providerHelpNeeded, setProviderHelpNeeded] = useState(false);
  const [unauthorizedDomainHost, setUnauthorizedDomainHost] = useState<string | null>(null);

  const schoolDisplayName = activeTenant?.namaSekolah || 'Sistem Rapor Kurikulum';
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

    if (authMode === 'activate') {
      if (password.length < 6) {
        toast.error('Kata sandi minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        toast.error('Konfirmasi kata sandi tidak cocok.');
        return;
      }
    }

    setSubmitting(true);
    setProviderHelpNeeded(false);
    setUnauthorizedDomainHost(null);
    try {
      if (authMode === 'activate') {
        await registerWithEmail(email, password);
        toast.success('Akun dibuat! Silakan cek email Anda untuk tautan verifikasi.');
      } else {
        await loginWithEmail(email, password);
        toast.success('Berhasil masuk ke sistem.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/operation-not-allowed')) {
        setProviderHelpNeeded(true);
        toast.error('Provider Email/Password belum diaktifkan di Firebase Console.');
      } else if (msg.includes('auth/unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.host : '';
        setUnauthorizedDomainHost(host);
        toast.error(`Domain ${host} belum diizinkan di Firebase Authentication.`);
      } else if (msg.includes('auth/email-already-in-use')) {
        toast.error(
          'Email ini sudah memiliki akun. Silakan masuk di tab Masuk atau klik Lupa kata sandi.'
        );
        setAuthMode('login');
      } else if (msg.includes('auth/weak-password')) {
        toast.error('Kata sandi terlalu lemah. Gunakan minimal 6 karakter.');
      } else if (msg.includes('auth/invalid-email')) {
        toast.error('Format alamat email tidak valid.');
      } else if (
        msg.includes('auth/invalid-credential') ||
        msg.includes('auth/wrong-password') ||
        msg.includes('auth/user-not-found')
      ) {
        toast.error('Email atau kata sandi tidak sesuai.');
      } else if (msg.includes('auth/too-many-requests')) {
        toast.error('Terlalu banyak percobaan masuk. Coba lagi beberapa saat.');
      } else {
        toast.error(
          authMode === 'activate'
            ? 'Gagal mengaktivasi akun. Periksa kembali email dan kata sandi Anda.'
            : 'Gagal autentikasi. Silakan periksa kembali kredensial Anda.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email.trim()) {
      toast.error('Isikan Alamat Email Anda terlebih dahulu untuk mengatur ulang kata sandi.');
      return;
    }
    setResetSending(true);
    try {
      await resetPassword(email);
      toast.success(`Tautan atur ulang kata sandi telah dikirim ke ${email.trim().toLowerCase()}.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/user-not-found')) {
        toast.error('Email belum diaktivasi. Silakan gunakan tab Aktivasi Akun terlebih dahulu.');
      } else if (msg.includes('auth/invalid-email')) {
        toast.error('Format alamat email tidak valid.');
      } else {
        toast.error('Gagal mengirim email reset kata sandi.');
      }
    } finally {
      setResetSending(false);
    }
  };

  const handleGoogle = async () => {
    setSubmitting(true);
    setUnauthorizedDomainHost(null);
    try {
      await loginWithGoogle();
      toast.success('Berhasil masuk dengan akun Google.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.host : '';
        setUnauthorizedDomainHost(host);
        toast.error(
          `Domain ${host} belum terdaftar di Authorized domains Firebase Console.`
        );
      } else if (msg.includes('auth/popup-blocked')) {
        toast.error(
          'Popup login Google diblokir browser. Izinkan pop-up untuk situs ini atau login via Email/Password.'
        );
      } else if (!msg.includes('popup-closed-by-user')) {
        toast.error('Gagal masuk dengan Google.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (emailVerificationRequired && user) {
    return (
      <div className="relative min-h-screen w-full overflow-x-hidden bg-gradient-to-br from-[#f8f9fa] via-[#eef3fd] to-[#e8f0fe] flex items-center justify-center p-4 sm:p-6">
        <GlassAtmosphere />
        <div className="relative z-10 max-w-lg w-full rounded-2xl overflow-hidden bg-white/80 backdrop-blur-2xl border border-white/90 shadow-[0_20px_50px_-12px_rgba(26,115,232,0.18)] text-[#202124]">
          <GoogleAccentBar />
          <div className="p-5 sm:p-8 space-y-5 sm:space-y-6">
            <div className="flex items-start sm:items-center gap-4">
              <div className="h-12 w-12 rounded-xl bg-[#e8f0fe] border border-[#d2e3fc] flex items-center justify-center shrink-0">
                <Mail className="h-6 w-6 text-[#1a73e8]" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-semibold text-[#202124]">
                  Verifikasi Email Diperlukan
                </h1>
                <p className="text-sm text-[#5f6368] mt-1 break-all">
                  Tautan verifikasi telah dikirim ke{' '}
                  <span className="font-medium text-[#202124]">{user.email}</span>
                </p>
              </div>
            </div>
            <p className="text-sm text-[#3c4043] leading-relaxed">
              Demi keamanan data rapor peserta didik, silakan buka kotak masuk (atau folder Spam) pada email{' '}
              <span className="font-medium text-[#202124]">{user.email}</span> dan klik tautan verifikasi, lalu tekan tombol{' '}
              <strong>Saya Sudah Verifikasi</strong> di bawah ini.
            </p>
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-2">
              <Button
                className="h-11 sm:h-10"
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
                className="h-11 sm:h-10 bg-white/90"
                onClick={async () => {
                  await resendVerificationEmail();
                  toast.success('Email verifikasi dikirim ulang.');
                }}
              >
                Kirim Ulang Tautan
              </Button>
              <Button variant="ghost" className="h-11 sm:h-10" onClick={logout}>
                Keluar
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (accessDeniedReason && user) {
    return (
      <div className="relative min-h-screen w-full overflow-x-hidden bg-gradient-to-br from-[#f8f9fa] via-[#eef3fd] to-[#e8f0fe] flex items-center justify-center p-4 sm:p-6">
        <GlassAtmosphere />
        <div className="relative z-10 max-w-lg w-full rounded-2xl overflow-hidden bg-white/80 backdrop-blur-2xl border border-white/90 shadow-[0_20px_50px_-12px_rgba(26,115,232,0.18)] text-[#202124]">
          <GoogleAccentBar />
          <div className="p-5 sm:p-8 space-y-5">
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-xl bg-[#fce8e6] border border-[#fad2cf] flex items-center justify-center shrink-0">
                <ShieldAlert className="h-6 w-6 text-[#d93025]" />
              </div>
              <div className="space-y-1 min-w-0">
                <h1 className="text-lg sm:text-xl font-semibold text-[#202124]">
                  {accessDeniedReason === 'inactive'
                    ? 'Akun Dinonaktifkan'
                    : 'Akun Belum Terdaftar'}
                </h1>
                <p className="text-sm text-[#5f6368] break-all">
                  Email <span className="font-medium text-[#202124]">{user.email}</span> tidak memiliki izin masuk.
                </p>
              </div>
            </div>

            <p className="text-sm text-[#3c4043] leading-relaxed">
              {accessDeniedReason === 'inactive'
                ? `Akun Anda saat ini dinonaktifkan oleh Administrator di ${schoolDisplayName}. Silakan hubungi operator sekolah untuk mengaktifkan kembali akses Anda.`
                : `Email Anda belum didaftarkan oleh Administrator di ${schoolDisplayName}. Hanya email Guru, Wali Kelas, Admin, atau Siswa/Orang Tua yang sudah ditautkan yang diizinkan mengakses sistem.`}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button className="w-full sm:w-auto h-11 sm:h-10" onClick={logout}>
                Keluar &amp; Gunakan Akun Lain
              </Button>
              <a
                href={HELPDESK_WA_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 sm:h-10 px-4 rounded-lg border border-[#dadce0] bg-white hover:bg-[#e6f4ea] text-sm font-medium text-[#137333] transition-colors"
              >
                <MessageCircle className="h-4 w-4 text-[#1e8e3e]" />
                Helpdesk
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-gradient-to-br from-[#f8f9fa] via-[#eef3fd] to-[#e8f0fe] text-[#202124]">
      <GlassAtmosphere />

      <div className="relative z-10 mx-auto max-w-7xl min-h-screen flex flex-col lg:grid lg:grid-cols-12 items-stretch px-4 py-6 sm:px-8 sm:py-10 lg:px-12 lg:py-12 gap-8 lg:gap-12">
        {/* Mobile & Tablet Compact Header (shown above login card on < lg) */}
        <header className="flex lg:hidden items-center gap-3.5 px-4 py-3.5 rounded-2xl bg-white/70 backdrop-blur-xl border border-white/85 shadow-[0_8px_24px_-8px_rgba(60,64,67,0.12)]">
          <div className="h-11 w-11 rounded-xl bg-white border border-[#e8eaed] p-1 flex items-center justify-center shrink-0 shadow-xs">
            <SchoolCrest className="h-9 w-9" />
          </div>
          <div className="min-w-0">
            <p className="text-sm sm:text-base font-semibold tracking-tight text-[#202124] truncate">
              {schoolDisplayName}
            </p>
            <p className="text-xs text-[#5f6368] truncate">
              {activeTenant
                ? 'Sistem Rapor Kurikulum'
                : 'Platform Asesmen & Rapor Digital Terpadu'}
            </p>
          </div>
        </header>

        {/* Frosted Glass Multi-Role Login Form (Top on mobile/tablet, Right on desktop) */}
        <div className="order-1 lg:order-2 lg:col-span-5 flex items-center justify-center">
          <div
            ref={cardRef}
            className="w-full max-w-md rounded-2xl overflow-hidden bg-white/80 backdrop-blur-2xl border border-white/90 shadow-[0_20px_50px_-12px_rgba(26,115,232,0.18)] text-[#202124]"
          >
            <GoogleAccentBar />
            <div className="p-5 sm:p-8 space-y-5 sm:space-y-6">
              <div className="space-y-1.5">
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#202124]">
                  {authMode === 'activate' ? 'Aktivasi Akun Pengguna' : 'Masuk ke Portal Rapor'}
                </h2>
                <p className="text-xs sm:text-sm text-[#5f6368] leading-relaxed">
                  {authMode === 'activate'
                    ? 'Buat kata sandi mandiri untuk email guru atau siswa yang sudah terdaftar di sekolah.'
                    : 'Gunakan akun Google sekolah atau kredensial Email & Kata Sandi Anda.'}
                </p>
              </div>

              {/* Segmented Mode Switcher */}
              <div
                role="tablist"
                aria-label="Mode autentikasi"
                className="grid grid-cols-2 gap-1 rounded-xl border border-[#dadce0] bg-[#f1f3f4] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'login'}
                  onClick={() => {
                    setAuthMode('login');
                    setProviderHelpNeeded(false);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    authMode === 'login'
                      ? 'bg-white text-[#1a73e8] shadow-sm'
                      : 'text-[#5f6368] hover:text-[#202124]'
                  }`}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>Masuk</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'activate'}
                  onClick={() => {
                    setAuthMode('activate');
                    setProviderHelpNeeded(false);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    authMode === 'activate'
                      ? 'bg-white text-[#1a73e8] shadow-sm'
                      : 'text-[#5f6368] hover:text-[#202124]'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Aktivasi Akun</span>
                </button>
              </div>

              {authMode === 'login' ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full h-11 font-medium bg-white/90 hover:bg-white border-[#dadce0] text-[#3c4043] shadow-xs"
                    onClick={handleGoogle}
                    disabled={submitting}
                  >
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
                    Masuk dengan Google
                  </Button>

                  <div className="relative flex items-center py-0.5">
                    <div className="flex-grow border-t border-[#dadce0]" />
                    <span className="shrink-0 mx-3 text-xs text-[#5f6368]">Email &amp; Kata Sandi</span>
                    <div className="flex-grow border-t border-[#dadce0]" />
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-[#d2e3fc] bg-[#e8f0fe]/60 p-3 text-xs text-[#1967d2] leading-relaxed">
                  Pastikan alamat email Anda sudah tercatat di <strong>Master Data Guru</strong> atau <strong>Data Siswa</strong> sekolah. Setelah daftar, cek kotak masuk / spam untuk verifikasi email.
                </div>
              )}

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="login-email" className="text-[#3c4043]">
                    {authMode === 'activate' ? 'Alamat Email Terdaftar' : 'Alamat Email'}
                  </Label>
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="nama@sekolah.sch.id"
                    className="h-11 bg-white/90 border-[#dadce0] focus-visible:bg-white"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="login-password" className="text-[#3c4043]">
                      {authMode === 'activate' ? 'Buat Kata Sandi' : 'Kata Sandi'}
                    </Label>
                    {authMode === 'login' && (
                      <button
                        type="button"
                        onClick={handleResetPassword}
                        disabled={resetSending || submitting}
                        className="text-xs font-medium text-[#1a73e8] hover:underline disabled:opacity-50 cursor-pointer"
                      >
                        {resetSending ? 'Mengirim...' : 'Lupa kata sandi?'}
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={authMode === 'activate' ? 'new-password' : 'current-password'}
                      placeholder="Minimal 6 karakter"
                      className="h-11 pr-11 bg-white/90 border-[#dadce0] focus-visible:bg-white"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 h-9 w-9 inline-flex items-center justify-center rounded-full text-[#5f6368] hover:text-[#202124] hover:bg-[#f1f3f4] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a73e8]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {authMode === 'activate' && (
                  <div className="space-y-1.5">
                    <Label htmlFor="login-confirm-password" className="text-[#3c4043]">
                      Konfirmasi Kata Sandi
                    </Label>
                    <Input
                      id="login-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Ulangi kata sandi baru"
                      className="h-11 bg-white/90 border-[#dadce0] focus-visible:bg-white"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                  </div>
                )}

                {unauthorizedDomainHost && (
                  <div className="rounded-xl border border-[#fad2cf] bg-[#fce8e6] p-3.5 text-xs text-[#a50e0e] space-y-1.5">
                    <p className="font-semibold">Domain Belum Diizinkan di Firebase</p>
                    <p className="leading-relaxed">
                      Buka Firebase Console → pilih project Anda → <strong>Authentication</strong> → tab <strong>Settings</strong> → <strong>Authorized domains</strong> → klik <strong>Add domain</strong> dan masukkan:{' '}
                      <code className="px-1.5 py-0.5 rounded bg-white/90 border border-[#fad2cf] font-mono text-[11px] break-all">
                        {unauthorizedDomainHost}
                      </code>
                    </p>
                  </div>
                )}

                {providerHelpNeeded && (
                  <div className="rounded-xl border border-[#fde293] bg-[#fef7e0] p-3.5 text-xs text-[#b06000] space-y-1.5">
                    <p className="font-semibold">Panduan Aktivasi Email/Password Firebase</p>
                    <p className="leading-relaxed">
                      Buka Firebase Console → pilih proyek Anda → <strong>Authentication</strong> → tab <strong>Sign-in method</strong> → klik <strong>Email/Password</strong> → aktifkan dan klik <strong>Save</strong>. Atau gunakan tombol Google di atas.
                    </p>
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full h-11 shadow-sm"
                  disabled={submitting}
                >
                  {authMode === 'activate'
                    ? submitting
                      ? 'Mengaktivasi Akun...'
                      : 'Aktivasi & Kirim Verifikasi'
                    : submitting
                      ? 'Memverifikasi...'
                      : 'Masuk ke Dashboard'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>

              <div className="pt-3 border-t border-[#e8eaed] text-xs text-[#5f6368] flex flex-wrap items-center justify-between gap-2">
                <span>Peran: Admin · Wali Kelas · Guru Mapel · Siswa</span>
                <a
                  href={HELPDESK_WA_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-[#137333] hover:text-[#0d652d] hover:underline transition-colors"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[#1e8e3e] shrink-0" />
                  <span>Helpdesk</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Glassmorphism Brand & Campus Showcase (Bottom on mobile/tablet, Left on desktop) */}
        <div className="order-2 lg:order-1 lg:col-span-7 flex flex-col justify-between py-2 lg:py-4 space-y-8">
          {/* Desktop Brand Header */}
          <div className="hidden lg:flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-white/90 backdrop-blur-md border border-white p-1 flex items-center justify-center shrink-0 shadow-sm">
              <SchoolCrest className="h-10 w-10" />
            </div>
            <div>
              <p className="text-base font-semibold tracking-tight text-[#202124]">
                {schoolDisplayName}
              </p>
              <p className="text-xs text-[#5f6368]">
                {activeTenant
                  ? 'Sistem Rapor Kurikulum'
                  : 'Platform Asesmen & Rapor Digital Terpadu'}
              </p>
            </div>
          </div>

          <div className="my-auto space-y-6 max-w-xl">
            <h1 className="text-2xl sm:text-3xl xl:text-4xl font-semibold tracking-tight leading-tight text-balance text-[#202124]">
              Manajemen Asesmen dan Rapor Hasil Belajar Terpadu
            </h1>
            <p className="text-sm text-[#5f6368] leading-relaxed max-w-lg">
              Platform resmi pengelolaan nilai sumatif, asesmen akhir semester (SAS), leger wali kelas, catatan ekstrakurikuler, hingga pencetakan rapor PDF standar Kurikulum.
            </p>

            {/* Frosted Glass Overview Panel */}
            <div className="rounded-2xl border border-white/85 bg-white/65 backdrop-blur-xl shadow-[0_12px_36px_-12px_rgba(60,64,67,0.12)] p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-0 divide-y sm:divide-y-0 sm:divide-x divide-[#dadce0]">
              <div className="space-y-1 sm:pr-4">
                <p className="text-xs text-[#1a73e8] font-semibold">Kurikulum</p>
                <p className="text-base font-semibold text-[#202124]">Fase A · B · C</p>
                <p className="text-xs text-[#5f6368]">12 Mata Pelajaran SD</p>
              </div>
              <div className="space-y-1 pt-4 sm:pt-0 sm:px-5">
                <p className="text-xs text-[#1e8e3e] font-semibold">Penilaian</p>
                <p className="text-base font-semibold text-[#202124] font-mono tabular-nums">
                  Sumatif + SAS
                </p>
                <p className="text-xs text-[#5f6368]">Capaian Kompetensi</p>
              </div>
              <div className="space-y-1 pt-4 sm:pt-0 sm:pl-5">
                <p className="text-xs text-[#d93025] font-semibold">Dokumen</p>
                <p className="text-base font-semibold text-[#202124]">XLSX &amp; PDF A4</p>
                <p className="text-xs text-[#5f6368]">Leger &amp; Rapor Resmi</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 pt-1 text-xs sm:text-sm text-[#3c4043]">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#1e8e3e] shrink-0 mt-0.5" />
                <span>Input Tujuan Pembelajaran &amp; deskripsi capaian kompetensi otomatis</span>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="h-4 w-4 text-[#1a73e8] shrink-0 mt-0.5" />
                <span>Akses multi-peran Admin, Wali Kelas, Guru Mapel &amp; Siswa</span>
              </div>
            </div>
          </div>

          <footer className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5f6368] pt-2 border-t border-[#dadce0]/70 lg:border-t-0 lg:pt-0">
            {activeTenant ? (
              <>
                {activeTenant.npsn && (
                  <>
                    <span className="tabular-nums">NPSN {activeTenant.npsn}</span>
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
                <span>Kurikulum</span>
                <span aria-hidden="true">·</span>
                <span>Fase A, B &amp; C</span>
                <span aria-hidden="true">·</span>
                <span>Tahun Ajaran 2026/2027</span>
              </>
            )}
          </footer>
        </div>
      </div>
    </div>
  );
}
