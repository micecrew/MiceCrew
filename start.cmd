@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
for %%I in (node.exe) do set "MICECREW_NODE=%%~$PATH:I"
if not defined MICECREW_NODE goto neednode
"%MICECREW_NODE%" -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22 || (a===22 && b>=19) ? 0 : 1)"
if errorlevel 1 goto neednode
"%MICECREW_NODE%" "%~dp0local.mjs"
if errorlevel 1 goto failed
popd
exit /b 0

:neednode
echo Please install Node.js 22.19 or later from https://nodejs.org/ and reopen this file.
:failed
popd
pause
exit /b 1
