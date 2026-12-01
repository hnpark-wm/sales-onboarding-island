@echo off
chcp 65001 >nul
node "%~dp0tools\lock-quizzes.mjs"
pause
