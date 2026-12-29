@echo off
setlocal
cd /d "%~dp0pcCaseAirflow" || exit /b 1
if "%~1"=="" (
  echo Airflow Studio - OpenFOAM menusunden indirdiginiz studio-cfd.json dosyasini bu baslaticiya surukleyin.
  pause
  exit /b 2
)
python -X utf8 studio_cfd.py "%~f1" --run
set "RC=%errorlevel%"
pause
exit /b %RC%
