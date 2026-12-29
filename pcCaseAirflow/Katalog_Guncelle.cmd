@echo off
setlocal
pushd "%~dp0studio" || exit /b 1
echo Airflow Studio 4 - Donanim kataloglari yenileniyor...
call npm run catalog
if errorlevel 1 (
  echo Guncelleme basarisiz. Python, Node.js, npm ve internet baglantisini kontrol edin.
  popd
  pause
  exit /b 1
)
popd
echo HTML ve Windows uygulamasi guncellendi.
pause
