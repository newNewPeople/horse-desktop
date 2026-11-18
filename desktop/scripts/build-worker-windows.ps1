#Requires -Version 5.1
<#
.SYNOPSIS
  Build horse-analysis-worker into desktop/runtime/worker/worker.exe (PyInstaller).
#>
param(
  [string]$Python = "python"
)

$ErrorActionPreference = "Stop"

$Root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$WorkerSrc = Join-Path $Root "horse-analysis-worker"
$OutDir = Join-Path $Root "desktop\runtime\worker"
$Venv = Join-Path $WorkerSrc ".venv-ci"
$DistExe = Join-Path $WorkerSrc "dist\worker.exe"

if (-not (Test-Path $WorkerSrc)) {
  throw "Missing horse-analysis-worker at $WorkerSrc"
}

Write-Host "Creating venv at $Venv ..."
& $Python -m venv $Venv
$Py = Join-Path $Venv "Scripts\python.exe"
$Pip = Join-Path $Venv "Scripts\pip.exe"

& $Pip install --upgrade pip
& $Pip install -r (Join-Path $WorkerSrc "requirements.txt")
& $Pip install "pyinstaller>=6.0"

Write-Host "Running PyInstaller..."
Push-Location $WorkerSrc
try {
  & $Py -m PyInstaller `
    --noconfirm `
    --clean `
    --onefile `
    --name worker `
    --paths $WorkerSrc `
    --hidden-import uvicorn.logging `
    --hidden-import uvicorn.loops `
    --hidden-import uvicorn.loops.auto `
    --hidden-import uvicorn.protocols `
    --hidden-import uvicorn.protocols.http `
    --hidden-import uvicorn.protocols.http.auto `
    --hidden-import uvicorn.protocols.websockets `
    --hidden-import uvicorn.protocols.websockets.auto `
    --hidden-import uvicorn.lifespan `
    --hidden-import uvicorn.lifespan.on `
    --hidden-import app.main `
    --hidden-import app.routers.health `
    --hidden-import app.routers.tasks `
    --hidden-import app.routers.chat `
    (Join-Path $WorkerSrc "app\main_entry.py")
} finally {
  Pop-Location
}

if (-not (Test-Path $DistExe)) {
  throw "PyInstaller did not produce $DistExe"
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
Copy-Item -Force $DistExe (Join-Path $OutDir "worker.exe")
Write-Host "Worker ready at $(Join-Path $OutDir 'worker.exe')"
