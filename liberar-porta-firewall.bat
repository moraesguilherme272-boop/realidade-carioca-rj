@echo off
title Liberar Porta 3000 no Firewall da VPS
color 0B
cls
echo ========================================================
echo   LIBERAR PORTA 3000 NO FIREWALL DO WINDOWS (VPS)
echo ========================================================
echo.
echo   Este script abre a porta 3000 para que qualquer jogador
echo   consiga acessar o site pelo IP da sua VPS na internet!
echo.
echo   Executando comando de liberacao...
netsh advfirewall firewall add rule name="Loja Realidade Carioca (Porta 3000)" dir=in action=allow protocol=TCP localport=3000
echo.
echo ========================================================
echo   [OK] Porta 3000 liberada com sucesso no Firewall!
echo   Agora sua loja pode ser acessada por:
echo   http://SEU_IP_DA_VPS:3000
echo ========================================================
pause
