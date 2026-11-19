from datetime import datetime, timedelta, timezone

import bcrypt
import jwt

from ..config import settings


def hash_senha(senha: str) -> str:
    return bcrypt.hashpw(senha.encode("utf-8")[:72], bcrypt.gensalt()).decode("utf-8")


def verificar_senha(senha: str, senha_hash: str) -> bool:
    try:
        return bcrypt.checkpw(senha.encode("utf-8")[:72], senha_hash.encode("utf-8"))
    except ValueError:
        return False


def criar_token(id_usuario: int, perfil: str) -> str:
    if not settings.JWT_SECRET:
        raise RuntimeError("JWT_SECRET não configurado no .env")
    expira = datetime.now(timezone.utc) + timedelta(minutes=settings.JWT_EXPIRE_MINUTES)
    dados = {"sub": str(id_usuario), "perfil": perfil, "exp": expira}
    return jwt.encode(dados, settings.JWT_SECRET, algorithm="HS256")


def decodificar_token(token: str) -> dict:
    return jwt.decode(token, settings.JWT_SECRET, algorithms=["HS256"])
