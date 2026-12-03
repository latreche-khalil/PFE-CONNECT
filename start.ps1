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
    Write-Host "Initialisation de la base de donnees avec le catalogue reel PFE..." -ForegroundColor Yellow
    Push-Location $BackendDir
    & $VenvPython -m alembic upgrade head
    & $VenvPython -m scripts.seed --reset
    & $VenvPython -m scripts.import_real_pfe_catalog
    & $VenvPython -m scripts.purge_demo_data
    & $VenvPython -m scripts.seed_department_docs
    & $VenvPython -c "from app.core.database import SessionLocal; from app.models.entities import SystemConfiguration; from app.core.calendar_rules import PHASE_FLAGS_CONFIG_KEY; db = SessionLocal(); val = {'team_formation_open': False, 'topic_selection_open': False, 'supervisor_selection_open': True, 'defense_scheduling_open': True, 'grading_open': True}; row = db.query(SystemConfiguration).filter_by(key=PHASE_FLAGS_CONFIG_KEY).first(); db.add(SystemConfiguration(key=PHASE_FLAGS_CONFIG_KEY, value=val)) if not row else setattr(row, 'value', val); db.commit(); db.close()"
    Pop-Location
}

Write-Host "Lancement du Backend FastAPI sur http://127.0.0.1:8001 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$BackendDir'; .venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload"

Write-Host "Lancement du Frontend Vite sur http://localhost:5174 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$FrontendDir'; npm run dev"

Start-Sleep -Seconds 3
Start-Process "http://localhost:5174"
Write-Host "Application prete sur http://localhost:5174 !" -ForegroundColor Cyan
