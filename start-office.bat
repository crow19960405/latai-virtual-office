@echo off
cd /d "%~dp0"
if not exist node_modules (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo npm install failed. Press any key to exit.
    pause >nul
    exit /b 1
  )
)
echo Starting 3D Virtual Office on http://localhost:8080 ...
start "" http://localhost:8080
node --env-file=.env server/index.js
pause
