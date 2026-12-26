<#
.SYNOPSIS
  Builds the backend and creates the cPanel update package.

.DESCRIPTION
  The production backend (api.nextechsystem.com) runs on cPanel/LiteSpeed
  (Phusion Passenger entry: backend/server.js -> dist/server.js) and is NOT
  auto-deployed from GitHub like the Vercel frontend. After every backend
  change you must:
    1. Run this script (creates backend-cpanel-update-<date>.zip in repo root).
    2. In cPanel File Manager, extract the zip OVER the existing backend app
       folder (it contains only dist/, app.js, server.js, package.json,
       package-lock.json, tsconfig.json - the server's .env, data_store/ and
       node_modules/ are preserved).
    3. In cPanel "Setup Node.js App", restart the app.
  Skipping step 2/3 leaves the live API on old code and new endpoints (such as
  /api/admin/cms/advertisements and /api/content/advertisement-popup) return
  "API route not found: ...".

  No new dependencies were added for the advertisement feature, so no
  `npm install` is required on the server for that update. If package.json
  dependencies change, run the install command shown in cPanel before restart.
#>
$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $repoRoot 'backend'
$date = Get-Date -Format 'yyyyMMdd'
$zipName = "backend-cpanel-update-$date.zip"
$zipPath = Join-Path $repoRoot $zipName
$stage = Join-Path ([System.IO.Path]::GetTempPath()) "nextech-cpanel-$date-$PID"
$stageBackend = Join-Path $stage 'backend'

try {
  Push-Location $backend
  npm run build
  if ($LASTEXITCODE -ne 0) { throw "Backend build failed (tsc exit $LASTEXITCODE)" }
  Pop-Location

  New-Item -ItemType Directory -Force -Path $stageBackend | Out-Null
  Copy-Item -Recurse -Path (Join-Path $backend 'dist') -Destination $stageBackend
  foreach ($file in @('app.js', 'server.js', 'package.json', 'package-lock.json', 'tsconfig.json')) {
    Copy-Item -Path (Join-Path $backend $file) -Destination $stageBackend
  }

  if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
  Compress-Archive -Path (Join-Path $stage 'backend') -DestinationPath $zipPath -CompressionLevel Optimal
  Write-Output "Created: $zipPath"
  Write-Output "Next: extract it over the backend app folder in cPanel, then restart the Node.js app."
} finally {
  if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
}
