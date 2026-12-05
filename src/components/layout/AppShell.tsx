import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  BookCheck,
  Building2,
  ChevronDown,
  ClipboardList,
  Code2,
  ExternalLink,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
  ShieldCheck,
  X,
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

const CREDLY_PROFILE_URL = 'https://www.credly.com/users/ichwan-adi-prasetyo';
const HELPDESK_WA_URL =
  'https://wa.me/6283100107000?text=Halo%20Helpdesk%20Sistem%20Rapor%20Kurikulum%2C%20saya%20memerlukan%20bantuan.';

export function AppShell({
  schoolSetting,
  activeNav,
  onSelectNav,
  children,
}: AppShellProps) {
  const { user, profile, activeViewRole, setActiveViewRole, logout } = useAuth();
  const { activeTenant, selectSchoolCode } = useTenant();
  const contentRef = useRef<HTMLDivElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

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

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAccountMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const roleNavItems: { id: string; label: string; icon: React.ComponentType<{ className?: string }> }[] = (() => {
    if (activeViewRole === 'admin') {
      return [
        ...(isCentralSuperAdmin
          ? [{ id: 'super_admin', label: 'Super Admin Pusat', icon: ShieldCheck }]
          : []),
        { id: 'admin', label: 'Master Data', icon: Shield },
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
  const userInitial = (profile?.displayName || profile?.email || 'U').charAt(0).toUpperCase();
  const userRoleLabel = isCentralSuperAdmin
    ? 'Super Admin Pusat'
    : ROLE_LABELS[profile?.role || 'siswa'];

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-[#f8f9fa] via-[#f3f7fe] to-[#f6faf7] print:bg-white text-[#202124]">
      {/* Google Vibe Ambient Background Elements */}
      <div
        className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden"
        aria-hidden="true"
      >
        {/* Top-left Google Blue glow */}
        <div className="absolute -top-24 left-[14%] h-[28rem] w-[28rem] rounded-full bg-[#4285f4]/14 blur-3xl" />
        {/* Top-right Google Green glow */}
        <div className="absolute top-[12%] -right-20 h-[24rem] w-[24rem] rounded-full bg-[#34a853]/12 blur-3xl" />
        {/* Bottom-left Google Yellow glow */}
        <div className="absolute -bottom-28 left-[22%] h-[24rem] w-[24rem] rounded-full bg-[#fbbc04]/14 blur-3xl" />
        {/* Bottom-right Google Red glow */}
        <div className="absolute bottom-[10%] right-[14%] h-[20rem] w-[20rem] rounded-full bg-[#ea4335]/10 blur-3xl" />
        {/* Subtle Google Workspace dot matrix */}
        <div className="absolute inset-0 bg-[radial-gradient(rgba(66,133,244,0.12)_1px,transparent_1px)] [background-size:28px_28px] opacity-60" />
      </div>

      {/* Fixed Top Header */}
      <header className="no-print fixed top-0 inset-x-0 z-40 bg-white/90 backdrop-blur-md border-b border-[#dadce0]">
        {/* Subtle 3px Google Spectrum Top Hairline */}
        <div
          className="h-[3px] w-full bg-[linear-gradient(90deg,#4285f4_0%,#4285f4_25%,#ea4335_25%,#ea4335_50%,#fbbc04_50%,#fbbc04_75%,#34a853_75%,#34a853_100%)]"
          aria-hidden="true"
        />

        <div className="h-16 px-3 sm:px-6 flex items-center justify-between gap-3 sm:gap-6">
          {/* Left Zone: Mobile Drawer Toggle + Brand + Breadcrumb */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {/* Mobile Drawer Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden h-10 w-10 rounded-full inline-flex items-center justify-center text-[#5f6368] hover:bg-[#f1f3f4] hover:text-[#202124] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a73e8]"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <div className="flex items-center gap-2.5 text-sm min-w-0">
              <SchoolCrest className="h-8 w-8 shrink-0" />
              <span className="font-semibold text-[#202124] whitespace-nowrap truncate max-w-[140px] sm:max-w-none">
                {activeTenant ? activeTenant.namaSekolah : 'Sistem Rapor Kurikulum'}
              </span>
              <span className="hidden sm:inline text-[#dadce0]" aria-hidden="true">/</span>
              <span className="hidden sm:inline text-[#5f6368] truncate">
                {activeNav === 'super_admin' ? 'Super Admin Pusat' : ROLE_LABELS[activeViewRole]}
              </span>
            </div>
          </div>

          {/* Right Zone: Account Menu */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div ref={accountMenuRef} className="relative flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                aria-expanded={accountMenuOpen}
                aria-label="Menu akun pengguna"
                className="flex items-center gap-2 rounded-full border border-[#dadce0] bg-white hover:bg-[#f8f9fa] pl-1 pr-2.5 py-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a73e8]"
              >
                <div className="h-8 w-8 rounded-full bg-[#e8f0fe] text-[#1967d2] flex items-center justify-center font-semibold text-xs shrink-0">
                  {userInitial}
                </div>
                <div className="hidden md:block text-left min-w-0 max-w-[180px]">
                  <p className="text-xs font-semibold text-[#202124] truncate leading-tight">
                    {profile?.displayName || 'Pengguna'}
                  </p>
                  <p className="text-[11px] text-[#5f6368] truncate leading-tight">
                    {profile?.email}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-[#5f6368] shrink-0" />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-[calc(100%+8px)] w-72 rounded-2xl border border-[#dadce0] bg-white shadow-xl p-3 space-y-3 z-50"
                >
                  <div className="flex items-center gap-3 px-1.5 py-1">
                    <div className="h-10 w-10 rounded-full bg-[#e8f0fe] text-[#1967d2] flex items-center justify-center font-semibold text-sm shrink-0">
                      {userInitial}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#202124] truncate">
                        {profile?.displayName || 'Pengguna'}
                      </p>
                      <p className="text-xs text-[#5f6368] truncate">{profile?.email}</p>
                      <p className="text-[11px] font-medium text-[#1967d2] mt-0.5 truncate">
                        {userRoleLabel}
                      </p>
                    </div>
                  </div>

                  {activeTenant && (
                    <div className="rounded-xl border border-[#dadce0] bg-[#f8f9fa] px-3 py-2.5 text-xs space-y-1.5">
                      <div className="flex items-center gap-1.5 font-medium text-[#202124]">
                        <Building2 className="h-3.5 w-3.5 text-[#1a73e8] shrink-0" />
                        <span className="truncate">{activeTenant.namaSekolah}</span>
                      </div>
                      <p className="font-mono text-[11px] text-[#5f6368] truncate">
                        DB: {activeTenant.firebaseConfig.projectId}
                      </p>
                      {/* <button
                        type="button"
                        onClick={async () => {
                          setAccountMenuOpen(false);
                          await logout();
                          selectSchoolCode(null);
                        }}
                        className="text-[#1a73e8] hover:underline font-medium cursor-pointer"
                      >
                        Kembali ke Portal Pusat
                      </button> */}
                    </div>
                  )}

                  <div className="pt-2 border-t border-[#e8eaed]">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="w-full justify-start text-[#d93025] hover:text-[#b31412] hover:bg-[#fce8e6]/70"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        void logout();
                      }}
                    >
                      <LogOut className="h-4 w-4" />
                      Keluar Akun
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 top-[67px] z-20 bg-slate-950/30 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Fixed Collapsible Left Sidebar */}
      <aside
        className={`no-print fixed top-[67px] bottom-0 left-0 z-30 bg-white/90 backdrop-blur-md border-r border-[#dadce0] flex flex-col justify-between transition-all duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 w-[264px] ${sidebarCollapsed ? 'lg:w-[76px]' : 'lg:w-[264px]'}`}
      >
        <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
          <div
            className={`flex items-center gap-2 ${
              sidebarCollapsed ? 'lg:justify-center' : 'justify-between pl-3 pr-1'
            }`}
          >
            {!sidebarCollapsed && (
              <p className="text-xs font-medium text-[#5f6368] truncate">
                TA {schoolSetting.tahunAjaran} · Semester {schoolSetting.semester}
              </p>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              aria-label={sidebarCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
              title={sidebarCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
              className="hidden lg:inline-flex h-8 w-8 rounded-lg items-center justify-center text-[#5f6368] hover:bg-[#f1f3f4] hover:text-[#202124] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a73e8]"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          <nav className="space-y-1" aria-label="Menu utama">
            {roleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  onClick={() => {
                    onSelectNav(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    sidebarCollapsed ? 'lg:justify-center lg:px-0' : ''
                  } ${
                    isActive
                      ? 'bg-[#e8f0fe] text-[#1967d2] font-semibold'
                      : 'text-[#3c4043] hover:bg-[#f1f3f4] hover:text-[#202124]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#1a73e8]' : 'text-[#5f6368]'}`}
                  />
                  <span className={`truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>

          {profile?.role === 'admin' && (
            <div className="pt-4 border-t border-[#e8eaed] space-y-2">
              <p
                className={`text-xs font-semibold text-[#5f6368] px-1.5 ${
                  sidebarCollapsed ? 'lg:hidden' : ''
                }`}
              >
                Pratinjau Peran
              </p>
              <div className="grid grid-cols-1 gap-1">
                {availableRoles.map((r) => (
                  <button
                    key={r}
                    type="button"
                    title={`Pratinjau: ${ROLE_LABELS[r]}`}
                    aria-label={`Pratinjau: ${ROLE_LABELS[r]}`}
                    onClick={() => {
                      setActiveViewRole(r);
                      onSelectNav(r);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center ${
                      sidebarCollapsed ? 'lg:justify-center lg:px-0' : 'justify-between text-left'
                    } ${
                      activeViewRole === r
                        ? 'bg-[#e8f0fe] text-[#1967d2] border border-[#d2e3fc]'
                        : 'text-[#3c4043] hover:bg-[#f1f3f4]'
                    }`}
                  >
                    <span className={`truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                      {ROLE_LABELS[r]}
                    </span>
                    {sidebarCollapsed ? (
                      <span className="hidden lg:inline text-[11px] font-semibold">
                        {ROLE_LABELS[r].charAt(0)}
                      </span>
                    ) : null}
                    {activeViewRole === r && (
                      <LayoutDashboard
                        className={`h-3.5 w-3.5 shrink-0 text-[#1a73e8] ${
                          sidebarCollapsed ? 'lg:hidden' : ''
                        }`}
                      />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Helpdesk & Tim Dev Links */}
        <div className="shrink-0 p-3 border-t border-[#e8eaed] bg-[#f8f9fa] space-y-1">
          <a
            href={HELPDESK_WA_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="Helpdesk"
            aria-label="Helpdesk"
            onClick={() => setMobileMenuOpen(false)}
            className={`w-full flex items-center rounded-xl text-xs font-medium text-[#3c4043] transition-colors hover:bg-[#e6f4ea] hover:text-[#137333] group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e8e3e] ${
              sidebarCollapsed
                ? 'lg:justify-center lg:h-10 lg:w-10 lg:mx-auto lg:p-0 px-3 py-2.5 gap-2.5 justify-between'
                : 'justify-between gap-2.5 px-3 py-2.5'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <MessageCircle className="h-4 w-4 text-[#1e8e3e] shrink-0" />
              <span className={`font-semibold truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                Helpdesk
              </span>
            </div>
            <ExternalLink
              className={`h-3.5 w-3.5 text-[#5f6368] group-hover:text-[#1e8e3e] shrink-0 ${
                sidebarCollapsed ? 'lg:hidden' : ''
              }`}
            />
          </a>

          <a
            href={CREDLY_PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="Tim Dev"
            aria-label="Tim Dev"
            onClick={() => setMobileMenuOpen(false)}
            className={`w-full flex items-center rounded-xl text-xs font-medium text-[#3c4043] transition-colors hover:bg-[#e8f0fe]/70 hover:text-[#1967d2] group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a73e8] ${
              sidebarCollapsed
                ? 'lg:justify-center lg:h-10 lg:w-10 lg:mx-auto lg:p-0 px-3 py-2.5 gap-2.5 justify-between'
                : 'justify-between gap-2.5 px-3 py-2.5'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Code2 className="h-4 w-4 text-[#1a73e8] shrink-0" />
              <span className={`font-semibold truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                Tim Dev
              </span>
            </div>
            <ExternalLink
              className={`h-3.5 w-3.5 text-[#5f6368] group-hover:text-[#1a73e8] shrink-0 ${
                sidebarCollapsed ? 'lg:hidden' : ''
              }`}
            />
          </a>
        </div>
      </aside>

      {/* Main Content */}
      <div
        className={`relative z-10 pt-[67px] print:pt-0 print:pl-0 transition-[padding] duration-200 ${
          sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-[264px]'
        }`}
      >
        <main ref={contentRef} className="p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
