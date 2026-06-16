param(
  [string]$Remote = "root@72.60.138.218",
  [string]$RemoteAppDir = "/opt/cms-signage",
  [string]$RemotePackage = "/tmp/cms-signage-deploy.tgz",
  [switch]$SkipTypecheck,
  [switch]$KeepPackages
)

$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = Resolve-Path (Join-Path $scriptDir "..")
Set-Location $repoRoot

$npm = if ($IsWindows) { "npm.cmd" } else { "npm" }
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$localPackage = Join-Path ([System.IO.Path]::GetTempPath()) "cms-signage-deploy-$timestamp.tgz"

function Run-Command {
  param(
    [string]$Title,
    [string]$File,
    [string[]]$Arguments
  )

  Write-Host ""
  Write-Host "==> $Title" -ForegroundColor Cyan
  & $File @Arguments
  if ($LASTEXITCODE -ne 0) {
    throw "Fallo: $Title"
  }
}

function Run-Capture {
  param(
    [string]$Title,
    [string]$File,
    [string[]]$Arguments
  )

  Write-Host ""
  Write-Host "==> $Title" -ForegroundColor Cyan
  $output = & $File @Arguments
  if ($LASTEXITCODE -ne 0) {
    throw "Fallo: $Title"
  }
  return $output
}

function Assert-ArchiveIsSafe {
  param([string]$ArchivePath)

  $entries = & tar -tzf $ArchivePath
  if ($LASTEXITCODE -ne 0) {
    throw "No se pudo leer el paquete generado."
  }

  $forbiddenPatterns = @(
    '(^|/)\.env$',
    '^server/\.env$',
    '^server\.js$',
    '(^|/)uploads(/|$)',
    '(^|/)runtime_data(/|$)',
    '(^|/)node_modules(/|$)',
    '(^|/)\.git(/|$)'
  )

  foreach ($entry in $entries) {
    foreach ($pattern in $forbiddenPatterns) {
      if ($entry -match $pattern) {
        throw "Paquete inseguro: contiene '$entry'. Deploy cancelado."
      }
    }
  }

  if (-not ($entries -contains "server/dist/server.js")) {
    throw "Paquete invalido: falta server/dist/server.js. Ejecuta npm run build:server."
  }

  if (-not ($entries -contains "dist/index.html")) {
    throw "Paquete invalido: falta dist/index.html. Ejecuta npm run build."
  }
}

try {
  Write-Host "Deploy CMS -> ${Remote}:$RemoteAppDir" -ForegroundColor Green

  if (-not $SkipTypecheck) {
    Run-Command "typecheck local" $npm @("run", "typecheck")
  }

  Run-Command "build local completo" $npm @("run", "build:all")

  $checkpointCommand = @"
set -e
ts=`$(date -u +%Y%m%d-%H%M%S)
mkdir -p /opt/cms-signage-checkpoints
checkpoint=/opt/cms-signage-checkpoints/cms-signage-`$ts.tar.gz
tar -czf `$checkpoint -C /opt \
  --exclude="cms-signage/.env" \
  --exclude="cms-signage/server/.env" \
  --exclude="cms-signage/node_modules" \
  --exclude="cms-signage/.git" \
  --exclude="cms-signage/uploads" \
  --exclude="cms-signage/runtime_data" \
  --exclude="cms-signage/*.zip" \
  --exclude="cms-signage/dist.backup-*" \
  cms-signage
echo `$checkpoint
"@

  $checkpointOutput = Run-Capture "checkpoint remoto" "ssh" @($Remote, $checkpointCommand)
  $checkpointPath = ($checkpointOutput | Where-Object { $_ -match "^/opt/cms-signage-checkpoints/" } | Select-Object -Last 1)
  if (-not $checkpointPath) {
    throw "No se pudo determinar la ruta del checkpoint remoto."
  }
  Write-Host "Checkpoint: $checkpointPath" -ForegroundColor Yellow

  if (Test-Path $localPackage) {
    Remove-Item -LiteralPath $localPackage -Force
  }

  Run-Command "crear paquete seguro" "tar" @(
    "--exclude=.env",
    "--exclude=server/.env",
    "--exclude=uploads",
    "--exclude=runtime_data",
    "--exclude=node_modules",
    "--exclude=.git",
    "-czf",
    $localPackage,
    "dist",
    "src",
    "server",
    "public",
    "docs",
    "scripts",
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "vite.config.mjs",
    "index.html",
    "AGENTS.md"
  )

  Assert-ArchiveIsSafe $localPackage
  Write-Host "Paquete seguro: $localPackage" -ForegroundColor Green

  Run-Command "subir paquete por scp" "scp" @($localPackage, "${Remote}:$RemotePackage")

  $deployCommand = @"
set -e
cd $RemoteAppDir
rm -rf dist
tar -xzf $RemotePackage -C $RemoteAppDir
test -f server/dist/server.js
rm -rf config database modules routes shared scripts app.js bootstrap.js index.js server.js
cp -a server/dist/. $RemoteAppDir/
systemctl restart cms-signage.service
sleep 3
systemctl is-active cms-signage.service
"@

  Run-Command "aplicar deploy remoto" "ssh" @($Remote, $deployCommand)

  Run-Command "validar /api/health" "ssh" @($Remote, "curl -fsS http://127.0.0.1:8080/api/health")
  Run-Command "validar /api/health/db" "ssh" @($Remote, "curl -fsS http://127.0.0.1:8080/api/health/db")

  $deviceRegisterCode = Run-Capture "validar /device/register incompleto -> 400" "ssh" @(
    $Remote,
    "curl -s -o /tmp/device_register_response.txt -w '%{http_code}' -X POST http://127.0.0.1:8080/device/register -H 'Content-Type: application/json' -d '{}'; rm -f /tmp/device_register_response.txt"
  )
  $deviceRegisterCode = ($deviceRegisterCode | Select-Object -Last 1).Trim()
  if ($deviceRegisterCode -ne "400") {
    throw "/device/register incompleto esperaba 400, recibio $deviceRegisterCode"
  }

  $frontendCode = Run-Capture "validar frontend / -> 200" "ssh" @(
    $Remote,
    "curl -s -o /tmp/frontend_head.txt -w '%{http_code}' -I http://127.0.0.1:8080/; rm -f /tmp/frontend_head.txt"
  )
  $frontendCode = ($frontendCode | Select-Object -Last 1).Trim()
  if ($frontendCode -ne "200") {
    throw "Frontend / esperaba 200, recibio $frontendCode"
  }

  if (-not $KeepPackages) {
    Run-Command "limpiar paquete remoto" "ssh" @($Remote, "rm -f $RemotePackage")
    if (Test-Path $localPackage) {
      Remove-Item -LiteralPath $localPackage -Force
    }
  }

  Write-Host ""
  Write-Host "Deploy completado correctamente." -ForegroundColor Green
  Write-Host "Checkpoint rollback: $checkpointPath" -ForegroundColor Yellow
} catch {
  Write-Host ""
  Write-Host "Deploy fallido: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host "Si el checkpoint se creo, puedes restaurarlo con la guia docs/deploy-servidor-cms.md." -ForegroundColor Yellow
  if (Test-Path $localPackage) {
    Write-Host "Paquete local conservado para diagnostico: $localPackage" -ForegroundColor Yellow
  }
  exit 1
}
