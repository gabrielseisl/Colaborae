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
- `docs/`: DER, fluxogramas e protótipos

## Como rodar o banco
1. Selecione (duplo clique) o banco no MySQL Workbench.
2. Execute `database/schema.sql` e depois `database/seed.sql`.

## Como rodar a API
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env      # preencha com os dados do seu banco
uvicorn app.main:app --reload
```
- Teste: http://127.0.0.1:8000/saude
- Documentação: http://127.0.0.1:8000/docs
