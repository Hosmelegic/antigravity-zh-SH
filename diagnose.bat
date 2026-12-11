@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo ==========================================
echo  Antigravity Chinese UI - diagnostic mode
echo ==========================================
echo.
where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js not found in PATH.
  pause
  exit /b 1
)
node "launcher.js" --ask
echo.
pause