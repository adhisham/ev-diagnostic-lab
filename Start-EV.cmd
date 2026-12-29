@echo off
setlocal
cd /d "%~dp0"
set "PY=python"
if exist "..\.venv\Scripts\python.exe" set "PY=..\.venv\Scripts\python.exe"
if exist ".venv\Scripts\python.exe" set "PY=.venv\Scripts\python.exe"
if not exist "frontend\dist\index.html" (
  pushd frontend
  call npm.cmd run build
  if errorlevel 1 goto failed
  popd
)
echo Open http://127.0.0.1:8000 in your browser. Press Ctrl+C to stop.
"%PY%" -m uvicorn api:app --host 127.0.0.1 --port 8000
if not errorlevel 1 exit /b 0
:failed
echo Check the setup steps in README.md.
pause
