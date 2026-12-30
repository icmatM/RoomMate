@echo off
setlocal
cd /d "%~dp0"
echo RoomMate - Library room booking
node -e "process.exit(Number(process.versions.node.split('.')[0])>=22 ? 0 : 1)" >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 24 LTS from https://nodejs.org/en/download
  echo Close this window after installing, then double-click START.bat again.
  pause
  exit /b 1
)
if not exist "node_modules\.roommate-ready" (
  echo Downloading the app libraries. Internet is needed on first run.
  call npm ci --no-audit --no-fund --ignore-scripts
  if errorlevel 1 (
    echo Setup failed. Check your connection and try again.
    pause
    exit /b 1
  )
  echo installed>node_modules\.roommate-ready
)
node server.js --open
pause
