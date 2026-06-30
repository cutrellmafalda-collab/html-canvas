param(
  [string]$ProjectDir = (Get-Location).Path
)

$ErrorActionPreference = "Stop"
$RootDir = Resolve-Path (Join-Path $PSScriptRoot "..")
if (-not $env:HTML_CANVAS_PORT) {
  $env:HTML_CANVAS_PORT = "43231"
}
$env:HTML_CANVAS_PROJECT_DIR = $ProjectDir

Set-Location $RootDir
if (-not (Test-Path "node_modules\vite")) {
  npm install
}

Write-Host "HTML Canvas: http://127.0.0.1:$env:HTML_CANVAS_PORT/"
Write-Host "HTML Canvas project: $env:HTML_CANVAS_PROJECT_DIR"
npm run dev -- --host 127.0.0.1 --port $env:HTML_CANVAS_PORT --strictPort
