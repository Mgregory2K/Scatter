$ProjectRoot = "C:\Projects\scatter-react"

Write-Host "Installing Scatter v0.13 Step 1 replacement files..."
Write-Host "Project root: $ProjectRoot"

Copy-Item -Force ".\src\App.tsx" (Join-Path $ProjectRoot "src\App.tsx")
Copy-Item -Force ".\src\App.css" (Join-Path $ProjectRoot "src\App.css")
Copy-Item -Force ".\src-tauri\src\lib.rs" (Join-Path $ProjectRoot "src-tauri\src\lib.rs")
Copy-Item -Force ".\src-tauri\tauri.conf.json" (Join-Path $ProjectRoot "src-tauri\tauri.conf.json")

Write-Host ""
Write-Host "Installed replacement files."
Write-Host "Next:"
Write-Host "  cd C:\Projects\scatter-react"
Write-Host "  npm run tauri dev"
