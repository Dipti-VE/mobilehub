@echo off
REM Builds the React app and serves everything from Flask on http://localhost:5000
cd /d %~dp0frontend
node node_modules\vite\bin\vite.js build || exit /b 1
cd /d %~dp0backend
start http://localhost:5000
python app.py
