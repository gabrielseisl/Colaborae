from datetime import datetime, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models.denuncia import Denuncia
from ..models.pedido import ABERTO, CONCLUIDO, EM_ANDAMENTO, REJEITADO, Pedido
from ..models.usuario import Usuario
from ..schemas.denuncia import (
    MOTIVOS_ROTULOS, DenunciaCriar, DenunciaDecisao, DenunciaItem, DenunciaLista,
    MotivoItem, PedidoDenunciado,
)
from ..schemas.pedido import AutorResumo
from ..services.auth_deps import exigir_perfil, usuario_atual

router = APIRouter(tags=["Denúncias"])

moderador = exigir_perfil("administrador", "editor")

STATUS_PUBLICOS = (ABERTO, EM_ANDAMENTO, CONCLUIDO)
LIMITE_DENUNCIAS_POR_DIA = 10

PENDENTE = "pendente"
EM_ANALISE = "em_analise"
PROCEDENTE = "procedente"
IMPROCEDENTE = "improcedente"


def _item(d: Denuncia, p: Pedido, denunciante: Usuario) -> DenunciaItem:
    return DenunciaItem(
        id_denuncia=d.id_denuncia,
        motivo=d.motivo,
        motivo_rotulo=MOTIVOS_ROTULOS.get(d.motivo, d.motivo),
        descricao=d.descricao,
        status=d.status,
        data_denuncia=d.data_denuncia,
        denunciante=AutorResumo(id_usuario=denunciante.id_usuario, nome=denunciante.nome),
        pedido=PedidoDenunciado(
            id_pedido=p.id_pedido,
            titulo=p.titulo,
            status=p.status,
            autor=AutorResumo(id_usuario=p.autor.id_usuario, nome=p.autor.nome),
        ),
    )


def _carregar(db: Session, id_denuncia: int) -> tuple[Denuncia, Pedido, Usuario]:
    linha = db.execute(
        select(Denuncia, Pedido, Usuario)
        .join(Pedido, Pedido.id_pedido == Denuncia.id_pedido)
        .join(Usuario, Usuario.id_usuario == Denuncia.id_usuario)
        .where(Denuncia.id_denuncia == id_denuncia)
    ).unique().first()
    if linha is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Denúncia não encontrada.")
    return linha


# ---------- quem denuncia ----------

@router.get("/denuncias/motivos", response_model=list[MotivoItem])
def listar_motivos():
    """Opções para o formulário de denúncia."""
    return [MotivoItem(valor=v, rotulo=r) for v, r in MOTIVOS_ROTULOS.items()]


@router.post("/pedidos/{id_pedido}/denuncias", response_model=DenunciaItem, status_code=status.HTTP_201_CREATED)
def denunciar(
    id_pedido: int,
    dados: DenunciaCriar,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
):
    pedido = db.get(Pedido, id_pedido)
    if pedido is None or pedido.status not in STATUS_PUBLICOS:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Pedido não encontrado.")
    if pedido.id_usuario == usuario.id_usuario:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Você não pode denunciar o seu próprio pedido.")

    if db.scalar(select(Denuncia.id_denuncia).where(
        Denuncia.id_pedido == id_pedido, Denuncia.id_usuario == usuario.id_usuario
    )):
        raise HTTPException(status.HTTP_409_CONFLICT, "Você já denunciou este pedido.")

    desde = datetime.now() - timedelta(days=1)
    hoje = db.scalar(
        select(func.count()).select_from(Denuncia)
        .where(Denuncia.id_usuario == usuario.id_usuario, Denuncia.data_denuncia >= desde)
    ) or 0
    if hoje >= LIMITE_DENUNCIAS_POR_DIA:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Limite diário de denúncias atingido.")

    denuncia = Denuncia(
        id_usuario=usuario.id_usuario,
        id_pedido=id_pedido,
        motivo=dados.motivo,
        descricao=dados.descricao,
        status=PENDENTE,
    )
    db.add(denuncia)
    db.commit()
    db.refresh(denuncia)
    return _item(denuncia, pedido, usuario)


# ---------- moderação ----------

@router.get("/denuncias", response_model=DenunciaLista)
def listar_denuncias(
    status_filtro: Literal["pendente", "em_analise", "procedente", "improcedente"] | None = Query(default=None, alias="status"),
    pagina: int = Query(default=1, ge=1),
    limite: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),
    _=Depends(moderador),
):
    """Fila de denúncias (administrador e editor), as mais antigas primeiro."""
    filtros = []
    if status_filtro:
        filtros.append(Denuncia.status == status_filtro)
    total = db.scalar(select(func.count()).select_from(Denuncia).where(*filtros)) or 0
    linhas = db.execute(
        select(Denuncia, Pedido, Usuario)
        .join(Pedido, Pedido.id_pedido == Denuncia.id_pedido)
        .join(Usuario, Usuario.id_usuario == Denuncia.id_usuario)
        .where(*filtros)
        .order_by(Denuncia.data_denuncia.asc(), Denuncia.id_denuncia.asc())
        .offset((pagina - 1) * limite).limit(limite)
    ).unique().all()
    return DenunciaLista(total=total, pagina=pagina, limite=limite, itens=[_item(d, p, u) for d, p, u in linhas])


@router.post("/denuncias/{id_denuncia}/analisar", response_model=DenunciaItem)
def analisar(id_denuncia: int, db: Session = Depends(get_db), _=Depends(moderador)):
    """Passo 1: marca a denúncia como 'em análise'. Nenhuma medida pode ser tomada antes disso."""
    denuncia, pedido, denunciante = _carregar(db, id_denuncia)
    if denuncia.status != PENDENTE:
        raise HTTPException(status.HTTP_409_CONFLICT, "Esta denúncia já está em análise ou foi resolvida.")
    denuncia.status = EM_ANALISE
    db.commit()
    db.refresh(denuncia)
    return _item(denuncia, pedido, denunciante)


@router.post("/denuncias/{id_denuncia}/resolver", response_model=DenunciaItem)
def resolver(
    id_denuncia: int,
    dados: DenunciaDecisao,
    db: Session = Depends(get_db),
    _=Depends(moderador),
):
    """Passo 2: decide a denúncia. Se for procedente, pode remover o pedido do ar."""
    denuncia, pedido, denunciante = _carregar(db, id_denuncia)
    if denuncia.status != EM_ANALISE:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Marque a denúncia como 'em análise' antes de decidir."
            if denuncia.status == PENDENTE else "Esta denúncia já foi resolvida.",
        )
    denuncia.status = PROCEDENTE if dados.decisao == "procedente" else IMPROCEDENTE
    if dados.remover_pedido:
        pedido.status = REJEITADO  # sai do mural; a denúncia continua registrada
    db.commit()
    db.refresh(denuncia)
    db.refresh(pedido)
    return _item(denuncia, pedido, denunciante)
