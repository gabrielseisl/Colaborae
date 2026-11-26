
# 🤝 Colaboraê

> Plataforma colaborativa que aproxima pessoas que precisam de ajuda de pessoas dispostas a ajudar.

O **Colaboraê** permite publicar pedidos de ajuda, encontrar oportunidades de colaboração e manter a comunicação entre participantes em um só lugar.

## 📑 Índice

- [Funcionalidades](#-funcionalidades)
- [Tecnologias](#-tecnologias)
- [Estrutura do projeto](#-estrutura-do-projeto)
- [Requisitos](#-requisitos)
- [Instalação e execução](#-instalação-e-execução)
- [Criação do administrador](#-criação-do-primeiro-administrador)
- [API](#-api)
- [Segurança](#-segurança)
- [Contribuição](#-contribuição)

## ✨ Funcionalidades

- Cadastro e autenticação de usuários.
- Mural de pedidos de ajuda.
- Publicação e gerenciamento de pedidos.
- Categorias para organizar os pedidos.
- Demonstração de interesse em pedidos.
- Respostas e mensagens entre participantes.
- Denúncias e ferramentas de moderação.
- Painel administrativo para gerenciamento da plataforma.

## 🛠️ Tecnologias

| Camada | Tecnologia |
|---|---|
| Frontend | HTML, CSS e JavaScript |
| Backend | Python e FastAPI |
| Banco de dados | MySQL |
| Autenticação | JWT e bcrypt |
| Versionamento | Git e GitHub |

## 📁 Estrutura do projeto

```text
Colaborae/
├── backend/
│   ├── app/
│   ├── scripts/
│   ├── .env.example
│   └── requirements.txt
├── database/
│   ├── schema.sql
│   └── seed.sql
├── frontend/
│   ├── css/
│   ├── js/
│   ├── pages/
│   └── index.html
├── docs/
└── README.md
```

## 📋 Requisitos

Antes de executar o projeto, instale:

- Python 3.10 ou superior
- MySQL Server
- Git
- Visual Studio Code (recomendado)

## 🚀 Instalação e execução

### 1. Clonar o repositório

```bash
git clone URL_DO_REPOSITORIO
cd Colaborae
```

### 2. Configurar o banco de dados

No MySQL Workbench, execute:

```sql
CREATE DATABASE colaborae
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;
```

Depois, execute o arquivo:

```text
database/schema.sql
```

O arquivo `database/seed.sql` pode ser utilizado para inserir os dados iniciais previstos pelo projeto.

### 3. Configurar o backend

Entre na pasta:

```bash
cd backend
```

Crie o ambiente virtual:

```bash
python -m venv venv
```

Ative no Windows:

```powershell
.\venv\Scripts\Activate.ps1
```

Instale as dependências:

```bash
pip install -r requirements.txt
```

Crie o arquivo de configuração local:

```powershell
Copy-Item .env.example .env
```

Configure o arquivo `.env` com os dados do seu banco:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=sua_senha
DB_NAME=colaborae

JWT_SECRET=sua_chave_secreta
JWT_EXPIRE_MINUTES=120

CRIAR_CONTAS_BASE=false
```

Gere uma chave JWT segura e exclusiva para seu ambiente.

### 4. Iniciar o backend

Ainda na pasta `backend`, execute:

```bash
uvicorn app.main:app --reload
```

A API estará disponível em:

http://127.0.0.1:8000

Documentação interativa:

http://127.0.0.1:8000/docs

### 5. Iniciar o frontend

Abra um segundo terminal na raiz do projeto:

```bash
cd frontend
```

Execute:

```bash
python -m http.server 5500
```

Acesse:

http://127.0.0.1:5500

## 🔐 Criação do primeiro administrador

As contas administrativas não são disponibilizadas publicamente no repositório.

Para criar o primeiro administrador, utilize o script administrativo disponibilizado no backend:

```bash
python -m scripts.criar_admin
```

Configure as credenciais localmente e nunca publique senhas ou informações pessoais.

## 🔌 API

O backend utiliza FastAPI para disponibilizar os serviços da plataforma.

A documentação interativa permite visualizar e testar os endpoints:

http://127.0.0.1:8000/docs

## 🛡️ Segurança

Algumas práticas importantes para proteger o projeto:

- Não publicar arquivos `.env`.
- Não enviar senhas ou tokens ao GitHub.
- Não versionar a pasta `venv`.
- Não incluir dados pessoais de usuários em exemplos.
- Utilizar chaves JWT exclusivas e seguras.
- Restringir o acesso administrativo.
- Configurar HTTPS e CORS adequadamente em produção.

## 🤝 Contribuição

Contribuições são bem-vindas!

