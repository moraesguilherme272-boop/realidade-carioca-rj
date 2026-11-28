@echo off
title Enviar Arquivos para o GitHub - Realidade Carioca RJ
color 0E
cls
echo ========================================================
echo   ENVIANDO ARQUIVOS PARA O GITHUB (RENDER DEPLOY)
echo ========================================================
echo.
cd /d "%~dp0"
"C:\Program Files\Git\cmd\git.exe" push -u origin main --force
echo.
echo ========================================================
echo   [OK] Arquivos enviados com sucesso para o GitHub!
echo   Agora o Render vai iniciar o deploy automaticamente!
echo ========================================================
pause
