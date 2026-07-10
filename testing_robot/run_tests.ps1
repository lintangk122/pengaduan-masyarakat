# run_tests.ps1
# Script untuk menjalankan seluruh rangkaian pengujian (Unit, Integrasi, UI/API Client) otomatis

# Pindahkan lokasi eksekusi ke folder tempat skrip ini berada (testing_robot)
Set-Location -Path $PSScriptRoot

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   MEMULAI RUNNER PENGUJIAN OTOMATIS (AUTOMATED TESTING)   " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Jalankan Unit and Integration Test (Jest)
Write-Host "`n[STEP 1/3] Menjalankan Unit dan Integration Test menggunakan Jest..." -ForegroundColor Yellow
$jestProcess = Start-Process npm.cmd -ArgumentList "run test:html" -PassThru -NoNewWindow -Wait
$jestExitCode = $jestProcess.ExitCode

if ($jestExitCode -eq 0) {
    Write-Host "[OK] Unit dan Integration Test berhasil diselesaikan (100% PASS)." -ForegroundColor Green
} else {
    Write-Host "[FAIL] Unit dan Integration Test mengalami kegagalan." -ForegroundColor Red
}

# 2. Periksa apakah microservices sedang berjalan
Write-Host "`n[STEP 2/3] Memeriksa status microservices di port 3000..." -ForegroundColor Yellow
$port3000Open = $false
try {
    $socket = New-Object System.Net.Sockets.TcpClient("localhost", 3000)
    $port3000Open = $true
    $socket.Close()
} catch {
    # Port tertutup
}

$spawnedProcesses = @()
if (-not $port3000Open) {
    Write-Host "-> Microservices belum aktif. Menjalankan microservices di background..." -ForegroundColor Cyan
    
    # Jalankan Auth Service
    $authProc = Start-Process node -ArgumentList "index.js" -WorkingDirectory "../auth-service" -WindowStyle Hidden -PassThru
    $spawnedProcesses += $authProc
    
    # Jalankan Complaint Service
    $complaintProc = Start-Process node -ArgumentList "index.js" -WorkingDirectory "../complaint-service" -WindowStyle Hidden -PassThru
    $spawnedProcesses += $complaintProc
    
    # Jalankan API Gateway
    $gatewayProc = Start-Process node -ArgumentList "index.js" -WorkingDirectory "../api-gateway" -WindowStyle Hidden -PassThru
    $spawnedProcesses += $gatewayProc
    
    Write-Host "-> Menunggu 5 detik agar microservices siap menerima request..." -ForegroundColor Cyan
    Start-Sleep -Seconds 5
} else {
    Write-Host "-> Microservices sudah aktif di port 3000. Melewati inisialisasi background." -ForegroundColor Green
}

# 3. Jalankan Robot Framework UI/Client Automation
Write-Host "`n[STEP 3/3] Menjalankan Robot Framework UI/Client Automation..." -ForegroundColor Yellow

$robotProcess = Start-Process python -ArgumentList "-m robot --outputdir reports/ui_report/ ui/admin_flow.robot" -PassThru -NoNewWindow -Wait
$robotExitCode = $robotProcess.ExitCode

# Hentikan microservices jika dijalankan oleh script ini
if ($spawnedProcesses.Count -gt 0) {
    Write-Host "`n[CLEANUP] Menghentikan microservices yang dijalankan di background..." -ForegroundColor Cyan
    foreach ($proc in $spawnedProcesses) {
        try {
            Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
        } catch {}
    }
}

Write-Host "`n==========================================================" -ForegroundColor Cyan
Write-Host "                   SUMMARY HASIL PENGUJIAN                 " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

Write-Host "1. Unit dan Integration Test (Jest): " -NoNewline
if ($jestExitCode -eq 0) { Write-Host "PASS" -ForegroundColor Green } else { Write-Host "FAIL" -ForegroundColor Red }

Write-Host "2. UI/Client Flow (Robot Framework): " -NoNewline
if ($robotExitCode -eq 0) { Write-Host "PASS" -ForegroundColor Green } else { Write-Host "FAIL" -ForegroundColor Red }

Write-Host "`nLaporan hasil pengujian tersedia di:" -ForegroundColor Yellow
Write-Host "- Laporan Unit dan Integrasi (HTML): " -NoNewline; Write-Host "testing_robot/test-report.html" -ForegroundColor Cyan
Write-Host "- Laporan Code Coverage (HTML):    " -NoNewline; Write-Host "testing_robot/coverage_report/index.html" -ForegroundColor Cyan
Write-Host "- Laporan UI Robot (HTML):         " -NoNewline; Write-Host "testing_robot/reports/ui_report/report.html" -ForegroundColor Cyan
Write-Host "- Log Detil UI Robot (HTML):       " -NoNewline; Write-Host "testing_robot/reports/ui_report/log.html" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
