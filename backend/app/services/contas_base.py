"""Dados iniciais: perfis, categorias e as contas base de administrador e editor.

Roda na inicialização da API e só cria o que ainda não existe (pode rodar quantas vezes quiser).
Nunca altera senha nem perfil de uma conta já existente.
"""
import logging

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import settings
from ..models.categoria import Categoria
from ..models.usuario import Perfil, Usuario
from .seguranca import hash_senha

log = logging.getLogger("colaborae")

PERFIS = [
    (1, "usuario", "Publica pedidos, demonstra interesse e envia mensagens"),
    (2, "editor", "Revisa publicações e organiza categorias"),
    (3, "administrador", "Gerencia usuários, permissões, denúncias e publicações"),
]

CATEGORIAS = [
    ("Estudos", "Reforço escolar, trabalhos e orientação"),
    ("Doações", "Roupas, alimentos, móveis e outros itens"),
    ("Tecnologia", "Suporte com computadores, celulares e internet"),
    ("Animais", "Cuidados, adoção e apoio com pets"),
    ("Comunidade", "Ações e necessidades do bairro"),
]


def _contas():
    return [
        (settings.ADMIN_NOME, settings.ADMIN_EMAIL, settings.ADMIN_CPF, settings.ADMIN_SENHA, 3),
        (settings.EDITOR_NOME, settings.EDITOR_EMAIL, settings.EDITOR_CPF, settings.EDITOR_SENHA, 2),
    ]


def garantir_dados_base(db: Session) -> None:
    for id_perfil, nome, descricao in PERFIS:
        if db.get(Perfil, id_perfil) is None:
            db.add(Perfil(id_perfil=id_perfil, nome_perfil=nome, descricao=descricao))
    db.flush()

    if (db.scalar(select(func.count()).select_from(Categoria)) or 0) == 0:
        for nome, descricao in CATEGORIAS:
            db.add(Categoria(nome=nome, descricao=descricao))

    if settings.CRIAR_CONTAS_BASE:
        for nome, email, cpf, senha, id_perfil in _contas():
            # Nunca cria contas com campos vazios ou credenciais padrao embutidas no codigo.
            if not all((nome, email, cpf, senha)):
                log.warning("Conta base ignorada: configure nome, e-mail, CPF e senha no .env.")
                continue
            existe = db.scalar(select(Usuario).where((Usuario.email == email) | (Usuario.cpf == cpf)))
            if existe is not None:
                continue
            db.add(Usuario(nome=nome, email=email, cpf=cpf, senha=hash_senha(senha), perfil_id=id_perfil))
            log.warning("Conta base criada a partir da configuracao local: %s", email)
    db.commit()
