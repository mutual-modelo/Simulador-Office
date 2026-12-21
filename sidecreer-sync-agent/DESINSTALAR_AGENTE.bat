@echo off
chcp 65001 >nul
echo Deteniendo y desinstalando AMMER Agente Silencioso Sidecreer...
schtasks /Delete /TN "AMMER_Sidecreer_Agente" /F >nul 2>nul
wmic process where "CommandLine like '%%AMMER-Sidecreer-Agent%%agent.mjs%%'" call terminate >nul 2>nul
set "DEST=%LOCALAPPDATA%\AMMER-Sidecreer-Agent"
if exist "%DEST%" rmdir /S /Q "%DEST%"
echo [OK] Agente Silencioso desinstalado de esta PC.
pause
