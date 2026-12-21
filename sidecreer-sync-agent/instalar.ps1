# AMMER - Instalador Automatico Agente Silencioso Sidecreer (Multi-PC)
# Auto-instala Node.js portable, playwright-core y navegador si faltan.
# Sin privilegios de administrador requeridos.

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$NODE_VERSION = '22.14.0'
$SCRIPT_DIR = Split-Path -Parent $MyInvocation.MyCommand.Path
$DEST = Join-Path $env:LOCALAPPDATA 'AMMER-Sidecreer-Agent'
$NODE_LOCAL_DIR = Join-Path $DEST 'node'
$TASK_NAME = 'AMMER_Sidecreer_Agente'

function Write-Info($msg) { Write-Host "[INFO] $msg" -ForegroundColor Cyan }
function Write-Ok($msg)   { Write-Host "[OK]   $msg" -ForegroundColor Green }
function Write-Warn($msg) { Write-Host "[AVISO] $msg" -ForegroundColor Yellow }
function Write-Err($msg)  { Write-Host "[ERROR] $msg" -ForegroundColor Red }

Write-Host '============================================================================' -ForegroundColor White
Write-Host '  AMMER - Instalador Automatico Agente Silencioso Sidecreer Pagos (v1.1.0)' -ForegroundColor White
Write-Host '  Instala automaticamente todo lo necesario y corre oculto en segundo plano.' -ForegroundColor Gray
Write-Host '============================================================================' -ForegroundColor White
Write-Host ''

# 1. Detener instancia previa si existe
Write-Info 'Verificando si hay una instancia previa del agente...'
try {
    $procs = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
        $_.CommandLine -and $_.CommandLine -like '*AMMER-Sidecreer-Agent*agent.mjs*'
    }
    foreach ($p in $procs) {
        Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
        Write-Ok "Proceso previo detenido (PID $($p.ProcessId))."
    }
} catch {
    # Ignorar si no hay procesos previos
}

# 2. Preparar carpeta de instalacion y copiar archivos del agente
if (-not (Test-Path $DEST)) {
    New-Item -ItemType Directory -Path $DEST -Force | Out-Null
}

foreach ($f in @('package.json', 'agent.mjs', 'EJECUTAR_OCULTO.vbs', 'DESINSTALAR_AGENTE.bat')) {
    $srcFile = Join-Path $SCRIPT_DIR $f
    if (-not (Test-Path $srcFile)) {
        throw "Falta el archivo requerido '$f' junto al instalador. Volve a descomprimir el ZIP completo."
    }
    Copy-Item -Path $srcFile -Destination (Join-Path $DEST $f) -Force
}
Write-Ok "Archivos del agente copiados en $DEST"

# 3. Buscar agente_config.json (o reutilizar config.json previo)
function Get-DownloadsFolders {
    $dirs = New-Object System.Collections.Generic.List[string]
    $dirs.Add($SCRIPT_DIR)
    try {
        $regPath = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders'
        $dlReg = (Get-ItemProperty -Path $regPath -Name '{374DE290-123F-4565-9164-39C4925E46B7}' -ErrorAction SilentlyContinue).'{374DE290-123F-4565-9164-39C4925E46B7}'
        if ($dlReg) {
            $expanded = [Environment]::ExpandEnvironmentVariables($dlReg)
            if (Test-Path $expanded) { $dirs.Add($expanded) }
        }
    } catch {}
    foreach ($cand in @(
        (Join-Path $env:USERPROFILE 'Downloads'),
        (Join-Path $env:USERPROFILE 'Descargas'),
        (Join-Path $env:USERPROFILE 'OneDrive\Downloads'),
        (Join-Path $env:USERPROFILE 'OneDrive\Descargas'),
        (Join-Path $env:USERPROFILE 'Desktop'),
        (Join-Path $env:USERPROFILE 'Escritorio')
    )) {
        if ($cand -and (Test-Path $cand) -and -not $dirs.Contains($cand)) {
            $dirs.Add($cand)
        }
    }
    return $dirs
}

