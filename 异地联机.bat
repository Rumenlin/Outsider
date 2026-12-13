@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title Outsider - Friends
echo 通过 Cloudflare 生成临时公网邀请，仅分享给可信队友。关闭窗口即停止联机。
echo 房主电脑需持续联网。临时链接下次启动会改变。
where node >nul 2>nul
if errorlevel 1 (
 echo 请先安装 Node.js 22 或更新版本，然后重新双击此文件。
 echo https://nodejs.org/
 pause
 exit /b 1
)
where cloudflared >nul 2>nul
if errorlevel 1 (
 echo 首次运行需要安装 Cloudflare 官方联机工具 cloudflared。
 choice /C YN /M "Install cloudflared with Windows Package Manager?"
 if errorlevel 2 exit /b 1
 winget install --id Cloudflare.cloudflared --exact --source winget
 set "PATH=%PATH%;%ProgramFiles%\cloudflared;%LOCALAPPDATA%\Microsoft\WinGet\Links;%ProgramFiles(x86)%\cloudflared"
)
where cloudflared >nul 2>nul
if errorlevel 1 (
 echo 请安装 cloudflared 或重新打开此窗口，再次运行。
 echo https://developers.cloudflare.com/tunnel/downloads/
 pause
 exit /b 1
)
if not exist "server\node_modules\ws\package.json" (
 call npm ci --prefix server --omit=dev --ignore-scripts --no-audit --no-fund
 if errorlevel 1 (
  echo 依赖安装失败，请检查网络。
  pause
  exit /b 1
 )
)
set "RPG_FRIENDS=1"
set "RPG_DATA_DIR=%~dp0server\data\friends"
set "RPG_TRIAL_QUEUE=0"
set "PORT=8788"
node server\server.js
if errorlevel 1 pause
