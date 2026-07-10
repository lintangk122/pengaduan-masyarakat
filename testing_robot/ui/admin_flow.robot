*** Settings ***
Library           SeleniumLibrary
Library           String

*** Variables ***
${URL}            http://localhost:8082
${BROWSER}        Chrome
${PASSWORD}       password123

*** Test Cases ***
Scenario 1: Register User (Masyarakat)
    [Documentation]    Menguji pendaftaran akun masyarakat baru melalui UI Browser
    # Generate email unik untuk menghindari error duplikat
    ${rand}=    Generate Random String    8    [NUMBERS][LETTERS]
    ${EMAIL_USER}=    Set Variable    user_${rand}@example.com
    Set Suite Variable    ${EMAIL_USER}

    Open Browser    ${URL}    ${BROWSER}
    Maximize Browser Window
    Wait Until Page Contains    Masuk Ke Akun Anda    15s
    
    # Navigasi ke Halaman Register
    Click Element    xpath=//*[contains(text(), "Daftar Sekarang")]
    Wait Until Page Contains    Daftar Akun    10s
    
    # Isi Formulir Register
    Input Text    xpath=//input[@placeholder="Masukkan nama lengkap Anda"]    Masyarakat Robot UI
    Input Text    xpath=//input[@placeholder="Masukkan email aktif"]    ${EMAIL_USER}
    Input Text    xpath=//input[@placeholder="Minimal 6 karakter"]    ${PASSWORD}
    
    # Pilih Role Masyarakat & Klik Daftar
    Click Element    xpath=//*[text()="Masyarakat"]
    Click Element    xpath=//*[text()="Daftar"]
    
    # Tunggu Alert Pendaftaran Sukses
    Alert Should Be Present    Pendaftaran berhasil! Silakan masuk.    action=ACCEPT
    Wait Until Page Contains    Masuk Ke Akun Anda    10s

Scenario 2: Login User (Masyarakat)
    [Documentation]    Menguji proses login masyarakat melalui UI Browser
    Input Text    xpath=//input[@placeholder="Masukkan email Anda"]    ${EMAIL_USER}
    Input Text    xpath=//input[@placeholder="Masukkan kata sandi Anda"]    ${PASSWORD}
    Click Element    xpath=//*[text()="Masuk"]
    Wait Until Page Contains    Masyarakat Robot UI    15s

Scenario 3: Create Complaint
    [Documentation]    Menguji pembuatan pengaduan baru dengan judul unik melalui form pengaduan
    # Generate judul unik untuk menghindari konflik dengan data test sebelumnya
    ${rand_title}=    Generate Random String    8    [NUMBERS][LETTERS]
    ${TITLE_COMPLAINT}=    Set Variable    Jalan Hancur Lebur ${rand_title}
    Set Suite Variable    ${TITLE_COMPLAINT}

    Click Element    xpath=//*[contains(text(), "Buat Laporan")]
    Wait Until Page Contains    Buat Pengaduan Baru    10s
    
    # Isi Judul & Deskripsi
    Input Text    xpath=//input[@placeholder="Tuliskan judul laporan"]    ${TITLE_COMPLAINT}
    Input Text    xpath=//textarea[@placeholder="Tulis detail laporan secara terperinci..."]    Jalan berlubang besar di tengah jalan protokol yang membahayakan pengendara motor.
    
    # Lampirkan Foto Mock untuk Web
    Click Element    xpath=//*[contains(text(), "Pasang Foto Uji Web")]
    Alert Should Be Present    Foto mock berhasil dilampirkan.    action=ACCEPT
    Wait Until Page Contains    ✓ Foto berhasil dilampirkan    10s
    
    # Kirim Laporan
    Click Element    xpath=//*[contains(text(), "Kirim Pengaduan")]
    Alert Should Be Present    Pengaduan berhasil dikirim ke server!    action=ACCEPT
    
    # Kembali ke Daftar Laporan & Cek Keberadaan Laporan Baru
    Wait Until Page Contains    ${TITLE_COMPLAINT}    15s

