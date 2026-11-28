@echo off
title Gerar Link Publico Online - Realidade Carioca RJ
color 0A
cls
echo ========================================================
echo   REALIDADE CARIOCA RJ - GERAR LINK PUBLICO NA INTERNET
echo ========================================================
echo.
echo   Este script conecta sua loja ao mundo gratuitamente!
echo   Qualquer jogador podera acessar seu site pela internet.
echo.
echo   [!] Certifique-se de que a loja (iniciar-loja.bat) ja esta aberta.
echo.
echo   Iniciando tunel publico seguro na porta 3000...
echo ========================================================
echo.
npx --yes localtunnel --port 3000 --subdomain realidade-carioca-rj
pause
