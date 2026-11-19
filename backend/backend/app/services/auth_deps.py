import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from ..database import get_db
from ..models.usuario import Usuario
from .seguranca import decodificar_token

bearer = HTTPBearer(auto_error=False)


def _resolver_usuario(cred: HTTPAuthorizationCredentials | None, db: Session) -> Usuario | None:
    if cred is None:
        return None
    try:
        dados = decodificar_token(cred.credentials)
        id_usuario = int(dados["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None
    usuario = db.get(Usuario, id_usuario)
    if usuario is None or not usuario.ativo:
        return None
    return usuario


def usuario_atual(
    cred: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> Usuario:
    usuario = _resolver_usuario(cred, db)
    if usuario is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sessão inválida ou expirada. Faça login novamente.")
    return usuario


def usuario_opcional(
    cred: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> Usuario | None:
    """Para rotas públicas que mostram mais coisas a quem está logado."""
    return _resolver_usuario(cred, db)


def exigir_perfil(*permitidos: str):
    """Uso: Depends(exigir_perfil("administrador", "editor"))"""

    def checar(usuario: Usuario = Depends(usuario_atual)) -> Usuario:
        if usuario.perfil.nome_perfil not in permitidos:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Você não tem permissão para esta ação.")
        return usuario

    return checar
