@echo off
setlocal
title Outsider - Local Launcher
cd /d "%~dp0"

set "PORT=8787"
set "URL=http://127.0.0.1:%PORT%/"
set "SERVER_DIR=%~dp0server"

if /i "%~1"=="start"  goto ACT_START_OPEN
if /i "%~1"=="only"   goto ACT_START_ONLY
if /i "%~1"=="stop"   goto ACT_STOP
if /i "%~1"=="status" goto ACT_STATUS

goto ACT_START_OPEN

:FIND_NODE
set "NODE_EXE="
for /f "delims=" %%i in ('where node 2^>nul') do set "NODE_EXE=%%i"
if defined NODE_EXE goto :eof
for /f "delims=" %%v in ('dir /b /ad /o-n "%USERPROFILE%\.workbuddy\binaries\node\versions" 2^>nul') do (
    if exist "%USERPROFILE%\.workbuddy\binaries\node\versions\%%v\node.exe" (
        set "NODE_EXE=%USERPROFILE%\.workbuddy\binaries\node\versions\%%v\node.exe"
        goto :eof
    )
)
goto :eof

:IS_RUNNING
powershell -NoProfile -Command "try { $r = Invoke-RestMethod -Uri '%URL%api/server-info' -TimeoutSec 2; if ($r.app -eq 'outsider' -or ($null -ne $r.addresses -and $null -ne $r.publicUrl)) { exit 0 } else { exit 1 } } catch { exit 1 }"
exit /b %errorlevel%

:SLEEP1
ping -n 2 127.0.0.1 >nul
goto :eof

:DO_START
call :FIND_NODE
if not defined NODE_EXE (
    echo [ERROR] Node.js not found. Install Node.js first.
    pause
    exit /b 1
)
call :IS_RUNNING
if %errorlevel%==0 (
    echo [INFO] Server is already running.
    exit /b 0
)
netstat -ano | findstr ":%PORT%" | findstr "LISTENING" >nul
if %errorlevel%==0 (
    echo [ERROR] Port %PORT% is used by another service.
    pause
    exit /b 1
)
for %%N in ("%NODE_EXE%") do set "NODE_DIR=%%~dpN"
set "PATH=%NODE_DIR%;%PATH%"
if not exist "%SERVER_DIR%\node_modules\ws\package.json" (
    echo Installing server dependencies...
    pushd "%SERVER_DIR%"
    call npm ci --omit=dev
    if errorlevel 1 (
        popd
        echo [ERROR] Dependency install failed. Check network and retry.
        pause
        exit /b 1
    )
    popd
)
if not exist "%SERVER_DIR%\data" mkdir "%SERVER_DIR%\data"
echo Starting local server...
powershell -NoProfile -WindowStyle Hidden -Command "Start-Process -FilePath '%NODE_EXE%' -ArgumentList 'server.js' -WorkingDirectory '%SERVER_DIR%' -WindowStyle Hidden -RedirectStandardOutput '%SERVER_DIR%\data\startup.log' -RedirectStandardError '%SERVER_DIR%\data\startup-error.log'"
set /a tries=0
:WAIT_LOOP
call :IS_RUNNING
if %errorlevel%==0 exit /b 0
set /a tries+=1
if %tries% GEQ 30 (
    echo [ERROR] Startup timeout. Check server\server.js manually.
    pause
    exit /b 1
)
call :SLEEP1
goto WAIT_LOOP

:ACT_START_OPEN
call :DO_START
if %errorlevel%==0 (
    echo [READY] Opening game: %URL%
    start "" "%URL%"
)
goto END

:ACT_START_ONLY
call :DO_START
if %errorlevel%==0 echo [READY] Server running at %URL%
goto END

:ACT_STOP
call :IS_RUNNING
if not %errorlevel%==0 (
    echo [INFO] No game server detected.
    goto END
)
set "PID="
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8787" ^| findstr "LISTENING"') do set "PID=%%a"
if defined PID (
    taskkill /PID %PID% /F >nul 2>&1
    echo [OK] Server stopped. PID=%PID%
) else (
    echo [INFO] Server was not running.
)
goto END

:ACT_STATUS
call :IS_RUNNING
if %errorlevel%==0 (
    echo [RUNNING] %URL%
) else (
    echo [STOPPED] Double-click this script to start and open the game.
)
goto END

:END
endlocal
exit /b 0
