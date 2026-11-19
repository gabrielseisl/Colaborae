from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models.categoria import Categoria
from ..models.denuncia import Denuncia
from ..models.interesse import Interesse
from ..models.mensagem import Mensagem
from ..models.pedido import Pedido
from ..models.resposta import Resposta
from ..models.usuario import Perfil, Usuario
from ..schemas.admin import (
    AtivoAlterar, ContagemCategoria, Estatisticas, PerfilAlterar, UsuarioAdmin, UsuarioAdminLista,
)
from ..services.auth_deps import exigir_perfil

router = APIRouter(prefix="/admin", tags=["Administração"])

somente_admin = exigir_perfil("administrador")

PERFIS = ("usuario", "editor", "administrador")
STATUS_PEDIDO = ("pendente", "aberto", "em_andamento", "concluido", "rejeitado", "inativo")
STATUS_DENUNCIA = ("pendente", "em_analise", "procedente", "improcedente")


def _usuario(u: Usuario) -> UsuarioAdmin:
    return UsuarioAdmin(
        id_usuario=u.id_usuario,
        nome=u.nome,
        email=u.email,
        telefone=u.telefone,
        perfil=u.perfil.nome_perfil,
        ativo=bool(u.ativo),
        data_cadastro=u.data_cadastro,
    )


def _buscar(db: Session, id_usuario: int) -> Usuario:
    usuario = db.get(Usuario, id_usuario)
    if usuario is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Usuário não encontrado.")
    return usuario


@router.get("/usuarios", response_model=UsuarioAdminLista)
def listar_usuarios(
    q: str | None = Query(default=None, max_length=100, description="Busca por nome ou e-mail"),
    perfil: Literal["usuario", "editor", "administrador"] | None = None,
    ativo: bool | None = None,
    pagina: int = Query(default=1, ge=1),
    limite: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _=Depends(somente_admin),
):
    filtros = []
    if q and q.strip():
        termo = q.strip()
        filtros.append(or_(Usuario.nome.icontains(termo, autoescape=True), Usuario.email.icontains(termo, autoescape=True)))
    if perfil:
        filtros.append(Perfil.nome_perfil == perfil)
    if ativo is not None:
        filtros.append(Usuario.ativo.is_(ativo))

    base = select(Usuario).join(Perfil, Perfil.id_perfil == Usuario.perfil_id).where(*filtros)
    total = db.scalar(
        select(func.count()).select_from(Usuario).join(Perfil, Perfil.id_perfil == Usuario.perfil_id).where(*filtros)
    ) or 0
    usuarios = db.scalars(
        base.order_by(Usuario.nome.asc(), Usuario.id_usuario.asc()).offset((pagina - 1) * limite).limit(limite)
    ).unique().all()
    return UsuarioAdminLista(total=total, pagina=pagina, limite=limite, itens=[_usuario(u) for u in usuarios])


@router.patch("/usuarios/{id_usuario}/perfil", response_model=UsuarioAdmin)
def alterar_perfil(
    id_usuario: int,
    dados: PerfilAlterar,
    db: Session = Depends(get_db),
    admin: Usuario = Depends(somente_admin),
):
    """Só administradores alteram permissões (regra de negócio)."""
    alvo = _buscar(db, id_usuario)
    if alvo.id_usuario == admin.id_usuario:
        raise HTTPException(status.HTTP_409_CONFLICT, "Você não pode alterar o seu próprio perfil.")
    novo = db.scalar(select(Perfil).where(Perfil.nome_perfil == dados.perfil))
    if novo is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Perfil inexistente no banco.")
    alvo.perfil_id = novo.id_perfil
    db.commit()
    db.refresh(alvo)
    return _usuario(alvo)


@router.patch("/usuarios/{id_usuario}/ativo", response_model=UsuarioAdmin)
def alterar_ativo(
    id_usuario: int,
    dados: AtivoAlterar,
    db: Session = Depends(get_db),
    admin: Usuario = Depends(somente_admin),
):
    """Desativa ou reativa uma conta. Conta desativada não consegue entrar nem usar o token."""
    alvo = _buscar(db, id_usuario)
    if alvo.id_usuario == admin.id_usuario:
        raise HTTPException(status.HTTP_409_CONFLICT, "Você não pode desativar a sua própria conta.")
    alvo.ativo = dados.ativo
    db.commit()
    db.refresh(alvo)
    return _usuario(alvo)


@router.get("/estatisticas", response_model=Estatisticas)
def estatisticas(db: Session = Depends(get_db), _=Depends(somente_admin)):
    def contar(coluna, tabela, valores):
        achados = dict(db.execute(select(coluna, func.count()).select_from(tabela).group_by(coluna)).all())
        return {v: achados.get(v, 0) for v in valores}

    por_perfil = dict(db.execute(
        select(Perfil.nome_perfil, func.count(Usuario.id_usuario))
        .select_from(Perfil).outerjoin(Usuario, Usuario.perfil_id == Perfil.id_perfil)
        .group_by(Perfil.nome_perfil)
    ).all())
    por_categoria = db.execute(
        select(Categoria.nome, func.count(Pedido.id_pedido))
        .select_from(Categoria).outerjoin(Pedido, Pedido.id_categoria == Categoria.id_categoria)
        .group_by(Categoria.nome).order_by(func.count(Pedido.id_pedido).desc(), Categoria.nome.asc())
    ).all()
    pedidos = contar(Pedido.status, Pedido, STATUS_PEDIDO)
    denuncias = contar(Denuncia.status, Denuncia, STATUS_DENUNCIA)

    def total(tabela):
        return db.scalar(select(func.count()).select_from(tabela)) or 0

    return Estatisticas(
        usuarios_total=total(Usuario),
        usuarios_ativos=db.scalar(select(func.count()).select_from(Usuario).where(Usuario.ativo.is_(True))) or 0,
        usuarios_por_perfil={p: por_perfil.get(p, 0) for p in PERFIS},
        pedidos_total=sum(pedidos.values()),
        pedidos_por_status=pedidos,
        pedidos_por_categoria=[ContagemCategoria(categoria=n, total_pedidos=t) for n, t in por_categoria],
        interesses_total=total(Interesse),
        respostas_total=total(Resposta),
        mensagens_total=total(Mensagem),
        denuncias_total=sum(denuncias.values()),
        denuncias_por_status=denuncias,
    )
