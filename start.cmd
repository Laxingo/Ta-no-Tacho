@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-swarm.ps1" %*
exit /b %errorlevel%
