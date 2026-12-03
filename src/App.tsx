import React, { useCallback, useEffect, useState } from 'react';
import { Toaster } from 'sonner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { SuperAdminDashboard } from './components/admin/SuperAdminDashboard';
import { LoginView } from './components/auth/LoginView';
import { WaliKelasDashboard } from './components/homeroom/WaliKelasDashboard';
import { AppShell } from './components/layout/AppShell';
import { RaporPreviewModal } from './components/report/RaporPreviewModal';
import { SiswaDashboard } from './components/student/SiswaDashboard';
import { GuruMapelDashboard } from './components/teacher/GuruMapelDashboard';
import { AuthProvider, useAuth } from './context/AuthContext';
import { TenantProvider, useTenant } from './context/TenantContext';
import { CENTRAL_ADMIN_EMAIL } from './lib/firebase';
import { DEFAULT_SCHOOL_SETTING } from './lib/seedData';
import {
  fetchAssessments,
  fetchClasses,
  fetchHomeroomRecords,
  fetchRoleInvites,
  fetchSchoolSetting,
  fetchStudents,
  fetchSubjects,
  fetchTeachers,
} from './services/raporService';
import {
  Assessment,
  HomeroomRecord,
  RoleInvite,
  SchoolClass,
  SchoolSetting,
  Student,
  Subject,
  Teacher,
} from './types/rapor';

function AuthenticatedWorkspace() {
  const { user, profile, activeViewRole, loading, emailVerificationRequired } = useAuth();
  const { activeTenant } = useTenant();
  const isCentralSuperAdmin =
    !activeTenant && user?.email?.toLowerCase() === CENTRAL_ADMIN_EMAIL;
  const [activeNav, setActiveNav] = useState<string>('admin');
  const [dataLoading, setDataLoading] = useState<boolean>(true);

  const [schoolSetting, setSchoolSetting] = useState<SchoolSetting>(DEFAULT_SCHOOL_SETTING);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [homeroomRecords, setHomeroomRecords] = useState<HomeroomRecord[]>([]);
  const [roleInvites, setRoleInvites] = useState<RoleInvite[]>([]);

  const [previewStudent, setPreviewStudent] = useState<Student | null>(null);

  useEffect(() => {
    if (profile) {
      if (isCentralSuperAdmin && activeViewRole === 'admin') {
        setActiveNav('super_admin');
      } else {
        setActiveNav(activeViewRole);
      }
    }
  }, [profile, activeViewRole, isCentralSuperAdmin]);

  const loadAllData = useCallback(async () => {
    if (!user || !profile || !user.emailVerified) return;
    setDataLoading(true);
    try {
      const setting = await fetchSchoolSetting();
      setSchoolSetting(setting);

      const [cls, sub, stu, assess, hr] = await Promise.all([
        fetchClasses(),
        fetchSubjects(),
        fetchStudents(user.email || undefined, profile.role),
        fetchAssessments({
          tahunAjaran: setting.tahunAjaran,
          semester: setting.semester,
          userEmail: user.email || undefined,
          role: profile.role,
        }),
        fetchHomeroomRecords({
          tahunAjaran: setting.tahunAjaran,
          semester: setting.semester,
          userEmail: user.email || undefined,
          role: profile.role,
        }),
      ]);

      setClasses(cls);
      setSubjects(sub);
      setStudents(stu);
      setAssessments(assess);
      setHomeroomRecords(hr);

      if (profile.role === 'admin') {
        const [tch, inv] = await Promise.all([fetchTeachers(), fetchRoleInvites()]);
        setTeachers(tch);
        setRoleInvites(inv);
      }
    } finally {
      setDataLoading(false);
    }
  }, [user, profile]);

  useEffect(() => {
    void loadAllData();
  }, [loadAllData]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-600 font-medium">Memuat sesi Sistem Rapor Kurikulum Merdeka...</div>
      </div>
    );
  }

  if (!user || emailVerificationRequired || !profile) {
    return <LoginView />;
  }

  const effectiveView =
    activeViewRole === 'admin'
      ? activeNav === 'super_admin' && !isCentralSuperAdmin
        ? 'admin'
        : activeNav
      : activeViewRole === 'guru_kelas'
      ? activeNav === 'guru_mapel'
        ? 'guru_mapel'
        : 'guru_kelas'
      : activeViewRole;

  return (
    <>
      <AppShell
        schoolSetting={schoolSetting}
        activeNav={effectiveView}
        onSelectNav={setActiveNav}
      >
        {effectiveView === 'super_admin' && isCentralSuperAdmin && profile.role === 'admin' ? (
          <SuperAdminDashboard onOpenSchoolAdmin={() => setActiveNav('admin')} />
        ) : dataLoading ? (
          <div className="space-y-4">
            <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="grid grid-cols-4 gap-4">
              <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
            <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
          </div>
        ) : (
          <>
            {effectiveView === 'admin' && profile.role === 'admin' && (
              <AdminDashboard
                schoolSetting={schoolSetting}
                classes={classes}
                subjects={subjects}
                teachers={teachers}
                students={students}
                roleInvites={roleInvites}
                onRefresh={loadAllData}
                onPreviewRapor={setPreviewStudent}
              />
            )}

            {effectiveView === 'guru_mapel' && (
              <GuruMapelDashboard
                schoolSetting={schoolSetting}
                classes={classes}
                subjects={subjects}
                students={students}
                assessments={assessments}
                onRefresh={loadAllData}
              />
            )}

            {effectiveView === 'guru_kelas' && (
              <WaliKelasDashboard
                schoolSetting={schoolSetting}
                classes={classes}
                subjects={subjects}
                students={students}
                assessments={assessments}
                homeroomRecords={homeroomRecords}
                onRefresh={loadAllData}
                onPreviewRapor={setPreviewStudent}
              />
            )}

            {effectiveView === 'siswa' && (
              <SiswaDashboard
                schoolSetting={schoolSetting}
                students={students}
                subjects={subjects}
                assessments={assessments}
                homeroomRecords={homeroomRecords}
                onPreviewRapor={setPreviewStudent}
              />
            )}
          </>
        )}
      </AppShell>

      <RaporPreviewModal
        open={Boolean(previewStudent)}
        onOpenChange={(open) => {
          if (!open) setPreviewStudent(null);
        }}
        student={previewStudent}
        schoolClass={classes.find((c) => c.id === previewStudent?.classId)}
        schoolSetting={schoolSetting}
        subjects={subjects}
        assessments={assessments}
        homeroomRecord={homeroomRecords.find((r) => r.studentId === previewStudent?.id)}
      />
    </>
  );
}

function TenantScopedAuthShell() {
  const { tenantSessionKey } = useTenant();
  return (
    <AuthProvider key={tenantSessionKey}>
      <AuthenticatedWorkspace />
      <Toaster position="top-right" richColors />
    </AuthProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TenantProvider>
        <TenantScopedAuthShell />
      </TenantProvider>
    </ErrorBoundary>
  );
}
