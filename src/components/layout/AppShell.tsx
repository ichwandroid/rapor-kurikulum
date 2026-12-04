import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  BookCheck,
  Building2,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Shield,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTenant } from '../../context/TenantContext';
import { CENTRAL_ADMIN_EMAIL } from '../../lib/firebase';
import { ROLE_LABELS, SchoolSetting, UserRole } from '../../types/rapor';
import { Button } from '../ui/button';
import { SchoolCrest } from '../brand/SchoolCrest';

interface AppShellProps {
  schoolSetting: SchoolSetting;
  activeNav: string;
  onSelectNav: (nav: string) => void;
  children: React.ReactNode;
}

export function AppShell({
  schoolSetting,
  activeNav,
  onSelectNav,
  children,
}: AppShellProps) {
  const { user, profile, activeViewRole, setActiveViewRole, logout } = useAuth();
  const { activeTenant, selectSchoolCode } = useTenant();
  const contentRef = useRef<HTMLDivElement>(null);
  const isCentralSuperAdmin =
    !activeTenant && user?.email?.toLowerCase() === CENTRAL_ADMIN_EMAIL;

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !contentRef.current) return;
    gsap.fromTo(
      contentRef.current,
      { opacity: 0, y: 8 },
      { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }
    );
  }, [activeViewRole, activeNav]);

  const roleNavItems: { id: string; label: string; icon: React.ComponentType<{ className?: string }> }[] = (() => {
    if (activeViewRole === 'admin') {
      return [
        ...(isCentralSuperAdmin
          ? [{ id: 'super_admin', label: 'Super Admin Pusat', icon: ShieldCheck }]
          : []),
        { id: 'admin', label: 'Master & Excel', icon: Shield },
        { id: 'guru_mapel', label: 'Nilai Mapel', icon: BookCheck },
        { id: 'guru_kelas', label: 'Wali Kelas & Leger', icon: ClipboardList },
      ];
    }
    if (activeViewRole === 'guru_kelas') {
      return [
        { id: 'guru_kelas', label: 'Wali Kelas & Leger', icon: ClipboardList },
        { id: 'guru_mapel', label: 'Nilai Mapel', icon: BookCheck },
      ];
    }
    if (activeViewRole === 'guru_mapel') {
      return [{ id: 'guru_mapel', label: 'Input Nilai TP & SAS', icon: BookCheck }];
    }
    return [{ id: 'siswa', label: 'Rapor Saya', icon: GraduationCap }];
  })();

  const availableRoles: UserRole[] = ['admin', 'guru_mapel', 'guru_kelas', 'siswa'];

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-[#202124] flex flex-col">
      {/* Subtle 3px Google Spectrum Top Hairline */}
      <div
        className="no-print h-[3px] w-full shrink-0 bg-[linear-gradient(90deg,#4285f4_0%,#4285f4_25%,#ea4335_25%,#ea4335_50%,#fbbc04_50%,#fbbc04_75%,#34a853_75%,#34a853_100%)]"
        aria-hidden="true"
      />

      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Sidebar */}
        <aside className="no-print w-full lg:w-[264px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-[#dadce0] flex flex-col justify-between">
          <div className="p-5 space-y-6">
            <div className="flex items-center gap-3">
              <SchoolCrest className="h-10 w-10 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#202124] truncate">
                  {activeTenant ? activeTenant.namaSekolah : 'Rapor Kurikulum'}
                </p>
                <p className="text-xs text-[#5f6368] truncate">
                  {activeTenant
                    ? `TA ${schoolSetting.tahunAjaran} · Sem ${schoolSetting.semester}`
                    : `Sistem Terpadu · TA ${schoolSetting.tahunAjaran}`}
                </p>
              </div>
            </div>

            <nav className="space-y-1" aria-label="Menu utama">
              {roleNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#e8f0fe] text-[#1967d2] font-semibold'
                        : 'text-[#3c4043] hover:bg-[#f1f3f4] hover:text-[#202124]'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#1a73e8]' : 'text-[#5f6368]'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {profile?.role === 'admin' && (
              <div className="pt-4 border-t border-[#e8eaed] space-y-2">
                <p className="text-xs font-semibold text-[#5f6368] px-1">
                  Pratinjau Peran
                </p>
                <div className="grid grid-cols-1 gap-1">
                  {availableRoles.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        setActiveViewRole(r);
                        onSelectNav(r);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center justify-between ${
                        activeViewRole === r
                          ? 'bg-[#e8f0fe] text-[#1967d2] border border-[#d2e3fc]'
                          : 'text-[#3c4043] hover:bg-[#f1f3f4]'
                      }`}
                    >
                      <span className="truncate">{ROLE_LABELS[r]}</span>
                      {activeViewRole === r && <LayoutDashboard className="h-3.5 w-3.5 shrink-0 text-[#1a73e8]" />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="p-4 border-t border-[#e8eaed] bg-[#f8f9fa] space-y-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-full bg-[#e8f0fe] text-[#1967d2] flex items-center justify-center font-semibold text-sm shrink-0">
                {(profile?.displayName || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#202124] truncate">
                  {profile?.displayName || 'Pengguna'}
                </p>
                <p className="text-xs text-[#5f6368] truncate">
                  {isCentralSuperAdmin
                    ? 'Super Admin Pusat'
                    : ROLE_LABELS[profile?.role || 'siswa']}
                </p>
              </div>
            </div>
            {activeTenant && (
              <div className="rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-[11px] space-y-1.5">
                <div className="flex items-center gap-1.5 font-medium text-[#202124]">
                  <Building2 className="h-3.5 w-3.5 text-[#1a73e8] shrink-0" />
                  <span className="truncate">{activeTenant.namaSekolah}</span>
                </div>
                <p className="font-mono text-[#5f6368] truncate">
                  DB: {activeTenant.firebaseConfig.projectId}
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    selectSchoolCode(null);
                  }}
                  className="text-[#1a73e8] hover:underline font-medium cursor-pointer"
                >
                  Kembali ke Portal Pusat
                </button>
              </div>
            )}
            <Button variant="outline" size="sm" className="w-full" onClick={logout}>
              <LogOut className="h-3.5 w-3.5" />
              Keluar Akun
            </Button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Bar Contract: Breadcrumb on left, concise context on right */}
          <header className="no-print bg-white border-b border-[#dadce0] px-6 lg:px-8 h-16 flex items-center justify-between gap-8 shrink-0">
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-[#202124] whitespace-nowrap">
                Sistem Rapor Kurikulum
              </span>
              <span className="text-[#dadce0]" aria-hidden="true">/</span>
              <span className="text-[#5f6368] truncate">
                {activeNav === 'super_admin' ? 'Super Admin Pusat' : ROLE_LABELS[activeViewRole]}
              </span>
            </div>

            <div className="flex items-center gap-4 text-xs text-[#5f6368] shrink-0">
              <span className="hidden sm:inline whitespace-nowrap">
                {schoolSetting.tempatRapor}, {schoolSetting.tanggalRapor}
              </span>
              <span className="hidden sm:inline text-[#dadce0]" aria-hidden="true">·</span>
              <span className="flex items-center gap-1.5 font-medium text-[#202124] whitespace-nowrap">
                <Users className="h-3.5 w-3.5 text-[#1a73e8]" />
                {profile?.email}
              </span>
            </div>
          </header>

          <main ref={contentRef} className="flex-1 p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
