@echo off
REM Starts the Flask API and the React dev server in two windows
start "MobileHub API" cmd /k "cd /d %~dp0backend && python app.py"
start "MobileHub Web" cmd /k "cd /d %~dp0frontend && node node_modules\vite\bin\vite.js"
timeout /t 4 >nul
start http://localhost:5173
