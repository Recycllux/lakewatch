@echo off
REM Double-click to start the LakeWatch app on Windows.
cd /d "%~dp0"
python pipeline\serve.py %*
if errorlevel 1 pause
