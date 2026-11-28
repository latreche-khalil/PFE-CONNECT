# PFE CONNECT — Script de lancement rapide (Windows / Hors-ligne)
$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"

Write-Host "=== PFE CONNECT — Demarrage hors-ligne ===" -ForegroundColor Cyan

if (-not (Test-Path $VenvPython)) {
    Write-Host "Erreur: environnement Python introuvable ($VenvPython)." -ForegroundColor Red
    exit 1
}

$DbFile = Join-Path $BackendDir "pfe_connect.db"
if (-not (Test-Path $DbFile)) {
    Write-Host "Initialisation de la base de donnees (donnees 100% fictives)..." -ForegroundColor Yellow
    Push-Location $BackendDir
    & $VenvPython -m scripts.seed --reset
    & $VenvPython -m scripts.import_catalog_pseudonyms
    & $VenvPython -m scripts.populate_50_professors_120_topics
    & $VenvPython -m scripts.expand_rich_dataset
    & $VenvPython -m scripts.expand_wave2_dataset
    & $VenvPython -m scripts.expand_licence_and_teams
    & $VenvPython -m scripts.seed_department_docs
    Pop-Location
}

Write-Host "Lancement du Backend FastAPI sur http://127.0.0.1:8001 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$BackendDir'; .venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001"

Write-Host "Lancement du Frontend Vite sur http://localhost:5174 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$FrontendDir'; npm run dev"

Start-Sleep -Seconds 3
Start-Process "http://localhost:5174"
Write-Host "Application prete sur http://localhost:5174 !" -ForegroundColor Cyan
