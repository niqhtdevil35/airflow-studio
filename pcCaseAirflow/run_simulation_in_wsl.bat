@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "LAYOUT=%~1"
if not defined LAYOUT set "LAYOUT=custom_personal"
set "RUN=%LAYOUT%"
if "%~2"=="dust" set "RUN=%LAYOUT%_dust"
echo OpenFOAM: "%RUN%"
wsl.exe -u root -e bash ./run_wsl.sh "%LAYOUT%" "%~2"
set "RC=%errorlevel%"
if not "%RC%"=="0" (
    echo [HATA] WSL kurulumunu ve "runs\%RUN%\log.*" kayitlarini kontrol edin.
) else (
    echo [OK] Simulasyon bitti. Raporlar: results\
)
pause
exit /b %RC%
