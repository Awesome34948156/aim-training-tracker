@echo off
title Aim Tracker
cd /d "%~dp0"
rem Open the dashboard shortly after the server starts listening.
start "" /min cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:4173"
node server.js
if errorlevel 1 pause
