@echo off
cd /d "%~dp0"
if not exist node_modules call pnpm install
call pnpm desktop:build
