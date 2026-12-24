#Requires -Version 5.1
<#
.SYNOPSIS
  Download portable PostgreSQL for Windows into desktop/runtime/pgsql.

.NOTES
  Run on Windows (or GitHub Actions windows-latest). Requires network access on first run.
  Reuses zip under $env:TEMP\horse-desktop-pgsql when present (CI cache friendly).
#>
param(
  [string]$PostgresVersion = "16.6-1",
  [string]$OutDir = ""
)

$ErrorActionPreference = "Stop"

$Root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
if (-not $OutDir) {
  $OutDir = Join-Path $Root "desktop\runtime\pgsql"
}

$ZipName = "postgresql-$PostgresVersion-windows-x64-binaries.zip"
$Urls = @(
  "https://get.enterprisedb.com/postgresql/$ZipName",
  # Fallback mirror used by some CI environments when the primary CDN flaps
  "https://sbp.enterprisedb.com/getfile.jsp?fileid=postgresql-$PostgresVersion-windows-x64-binaries.zip"
)

$Temp = Join-Path $env:TEMP "horse-desktop-pgsql"
$ZipPath = Join-Path $Temp $ZipName

New-Item -ItemType Directory -Force -Path $Temp | Out-Null
New-Item -ItemType Directory -Force -Path (Split-Path $OutDir) | Out-Null

if (-not (Test-Path $ZipPath) -or (Get-Item $ZipPath).Length -lt 1MB) {
  $downloaded = $false
  foreach ($Url in $Urls) {
    try {
      Write-Host "Downloading $Url ..."
      Invoke-WebRequest -Uri $Url -OutFile $ZipPath -UseBasicParsing
      if ((Test-Path $ZipPath) -and (Get-Item $ZipPath).Length -ge 1MB) {
        $downloaded = $true
        break
      }
    } catch {
      Write-Host "Download failed from $Url : $($_.Exception.Message)"
    }
  }
  if (-not $downloaded) {
    throw "Failed to download PostgreSQL binaries ($ZipName) from all mirrors"
  }
} else {
  Write-Host "Using cached zip: $ZipPath"
}

Write-Host "Extracting..."
$ExtractRoot = Join-Path $Temp "extract"
if (Test-Path $ExtractRoot) {
  Remove-Item -Recurse -Force $ExtractRoot
}
New-Item -ItemType Directory -Force -Path $ExtractRoot | Out-Null
Expand-Archive -Path $ZipPath -DestinationPath $ExtractRoot -Force

$Extracted = Join-Path $ExtractRoot "pgsql"
if (-not (Test-Path (Join-Path $Extracted "bin\pg_ctl.exe"))) {
  $Extracted = Get-ChildItem $ExtractRoot -Directory -Recurse -ErrorAction SilentlyContinue |
    Where-Object { Test-Path (Join-Path $_.FullName "bin\pg_ctl.exe") } |
    Select-Object -First 1 -ExpandProperty FullName
}
if (-not $Extracted) {
  throw "Could not find pgsql/bin/pg_ctl.exe in extracted archive"
}

if (Test-Path $OutDir) {
  Remove-Item -Recurse -Force $OutDir
}
Move-Item -Path $Extracted -Destination $OutDir

# Desktop runtime only needs server binaries (bin/lib/share). Drop GUI/docs so
# Next.js typecheck and electron-builder do not ingest pgAdmin sources.
$UnusedDirs = @("pgAdmin 4", "doc", "include", "StackBuilder")
foreach ($Name in $UnusedDirs) {
  $UnusedPath = Join-Path $OutDir $Name
  if (Test-Path $UnusedPath) {
    Write-Host "Removing unused PostgreSQL component: $Name"
    Remove-Item -Recurse -Force $UnusedPath
  }
}

Write-Host "PostgreSQL ready at $OutDir"

$WorkerDir = Join-Path $Root "desktop\runtime\worker"
New-Item -ItemType Directory -Force -Path $WorkerDir | Out-Null
if (-not (Test-Path (Join-Path $WorkerDir "worker.exe"))) {
  Write-Host "NOTE: Place worker.exe into $WorkerDir before packaging (CI runs build-worker-windows.ps1)."
}

Write-Host "Done."
