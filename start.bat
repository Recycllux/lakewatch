@echo off
REM Double-click to start the LakeNexus app on Windows.
cd /d "%~dp0"
python pipeline\serve.py %*
if errorlevel 1 pause
