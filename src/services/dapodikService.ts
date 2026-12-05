import { sanitizeId } from '../lib/utils';
import {
  FaseKurikulum,
  SchoolClass,
  SchoolSetting,
  Student,
  Subject,
  SubjectGroup,
  Teacher,
} from '../types/rapor';

export const DAPODIK_BRIDGE_URL = 'http://localhost:5780';

export function generateDapodikBridgeBat(): string {
  const lines = [
    '@echo off',
    'setlocal',
    'title Dapodik Bridge - Sistem Rapor Kurikulum',
    'echo ============================================================',
    'echo   DAPODIK BRIDGE - SISTEM RAPOR KURIKULUM',
    'echo ============================================================',
    'echo.',
    'echo Menyiapkan penghubung lokal di http://localhost:5780 ...',
    'echo Jangan tutup jendela ini selama proses Tarik Data Dapodik.',
    'echo.',
    'set "BAT_SELF=%~f0"',
    'set "PS_FILE=%TEMP%\\DapodikBridge_%RANDOM%.ps1"',
    'set "PS_EXE="',
    'if exist "%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" set "PS_EXE=%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe"',
    'if not defined PS_EXE (',
    '  where powershell.exe >nul 2>&1',
    '  if not errorlevel 1 set "PS_EXE=powershell.exe"',
    ')',
    'if not defined PS_EXE (',
    '  where pwsh.exe >nul 2>&1',
    '  if not errorlevel 1 set "PS_EXE=pwsh.exe"',
    ')',
    'if not defined PS_EXE (',
    '  echo [GAGAL] PowerShell tidak ditemukan di komputer ini.',
    '  echo Aktifkan Windows PowerShell atau instal PowerShell 7, lalu jalankan ulang file ini.',
    '  pause',
    '  exit /b 1',
    ')',
    '"%PS_EXE%" -NoProfile -ExecutionPolicy Bypass -Command "$raw = [System.IO.File]::ReadAllText($env:BAT_SELF, [System.Text.Encoding]::UTF8); $marker = \'#__PS_START__\'; $start = $raw.LastIndexOf($marker); if ($start -lt 0) { exit 1 }; $code = $raw.Substring($start + $marker.Length); [System.IO.File]::WriteAllText($env:PS_FILE, $code, [System.Text.Encoding]::UTF8)"',
    'if not exist "%PS_FILE%" (',
    '  echo [GAGAL] Tidak dapat menyiapkan skrip PowerShell sementara.',
    '  pause',
    '  exit /b 1',
    ')',
    '"%PS_EXE%" -NoProfile -ExecutionPolicy Bypass -File "%PS_FILE%"',
    'del "%PS_FILE%" >nul 2>&1',
    'echo.',
    'pause',
    'goto :eof',
    '#__PS_START__',
    '[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12',
    '$listener = New-Object System.Net.HttpListener',
    '$listener.Prefixes.Add("http://localhost:5780/")',
    'try {',
    '  $listener.Start()',
    '} catch {',
    '  Write-Host "[GAGAL] Port 5780 sedang dipakai atau tidak bisa dibuka: $($_.Exception.Message)" -ForegroundColor Red',
    '  Write-Host "Pastikan tidak ada jendela Dapodik Bridge lain yang masih berjalan." -ForegroundColor Yellow',
    '  exit 1',
    '}',
    '',
    'Write-Host "[AKTIF] Dapodik Bridge berjalan di http://localhost:5780" -ForegroundColor Green',
    'Write-Host "Silakan kembali ke browser, isi NPSN + Token + Alamat Dapodik (mis. http://server-tu:5774), lalu klik Tarik Data." -ForegroundColor Cyan',
    'Write-Host "Tekan Ctrl+C atau tutup jendela ini jika sudah selesai." -ForegroundColor Gray',
    'Write-Host ""',
    '',
    'function Send-BridgeResponse {',
    '  param($Response, [int]$StatusCode, [string]$Body, [string]$Origin)',
    '  $allowOrigin = if ([string]::IsNullOrWhiteSpace($Origin)) { "*" } else { $Origin }',
    '  $Response.StatusCode = $StatusCode',
    '  $Response.Headers["Access-Control-Allow-Origin"] = $allowOrigin',
    '  $Response.Headers["Access-Control-Allow-Methods"] = "GET, OPTIONS"',
    '  $Response.Headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, X-Dapodik-Url, X-Dapodik-Token"',
    '  $Response.Headers["Access-Control-Allow-Private-Network"] = "true"',
    '  $Response.Headers["Vary"] = "Origin"',
    '  if ($StatusCode -eq 204) {',
    '    $Response.Close()',
    '    return',
    '  }',
    '  $Response.ContentType = "application/json; charset=utf-8"',
    '  $bytes = [System.Text.Encoding]::UTF8.GetBytes($Body)',
    '  $Response.ContentLength64 = $bytes.Length',
    '  $Response.OutputStream.Write($bytes, 0, $bytes.Length)',
    '  $Response.Close()',
    '}',
    '',
    '$allowedEndpoints = @("getSekolah", "getRombonganBelajar", "getGtk", "getPesertaDidik", "getPengguna")',
    '',
    'while ($listener.IsListening) {',
    '  try {',
    '    $ctx = $listener.GetContext()',
    '    $req = $ctx.Request',
    '    $res = $ctx.Response',
    '    $origin = $req.Headers["Origin"]',
    '',
    '    if ($req.HttpMethod -eq "OPTIONS") {',
    '      Send-BridgeResponse -Response $res -StatusCode 204 -Body "" -Origin $origin',
    '      continue',
    '    }',
    '',
    '    $path = $req.Url.AbsolutePath',
    '    if ($path -eq "/health") {',
    '      Send-BridgeResponse -Response $res -StatusCode 200 -Body "{""ok"":true,""service"":""dapodik-bridge"",""port"":5780}" -Origin $origin',
    '      continue',
    '    }',
    '',
    '    if ($path -ne "/dapodik") {',
    '      Send-BridgeResponse -Response $res -StatusCode 404 -Body "{""error"":""Endpoint tidak dikenal.""}" -Origin $origin',
    '      continue',
    '    }',
    '',
    '    $endpoint = $req.QueryString["endpoint"]',
    '    $npsn = $req.QueryString["npsn"]',
    '    $target = $req.QueryString["target"]',
    '    if ([string]::IsNullOrWhiteSpace($target)) { $target = "http://localhost:5774" }',
    '    $target = $target.Trim().TrimEnd("/")',
    '',
    '    if ($allowedEndpoints -notcontains $endpoint) {',
    '      Send-BridgeResponse -Response $res -StatusCode 400 -Body "{""error"":""Endpoint Dapodik tidak diizinkan.""}" -Origin $origin',
    '      continue',
    '    }',
    '',
    '    if ($npsn -notmatch "^[a-zA-Z0-9_-]{4,20}$") {',
    '      Send-BridgeResponse -Response $res -StatusCode 400 -Body "{""error"":""NPSN tidak valid.""}" -Origin $origin',
    '      continue',
    '    }',
    '',
    '    if ($target -notmatch "^https?://(localhost|127\\.0\\.0\\.1|[a-zA-Z0-9-]+(\\.local|\\.lan)?|10\\.\\d+\\.\\d+\\.\\d+|192\\.168\\.\\d+\\.\\d+|172\\.(1[6-9]|2\\d|3[0-1])\\.\\d+\\.\\d+)(:\\d{2,5})?$") {',
    '      Send-BridgeResponse -Response $res -StatusCode 400 -Body "{""error"":""URL target harus berupa alamat lokal/LAN (mis. http://localhost:5774 atau http://server-tu:5774).""}" -Origin $origin',
    '      continue',
    '    }',
    '',
    '    $token = $req.Headers["X-Dapodik-Token"]',
    '    if ([string]::IsNullOrWhiteSpace($token)) {',
    '      $authHeader = $req.Headers["Authorization"]',
    '      if ($authHeader -match "^Bearer\\s+(.+)$") {',
    '        $token = $matches[1].Trim()',
    '      }',
    '    }',
    '',
    '    if ([string]::IsNullOrWhiteSpace($token)) {',
    '      Send-BridgeResponse -Response $res -StatusCode 401 -Body "{""error"":""Token Web Service Dapodik belum diisi.""}" -Origin $origin',
    '      continue',
    '    }',
    '',
    '    $dapodikUrl = "$target/WebService/$endpoint`?npsn=$npsn"',
    '    Write-Host "[$(Get-Date -Format \'HH:mm:ss\')] Menarik $endpoint (NPSN: $npsn)..."',
    '',
    '    $wc = New-Object System.Net.WebClient',
    '    $wc.Encoding = [System.Text.Encoding]::UTF8',
    '    $wc.Headers.Add("Authorization", "Bearer $token")',
    '    try {',
    '      $json = $wc.DownloadString($dapodikUrl)',
    '      Send-BridgeResponse -Response $res -StatusCode 200 -Body $json -Origin $origin',
    '    } catch [System.Net.WebException] {',
    '      $errStatus = 502',
    '      $errMsg = $_.Exception.Message',
    '      if ($_.Exception.Response) {',
    '        $errStatus = [int]$_.Exception.Response.StatusCode',
    '        try {',
    '          $sr = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream(), [System.Text.Encoding]::UTF8)',
    '          $rawErr = $sr.ReadToEnd()',
    '          if (-not [string]::IsNullOrWhiteSpace($rawErr)) { $errMsg = $rawErr }',
    '        } catch {}',
    '      }',
    '      $errorBody = @{ error = $errMsg } | ConvertTo-Json -Compress',
    '      Write-Host "[ERROR $errStatus] $errMsg" -ForegroundColor Red',
    '      Send-BridgeResponse -Response $res -StatusCode $errStatus -Body $errorBody -Origin $origin',
    '    } finally {',
    '      $wc.Dispose()',
    '    }',
    '  } catch {',
    '    if (-not $listener.IsListening) { break }',
    '    Write-Host "[PERINGATAN] $($_.Exception.Message)" -ForegroundColor Yellow',
    '  }',
    '}',
  ];

  return lines.join('\r\n') + '\r\n';
}

