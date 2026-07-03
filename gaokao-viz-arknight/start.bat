@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo  ========================================
echo   中国新高考时空数据可视化
echo  ========================================
echo.
echo  正在启动本地服务器...
echo.
echo  启动成功后，请在浏览器打开：
echo.
echo      http://localhost:8080
echo.
echo  注意：必须带 :8080 ，不要只输入 localhost
echo  按 Ctrl+C 可停止服务器
echo.
python -m http.server 8080
