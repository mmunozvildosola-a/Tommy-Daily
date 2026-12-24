@echo off
cd /d "%~dp0"
if not exist node_modules\@whiskeysockets\baileys\package.json (
  call npm ci
  if errorlevel 1 (
    echo Installation failed. Close and retry on a reliable network.
    pause
    exit /b 1
  )
)
echo 1. Discover WhatsApp groups (read-only)
echo 2. Identify sender in configured test group
echo 3. Start bot (requires .env configuration)
set /p mode="Choose 1, 2 or 3: "
if "%mode%"=="1" call npm run discover
if "%mode%"=="2" node --env-file-if-exists=.env gateway.mjs --identify
if "%mode%"=="3" call npm start
pause
