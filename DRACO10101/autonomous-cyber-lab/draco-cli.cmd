@echo off
setlocal
where py >nul 2>&1
if %errorlevel%==0 (
  py -3 "%~dp0draco_cli.py" %*
) else (
  python "%~dp0draco_cli.py" %*
)
