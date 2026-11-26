from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..models.usuario import Usuario
from ..schemas.usuario import (
    PerfilAtualizar, SenhaAlterar, TokenResposta, UsuarioCadastro, UsuarioLogin, UsuarioResposta,
)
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
    if db.scalar(select(Usuario).where(Usuario.cpf == dados.cpf)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Este CPF já está cadastrado.")

    usuario = Usuario(
        nome=dados.nome,
        email=email,
        cpf=dados.cpf,
        senha=hash_senha(dados.senha),
        telefone=dados.telefone,
        perfil_id=1,  # todo cadastro público entra como "usuario"
    )
    db.add(usuario)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "E-mail ou CPF já cadastrado.")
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
def atualizar_perfil(
    dados: PerfilAtualizar,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
):
    """O próprio usuário altera nome e telefone (e-mail, CPF e perfil não mudam aqui)."""
    campos = dados.model_dump(exclude_unset=True)
    if "nome" in campos and campos["nome"] is not None:
        usuario.nome = campos["nome"]
    if "telefone" in campos:
        usuario.telefone = campos["telefone"] or None
    db.commit()
    db.refresh(usuario)
    return _resposta_usuario(usuario)


@router.post("/senha", status_code=status.HTTP_204_NO_CONTENT)
def alterar_senha(
    dados: SenhaAlterar,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
):
    if not verificar_senha(dados.senha_atual, usuario.senha):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "A senha atual está incorreta.")
    if dados.senha_atual == dados.senha_nova:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "A nova senha deve ser diferente da atual.")
    usuario.senha = hash_senha(dados.senha_nova)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
