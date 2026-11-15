@echo off
rem 로컬 미리보기 서버. Node가 설치돼 있으면 node로, 없으면 VS Code의 Electron을 Node처럼 실행한다.
where node >nul 2>nul
if %errorlevel%==0 (
  node "%~dp0static-server.js"
) else (
  set ELECTRON_RUN_AS_NODE=1
  "%LOCALAPPDATA%\Programs\Microsoft VS Code\Code.exe" "%~dp0static-server.js"
)
