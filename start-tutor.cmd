@echo off
rem Starts the local tutor helper and opens the app at http://localhost:8787/app/.
cd /d "%~dp0"
set "NODE=node"
where node >nul 2>nul || set "NODE=%ProgramFiles%\nodejs\node.exe"
if not "%NODE%"=="node" if not exist "%NODE%" (
  echo The tutor helper needs Node.js: https://nodejs.org
  pause
  exit /b 1
)
"%NODE%" helper\tutor-helper.js --open
if errorlevel 1 pause
