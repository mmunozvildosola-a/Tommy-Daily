@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Install Node.js first.
  pause
  exit /b 1
)
if not exist node_modules\next\package.json (
  echo Installing the web app dependencies...
  call npm ci
  if errorlevel 1 (
    echo Installation failed. Copy the error and ask for help.
    pause
    exit /b 1
  )
)
echo.
echo Open http://localhost:3000 in your browser when Next.js is ready.
echo Leave this window open while using the app. Press Ctrl+C to stop it.
call npm run dev
pause
