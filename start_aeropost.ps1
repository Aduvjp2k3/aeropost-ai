param([int]$Port = 8010)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend = Join-Path $root "backend"
$uvicorn = Join-Path $backend ".venv\Scripts\uvicorn.exe"

if (-not (Test-Path $uvicorn)) {
  Write-Host "Creating Python virtual environment and installing dependencies..." -ForegroundColor Cyan
  python -m venv (Join-Path $backend ".venv")
  & (Join-Path $backend ".venv\Scripts\python.exe") -m pip install -r (Join-Path $backend "requirements.txt")
}

$env:ALLOWED_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:$Port,http://127.0.0.1:$Port"
Set-Location $backend
Write-Host "Launching AeroPost AI v2.7 at http://127.0.0.1:$Port (Swagger: http://127.0.0.1:$Port/docs)" -ForegroundColor Green
Start-Process "http://127.0.0.1:$Port"
& $uvicorn main:app --host 127.0.0.1 --port $Port
