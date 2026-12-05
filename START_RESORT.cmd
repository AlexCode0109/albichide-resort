@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 24 or newer, then reopen this window.
  pause
  exit /b 1
)
echo Starting Albichide from this extracted folder...
call npm.cmd start
pause
