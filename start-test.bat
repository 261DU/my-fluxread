@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

title my-fluxread - 本地测试启动

echo ==========================================
echo   my-fluxread (Miniflux RSS Reader) 本地测试
echo ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [错误] 未检测到 Node.js，请先安装 Node.js ^(建议 20+^)。
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [1/2] 首次运行，正在安装依赖...
    call npm.cmd install
    if errorlevel 1 (
        echo [错误] 依赖安装失败，请检查网络连接。
        pause
        exit /b 1
    )
) else (
    echo [1/2] 依赖已就绪，跳过安装。
)

echo [2/2] 正在启动本地开发服务器 ^(支持局域网访问^)...
echo       本机访问：http://localhost:3000
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4"') do (
    for /f "tokens=1" %%b in ("%%a") do (
        echo       局域网访问：http://%%b:3000
    )
)
echo       启动后将自动打开浏览器，按 Ctrl+C 可停止服务。
echo.

start "" /b cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:3000"

call npm.cmd run dev -- -H 0.0.0.0

if errorlevel 1 (
    echo.
    echo [错误] 服务异常退出。
    pause
)
endlocal
