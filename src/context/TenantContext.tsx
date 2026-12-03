import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AlertTriangle, Building2, RefreshCw, ShieldAlert } from 'lucide-react';
import { switchActiveTenantFirebase } from '../lib/firebase';
import { sanitizeId } from '../lib/utils';
import { fetchSchoolTenantByCode, isTenantExpired } from '../services/tenantService';
import { SchoolTenant } from '../types/rapor';
import { SchoolCrest } from '../components/brand/SchoolCrest';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';

export type TenantConnectionStatus =
  | 'default'
  | 'loading'
  | 'active'
  | 'not_found'
  | 'suspended'
  | 'expired'
  | 'error';

interface TenantContextValue {
  schoolCode: string | null;
  activeTenant: SchoolTenant | null;
  tenantStatus: TenantConnectionStatus;
  tenantSessionKey: string;
  selectSchoolCode: (code: string | null) => void;
  retryLicenseCheck: () => void;
}

const STORAGE_KEY = 'rapor_active_school_code';

const TenantContext = createContext<TenantContextValue | null>(null);

function readInitialSchoolCode(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const urlCode = params.get('sekolah')?.trim();
    if (urlCode) {
      const normalized = sanitizeId(urlCode.toLowerCase());
      localStorage.setItem(STORAGE_KEY, normalized);
      return normalized;
    }
    const saved = localStorage.getItem(STORAGE_KEY)?.trim();
    return saved ? sanitizeId(saved.toLowerCase()) : null;
  } catch {
    return null;
  }
}

