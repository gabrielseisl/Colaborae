import os
from dotenv import load_dotenv

load_dotenv()


def _bool(valor: str) -> bool:
    return valor.strip().lower() in ("1", "true", "sim", "yes", "on")


class Settings:
    DB_HOST = os.getenv("DB_HOST", "localhost")
    DB_PORT = int(os.getenv("DB_PORT", "3306"))
    DB_USER = os.getenv("DB_USER", "root")
    DB_PASSWORD = os.getenv("DB_PASSWORD", "")
    DB_NAME = os.getenv("DB_NAME", "colaborae")
    DB_URL = os.getenv("DB_URL", "")

    # Sem segredo configurado, a API nao deve emitir tokens.
    JWT_SECRET = os.getenv("JWT_SECRET", "")
    JWT_SECRET_PADRAO = not bool(JWT_SECRET)
    JWT_EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", "120"))

    CORS_ORIGINS = [
        origem.strip()
        for origem in os.getenv(
            "CORS_ORIGINS",
            "http://127.0.0.1:5500,http://localhost:5500",
        ).split(",")
        if origem.strip()
    ]

    # Contas administrativas devem ser criadas manualmente, sem credenciais padrao.
    CRIAR_CONTAS_BASE = _bool(os.getenv("CRIAR_CONTAS_BASE", "false"))
    ADMIN_NOME = os.getenv("ADMIN_NOME", "")
    ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "").lower()
    ADMIN_CPF = os.getenv("ADMIN_CPF", "")
    ADMIN_SENHA = os.getenv("ADMIN_SENHA", "")
    EDITOR_NOME = os.getenv("EDITOR_NOME", "")
    EDITOR_EMAIL = os.getenv("EDITOR_EMAIL", "").lower()
    EDITOR_CPF = os.getenv("EDITOR_CPF", "")
    EDITOR_SENHA = os.getenv("EDITOR_SENHA", "")


settings = Settings()
