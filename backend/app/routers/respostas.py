from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models.pedido import ABERTO, CONCLUIDO, EM_ANDAMENTO, Pedido
from ..models.resposta import Resposta
from ..models.usuario import Usuario
from ..schemas.pedido import AutorResumo
from ..schemas.resposta import RespostaCriar, RespostaItem
from ..services.auth_deps import usuario_atual, usuario_opcional

router = APIRouter(tags=["Respostas"])

MODERADORES = ("administrador", "editor")
STATUS_PUBLICOS = (ABERTO, EM_ANDAMENTO, CONCLUIDO)


def _item(r: Resposta, u: Usuario) -> RespostaItem:
    return RespostaItem(
        id_resposta=r.id_resposta,
        id_pedido=r.id_pedido,
        mensagem=r.mensagem,
        data_resposta=r.data_resposta,
        autor=AutorResumo(id_usuario=u.id_usuario, nome=u.nome),
    )


def _pedido_visivel(db: Session, id_pedido: int, usuario: Usuario | None) -> Pedido:
    pedido = db.get(Pedido, id_pedido)
    if pedido is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Pedido não encontrado.")
    if pedido.status not in STATUS_PUBLICOS:
        eh_autor = usuario is not None and usuario.id_usuario == pedido.id_usuario
        eh_moderador = usuario is not None and usuario.perfil.nome_perfil in MODERADORES
        if not (eh_autor or eh_moderador):
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Pedido não encontrado.")
    return pedido


@router.get("/pedidos/{id_pedido}/respostas", response_model=list[RespostaItem])
def listar_respostas(
    id_pedido: int,
    db: Session = Depends(get_db),
    usuario: Usuario | None = Depends(usuario_opcional),
):
    """Comentários do pedido, do mais antigo para o mais novo."""
    _pedido_visivel(db, id_pedido, usuario)
    linhas = db.execute(
        select(Resposta, Usuario)
        .join(Usuario, Usuario.id_usuario == Resposta.id_usuario)
        .where(Resposta.id_pedido == id_pedido)
        .order_by(Resposta.data_resposta.asc(), Resposta.id_resposta.asc())
    ).unique().all()
    return [_item(r, u) for r, u in linhas]


@router.post(
    "/pedidos/{id_pedido}/respostas",
    response_model=RespostaItem,
    status_code=status.HTTP_201_CREATED,
)
def responder(
    id_pedido: int,
    dados: RespostaCriar,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
):
    pedido = _pedido_visivel(db, id_pedido, usuario)
    if pedido.status not in (ABERTO, EM_ANDAMENTO):
        raise HTTPException(status.HTTP_409_CONFLICT, "Este pedido não aceita novas respostas.")
    resposta = Resposta(id_pedido=id_pedido, id_usuario=usuario.id_usuario, mensagem=dados.mensagem)
    db.add(resposta)
    db.commit()
    db.refresh(resposta)
    return _item(resposta, usuario)


@router.delete("/respostas/{id_resposta}", status_code=status.HTTP_204_NO_CONTENT)
def excluir_resposta(id_resposta: int, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    """O autor da resposta apaga a própria; administrador e editor apagam qualquer uma."""
    resposta = db.get(Resposta, id_resposta)
    if resposta is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Resposta não encontrada.")
    if resposta.id_usuario != usuario.id_usuario and usuario.perfil.nome_perfil not in MODERADORES:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Você só pode excluir as suas próprias respostas.")
    db.delete(resposta)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
