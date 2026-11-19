from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..models.usuario import Usuario
from ..schemas.usuario import TokenResposta, UsuarioAtualizar, UsuarioCadastro, UsuarioLogin, UsuarioResposta
from ..services import bloqueio
from ..services.auth_deps import usuario_atual
from ..services.seguranca import criar_token, hash_senha, verificar_senha

router = APIRouter(prefix="/auth", tags=["Autenticação"])


def _resposta_usuario(u: Usuario) -> UsuarioResposta:
    return UsuarioResposta(
        id_usuario=u.id_usuario,
        nome=u.nome,
        email=u.email,
        telefone=u.telefone,
        perfil=u.perfil.nome_perfil,
    )


@router.post("/cadastro", response_model=UsuarioResposta, status_code=status.HTTP_201_CREATED)
def cadastrar(dados: UsuarioCadastro, db: Session = Depends(get_db)):
    email = dados.email.lower()

    if db.scalar(select(Usuario).where(Usuario.email == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Este e-mail já está cadastrado.")
    usuario = Usuario(
        nome=dados.nome,
        email=email,
        cpf=dados.cpf,  # aceita CPF fictício com 11 dígitos, sem validar autenticidade
        senha=hash_senha(dados.senha),
        telefone=dados.telefone,
        perfil_id=1,  # todo cadastro público entra como "usuario"
    )
    db.add(usuario)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Este e-mail já está cadastrado.")
    db.refresh(usuario)
    return _resposta_usuario(usuario)


@router.post("/login", response_model=TokenResposta)
def login(dados: UsuarioLogin, db: Session = Depends(get_db)):
    email = dados.email.lower()

    espera = bloqueio.minutos_restantes(email)
    if espera:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"Muitas tentativas incorretas. Tente novamente em {espera} minuto(s).",
        )

    usuario = db.scalar(select(Usuario).where(Usuario.email == email))
    if usuario is None or not verificar_senha(dados.senha, usuario.senha):
        bloqueio.registrar_falha(email)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "E-mail ou senha incorretos.")

    if not usuario.ativo:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Conta desativada. Procure um administrador.")

    bloqueio.limpar(email)
    token = criar_token(usuario.id_usuario, usuario.perfil.nome_perfil)
    return TokenResposta(access_token=token, usuario=_resposta_usuario(usuario))


@router.get("/me", response_model=UsuarioResposta)
def meu_perfil(usuario: Usuario = Depends(usuario_atual)):
    return _resposta_usuario(usuario)


@router.patch("/me", response_model=UsuarioResposta)
def atualizar_meu_perfil(dados: UsuarioAtualizar, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    usuario.nome = dados.nome
    usuario.telefone = dados.telefone
    db.commit()
    db.refresh(usuario)
    return _resposta_usuario(usuario)
