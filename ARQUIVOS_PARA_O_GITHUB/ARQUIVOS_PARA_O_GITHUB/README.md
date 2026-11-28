# REALIDADE CARIOCA RJ - Loja VIP & Painel de Gerenciamento

Sistema completo de Loja VIP para servidor de FiveM (GTA RP), desenvolvido com design moderno inspirado no CentralCart, sistema de pagamentos via PIX instantâneo com QR Code oficial e painel administrativo exclusivo para o Dono do Servidor.

---

## 🚀 Como Iniciar o Site

### Opção 1: Inicialização em 1 Clique (Recomendado)
Dê um duplo clique no arquivo:
👉 **`iniciar-loja.bat`**

### Opção 2: Via Terminal / PowerShell
```bash
cd "C:\Users\Administrator\.gemini\antigravity\scratch\realidade-carioca-rj"
node server.js
```

O servidor iniciará automaticamente em:
🔗 **http://localhost:3000**

---

## 👑 Acesso do Dono (Painel Administrativo)

O Dono do Servidor pode acessar o painel de 3 maneiras práticas:
1. Clicando no botão **"Entrar"** no topo direito e selecionando a aba **"👑 Dono / Painel"**
2. Utilizando o atalho de teclado: **`Ctrl + Shift + A`**
3. Clicando no link discreto no rodapé da página: **"🔒 Painel de Administração / Dono"**

### 🔑 Credenciais Padrão:
- **Usuário:** `admin`
- **Senha:** `realidade2026`
*(Você pode alterar a senha e o usuário a qualquer momento na aba Configurações do painel).*

---

## 💎 Funcionalidades Incluídas

### 1. 📊 Estatísticas do Servidor em Tempo Real
- **Status do FiveM:** Exibe se o servidor está `ONLINE` ou em espera, com indicador luminoso pulsante.
- **Jogadores Online:** Monitora a quantidade de players conectados (ex: `84 / 128`) com barra de ocupação visual.
- **Métricas do Dono:** Faturamento Hoje no Pix (R$), Faturamento Total (R$), Total de Pedidos e Pedidos Pendentes.
- **Conexão FiveM:** Configurado por padrão para o IP `127.0.0.1` e porta `30120` (totalmente ajustável no painel).

### 2. 📦 Gerenciamento de Produtos & Fotos
- **Cadastrar novos produtos:** Nome, Categoria (Aba), Preço De, Preço No Pix, % Desconto OFF, Descrição e Tags.
- **Adicionar Foto do Produto:**
  - 📁 **Upload direto do Computador:** Arraste e solte ou escolha qualquer imagem (JPG, PNG, WEBP) do seu PC. O sistema salva na pasta `/uploads/` automaticamente.
  - 🔗 **Link / URL da Imagem:** Cole o link direto se preferir.
  - 👁️ **Preview ao Vivo:** Veja como a foto vai ficar antes de salvar.
- **Editar Produtos Existentes:** Altere preço, nome, desconto e foto em 1 clique.
- **Excluir Produtos:** Remova produtos com confirmação de segurança.

### 3. 📂 Gerenciamento de Abas (Categorias)
- Crie novas abas para o menu lateral (ex: *Mansões, Armas, Helicópteros, Facções*).
- Escolha o emoji/ícone para cada aba (ex: ⭐, 🚀, 🚗, 🏰, 🔫).
- Defina badges de destaque (ex: *Mais Vendidos, Exclusivo*).

### 4. 🛒 Carrinho Lateral Estilo CentralCart
- Design idêntico às imagens de referência (`media_1795832725571_e443ee95.jpg`).
- Abre suavemente pela lateral direita da tela.
- Estado Vazio com ícone vermelho e mensagem: *"Seu carrinho está vazio. Assim que você escolher um produto, ele aparecerá aqui!"*.
- Permite alterar quantidade de itens (`+` e `-`), remover itens e visualizar o subtotal e total no Pix.

### 5. ⚡ Sistema de Pagamentos PIX & QR Code
- **Chave Pix Oficial:** Já configurada com o seu CPF **`10658119265`**.
- **Geração de QR Code Oficial (BR Code EMVCo):** Padrão oficial do Banco Central.
- **Pix Copia e Cola:** Campo com botão de 1 clique para copiar o código direto para a área de transferência.
- **Formulário de Checkout Completo:**
  - E-mail do comprador (para recibo)
  - ID no Jogo (Passaporte FiveM)
  - Nome / Tag no Discord
  - Nome do Personagem
- **Timer de Expiração:** Contador regressivo de 15 minutos.
- **Verificação Automática:** Polling em tempo real para detecção de pagamento.
- **Botão de Simulação de Teste:** Permite que você teste a aprovação instantânea com 1 clique.

### 6. 📋 Painel de Pedidos (Pagos, Pendentes e Entregues)
- Filtros rápidos:
  - **🟢 Pagos:** Pedidos aprovados no Pix aguardando entrega do VIP no FiveM.
  - **🟡 Pendentes:** Pedidos gerados aguardando o pagamento do cliente.
  - **📦 Entregues:** Pedidos já entregues no servidor com registro de data/hora.
- Ações rápidas do Dono: Botão **"Marcar como Entregue"**, **"Aprovar Manualmente"** e **"Cancelar"**.

---

## 📁 Estrutura de Arquivos

```
realidade-carioca-rj/
├── data/
│   └── database.json          <- Banco de dados dos produtos, pedidos e configs
├── public/
│   ├── assets/
│   │   ├── hero_bg.jpg        <- Banner do Rio de Janeiro / Favela
│   │   └── products/          <- Fotos dos carros 16 tiros, pulseiras e IDs
│   ├── uploads/               <- Pasta onde ficam as fotos que você envia do seu PC
│   ├── css/
│   │   └── style.css          <- Estilos premium da loja (Tema Dark + Red Glow)
│   ├── js/
│   │   └── app.js             <- Lógica completa do carrinho, checkout, admin e pix
│   └── index.html             <- Página inicial da loja
├── pixHelper.js               <- Gerador de Pix Copia e Cola oficial e QR Code
├── db.js                      <- Camada de persistência JSON
├── server.js                  <- Servidor Node.js Express com todas as rotas de API
├── iniciar-loja.bat           <- Script para iniciar o site com 2 cliques
└── package.json
```
