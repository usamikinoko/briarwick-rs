@echo off
setlocal EnableExtensions
cd /d "%~dp0"

if not exist node_modules (
  echo Installing JavaScript dependencies...
  call pnpm install
  if errorlevel 1 exit /b 1
)

set "TARGET_DIR=E:\01-application\91-briarwick"
if defined BRIARWICK_TARGET set "TARGET_DIR=%BRIARWICK_TARGET%"
set "PROJECT_ROOT=%~dp0"
if "%PROJECT_ROOT:~-1%"=="\" set "PROJECT_ROOT=%PROJECT_ROOT:~0,-1%"
set "SOURCE_EXE=%PROJECT_ROOT%\src-tauri\target\release\briarwick.exe"

echo Building release executable...
call pnpm exec tauri build --no-bundle
if errorlevel 1 exit /b 1

if not exist "%SOURCE_EXE%" (
  echo Release executable not found: %SOURCE_EXE%
  exit /b 1
)

echo Installing to %TARGET_DIR% ...
powershell -NoProfile -ExecutionPolicy Bypass -File "%PROJECT_ROOT%\scripts\install-local.ps1" -ProjectRoot "%PROJECT_ROOT%" -TargetDir "%TARGET_DIR%" -SourceExe "%SOURCE_EXE%"
if errorlevel 1 exit /b 1

echo Build and local install completed.
endlocal
