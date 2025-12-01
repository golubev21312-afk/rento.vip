@echo off
REM Запуск PHP Workers для RentFolio (Windows)
REM PHP 8.4 через Laravel Herd

set PHP="C:\Users\Пользователь\.config\herd\bin\php84\php.exe"
set SCRIPT=%~dp0bootstrap.php

echo [RentFolio Workers] Starting...
echo PHP: %PHP%
echo Script: %SCRIPT%
echo.

%PHP% %SCRIPT%
