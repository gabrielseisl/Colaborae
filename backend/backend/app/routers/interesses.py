from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..models.interesse import Interesse
from ..models.pedido import ABERTO, CONCLUIDO, EM_ANDAMENTO, INATIVO, Pedido
from ..models.usuario import Usuario
from ..schemas.interesse import InteresseCriar, InteresseMeu, InteresseResposta, PedidoResumo
from ..schemas.pedido import AutorResumo
from ..services.auth_deps import usuario_atual

router = APIRouter(tags=["Interesses"])

MODERADORES = ("administrador", "editor")

PENDENTE = "pendente"
ACEITO = "aceito"
RECUSADO = "recusado"


def _resposta(i: Interesse, u: Usuario) -> InteresseResposta:
    return InteresseResposta(
        id_interesse=i.id_interesse,
        id_pedido=i.id_pedido,
        mensagem=i.mensagem,
        status=i.status,
        data_interesse=i.data_interesse,
        usuario=AutorResumo(id_usuario=u.id_usuario, nome=u.nome),
    )


def _pedido(db: Session, id_pedido: int) -> Pedido:
    pedido = db.get(Pedido, id_pedido)
    if pedido is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Pedido não encontrado.")
    return pedido


def _interesse_do_autor(db: Session, id_interesse: int, usuario: Usuario) -> tuple[Interesse, Pedido]:
    interesse = db.get(Interesse, id_interesse)
    if interesse is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Interesse não encontrado.")
    pedido = _pedido(db, interesse.id_pedido)
    if pedido.id_usuario != usuario.id_usuario:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Só o autor do pedido pode responder a um interesse.")
    return interesse, pedido


# ---------- quem quer ajudar ----------

@router.post(
    "/pedidos/{id_pedido}/interesses",
    response_model=InteresseResposta,
    status_code=status.HTTP_201_CREATED,
)
def demonstrar_interesse(
    id_pedido: int,
    dados: InteresseCriar | None = None,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
):
    pedido = _pedido(db, id_pedido)

    if pedido.status in (CONCLUIDO, INATIVO):
        raise HTTPException(status.HTTP_409_CONFLICT, "Este pedido está encerrado e não recebe novos interesses.")
    if pedido.status not in (ABERTO, EM_ANDAMENTO):
        # pendente ou rejeitado: ainda não é público
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Pedido não encontrado.")
    if pedido.id_usuario == usuario.id_usuario:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Você não pode demonstrar interesse no seu próprio pedido.")

    ja_existe = db.scalar(
        select(Interesse.id_interesse).where(
            Interesse.id_pedido == id_pedido, Interesse.id_usuario == usuario.id_usuario
        )
    )
    if ja_existe:
        raise HTTPException(status.HTTP_409_CONFLICT, "Você já demonstrou interesse neste pedido.")

    interesse = Interesse(
        id_pedido=id_pedido,
        id_usuario=usuario.id_usuario,
        mensagem=dados.mensagem if dados else None,
        status=PENDENTE,
    )
    db.add(interesse)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Você já demonstrou interesse neste pedido.")
    db.refresh(interesse)
    return _resposta(interesse, usuario)


@router.get("/interesses/meus", response_model=list[InteresseMeu])
def meus_interesses(db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    """Pedidos em que o usuário logado demonstrou interesse."""
    linhas = db.execute(
        select(Interesse, Pedido)
        .join(Pedido, Pedido.id_pedido == Interesse.id_pedido)
        .where(Interesse.id_usuario == usuario.id_usuario)
        .order_by(Interesse.data_interesse.desc(), Interesse.id_interesse.desc())
    ).unique().all()
    return [
        InteresseMeu(
            id_interesse=i.id_interesse,
            mensagem=i.mensagem,
            status=i.status,
            data_interesse=i.data_interesse,
            pedido=PedidoResumo(id_pedido=p.id_pedido, titulo=p.titulo, status=p.status),
        )
        for i, p in linhas
    ]


@router.delete("/interesses/{id_interesse}", status_code=status.HTTP_204_NO_CONTENT)
def retirar_interesse(id_interesse: int, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    """Quem demonstrou interesse pode retirá-lo enquanto o autor ainda não respondeu."""
    interesse = db.get(Interesse, id_interesse)
    if interesse is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Interesse não encontrado.")
    if interesse.id_usuario != usuario.id_usuario:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Você só pode retirar o seu próprio interesse.")
    if interesse.status != PENDENTE:
        raise HTTPException(status.HTTP_409_CONFLICT, "Este interesse já foi respondido pelo autor.")
    db.delete(interesse)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- autor do pedido ----------

@router.get("/pedidos/{id_pedido}/interesses", response_model=list[InteresseResposta])
def listar_interesses(id_pedido: int, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    """Interessados em um pedido: visível ao autor do pedido e a moderadores."""
    pedido = _pedido(db, id_pedido)
    if pedido.id_usuario != usuario.id_usuario and usuario.perfil.nome_perfil not in MODERADORES:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Só o autor do pedido vê os interessados.")
    linhas = db.execute(
        select(Interesse, Usuario)
        .join(Usuario, Usuario.id_usuario == Interesse.id_usuario)
        .where(Interesse.id_pedido == id_pedido)
        .order_by(Interesse.data_interesse.asc(), Interesse.id_interesse.asc())
    ).unique().all()
    return [_resposta(i, u) for i, u in linhas]


@router.post("/interesses/{id_interesse}/aceitar", response_model=InteresseResposta)
def aceitar(id_interesse: int, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    interesse, pedido = _interesse_do_autor(db, id_interesse, usuario)
    if pedido.status not in (ABERTO, EM_ANDAMENTO):
        raise HTTPException(status.HTTP_409_CONFLICT, "Este pedido está encerrado.")
    if interesse.status != PENDENTE:
        raise HTTPException(status.HTTP_409_CONFLICT, "Este interesse já foi respondido.")
    interesse.status = ACEITO
    if pedido.status == ABERTO:
        pedido.status = EM_ANDAMENTO
    db.commit()
    db.refresh(interesse)
    interessado = db.get(Usuario, interesse.id_usuario)
    return _resposta(interesse, interessado)


@router.post("/interesses/{id_interesse}/recusar", response_model=InteresseResposta)
def recusar(id_interesse: int, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    interesse, _ = _interesse_do_autor(db, id_interesse, usuario)
    if interesse.status != PENDENTE:
        raise HTTPException(status.HTTP_409_CONFLICT, "Este interesse já foi respondido.")
    interesse.status = RECUSADO  # o pedido continua como está
    db.commit()
    db.refresh(interesse)
    interessado = db.get(Usuario, interesse.id_usuario)
    return _resposta(interesse, interessado)