Scenario 4: Logout User
    [Documentation]    Menguji proses keluar akun masyarakat
    Click Element    xpath=//*[contains(text(), "Keluar")]
    Handle Alert    action=ACCEPT
    Wait Until Page Contains    Masuk Ke Akun Anda    10s

Scenario 5: Register Admin
    [Documentation]    Menguji pendaftaran akun admin baru melalui UI Browser
    # Generate email unik untuk admin
    ${rand}=    Generate Random String    8    [NUMBERS][LETTERS]
    ${EMAIL_ADMIN}=    Set Variable    admin_${rand}@example.com
    Set Suite Variable    ${EMAIL_ADMIN}

    Click Element    xpath=//*[contains(text(), "Daftar Sekarang")]
    Wait Until Page Contains    Daftar Akun    10s
    
    # Isi Formulir Register Admin
    Input Text    xpath=//input[@placeholder="Masukkan nama lengkap Anda"]    Admin Robot UI
    Input Text    xpath=//input[@placeholder="Masukkan email aktif"]    ${EMAIL_ADMIN}
    Input Text    xpath=//input[@placeholder="Minimal 6 karakter"]    ${PASSWORD}
    
    # Pilih Role Admin & Klik Daftar
    Click Element    xpath=//*[text()="Admin"]
    Click Element    xpath=//*[text()="Daftar"]
    
    Alert Should Be Present    Pendaftaran berhasil! Silakan masuk.    action=ACCEPT
    Wait Until Page Contains    Masuk Ke Akun Anda    10s

Scenario 6: Login Admin
    [Documentation]    Menguji proses login admin melalui UI Browser
    Input Text    xpath=//input[@placeholder="Masukkan email Anda"]    ${EMAIL_ADMIN}
    Input Text    xpath=//input[@placeholder="Masukkan kata sandi Anda"]    ${PASSWORD}
    Click Element    xpath=//*[text()="Masuk"]
    Wait Until Page Contains    Admin Robot UI    15s
    Wait Until Page Contains    ${TITLE_COMPLAINT}    15s

Scenario 7: Reply to Complaint (Admin)
    [Documentation]    Menguji admin membalas laporan pengaduan masyarakat yang terdaftar
    Click Element    xpath=//div[contains(., "${TITLE_COMPLAINT}")]//div[text()="Balas Laporan (Terima)"]
    Wait Until Element Is Visible    xpath=//textarea[@placeholder="Ketik balasan untuk pelapor..."]    10s
    
    # Isi balasan admin
    Input Text    xpath=//textarea[@placeholder="Ketik balasan untuk pelapor..."]    Terima kasih atas laporannya. Petugas akan meninjau lokasi besok pagi.
    Click Element    xpath=//*[text()="Kirim Balasan"]
    
    Alert Should Be Present    Laporan berhasil dibalas dan status menjadi Diterima.    action=ACCEPT
    # Memastikan balasan admin terupdate secara visual di card laporan yang bersangkutan
    Wait Until Element Is Visible    xpath=//div[contains(., "${TITLE_COMPLAINT}")]//div[contains(., "Balasan Admin:")]    15s

Scenario 8: Delete Complaint (Admin)
    [Documentation]    Menguji admin menghapus laporan pengaduan
    Click Element    xpath=//div[contains(., "${TITLE_COMPLAINT}")]//div[text()="Hapus Laporan"]
    Handle Alert    action=ACCEPT
    Alert Should Be Present    Laporan berhasil dihapus.    action=ACCEPT
    Wait Until Page Does Not Contain    ${TITLE_COMPLAINT}    15s

Scenario 9: Logout Admin
    [Documentation]    Menguji proses keluar akun admin & menutup browser
    Click Element    xpath=//*[contains(text(), "Keluar")]
    Handle Alert    action=ACCEPT
    Wait Until Page Contains    Masuk Ke Akun Anda    10s
    [Teardown]    Close Browser
