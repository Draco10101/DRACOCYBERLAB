@echo off
setlocal
cd /d "%~dp0"

title DRACO10101 Cyber Lab Launcher (Windows 10 x64)

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js 64-bit was not found on PATH.
  echo Install Node.js LTS from https://nodejs.org/ then run this script again.
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo [ERROR] npm was not found on PATH.
  echo Reinstall Node.js LTS from https://nodejs.org/ and restart your terminal.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing web dependencies for first run...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed. Check your internet connection or Node.js version.
    pause
    exit /b 1
  )
)

if /I "%~1"=="--backend" goto start_backend
goto start_web

:start_backend
set "PY_CMD="
where py >nul 2>&1 && set "PY_CMD=py -3"
if not defined PY_CMD (
  where python >nul 2>&1 && set "PY_CMD=python"
)
if not defined PY_CMD (
  echo [WARN] Python 3 was not found. Continuing with browser-only offline mode.
  goto start_web
)
echo Starting optional local Python backend on http://127.0.0.1:8000 ...
start "DRACO10101 Python Backend" /D "%~dp0DRACO10101\autonomous-cyber-lab" cmd /k "%PY_CMD% -m uvicorn app:app --host 127.0.0.1 --port 8000"

:start_web
echo Launching DRACO10101 web app locally at http://127.0.0.1:3000 ...
echo Keep this window open while using the app. Press Ctrl+C to stop.
start "" "http://127.0.0.1:3000"
call npx vite --host 127.0.0.1 --port 3000

endlocal
