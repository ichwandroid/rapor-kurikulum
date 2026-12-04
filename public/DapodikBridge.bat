@echo off
title Dapodik Bridge - Sistem Rapor Kurikulum Merdeka
echo ============================================================
echo   DAPODIK BRIDGE - SISTEM RAPOR KURIKULUM MERDEKA
echo ============================================================
echo.
echo Menyiapkan penghubung lokal di http://localhost:5780 ...
echo Jangan tutup jendela ini selama proses Tarik Data Dapodik.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -Command "Invoke-Expression (([System.IO.File]::ReadAllText('%~f0', [System.Text.Encoding]::UTF8) -split '#__PS_START__', 2)[1])"
echo.
pause
goto :eof
#__PS_START__
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:5780/")
try {
  $listener.Start()
} catch {
  Write-Host "[GAGAL] Port 5780 sedang dipakai atau tidak bisa dibuka: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host "Pastikan tidak ada jendela Dapodik Bridge lain yang masih berjalan." -ForegroundColor Yellow
  exit 1
}

Write-Host "[AKTIF] Dapodik Bridge berjalan di http://localhost:5780" -ForegroundColor Green
Write-Host "Silakan kembali ke browser, isi NPSN + Token Dapodik, lalu klik Tarik Data." -ForegroundColor Cyan
Write-Host "Tekan Ctrl+C atau tutup jendela ini jika sudah selesai." -ForegroundColor Gray
Write-Host ""

function Send-BridgeResponse {
  param($Response, [int]$StatusCode, [string]$Body, [string]$Origin)
  $allowOrigin = if ([string]::IsNullOrWhiteSpace($Origin)) { "*" } else { $Origin }
  $Response.StatusCode = $StatusCode
  $Response.Headers["Access-Control-Allow-Origin"] = $allowOrigin
  $Response.Headers["Access-Control-Allow-Methods"] = "GET, OPTIONS"
  $Response.Headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, X-Dapodik-Url, X-Dapodik-Token"
  $Response.Headers["Access-Control-Allow-Private-Network"] = "true"
  $Response.Headers["Vary"] = "Origin"
  if ($StatusCode -eq 204) {
    $Response.Close()
    return
  }
  $Response.ContentType = "application/json; charset=utf-8"
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($Body)
  $Response.ContentLength64 = $bytes.Length
  $Response.OutputStream.Write($bytes, 0, $bytes.Length)
  $Response.Close()
}

$allowedEndpoints = @("getSekolah", "getRombonganBelajar", "getGtk", "getPesertaDidik", "getPengguna")

while ($listener.IsListening) {
  try {
    $ctx = $listener.GetContext()
    $req = $ctx.Request
    $res = $ctx.Response
    $origin = $req.Headers["Origin"]

    if ($req.HttpMethod -eq "OPTIONS") {
      Send-BridgeResponse -Response $res -StatusCode 204 -Body "" -Origin $origin
      continue
    }

    $path = $req.Url.AbsolutePath
    if ($path -eq "/health") {
      Send-BridgeResponse -Response $res -StatusCode 200 -Body '{"ok":true,"service":"dapodik-bridge","port":5780}' -Origin $origin
      continue
    }

    if ($path -ne "/dapodik") {
      Send-BridgeResponse -Response $res -StatusCode 404 -Body '{"error":"Endpoint tidak dikenal."}' -Origin $origin
      continue
    }

    $endpoint = $req.QueryString["endpoint"]
    $npsn = $req.QueryString["npsn"]
    $target = $req.QueryString["target"]
    if ([string]::IsNullOrWhiteSpace($target)) { $target = "http://localhost:5774" }
    $target = $target.Trim().TrimEnd("/")

    if ($allowedEndpoints -notcontains $endpoint) {
      Send-BridgeResponse -Response $res -StatusCode 400 -Body '{"error":"Endpoint Dapodik tidak diizinkan."}' -Origin $origin
      continue
    }

    if ($npsn -notmatch "^[a-zA-Z0-9_-]{4,20}$") {
      Send-BridgeResponse -Response $res -StatusCode 400 -Body '{"error":"NPSN tidak valid."}' -Origin $origin
      continue
    }

    if ($target -notmatch "^https?://(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d{2,5})?$") {
      Send-BridgeResponse -Response $res -StatusCode 400 -Body '{"error":"URL target harus berupa alamat lokal/LAN (localhost atau IP lokal sekolah)."}' -Origin $origin
      continue
    }

    $token = $req.Headers["X-Dapodik-Token"]
    if ([string]::IsNullOrWhiteSpace($token)) {
      $authHeader = $req.Headers["Authorization"]
      if ($authHeader -match "^Bearer\s+(.+)$") {
        $token = $matches[1].Trim()
      }
    }

    if ([string]::IsNullOrWhiteSpace($token)) {
      Send-BridgeResponse -Response $res -StatusCode 401 -Body '{"error":"Token Web Service Dapodik belum diisi."}' -Origin $origin
      continue
    }

    $dapodikUrl = "$target/WebService/$endpoint`?npsn=$npsn"
    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Menarik $endpoint (NPSN: $npsn)..."

    $wc = New-Object System.Net.WebClient
    $wc.Encoding = [System.Text.Encoding]::UTF8
    $wc.Headers.Add("Authorization", "Bearer $token")
    try {
      $json = $wc.DownloadString($dapodikUrl)
      Send-BridgeResponse -Response $res -StatusCode 200 -Body $json -Origin $origin
    } catch [System.Net.WebException] {
      $errStatus = 502
      $errMsg = $_.Exception.Message
      if ($_.Exception.Response) {
        $errStatus = [int]$_.Exception.Response.StatusCode
        try {
          $sr = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream(), [System.Text.Encoding]::UTF8)
          $rawErr = $sr.ReadToEnd()
          if (-not [string]::IsNullOrWhiteSpace($rawErr)) { $errMsg = $rawErr }
        } catch {}
      }
      $safeErr = ($errMsg -replace "\\", "\\\\" -replace '"', '\"' -replace "[\r\n]+", " ")
      Write-Host "[ERROR $errStatus] $safeErr" -ForegroundColor Red
      Send-BridgeResponse -Response $res -StatusCode $errStatus -Body "{""error"":""$safeErr""}" -Origin $origin
    } finally {
      $wc.Dispose()
    }
  } catch {
    if (-not $listener.IsListening) { break }
    Write-Host "[PERINGATAN] $($_.Exception.Message)" -ForegroundColor Yellow
  }
}