function syncUrlAndStorage(code: string | null): void {
  try {
    const url = new URL(window.location.href);
    if (code) {
      localStorage.setItem(STORAGE_KEY, code);
      url.searchParams.set('sekolah', code);
    } else {
      localStorage.removeItem(STORAGE_KEY);
      url.searchParams.delete('sekolah');
    }
    window.history.replaceState({}, '', url.toString());
  } catch {
    // Ignore history errors in restricted frames
  }
}

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const [schoolCode, setSchoolCode] = useState<string | null>(() => readInitialSchoolCode());
  const [activeTenant, setActiveTenant] = useState<SchoolTenant | null>(null);
  const [tenantStatus, setTenantStatus] = useState<TenantConnectionStatus>(() =>
    readInitialSchoolCode() ? 'loading' : 'default'
  );
  const [checkNonce, setCheckNonce] = useState(0);
  const [manualCodeInput, setManualCodeInput] = useState('');

  useEffect(() => {
    let cancelled = false;

    const resolveTenant = async () => {
      if (!schoolCode) {
        switchActiveTenantFirebase(null);
        if (!cancelled) {
          setActiveTenant(null);
          setTenantStatus('default');
        }
        return;
      }

      if (!cancelled) {
        setTenantStatus('loading');
      }

      try {
        const tenant = await fetchSchoolTenantByCode(schoolCode);
        if (cancelled) return;

        if (!tenant) {
          switchActiveTenantFirebase(null);
          setActiveTenant(null);
          setTenantStatus('not_found');
          return;
        }

        if (tenant.status !== 'active') {
          switchActiveTenantFirebase(null);
          setActiveTenant(tenant);
          setTenantStatus('suspended');
          return;
        }

        if (isTenantExpired(tenant.expiresAt)) {
          switchActiveTenantFirebase(null);
          setActiveTenant(tenant);
          setTenantStatus('expired');
          return;
        }

        switchActiveTenantFirebase(tenant.schoolCode, tenant.firebaseConfig);
        setActiveTenant(tenant);
        setTenantStatus('active');
      } catch {
        if (cancelled) return;
        switchActiveTenantFirebase(null);
        setActiveTenant(null);
        setTenantStatus('error');
      }
    };

    void resolveTenant();
    return () => {
      cancelled = true;
    };
  }, [schoolCode, checkNonce]);

  useEffect(() => {
    if (activeTenant && tenantStatus === 'active') {
      document.title = `Sistem Rapor Kurikulum Merdeka — ${activeTenant.namaSekolah}`;
    } else {
      document.title = 'Sistem Rapor Kurikulum Merdeka';
    }
  }, [activeTenant, tenantStatus]);

  const selectSchoolCode = useCallback((code: string | null) => {
    const cleaned = code?.trim() ? sanitizeId(code.trim().toLowerCase()) : null;
    syncUrlAndStorage(cleaned);
    setSchoolCode(cleaned);
    setCheckNonce((n) => n + 1);
  }, []);

  const retryLicenseCheck = useCallback(() => {
    setCheckNonce((n) => n + 1);
  }, []);

  const tenantSessionKey =
    tenantStatus === 'active' && activeTenant
      ? `${activeTenant.schoolCode}_${activeTenant.firebaseConfig.projectId}`
      : 'default';

  const isBlocked =
    tenantStatus === 'not_found' ||
    tenantStatus === 'suspended' ||
    tenantStatus === 'expired' ||
    tenantStatus === 'error';

  return (
    <TenantContext.Provider
      value={{
        schoolCode,
        activeTenant,
        tenantStatus,
        tenantSessionKey,
        selectSchoolCode,
        retryLicenseCheck,
      }}
    >
      {tenantStatus === 'loading' ? (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-md w-full text-center space-y-3">
            <SchoolCrest className="h-12 w-12 mx-auto" />
            <h1 className="text-base font-semibold text-slate-900">
              Memeriksa Lisensi Sekolah...
            </h1>
            <p className="text-xs text-slate-500">
              Menghubungkan kode sekolah <span className="font-mono font-semibold">{schoolCode}</span> dengan server lisensi pusat.
            </p>
          </div>
        </div>
      ) : isBlocked ? (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-lg w-full space-y-5">
            <div className="flex items-start gap-4">
              <div className="h-11 w-11 rounded-xl border border-amber-200 bg-amber-50 flex items-center justify-center shrink-0 text-amber-700">
                {tenantStatus === 'suspended' ? (
                  <ShieldAlert className="h-5 w-5" />
                ) : (
                  <AlertTriangle className="h-5 w-5" />
                )}
              </div>
              <div className="space-y-1">
                <h1 className="text-lg font-semibold text-slate-900">
                  {tenantStatus === 'not_found' && 'Kode Sekolah Tidak Terdaftar'}
                  {tenantStatus === 'suspended' && 'Lisensi Sekolah Ditangguhkan'}
                  {tenantStatus === 'expired' && 'Masa Berlaku Lisensi Berakhir'}
                  {tenantStatus === 'error' && 'Gagal Memverifikasi Lisensi Sekolah'}
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {tenantStatus === 'not_found' && (
                    <>
                      Kode sekolah <span className="font-mono font-semibold text-slate-900">{schoolCode}</span> tidak ditemukan pada registri lisensi pusat.
                    </>
                  )}
                  {tenantStatus === 'suspended' && (
                    <>
                      Akses aplikasi untuk <span className="font-semibold text-slate-900">{activeTenant?.namaSekolah || schoolCode}</span> sedang dinonaktifkan oleh pengelola pusat. Hubungi administrator lisensi untuk mengaktifkan kembali.
                    </>
                  )}
                  {tenantStatus === 'expired' && (
                    <>
                      Lisensi untuk <span className="font-semibold text-slate-900">{activeTenant?.namaSekolah || schoolCode}</span> telah berakhir pada <span className="font-mono font-semibold">{activeTenant?.expiresAt}</span>.
                    </>
                  )}
                  {tenantStatus === 'error' &&
                    'Tidak dapat menghubungi layanan validasi lisensi pusat. Periksa koneksi internet Anda lalu coba lagi.'}
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (manualCodeInput.trim()) {
                  selectSchoolCode(manualCodeInput);
                }
              }}
              className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-200"
            >
              <Input
                placeholder="Masukkan kode sekolah lain..."
                value={manualCodeInput}
                onChange={(e) => setManualCodeInput(e.target.value)}
              />
              <Button type="submit" variant="outline" className="shrink-0 whitespace-nowrap">
                <Building2 className="h-4 w-4" />
                Buka Sekolah
              </Button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={retryLicenseCheck}>
                <RefreshCw className="h-3.5 w-3.5" />
                Cek Ulang Status
              </Button>
              <Button type="button" size="sm" onClick={() => selectSchoolCode(null)}>
                Kembali ke Portal Pusat
              </Button>
            </div>
          </div>
        </div>
      ) : (
        children
      )}
    </TenantContext.Provider>
  );
}

export function useTenant(): TenantContextValue {
  const ctx = useContext(TenantContext);
  if (!ctx) throw new Error('useTenant must be used inside TenantProvider');
  return ctx;
}
