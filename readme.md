# Colaboraê

Plataforma que conecta pessoas que precisam de ajuda com pessoas dispostas a ajudar.

## Tecnologias
- Front-end: HTML, CSS e JavaScript
- Back-end: Python + FastAPI
- Banco de dados: MySQL
- Versionamento: Git e GitHub

## Estrutura
- `backend/`: API FastAPI
- `database/`: scripts SQL (`schema.sql` e `seed.sql`)
- `frontend/`: telas do site
- `docs/`: documentação do projeto

## Requisitos
- Python 3.10 ou superior
- MySQL Server
- Git (opcional, para desenvolvimento)

## Configuração do banco
1. Crie um banco no MySQL:
   ```sql
   CREATE DATABASE colaborae CHARACTER SET utf8mb4;
   ```
2. Selecione o banco e execute `database/schema.sql`.
3. Opcionalmente, execute `database/seed.sql` para inserir os perfis e categorias iniciais.

O seed não cria contas de usuário, administrador ou editor.

## Como configurar e executar a API (Windows PowerShell)
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Edite `backend/.env` com os dados do seu MySQL e gere uma chave JWT forte:
```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

Copie o valor gerado para `JWT_SECRET` no arquivo `.env`. Não compartilhe esse arquivo nem o envie ao Git.

Inicie a API:
```powershell
uvicorn app.main:app --reload
```

- Saúde da API: http://127.0.0.1:8000/saude
- Documentação: http://127.0.0.1:8000/docs

## Criar o primeiro administrador
Com a API configurada e o banco preparado, abra outro terminal, entre na pasta `backend`, ative o ambiente virtual e execute:
```powershell
python -m scripts.criar_admin
```

O script solicita nome, e-mail, CPF e senha no terminal. A senha é armazenada com hash. Não coloque credenciais reais em arquivos versionados.

## Como executar o front-end
Em outro terminal:
```powershell
cd frontend
python -m http.server 5500
```

Abra http://127.0.0.1:5500. O endereço da API é configurado em `frontend/js/config.js`.

## Segurança e publicação
- Nunca envie `.env`, chaves, senhas, CPFs ou dados reais de usuários ao repositório.
- O arquivo `backend/.env.example` contém apenas nomes de variáveis e valores de exemplo.
- Contas administrativas não são criadas automaticamente.
- Antes de publicar em produção, configure HTTPS, CORS com o domínio real, segredos fortes e um banco de dados seguro.

## Telas
`index.html` (login/cadastro) · `pages/mural.html` · `pages/pedido.html` ·
`pages/publicar-pedido.html` · `pages/meus-pedidos.html` · `pages/mensagens.html` ·
`pages/perfil.html` · `pages/moderacao.html` · `pages/administracao.html`
