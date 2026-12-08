# ConvertCat Studio — Local Development Launcher (Windows PowerShell)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting ConvertCat Studio Backend (http://localhost:8000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\backend'; .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000"

Write-Host "Starting ConvertCat Studio Frontend (http://localhost:3000)..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\frontend'; npm run dev"