$configSource = $null
$searchDirs = Get-DownloadsFolders
foreach ($dir in $searchDirs) {
    $matches = Get-ChildItem -Path $dir -Filter 'agente_config*.json' -File -ErrorAction SilentlyContinue |
        Sort-Object LastWriteTime -Descending
    foreach ($m in $matches) {
        try {
            $parsed = Get-Content -Path $m.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
            if ($parsed.api_base -and $parsed.agent_token) {
                $configSource = $m.FullName
                break
            }
        } catch {}
    }
    if ($configSource) { break }
}

$existingConfigPath = Join-Path $DEST 'config.json'
$cfgObj = $null
if ($configSource) {
    $cfgObj = Get-Content -Path $configSource -Raw -Encoding UTF8 | ConvertFrom-Json
    Write-Ok "Configuracion encontrada: $configSource"
} elseif (Test-Path $existingConfigPath) {
    $cfgObj = Get-Content -Path $existingConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json
    Write-Ok "Reutilizando configuracion existente en $existingConfigPath"
} else {
    Write-Err 'No se encontro agente_config.json en esta carpeta ni en Descargas.'
    Write-Host '  1. Abri Simulador-Office > Evaluaciones SIDECREER > boton "Agente Silencioso".'
    Write-Host '  2. Genera y descarga el archivo agente_config.json para esta PC.'
    Write-Host '  3. Volve a hacer doble clic en INSTALAR_AGENTE.bat.'
    exit 1
}

# 4. Verificar o instalar Node.js automaticamente (portable, sin admin)
function Test-NodeBinary($nodePath) {
    if (-not $nodePath) { return $false }
    if ($nodePath -ne 'node' -and -not (Test-Path $nodePath)) { return $false }
    try {
        $verOut = & $nodePath -v 2>$null
        if ($verOut -match '^v(\d+)\.') {
            $major = [int]$Matches[1]
            return ($major -ge 18)
        }
    } catch {}
    return $false
}

$nodeExe = $null
$npmCmd = $null

$localNodeExe = Join-Path $NODE_LOCAL_DIR 'node.exe'
$localNpmCmd = Join-Path $NODE_LOCAL_DIR 'npm.cmd'

if (Test-NodeBinary $localNodeExe) {
    $nodeExe = $localNodeExe
    $npmCmd = $localNpmCmd
    Write-Ok "Node.js portable ya presente: $(& $nodeExe -v)"
} else {
    $candidates = @()
    $cmdNode = Get-Command node.exe -ErrorAction SilentlyContinue
    if ($cmdNode) { $candidates += $cmdNode.Source }
    $candidates += (Join-Path $env:ProgramFiles 'nodejs\node.exe')
    if (${env:ProgramFiles(x86)}) {
        $candidates += (Join-Path ${env:ProgramFiles(x86)} 'nodejs\node.exe')
    }
    foreach ($c in $candidates) {
        if (Test-NodeBinary $c) {
            $nodeExe = $c
            $npmCand = Join-Path (Split-Path -Parent $c) 'npm.cmd'
            if (Test-Path $npmCand) { $npmCmd = $npmCand }
            break
        }
    }
}

