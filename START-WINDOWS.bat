@echo off
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 goto runpy
where python >nul 2>nul
if not errorlevel 1 goto runpython
echo Python 3 tidak ditemukan. Buka index.html untuk mencoba tanpa instalasi.
pause
exit /b 1
:runpy
start "IST Clock" http://localhost:8765/
py -3 -m http.server 8765 --bind 127.0.0.1
pause
exit /b
:runpython
start "IST Clock" http://localhost:8765/
python -m http.server 8765 --bind 127.0.0.1
pause
