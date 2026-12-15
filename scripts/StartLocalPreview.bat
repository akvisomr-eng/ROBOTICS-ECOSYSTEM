@echo off
rem ──────────────────────────────────────────────────────────────
rem ROBOTICS ECOSYSTEM — local preview launcher (Windows)
rem ──────────────────────────────────────────────────────────────
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo Python was not found on PATH.
  echo Install Python 3.8+ from https://www.python.org/downloads/
  echo and make sure "Add Python to PATH" is checked during install.
  pause
  exit /b 1
)
start "ROBOTICS ECOSYSTEM Preview" python "serve-preview.py"
timeout /t 2 >nul
start "" "http://127.0.0.1:8765/functions/v1/site/"
