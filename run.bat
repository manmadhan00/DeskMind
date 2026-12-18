@echo off
title DeskMind - AI Helpdesk
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js 18+ is required: https://nodejs.org && pause && exit /b)
if not exist server\node_modules (echo Installing server packages... & call npm install --prefix server)
if not exist client\node_modules (echo Installing client packages... & call npm install --prefix client)
if not exist client\dist (echo Building the React app... & call npm run build --prefix client)
start "" http://localhost:4000
call npm start --prefix server
pause
