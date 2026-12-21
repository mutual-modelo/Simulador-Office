@echo off
title AMMER - Desinstalar Agente Silencioso Sidecreer
echo Deteniendo y desinstalando AMMER Agente Silencioso Sidecreer...
schtasks /Delete /TN "AMMER_Sidecreer_Agente" /F >nul 2>nul
if exist "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\AMMER_Sidecreer_Agente.lnk" del /F /Q "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\AMMER_Sidecreer_Agente.lnk" >nul 2>nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*AMMER-Sidecreer-Agent*agent.mjs*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }" >nul 2>nul
set "DEST=%LOCALAPPDATA%\AMMER-Sidecreer-Agent"
if exist "%DEST%" rmdir /S /Q "%DEST%"
echo [OK] Agente Silencioso desinstalado de esta PC.
pause