if ($nodeExe -and $npmCmd) {
    Write-Ok "Node.js detectado: $(& $nodeExe -v) ($nodeExe)"
} else {
    Write-Warn 'No se detecto Node.js >= 18 en esta PC. Descargando Node.js portable automaticamente...'
    $arch = 'x64'
    if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') {
        $arch = 'arm64'
    } elseif (-not [Environment]::Is64BitOperatingSystem) {
        $arch = 'x86'
    }

    $nodeZipName = "node-v$NODE_VERSION-win-$arch.zip"
    $nodeUrl = "https://nodejs.org/dist/v$NODE_VERSION/$nodeZipName"
    $tmpZip = Join-Path $env:TEMP "ammer_$nodeZipName"
    $tmpExtract = Join-Path $env:TEMP "ammer_node_extract_$([Guid]::NewGuid().ToString('N').Substring(0,8))"

    Write-Info "Descargando $nodeUrl (unos 28 MB, espera un momento)..."
    $ProgressPreference = 'SilentlyContinue'
    Invoke-WebRequest -Uri $nodeUrl -OutFile $tmpZip -UseBasicParsing
    $ProgressPreference = 'Continue'

    Write-Info 'Descomprimiendo Node.js portable...'
    if (Test-Path $NODE_LOCAL_DIR) {
        Remove-Item -Path $NODE_LOCAL_DIR -Recurse -Force
    }
    Expand-Archive -Path $tmpZip -DestinationPath $tmpExtract -Force

    $extractedSub = Join-Path $tmpExtract "node-v$NODE_VERSION-win-$arch"
    if (-not (Test-Path $extractedSub)) {
        $firstDir = Get-ChildItem -Path $tmpExtract -Directory | Select-Object -First 1
        $extractedSub = $firstDir.FullName
    }
    Move-Item -Path $extractedSub -Destination $NODE_LOCAL_DIR -Force

    Remove-Item -Path $tmpZip -Force -ErrorAction SilentlyContinue
    Remove-Item -Path $tmpExtract -Recurse -Force -ErrorAction SilentlyContinue

    $nodeExe = $localNodeExe
    $npmCmd = $localNpmCmd
    if (-not (Test-NodeBinary $nodeExe)) {
        throw 'No se pudo inicializar Node.js portable descargado.'
    }
    Write-Ok "Node.js $(& $nodeExe -v) instalado automaticamente en $NODE_LOCAL_DIR"
}

$nodeDir = Split-Path -Parent $nodeExe
$env:PATH = "$nodeDir;$env:PATH"

# 5. Solicitar credenciales locales de Sidecreer Pagos
Write-Host ''
Write-Host 'Ingresa las credenciales locales de Sidecreer Pagos (se guardan SOLO en esta PC):' -ForegroundColor White

$prevUser = if ($cfgObj.PSObject.Properties['sidecreer_user']) { [string]$cfgObj.sidecreer_user } else { '' }
$prevPass = if ($cfgObj.PSObject.Properties['sidecreer_password']) { [string]$cfgObj.sidecreer_password } else { '' }

if ($prevUser) {
    $inUser = Read-Host "Usuario Sidecreer Pagos [$prevUser] (Enter para mantener)"
    if ([string]::IsNullOrWhiteSpace($inUser)) { $inUser = $prevUser }
} else {
    $inUser = Read-Host 'Usuario Sidecreer Pagos (ej. MUTUALMODELO)'
}

if ($prevPass) {
    $inPass = Read-Host 'Clave Sidecreer Pagos (Enter para mantener la guardada)'
    if ([string]::IsNullOrWhiteSpace($inPass)) { $inPass = $prevPass }
} else {
    $inPass = Read-Host 'Clave Sidecreer Pagos'
}

if ([string]::IsNullOrWhiteSpace($inUser) -or [string]::IsNullOrWhiteSpace($inPass)) {
    Write-Err 'Usuario y clave de Sidecreer Pagos son obligatorios.'
    exit 1
}

$cfgObj | Add-Member -NotePropertyName 'sidecreer_user' -NotePropertyValue $inUser.Trim() -Force
$cfgObj | Add-Member -NotePropertyName 'sidecreer_password' -NotePropertyValue $inPass.Trim() -Force

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($existingConfigPath, ($cfgObj | ConvertTo-Json -Depth 10), $utf8NoBom)
Write-Ok 'Credenciales guardadas localmente en config.json.'

