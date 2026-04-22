$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "Compilando frontend React + Vite..." -ForegroundColor Cyan
Write-Host ""

npm run build

Write-Host ""
Write-Host "Iniciando servidor local del panel signage..." -ForegroundColor Cyan
Write-Host "La web quedara expuesta en toda la red local mediante 0.0.0.0:8080." -ForegroundColor DarkGray
Write-Host ""

node .\server.js
