@echo off
chcp 65001 >nul
title أداة روابط الفيديو
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   [!] Node.js مش متسطّب على الجهاز.
  echo       نزله من: https://nodejs.org
  echo.
  pause
  exit /b 1
)

start "" /b cmd /c "timeout /t 2 >nul & start "" http://localhost:4599"
node server.js
pause