# 6. Instalar dependencia playwright-core
Write-Host ''
Write-Info 'Instalando dependencias del agente (playwright-core)...'
Push-Location $DEST
try {
    & $npmCmd install --omit=dev --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) {
        throw "npm install devolvio codigo de error $LASTEXITCODE"
    }
} finally {
    Pop-Location
}
Write-Ok 'Dependencias instaladas correctamente.'

# 7. Verificar Google Chrome o Microsoft Edge; si falta ambos, instalar Chromium automaticamente
$browserPaths = @(
    (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
    (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe'),
    (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe'),
    (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe'),
    (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe')
)
$foundBrowser = $browserPaths | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

if ($foundBrowser) {
    Write-Ok "Navegador detectado en la PC: $foundBrowser"
} else {
    Write-Warn 'No se detecto Google Chrome ni Microsoft Edge. Instalando Chromium automaticamente...'
    $npxCmd = Join-Path $nodeDir 'npx.cmd'
    Push-Location $DEST
    try {
        & $npxCmd playwright-core install chromium
        if ($LASTEXITCODE -ne 0) {
            throw "No se pudo instalar Chromium (codigo $LASTEXITCODE)"
        }
    } finally {
        Pop-Location
    }
    Write-Ok 'Chromium instalado automaticamente.'
}

# 8. Registrar inicio automatico oculto en Windows
Write-Host ''
Write-Info 'Configurando inicio automatico oculto al encender Windows...'
$vbsPath = Join-Path $DEST 'EJECUTAR_OCULTO.vbs'
$taskRegistered = $false

try {
    $tr = "wscript.exe //B `"$vbsPath`""
    & schtasks.exe /Create /TN $TASK_NAME /TR $tr /SC ONLOGON /F | Out-Null
    if ($LASTEXITCODE -eq 0) {
        $taskRegistered = $true
        Write-Ok "Tarea Programada '$TASK_NAME' creada correctamente."
    }
} catch {}

if (-not $taskRegistered) {
    Write-Warn 'No se pudo crear la Tarea Programada (politica de Windows). Usando carpeta Inicio...'
    $startupDir = [Environment]::GetFolderPath('Startup')
    $lnkPath = Join-Path $startupDir "$TASK_NAME.lnk"
    $ws = New-Object -ComObject WScript.Shell
    $sc = $ws.CreateShortcut($lnkPath)
    $sc.TargetPath = 'wscript.exe'
    $sc.Arguments = "//B `"$vbsPath`""
    $sc.WorkingDirectory = $DEST
    $sc.WindowStyle = 7
    $sc.Save()
    Write-Ok "Acceso directo creado en Inicio de Windows: $lnkPath"
}

# 9. Iniciar agente silencioso y verificar que quede corriendo
Write-Info 'Iniciando Agente Silencioso en segundo plano...'
Start-Process -FilePath 'wscript.exe' -ArgumentList "//B `"$vbsPath`"" -WorkingDirectory $DEST -WindowStyle Hidden
Start-Sleep -Seconds 3

$running = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
    $_.CommandLine -and $_.CommandLine -like '*AMMER-Sidecreer-Agent*agent.mjs*'
}

Write-Host ''
if ($running) {
    Write-Host '============================================================================' -ForegroundColor Green
    Write-Host ' [LISTO] El Agente Silencioso ya esta corriendo en esta PC sin ventanas.' -ForegroundColor Green
    Write-Host ' En 10 segundos vas a ver esta PC EN LINEA en Evaluaciones SIDECREER.' -ForegroundColor Green
    Write-Host " Logs locales: $DEST\agent.log" -ForegroundColor Gray
    Write-Host '============================================================================' -ForegroundColor Green
} else {
    Write-Warn 'El agente se inicio pero no se detecto el proceso activo tras 3 segundos.'
    $logFile = Join-Path $DEST 'agent.log'
    if (Test-Path $logFile) {
        Write-Host 'Ultimas lineas de agent.log:' -ForegroundColor Yellow
        Get-Content -Path $logFile -Tail 10
    }
}
