@echo off
cd /d "%~dp0"
if not exist "node_modules\express\package.json" (
  echo Run START.bat first to install the dependencies.
  pause
  exit /b 1
)
echo Running RoomMate tests on temporary data...
call npm test
pause
