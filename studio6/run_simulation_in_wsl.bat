@echo off
setlocal
cd /d "%~dp0pcCaseAirflow"
call run_simulation_in_wsl.bat %*
