@echo off
setlocal enabledelayedexpansion

REM Navigate to the script directory
cd /d "%~dp0"

REM Start Python HTTP server in background
start "" python -m http.server 8000 >nul 2>&1

REM Wait a moment for server to start
timeout /t 1 /nobreak >nul 2>&1

REM Open default browser to localhost
start http://localhost:8000

REM Keep window open briefly for feedback
echo.
echo myTV app opened in browser at http://localhost:8000
echo Close this window or press any key to continue...
pause >nul

endlocal
exit /b 0