export function downloadDapodikBridgeBat(): void {
  const content = generateDapodikBridgeBat();
  const blob = new Blob([content], { type: 'application/x-bat;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'DapodikBridge.bat';
  a.click();
  URL.revokeObjectURL(url);
}

export async function checkDapodikBridgeHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${DAPODIK_BRIDGE_URL}/health`, {
      method: 'GET',
      mode: 'cors',
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { ok?: boolean };
    return Boolean(data.ok);
  } catch {
    return false;
  }
}

async function fetchDapodikEndpoint(params: {
  endpoint: 'getSekolah' | 'getRombonganBelajar' | 'getGtk' | 'getPesertaDidik' | 'getPengguna';
  npsn: string;
  token: string;
  targetUrl: string;
}): Promise<Record<string, unknown>[]> {
  const qs = new URLSearchParams({
    endpoint: params.endpoint,
    npsn: params.npsn.trim(),
    target: params.targetUrl.trim() || 'http://localhost:5774',
  });

  let res: Response;
  try {
    res = await fetch(`${DAPODIK_BRIDGE_URL}/dapodik?${qs.toString()}`, {
      method: 'GET',
      mode: 'cors',
      headers: {
        'X-Dapodik-Token': params.token.trim(),
      },
    });
  } catch {
    throw new Error(
      'Tidak dapat menghubungi DapodikBridge.bat di http://localhost:5780. Pastikan file DapodikBridge.bat sudah dijalankan.'
    );
  }

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(`Respons tidak valid dari Dapodik (${res.status}).`);
  }

  if (!res.ok) {
    const msg =
      (typeof parsed.error === 'string' && parsed.error) ||
      (typeof parsed.message === 'string' && parsed.message) ||
      `Gagal menarik ${params.endpoint} (HTTP ${res.status}).`;
    throw new Error(msg);
  }

  const rows = parsed.rows;
  if (Array.isArray(rows)) {
    return rows.filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'));
  }
  if (rows && typeof rows === 'object') {
    return [rows as Record<string, unknown>];
  }
  return [];
}

function strVal(obj: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim()) return val.trim();
    if (typeof val === 'number') return String(val);
  }
  return '';
}

function extractValidEmail(...candidates: Array<string | undefined>): string {
  for (const raw of candidates) {
    const val = (raw || '').trim().toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
      return val;
    }
  }
  return '';
}

function resolveTingkatAndFase(row: Record<string, unknown>): {
  tingkat: number;
  fase: FaseKurikulum;
} {
  const raw = strVal(row, 'tingkat_pendidikan_id', 'tingkat_pendidikan_id_str', 'nama');
  const match = raw.match(/[1-6]/);
  const tingkat = match ? Number(match[0]) : 1;
  const clamped = Math.min(6, Math.max(1, Number.isNaN(tingkat) ? 1 : tingkat));
  const fase: FaseKurikulum = clamped <= 2 ? 'A' : clamped <= 4 ? 'B' : 'C';
  return { tingkat: clamped, fase };
}

function mapDapodikSubjectMeta(
  namaRaw: string,
  statusRaw: string,
  fallbackOrder: number
): { kode: string; nama: string; kelompok: SubjectGroup; urutan: number } {
  const nama = namaRaw.trim();
  const lower = nama.toLowerCase();
  const statusLower = statusRaw.toLowerCase();

  if (lower.includes('agama islam') || lower === 'pai' || lower.includes('pabp')) {
    return { kode: 'PABP', nama, kelompok: 'Wajib', urutan: 1 };
  }
  if (lower.includes('agama kristen')) {
    return { kode: 'PAK', nama, kelompok: 'Wajib', urutan: 1 };
  }
  if (lower.includes('agama katolik')) {
    return { kode: 'PAKAT', nama, kelompok: 'Wajib', urutan: 1 };
  }
  if (lower.includes('agama hindu')) {
    return { kode: 'PAH', nama, kelompok: 'Wajib', urutan: 1 };
  }
  if (lower.includes('agama buddha')) {
    return { kode: 'PAB', nama, kelompok: 'Wajib', urutan: 1 };
  }
  if (lower.includes('agama khonghucu')) {
    return { kode: 'PAKH', nama, kelompok: 'Wajib', urutan: 1 };
  }
  if (lower.includes('pancasila') || lower.includes('ppkn')) {
    return { kode: 'PANCASILA', nama, kelompok: 'Wajib', urutan: 2 };
  }
  if (lower.includes('bahasa indonesia')) {
    return { kode: 'BIND', nama, kelompok: 'Wajib', urutan: 3 };
  }
  if (lower === 'matematika' || lower.startsWith('matematika')) {
    return { kode: 'MTK', nama, kelompok: 'Wajib', urutan: 4 };
  }
  if (lower.includes('ipas') || lower.includes('ilmu pengetahuan alam dan sosial')) {
    return { kode: 'IPAS', nama, kelompok: 'Wajib', urutan: 5 };
  }
  if (lower.includes('ilmu pengetahuan alam') || lower === 'ipa') {
    return { kode: 'IPA', nama, kelompok: 'Wajib', urutan: 5 };
  }
  if (lower.includes('ilmu pengetahuan sosial') || lower === 'ips') {
    return { kode: 'IPS', nama, kelompok: 'Wajib', urutan: 6 };
  }
  if (lower.includes('jasmani') || lower.includes('pjok')) {
    return { kode: 'PJOK', nama, kelompok: 'Wajib', urutan: 6 };
  }
  if (lower.includes('seni musik')) {
    return { kode: 'SENI_MUSIK', nama, kelompok: 'Seni & Budaya', urutan: 7 };
  }
  if (lower.includes('seni tari')) {
    return { kode: 'SENI_TARI', nama, kelompok: 'Seni & Budaya', urutan: 8 };
  }
  if (lower.includes('seni rupa')) {
    return { kode: 'SENI_RUPA', nama, kelompok: 'Seni & Budaya', urutan: 9 };
  }
  if (lower.includes('seni teater')) {
    return { kode: 'SENI_TEATER', nama, kelompok: 'Seni & Budaya', urutan: 10 };
  }
  if (lower.includes('seni budaya') || lower.includes('sbdp')) {
    return { kode: 'SBDP', nama, kelompok: 'Seni & Budaya', urutan: 7 };
  }
  if (lower.includes('bahasa inggris')) {
    return { kode: 'BING', nama, kelompok: 'Muatan Lokal', urutan: 11 };
  }
  if (lower.includes('bahasa jawa')) {
    return { kode: 'BJAWA', nama, kelompok: 'Muatan Lokal', urutan: 12 };
  }

  const kelompok: SubjectGroup =
    statusLower.includes('mulok') ||
    statusLower.includes('lokal') ||
    lower.includes('muatan lokal') ||
    lower.includes('bahasa daerah') ||
    lower.includes('bahasa sunda') ||
    lower.includes('bahasa madura') ||
    lower.includes('bahasa bali')
      ? 'Muatan Lokal'
      : lower.includes('seni')
        ? 'Seni & Budaya'
        : 'Wajib';

  const slugCode = nama
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);

  return {
    kode: slugCode || `MAPEL_${fallbackOrder}`,
    nama,
    kelompok,
    urutan: Math.min(50, Math.max(13, fallbackOrder)),
  };
}

export interface DapodikSyncPreview {
  schoolSetting: SchoolSetting;
  classes: SchoolClass[];
  subjects: Subject[];
  teachers: Teacher[];
  students: Student[];
}

export async function pullDapodikPreview(params: {
  npsn: string;
  token: string;
  dapodikUrl: string;
  currentSetting: SchoolSetting;
  currentSubjects?: Subject[];
  currentTeachers?: Teacher[];
}): Promise<DapodikSyncPreview> {
  const npsn = params.npsn.trim();
  const token = params.token.trim();
  const targetUrl = params.dapodikUrl.trim() || 'http://localhost:5774';

  const [sekolahRows, rombelRows, gtkRows, pdRows, penggunaRows] = await Promise.all([
    fetchDapodikEndpoint({ endpoint: 'getSekolah', npsn, token, targetUrl }),
    fetchDapodikEndpoint({ endpoint: 'getRombonganBelajar', npsn, token, targetUrl }),
    fetchDapodikEndpoint({ endpoint: 'getGtk', npsn, token, targetUrl }),
    fetchDapodikEndpoint({ endpoint: 'getPesertaDidik', npsn, token, targetUrl }),
    fetchDapodikEndpoint({ endpoint: 'getPengguna', npsn, token, targetUrl }).catch(() => []),
  ]);

  const penggunaEmailByPtkId = new Map<string, string>();
  const penggunaEmailByPdId = new Map<string, string>();
  const penggunaEmailByName = new Map<string, string>();

  for (const row of penggunaRows) {
    const email = extractValidEmail(
      strVal(row, 'email', 'email_aktif', 'username', 'akun_belajar_id')
    );
    if (!email) continue;
    const ptkId = strVal(row, 'ptk_id');
    const pdId = strVal(row, 'peserta_didik_id');
    const nama = strVal(row, 'nama').toLowerCase();
    if (ptkId) penggunaEmailByPtkId.set(ptkId, email);
    if (pdId) penggunaEmailByPdId.set(pdId, email);
    if (nama && !penggunaEmailByName.has(nama)) penggunaEmailByName.set(nama, email);
  }

  const sekolah = sekolahRows[0] || {};
  const gtkById = new Map<string, Record<string, unknown>>();
  let kepalaNama = '';
  let kepalaNip = '';

  const teachersById = new Map<string, Teacher>();
  const teacherByPtkId = new Map<string, Teacher>();
  const existingTeachersById = new Map((params.currentTeachers || []).map((t) => [t.id, t]));

  const teachers: Teacher[] = [];
  for (const row of gtkRows) {
    const ptkId = strVal(row, 'ptk_id', 'id');
    const nama = strVal(row, 'nama');
    if (!nama) continue;
    if (ptkId) gtkById.set(ptkId, row);

    const jenisStr = strVal(row, 'jenis_ptk_id_str', 'jenis_ptk').toLowerCase();
    const nip = strVal(row, 'nip');
    const emailRaw = extractValidEmail(
      strVal(row, 'email', 'email_aktif', 'username', 'akun_belajar_id'),
      ptkId ? penggunaEmailByPtkId.get(ptkId) : '',
      penggunaEmailByName.get(nama.toLowerCase())
    );
    const id = sanitizeId(ptkId ? `gtk_${ptkId}` : `gtk_${nama.toLowerCase()}`);

    if (jenisStr.includes('kepala sekolah') && !kepalaNama) {
      kepalaNama = nama;
      kepalaNip = nip;
    }

    const existingTeacher = existingTeachersById.get(id);
    const peran: Teacher['peran'] = jenisStr.includes('kelas')
      ? 'guru_kelas'
      : existingTeacher?.peran || 'guru_mapel';
    const teacherObj: Teacher = {
      id,
      nama,
      nip,
      email: emailRaw || existingTeacher?.email || `${id}@belum-diisi.local`,
      peran,
      kelasIds: [...(existingTeacher?.kelasIds || [])],
      mapelCodes: [...(existingTeacher?.mapelCodes || [])],
    };
    teachers.push(teacherObj);
    teachersById.set(id, teacherObj);
    if (ptkId) teacherByPtkId.set(ptkId, teacherObj);
  }

  const classes: SchoolClass[] = [];
  const rombelIdToClass = new Map<string, SchoolClass>();
  const rombelNameToClass = new Map<string, SchoolClass>();

  const existingSubjectsByCode = new Map<string, Subject>();
  for (const sub of params.currentSubjects || []) {
    existingSubjectsByCode.set(sub.kode.toUpperCase(), sub);
  }
  const subjectMap = new Map<string, Subject>();
  let customSubjectOrder = 13;

  for (const row of rombelRows) {
    const jenisRombel = strVal(row, 'jenis_rombel', 'jenis_rombel_str').toLowerCase();
    // Skip ekstrakurikuler/khusus if labeled clearly as non-reguler
    if (jenisRombel && jenisRombel !== '1' && !jenisRombel.includes('reguler')) {
      continue;
    }

    const namaKelas = strVal(row, 'nama', 'nama_rombel');
    if (!namaKelas) continue;

    const rombelId = strVal(row, 'rombongan_belajar_id', 'id');
    const { tingkat, fase } = resolveTingkatAndFase(row);
    const waliPtkId = strVal(row, 'ptk_id');
    const matchedGtk = waliPtkId ? gtkById.get(waliPtkId) : undefined;
    const waliNama =
      strVal(row, 'ptk_id_str', 'nama_ptk') ||
      (matchedGtk ? strVal(matchedGtk, 'nama') : '') ||
      'Belum Ditentukan';
    const waliNip = matchedGtk ? strVal(matchedGtk, 'nip') : '';

    const classId = sanitizeId(`kelas_${namaKelas.toLowerCase()}`);
    const cls: SchoolClass = {
      id: classId,
      namaKelas,
      fase,
      tingkat,
      waliKelasNama: waliNama,
      waliKelasNip: waliNip,
      tahunAjaran: params.currentSetting.tahunAjaran || '2026/2027',
    };

    classes.push(cls);
    if (rombelId) rombelIdToClass.set(rombelId, cls);
    rombelNameToClass.set(namaKelas.toLowerCase(), cls);

    if (waliPtkId) {
      const waliTeacher = teacherByPtkId.get(waliPtkId);
      if (waliTeacher) {
        const setKelas = new Set(waliTeacher.kelasIds || []);
        setKelas.add(classId);
        waliTeacher.kelasIds = Array.from(setKelas).slice(0, 12);
      }
    }

    const pembelajaranList = Array.isArray(row.pembelajaran)
      ? (row.pembelajaran as Record<string, unknown>[])
      : [];

    for (const pRow of pembelajaranList) {
      if (!pRow || typeof pRow !== 'object') continue;
      const rawMapelNama = strVal(pRow, 'nama_mata_pelajaran', 'mata_pelajaran_id_str');
      if (!rawMapelNama) continue;

      const statusStr = strVal(pRow, 'status_di_kurikulum_str', 'status_di_kurikulum');
      const meta = mapDapodikSubjectMeta(rawMapelNama, statusStr, customSubjectOrder);
      if (meta.urutan >= 13) customSubjectOrder += 1;

      const existingExisting = existingSubjectsByCode.get(meta.kode);
      let subjectObj = subjectMap.get(meta.kode);
      if (!subjectObj) {
        subjectObj = {
          id: existingExisting?.id || sanitizeId(`mapel_${meta.kode}`),
          kode: meta.kode,
          nama: rawMapelNama.slice(0, 120),
          kelompok: existingExisting?.kelompok || meta.kelompok,
          urutan: existingExisting?.urutan || meta.urutan,
          tpDescriptions:
            existingExisting?.tpDescriptions?.length === 10
              ? existingExisting.tpDescriptions
              : Array.from(
                  { length: 10 },
                  (_, i) => existingExisting?.tpDescriptions?.[i] || ''
                ),
          activeClassIds: [...(existingExisting?.activeClassIds || [])],
          ...(existingExisting?.guruMapelUids
            ? { guruMapelUids: existingExisting.guruMapelUids }
            : {}),
        };
        subjectMap.set(meta.kode, subjectObj);
      }

      if (!subjectObj.activeClassIds.includes(classId) && subjectObj.activeClassIds.length < 20) {
        subjectObj.activeClassIds.push(classId);
      }

      const pengajarPtkId = strVal(pRow, 'ptk_id');
      if (pengajarPtkId) {
        const pengajar = teacherByPtkId.get(pengajarPtkId);
        if (pengajar) {
          const mapelSet = new Set(pengajar.mapelCodes || []);
          mapelSet.add(meta.kode);
          pengajar.mapelCodes = Array.from(mapelSet).slice(0, 20);

          const kelasSet = new Set(pengajar.kelasIds || []);
          kelasSet.add(classId);
          pengajar.kelasIds = Array.from(kelasSet).slice(0, 12);
        }
      }
    }
  }

  const subjects = Array.from(subjectMap.values())
    .sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama))
    .slice(0, 50);

  const fallbackClass = classes[0];
  const students: Student[] = [];

  for (let idx = 0; idx < pdRows.length; idx++) {
    const row = pdRows[idx];
    const nama = strVal(row, 'nama');
    if (!nama) continue;

    const rombelId = strVal(row, 'rombongan_belajar_id');
    const namaRombel = strVal(row, 'nama_rombel');
    const matchedClass =
      (rombelId ? rombelIdToClass.get(rombelId) : undefined) ||
      (namaRombel ? rombelNameToClass.get(namaRombel.toLowerCase()) : undefined) ||
      fallbackClass;

    if (!matchedClass) continue;

    const nisn = strVal(row, 'nisn') || `0000${idx + 1}`;
    const nis = strVal(row, 'nipd', 'nis') || nisn;
    const pdId = strVal(row, 'peserta_didik_id');
    const id = sanitizeId(pdId ? `pd_${pdId}` : `stu_${nis}_${nama.toLowerCase()}`);
    const jkRaw = strVal(row, 'jenis_kelamin').toUpperCase();

    students.push({
      id,
      nis,
      nisn,
      nama,
      jenisKelamin: jkRaw === 'P' ? 'P' : 'L',
      tempatLahir: strVal(row, 'tempat_lahir'),
      tanggalLahir: strVal(row, 'tanggal_lahir'),
      agama: strVal(row, 'agama_id_str', 'agama') || 'Islam',
      pendidikanSebelumnya: strVal(row, 'sekolah_asal'),
      alamat: strVal(row, 'alamat_jalan', 'alamat'),
      namaAyah: strVal(row, 'nama_ayah'),
      namaIbu: strVal(row, 'nama_ibu'),
      pekerjaanAyah: strVal(row, 'pekerjaan_ayah_id_str'),
      pekerjaanIbu: strVal(row, 'pekerjaan_ibu_id_str'),
      alamatOrtu: strVal(row, 'alamat_jalan', 'alamat'),
      namaWali: strVal(row, 'nama_wali'),
      pekerjaanWali: strVal(row, 'pekerjaan_wali_id_str'),
      classId: matchedClass.id,
      namaKelas: matchedClass.namaKelas,
      fase: matchedClass.fase,
      userEmail: extractValidEmail(
        strVal(row, 'email', 'email_aktif', 'username'),
        pdId ? penggunaEmailByPdId.get(pdId) : ''
      ),
    });
  }

  const kota = strVal(sekolah, 'kabupaten_kota', 'kota');
  const schoolSetting: SchoolSetting = {
    ...params.currentSetting,
    namaSekolah: strVal(sekolah, 'nama') || params.currentSetting.namaSekolah,
    npsn: strVal(sekolah, 'npsn') || npsn,
    alamat: strVal(sekolah, 'alamat_jalan') || params.currentSetting.alamat,
    kelurahan: strVal(sekolah, 'desa_kelurahan', 'kelurahan') || params.currentSetting.kelurahan,
    kecamatan: strVal(sekolah, 'kecamatan') || params.currentSetting.kecamatan,
    kota: kota || params.currentSetting.kota,
    provinsi: strVal(sekolah, 'provinsi') || params.currentSetting.provinsi,
    kodePos: strVal(sekolah, 'kode_pos') || params.currentSetting.kodePos,
    telepon: strVal(sekolah, 'nomor_telepon', 'telepon') || params.currentSetting.telepon,
    email: strVal(sekolah, 'email') || params.currentSetting.email,
    website: strVal(sekolah, 'website') || params.currentSetting.website,
    kepalaSekolah: kepalaNama || params.currentSetting.kepalaSekolah,
    nipKepalaSekolah: kepalaNip || params.currentSetting.nipKepalaSekolah,
    tempatRapor: kota.replace(/^(Kab\.|Kota)\s+/i, '') || params.currentSetting.tempatRapor,
  };

  return {
    schoolSetting,
    classes,
    subjects,
    teachers,
    students,
  };
}
