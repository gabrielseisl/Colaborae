from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.orm import Session

from ..database import get_db
from ..models.mensagem import Mensagem
from ..models.usuario import Usuario
from ..schemas.mensagem import ConversaResumo, MensagemCriar, MensagemItem, NaoLidas
from ..schemas.pedido import AutorResumo
from ..services.auth_deps import usuario_atual

router = APIRouter(prefix="/mensagens", tags=["Mensagens"])

LIMITE_POR_MINUTO = 20  # anti-spam


def _item(m: Mensagem, eu: int) -> MensagemItem:
    return MensagemItem(
        id_mensagem=m.id_mensagem,
        id_remetente=m.id_remetente,
        id_destinatario=m.id_destinatario,
        conteudo=m.conteudo,
        data_envio=m.data_envio,
        lida=m.lida,
        minha=(m.id_remetente == eu),
    )


def _outro_usuario(db: Session, id_outro: int, eu: Usuario) -> Usuario:
    if id_outro == eu.id_usuario:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Você não pode conversar consigo mesmo.")
    outro = db.get(Usuario, id_outro)
    if outro is None or not outro.ativo:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Usuário não encontrado.")
    return outro


@router.post("", response_model=MensagemItem, status_code=status.HTTP_201_CREATED)
def enviar(dados: MensagemCriar, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    _outro_usuario(db, dados.id_destinatario, usuario)

    ultimo_minuto = datetime.now() - timedelta(minutes=1)
    enviadas = db.scalar(
        select(func.count()).select_from(Mensagem)
        .where(Mensagem.id_remetente == usuario.id_usuario, Mensagem.data_envio >= ultimo_minuto)
    ) or 0
    if enviadas >= LIMITE_POR_MINUTO:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Você está enviando mensagens rápido demais. Aguarde um instante.")

    mensagem = Mensagem(
        id_remetente=usuario.id_usuario,
        id_destinatario=dados.id_destinatario,
        conteudo=dados.conteudo,
    )
    db.add(mensagem)
    db.commit()
    db.refresh(mensagem)
    return _item(mensagem, usuario.id_usuario)


@router.get("/nao-lidas", response_model=NaoLidas)
def contar_nao_lidas(db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    """Número para o selo do menu 'Mensagens'."""
    total = db.scalar(
        select(func.count()).select_from(Mensagem)
        .where(Mensagem.id_destinatario == usuario.id_usuario, Mensagem.lida.is_(False))
    ) or 0
    return NaoLidas(total=total)


@router.get("/conversas", response_model=list[ConversaResumo])
def listar_conversas(db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    """Caixa de entrada: uma linha por pessoa, com a última mensagem e as não lidas."""
    eu = usuario.id_usuario

    # última mensagem com cada pessoa (enviadas e recebidas, separadas e juntadas aqui)
    ultimo: dict[int, int] = {}
    enviadas = db.execute(
        select(Mensagem.id_destinatario, func.max(Mensagem.id_mensagem))
        .where(Mensagem.id_remetente == eu).group_by(Mensagem.id_destinatario)
    ).all()
    recebidas = db.execute(
        select(Mensagem.id_remetente, func.max(Mensagem.id_mensagem))
        .where(Mensagem.id_destinatario == eu).group_by(Mensagem.id_remetente)
    ).all()
    for outro, id_msg in [*enviadas, *recebidas]:
        ultimo[outro] = max(ultimo.get(outro, 0), id_msg)
    if not ultimo:
        return []

    nao_lidas = dict(db.execute(
        select(Mensagem.id_remetente, func.count())
        .where(Mensagem.id_destinatario == eu, Mensagem.lida.is_(False))
        .group_by(Mensagem.id_remetente)
    ).all())

    mensagens = {m.id_mensagem: m for m in db.scalars(select(Mensagem).where(Mensagem.id_mensagem.in_(ultimo.values())))}
    pessoas = {u.id_usuario: u for u in db.scalars(select(Usuario).where(Usuario.id_usuario.in_(ultimo.keys()))).unique()}

    conversas = [
        ConversaResumo(
            usuario=AutorResumo(id_usuario=outro, nome=pessoas[outro].nome),
            ultima_mensagem=_item(mensagens[id_msg], eu),
            nao_lidas=nao_lidas.get(outro, 0),
        )
        for outro, id_msg in sorted(ultimo.items(), key=lambda par: par[1], reverse=True)
        if outro in pessoas
    ]
    return conversas


@router.get("/conversa/{id_outro}", response_model=list[MensagemItem])
def abrir_conversa(
    id_outro: int,
    limite: int = Query(default=50, ge=1, le=100),
    antes_id: int | None = Query(default=None, gt=0, description="Carrega mensagens mais antigas que este id"),
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
):
    """Mensagens entre você e outra pessoa, da mais antiga para a mais nova.
    Abrir a conversa marca como lidas as mensagens recebidas dela."""
    _outro_usuario(db, id_outro, usuario)
    eu = usuario.id_usuario

    entre_os_dois = or_(
        and_(Mensagem.id_remetente == eu, Mensagem.id_destinatario == id_outro),
        and_(Mensagem.id_remetente == id_outro, Mensagem.id_destinatario == eu),
    )
    consulta = select(Mensagem).where(entre_os_dois)
    if antes_id:
        consulta = consulta.where(Mensagem.id_mensagem < antes_id)
    ids = [m.id_mensagem for m in db.scalars(consulta.order_by(Mensagem.id_mensagem.desc()).limit(limite))]

    # abrir a conversa marca como lidas as mensagens recebidas dessa pessoa
    db.execute(
        update(Mensagem)
        .where(Mensagem.id_remetente == id_outro, Mensagem.id_destinatario == eu, Mensagem.lida.is_(False))
        .values(lida=True)
    )
    db.commit()

    if not ids:
        return []
    mensagens = db.scalars(
        select(Mensagem).where(Mensagem.id_mensagem.in_(ids)).order_by(Mensagem.id_mensagem.asc())
    ).all()
    return [_item(m, eu) for m in mensagens]
