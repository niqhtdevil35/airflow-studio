@echo off
setlocal
cd /d "%~dp0" || exit /b 1
echo WSL ve varsayilan Linux dagitimi kontrol ediliyor...
wsl.exe -e true >nul 2>&1
if not "%errorlevel%"=="0" goto missing
wsl.exe -e bash ./run_wsl.sh --check
if not "%errorlevel%"=="0" goto failed
echo [OK] run_simulation_in_wsl.bat ile baslatabilirsiniz.
pause
exit /b 0

:missing
echo WSL varsayilan Linux dagitimini baslatamadi.
choice /c EH /m "Ubuntu kurulumunu baslatmak istiyor musunuz?"
if not "%errorlevel%"=="1" exit /b 1
powershell -NoProfile -Command "Start-Process wsl.exe -ArgumentList '--install -d Ubuntu' -Verb RunAs -ErrorAction Stop"
if errorlevel 1 goto failed
echo Ubuntu kurulumunu tamamlayip bu kontrolu yeniden calistirin.
pause
exit /b 0

:failed
echo [HATA] Kurulum kontrolu basarisiz. README.md dosyasindaki gereksinimleri inceleyin.
pause
exit /b 1
