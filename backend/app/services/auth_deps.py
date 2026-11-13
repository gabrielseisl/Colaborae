import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from ..database import get_db
from ..models.usuario import Usuario
from .seguranca import decodificar_token

bearer = HTTPBearer(auto_error=False)


def usuario_atual(
    cred: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> Usuario:
    erro = HTTPException(status.HTTP_401_UNAUTHORIZED, "Sessão inválida ou expirada. Faça login novamente.")
    if cred is None:
        raise erro
    try:
        dados = decodificar_token(cred.credentials)
        id_usuario = int(dados["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise erro
    usuario = db.get(Usuario, id_usuario)
    if usuario is None or not usuario.ativo:
        raise erro
    return usuario


def exigir_perfil(*permitidos: str):
    """Uso: Depends(exigir_perfil("administrador", "editor"))"""

    def checar(usuario: Usuario = Depends(usuario_atual)) -> Usuario:
        if usuario.perfil.nome_perfil not in permitidos:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Você não tem permissão para esta ação.")
        return usuario

    return checar
