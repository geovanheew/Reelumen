@echo off
chcp 65001 >nul
title Estudio Reelumen
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Falta o Node.js neste computador. Instale em https://nodejs.org e abra este arquivo de novo.
  echo.
  pause
  exit /b 1
)
if not exist "node_modules\three\package.json" (
  echo   Primeira vez: baixando o Three.js...
  call npm install
)
node ferramentas\site\estudio.mjs --janela %*
if errorlevel 1 pause
