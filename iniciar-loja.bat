@echo off
title REALIDADE CARIOCA RJ - Servidor Loja VIP & Painel Dono
color 0C
cls
echo ========================================================
echo   REALIDADE CARIOCA RJ - LOJA OFICIAL VIP FIVEM
echo ========================================================
echo.
echo   [1] Verificando dependencias...
cd /d "%~dp0"

echo   [2] Iniciando Servidor Web e Painel Administrativo...
echo.
echo   Acesse no seu navegador:
echo   - Loja do Servidor:  http://localhost:3000
echo   - Login do Dono:     Usuario: admin  ^|  Senha: realidade2026
echo.
echo ========================================================
node server.js
pause
