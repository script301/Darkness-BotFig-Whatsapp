@echo off
setlocal
cd /d "%~dp0"
set RELOAD=0

where winget >nul 2>nul
if errorlevel 1 (
  echo O winget nao foi encontrado. Instale manualmente: Node.js LTS, FFmpeg, Git e yt-dlp.
  pause
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo [1/5] Instalando Node.js
  winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
  set RELOAD=1
) else (
  echo [1/5] Node.js ok
)

where ffmpeg >nul 2>nul
if errorlevel 1 (
  echo [2/5] Instalando FFmpeg
  winget install -e --id Gyan.FFmpeg --accept-package-agreements --accept-source-agreements
  set RELOAD=1
) else (
  echo [2/5] FFmpeg ok
)

where git >nul 2>nul
if errorlevel 1 (
  echo [3/5] Instalando Git
  winget install -e --id Git.Git --accept-package-agreements --accept-source-agreements
  set RELOAD=1
) else (
  echo [3/5] Git ok
)

where yt-dlp >nul 2>nul
if errorlevel 1 (
  echo [4/5] Instalando yt-dlp
  winget install -e --id yt-dlp.yt-dlp --accept-package-agreements --accept-source-agreements
  set RELOAD=1
) else (
  echo [4/5] yt-dlp ok
)

if "%RELOAD%"=="1" (
  echo.
  echo Programas instalados. Feche esta janela, abra o terminal de novo e rode este arquivo mais uma vez.
  pause
  exit /b 0
)

echo [5/5] Instalando dependencias do bot
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo.
  echo Falha no npm install.
  pause
  exit /b 1
)

echo.
echo Tudo pronto. Para iniciar, rode: npm start
pause
