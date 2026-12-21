@echo off
chcp 65001 >nul
title AMMER — Instalador Agente Silencioso Sidecreer (Multi-PC)
echo ============================================================================
echo   AMMER — Instalador Agente Silencioso Sidecreer Pagos (v1.0.0)
echo   Corre 100%% oculto en segundo plano usando el Google Chrome de esta PC.
echo ============================================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] No se detecto Node.js instalado en esta PC.
  echo Instala Node.js LTS desde https://nodejs.org y volve a ejecutar este instalador.
  pause
  exit /b 1
)

set "DEST=%LOCALAPPDATA%\AMMER-Sidecreer-Agent"
if not exist "%DEST%" mkdir "%DEST%"

copy /Y "%~dp0package.json" "%DEST%\package.json" >nul
copy /Y "%~dp0agent.mjs" "%DEST%\agent.mjs" >nul
copy /Y "%~dp0EJECUTAR_OCULTO.vbs" "%DEST%\EJECUTAR_OCULTO.vbs" >nul
copy /Y "%~dp0DESINSTALAR_AGENTE.bat" "%DEST%\DESINSTALAR_AGENTE.bat" >nul

if exist "%~dp0agente_config.json" (
  copy /Y "%~dp0agente_config.json" "%DEST%\agente_config.json" >nul
  echo [OK] Archivo agente_config.json detectado.
) else if exist "%USERPROFILE%\Downloads\agente_config.json" (
  copy /Y "%USERPROFILE%\Downloads\agente_config.json" "%DEST%\agente_config.json" >nul
  echo [OK] Archivo agente_config.json encontrado automaticamente en Descargas.
) else (
  echo [AVISO] No se encontro agente_config.json en esta carpeta ni en Descargas.
  echo Descargalo desde Simulador-Office ^> Evaluaciones SIDECREER ^> Agente Silencioso
  echo y copialo junto a este archivo antes de continuar.
  pause
  exit /b 1
)

echo.
echo Ingresa las credenciales locales de Sidecreer Pagos (se guardan SOLO en esta PC):
set /p SC_USER="Usuario Sidecreer Pagos (ej. MUTUALMODELO): "
set /p SC_PASS="Clave Sidecreer Pagos: "

node -e "const fs=require('fs'),p=process.argv[1],src=JSON.parse(fs.readFileSync(p+'\\agente_config.json','utf8'));src.sidecreer_user=process.argv[2].trim();src.sidecreer_password=process.argv[3].trim();fs.writeFileSync(p+'\\config.json',JSON.stringify(src,null,2),'utf8');fs.unlinkSync(p+'\\agente_config.json');" "%DEST%" "%SC_USER%" "%SC_PASS%"

echo.
echo Instalando dependencia liviana (playwright-core, sin descargar navegadores)...
pushd "%DEST%"
call npm install --omit=dev --no-audit --no-fund
popd

echo.
echo Registrando inicio automatico oculto en Windows (Tarea Programada)...
schtasks /Create /TN "AMMER_Sidecreer_Agente" /TR "wscript.exe //B \"%DEST%\EJECUTAR_OCULTO.vbs\"" /SC ONLOGON /F >nul

echo Iniciando Agente Silencioso en segundo plano...
start "" wscript.exe //B "%DEST%\EJECUTAR_OCULTO.vbs"

echo.
echo ============================================================================
echo [LISTO] El Agente Silencioso ya esta corriendo en esta PC sin ventanas.
echo En 10 segundos vas a ver esta PC EN LINEA en Evaluaciones SIDECREER.
echo Logs locales: %DEST%\agent.log
echo ============================================================================
pause
