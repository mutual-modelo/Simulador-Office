@echo off
title AMMER - Instalador Agente Silencioso Sidecreer (Multi-PC)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalar.ps1"
if errorlevel 1 (
  echo.
  echo [ERROR] La instalacion no pudo completarse. Revisa el mensaje anterior.
)
echo.
pause
