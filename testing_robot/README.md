# Panduan Pengujian Otomatis (Automated Testing Guide)

Direktori ini berisi seluruh infrastruktur pengujian otomatis untuk **Sistem Pengaduan Masyarakat** (Backend Microservices dan Simulasi Client Hybrid).

---

## 1. Prasyarat Sistem (Prerequisites)

Sebelum menjalankan pengujian, pastikan perangkat Anda telah menginstal:
1. **Node.js** (v18 ke atas)
2. **Python** (v3.8 ke atas, untuk menjalankan Robot Framework)
3. **MongoDB** (Berjalan secara lokal di port `27017`)
4. **ActiveMQ** (Berjalan secara lokal dengan Stomp connector di port `61613`)

---

## 2. Instalasi Dependensi

Masuk ke folder `testing_robot` melalui terminal/PowerShell Anda, lalu instal dependensi Node.js dan Python yang diperlukan:

### A. Dependensi Node.js (Jest & Supertest)
```bash
npm install
```

### B. Dependensi Python (Robot Framework)
```bash
pip install robotframework robotframework-requests
```

---

## 3. Cara Menjalankan Pengujian

### Cara Cepat (Otomatis)
Kami telah menyediakan script PowerShell `run_tests.ps1` yang akan mengotomatiskan seluruh rangkaian pengujian. Script ini akan:
1. Menjalankan Unit & Integration Test menggunakan Jest.
2. Memeriksa status port `3000`. Jika microservices belum aktif, script akan otomatis menjalankan `api-gateway`, `auth-service`, dan `complaint-service` di background secara aman.
3. Menjalankan skenario Robot Framework.
4. Melakukan pembersihan (menghentikan server background jika sebelumnya dijalankan oleh script).

Untuk menjalankannya, jalankan perintah berikut di PowerShell (dengan kebijakan bypass script):
```powershell
powershell -ExecutionPolicy Bypass -File .\testing_robot\run_tests.ps1
```

---

## 4. Menjalankan Tes Secara Terpisah (Manual)

Jika Anda ingin menjalankan atau men-debug salah satu pengujian secara mandiri, Anda dapat menggunakan perintah berikut:

### A. Menjalankan Unit & Integration Test (Jest)
Untuk menjalankan tes Jest dan menghasilkan laporan HTML beserta cakupan kode (Code Coverage):
```bash
npm run test:html
```

### B. Menjalankan UI Automation (Robot Framework)
*Pastikan microservices (`api-gateway`, `auth-service`, dan `complaint-service`) sudah berjalan secara manual di port 3000, 3001, dan 3002.*
```bash
python -m robot --outputdir reports/ui_report/ ui/admin_flow.robot
```

---

## 5. Laporan Hasil Pengujian (HTML Reports)

Setelah eksekusi tes selesai, laporan hasil pengujian interaktif dalam format HTML dapat diakses pada folder ini:

1. **Laporan Unit & Integrasi (Jest)**: 
   * Path: `testing_robot/test-report.html`
   * Menampilkan daftar kasus uji Jest yang berhasil atau gagal.
2. **Laporan Code Coverage (Cakupan Kode)**: 
   * Path: `testing_robot/coverage_report/index.html`
   * Laporan interaktif untuk melihat persentase cakupan kode (Target >70%).
3. **Laporan Ringkas Robot Framework**: 
   * Path: `testing_robot/reports/ui_report/report.html`
   * Ringkasan eksekusi skenario uji otomatis.
4. **Log Detil Robot Framework**: 
   * Path: `testing_robot/reports/ui_report/log.html`
   * Log langkah demi langkah dan detail response HTTP untuk setiap request skenario UI/API Client.
