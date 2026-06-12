$ErrorActionPreference = "Stop"

$ProjectRoot = "C:\Projects\scatter-react"
$SourceRoot = $PSScriptRoot

Write-Host "Installing Scatter v0.13 Step 3B replacement files..."
Write-Host "Source root: $SourceRoot"
Write-Host "Project root: $ProjectRoot"

if (-not (Test-Path $ProjectRoot)) {
  throw "Project root not found: $ProjectRoot"
}

$Copies = @(
  @{ Source = "src\App.tsx"; Destination = "src\App.tsx" },
  @{ Source = "src\App.css"; Destination = "src\App.css" },
  @{ Source = "src-tauri\src\lib.rs"; Destination = "src-tauri\src\lib.rs" },
  @{ Source = "src-tauri\tauri.conf.json"; Destination = "src-tauri\tauri.conf.json" }
)

foreach ($Copy in $Copies) {
  $SourcePath = Join-Path $SourceRoot $Copy.Source
  $DestinationPath = Join-Path $ProjectRoot $Copy.Destination

  if (-not (Test-Path $SourcePath)) {
    throw "Missing source file: $SourcePath"
  }

  $SourceFull = [System.IO.Path]::GetFullPath($SourcePath)
  $DestinationFull = [System.IO.Path]::GetFullPath($DestinationPath)

  if ($SourceFull -ieq $DestinationFull) {
    throw "Refusing to copy file onto itself. Extract this ZIP outside C:\Projects\scatter-react, then run this script again. File: $SourceFull"
  }

  Copy-Item -Force $SourceFull $DestinationFull
  Write-Host "Copied $($Copy.Destination)"
}

Write-Host ""
Write-Host "Replacement files copied. Verifying..."
Select-String -Path (Join-Path $ProjectRoot "src\App.tsx") -Pattern "Scatter v0.13 Step 3B"
Select-String -Path (Join-Path $ProjectRoot "src\App.css") -Pattern "junkCabinet"
Select-String -Path (Join-Path $ProjectRoot "src\App.tsx") -Pattern "RESET SCATTER"
Select-String -Path (Join-Path $ProjectRoot "src-tauri\src\lib.rs") -Pattern "import_artifact"

Write-Host ""
Write-Host "Next:"
Write-Host "  cd C:\Projects\scatter-react"
Write-Host "  npm run tauri dev"
