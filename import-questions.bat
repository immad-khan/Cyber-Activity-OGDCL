@echo off
title CyberShield - Import Assessment Questions (MCQs)
color 0B
cd /d "%~dp0"
echo ========================================================
echo   CYBERSHIELD - IMPORT ASSESSMENT QUESTIONS
echo ========================================================
echo.
echo This updates the questions asked to users in your LOCAL
echo database (table: site_settings, key: module_mcqs) from:
echo.
echo     mcq-questions.json
echo.
echo Only the questions are changed. Users and other settings
echo are NOT touched, and the previous questions are backed
echo up to the "backups" folder before anything is overwritten.
echo.
echo NORMAL USE: just double-click this file. Nothing to type.
echo The questions file is CHECKED automatically first, and
echo only imported if the check passes. If the check fails,
echo nothing is changed and the reason is shown below.
echo.
echo It uses the same database connection as the app itself:
echo DATABASE_URL from the repo .env file if set, otherwise the
echo local default (cybershield database on localhost).
echo Make sure PostgreSQL is running. First time on a new PC?
echo Run setup-db.bat before this file.
echo.
echo Advanced (optional): run  import-questions.bat --dry-run
echo to ONLY check the questions file without importing.
echo ========================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    color 0C
    echo [ERROR] Node.js is not found in PATH!
    echo Please make sure Node.js is installed on this server.
    echo.
    pause
    exit /b 1
)

if not exist "mcq-questions.json" (
    color 0C
    echo [ERROR] mcq-questions.json not found next to this .bat file!
    echo Please keep import-questions.bat, import-questions.js and
    echo mcq-questions.json together in the same folder.
    echo.
    pause
    exit /b 1
)

if not exist "node_modules\pg\package.json" (
    echo [INFO] Dependencies not found - running "npm install" ^(first run only^)...
    call npm install
    if errorlevel 1 (
        color 0C
        echo.
        echo [ERROR] npm install failed. Check internet connection / npm, then retry.
        echo.
        pause
        exit /b 1
    )
    echo.
)

rem ----------------------------------------------------------------------
rem If --dry-run was passed explicitly, only check (legacy/manual mode).
rem Otherwise (normal double-click) AUTOMATE both steps:
rem   STEP 1: check  (node import-questions.js --dry-run)
rem   STEP 2: import (node import-questions.js)
rem ----------------------------------------------------------------------
set "DRY_ONLY="
echo %* | findstr /I /C:"--dry-run" >nul
if not errorlevel 1 set "DRY_ONLY=1"

if defined DRY_ONLY goto :CheckOnly

echo [STEP 1 of 2] Checking the questions file first ^(automatic preview^)...
echo.
node import-questions.js %* --dry-run
set DRY_EXIT=%errorlevel%
if not "%DRY_EXIT%"=="0" goto :CheckFailed

echo.
echo [OK] Check passed - importing now, no further action needed...
echo.
echo [STEP 2 of 2] Importing questions into the local database...
echo.
node import-questions.js %*
set EXITCODE=%errorlevel%
goto :Result

:CheckOnly
echo [CHECK ONLY] Validating the questions file - nothing will be changed...
echo.
node import-questions.js %*
set EXITCODE=%errorlevel%
goto :Result

:CheckFailed
color 0C
echo.
echo ========================================================
echo   [STOPPED] The automatic check FAILED - see the
echo   messages above. The import was NOT started and
echo   nothing was changed in the database.
echo   Please fix mcq-questions.json as described and
echo   double-click this file again.
echo ========================================================
echo.
pause
exit /b %DRY_EXIT%

:Result
if "%EXITCODE%"=="0" goto :Success
color 0C
echo.
echo ========================================================
echo   [ERROR] Failed - see messages above.
echo   Common causes: PostgreSQL not running, wrong database
echo   password in .env ^(DATABASE_URL^), or an invalid
echo   mcq-questions.json file. Nothing was changed.
echo ========================================================
echo.
pause
exit /b %EXITCODE%

:Success
color 0A
echo.
echo ========================================================
echo   [SUCCESS] Questions checked and updated in the
echo   local database! ^(In check-only mode: check passed
echo   and nothing was changed.^)
echo   Restart the server if it is running, then confirm in
echo   Admin Dashboard - Assessment Questions.
echo ========================================================
echo.
pause
exit /b 0
