from datetime import datetime, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models.categoria import Categoria
from ..models.interesse import Interesse
from ..models.pedido import (
    ABERTO, CONCLUIDO, EM_ANDAMENTO, INATIVO, PENDENTE, REJEITADO, Pedido,
)
from ..models.resposta import Resposta
from ..models.usuario import Usuario
from ..schemas.pedido import (
    AutorResumo, CategoriaResumo, PedidoAtualizar, PedidoCriar, PedidoLista, PedidoResposta,
)
from ..services.auth_deps import exigir_perfil, usuario_atual, usuario_opcional

router = APIRouter(prefix="/pedidos", tags=["Pedidos"])

MODERADORES = ("administrador", "editor")
moderador = exigir_perfil(*MODERADORES)

STATUS_PUBLICOS = (ABERTO, EM_ANDAMENTO, CONCLUIDO)   # visíveis a qualquer pessoa pelo link
STATUS_EDITAVEIS = (PENDENTE, ABERTO, REJEITADO)
STATUS_DUPLICIDADE = (PENDENTE, ABERTO, EM_ANDAMENTO)
LIMITE_PEDIDOS_POR_DIA = 5


# ---------- auxiliares ----------

def _montar(db: Session, pedidos: list[Pedido]) -> list[PedidoResposta]:
    """Converte pedidos em respostas, com contagem de apoios e comentários."""
    ids = [p.id_pedido for p in pedidos]
    apoios, comentarios = {}, {}
    if ids:
        apoios = dict(db.execute(
            select(Interesse.id_pedido, func.count())
            .where(Interesse.id_pedido.in_(ids)).group_by(Interesse.id_pedido)
        ).all())
        comentarios = dict(db.execute(
            select(Resposta.id_pedido, func.count())
            .where(Resposta.id_pedido.in_(ids)).group_by(Resposta.id_pedido)
        ).all())
    return [
        PedidoResposta(
            id_pedido=p.id_pedido,
            titulo=p.titulo,
            descricao=p.descricao,
            status=p.status,
            data_publicacao=p.data_publicacao,
            data_atualizacao=p.data_atualizacao,
            categoria=CategoriaResumo(id_categoria=p.categoria.id_categoria, nome=p.categoria.nome),
            autor=AutorResumo(id_usuario=p.autor.id_usuario, nome=p.autor.nome),
            total_apoios=apoios.get(p.id_pedido, 0),
            total_comentarios=comentarios.get(p.id_pedido, 0),
        )
        for p in pedidos
    ]


def _listar(db: Session, condicoes: list, pagina: int, limite: int, ordem) -> PedidoLista:
    total = db.scalar(select(func.count()).select_from(Pedido).where(*condicoes)) or 0
    pedidos = db.scalars(
        select(Pedido).where(*condicoes).order_by(*ordem)
        .offset((pagina - 1) * limite).limit(limite)
    ).unique().all()
    return PedidoLista(total=total, pagina=pagina, limite=limite, itens=_montar(db, list(pedidos)))


def _buscar(db: Session, id_pedido: int) -> Pedido:
    pedido = db.get(Pedido, id_pedido)
    if pedido is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Pedido não encontrado.")
    return pedido


def _exigir_autor(pedido: Pedido, usuario: Usuario) -> None:
    if pedido.id_usuario != usuario.id_usuario:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Você só pode alterar os seus próprios pedidos.")


def _exigir_categoria(db: Session, id_categoria: int) -> None:
    if db.get(Categoria, id_categoria) is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Categoria inexistente.")


def _titulo_duplicado(db: Session, id_usuario: int, titulo: str, ignorar: int | None = None) -> bool:
    consulta = select(Pedido.id_pedido).where(
        Pedido.id_usuario == id_usuario,
        func.lower(Pedido.titulo) == titulo.lower(),
        Pedido.status.in_(STATUS_DUPLICIDADE),
    )
    if ignorar is not None:
        consulta = consulta.where(Pedido.id_pedido != ignorar)
    return db.scalar(consulta) is not None


# ---------- listagens ----------

@router.get("", response_model=PedidoLista)
def listar_mural(
    q: str | None = Query(default=None, max_length=100, description="Busca no título e na descrição"),
    categoria: int | None = Query(default=None, gt=0, description="Filtra por id da categoria"),
    pagina: int = Query(default=1, ge=1),
    limite: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),
):
    """Mural público: só pedidos com status 'aberto'."""
    condicoes = [Pedido.status == ABERTO]
    if q and q.strip():
        termo = q.strip()
        condicoes.append(or_(
            Pedido.titulo.icontains(termo, autoescape=True),
            Pedido.descricao.icontains(termo, autoescape=True),
        ))
    if categoria:
        condicoes.append(Pedido.id_categoria == categoria)
    return _listar(db, condicoes, pagina, limite, [Pedido.data_publicacao.desc(), Pedido.id_pedido.desc()])


@router.get("/meus", response_model=PedidoLista)
def listar_meus(
    status_filtro: Literal["pendente", "aberto", "em_andamento", "concluido", "rejeitado", "inativo"] | None
    = Query(default=None, alias="status"),
    pagina: int = Query(default=1, ge=1),
    limite: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
):
    """'Meus pedidos': todos os status, só do usuário logado."""
    condicoes = [Pedido.id_usuario == usuario.id_usuario]
    if status_filtro:
        condicoes.append(Pedido.status == status_filtro)
    return _listar(db, condicoes, pagina, limite, [Pedido.data_publicacao.desc(), Pedido.id_pedido.desc()])


@router.get("/pendentes", response_model=PedidoLista)
def listar_pendentes(
    pagina: int = Query(default=1, ge=1),
    limite: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),
    _=Depends(moderador),
):
    """Fila de moderação (administrador e editor), mais antigos primeiro."""
    return _listar(db, [Pedido.status == PENDENTE], pagina, limite, [Pedido.data_publicacao.asc(), Pedido.id_pedido.asc()])


@router.get("/todos", response_model=PedidoLista)
def listar_todos(
    q: str | None = Query(default=None, max_length=100),
    status_filtro: Literal["pendente", "aberto", "em_andamento", "concluido", "rejeitado", "inativo"] | None
    = Query(default=None, alias="status"),
    categoria: int | None = Query(default=None, gt=0),
    pagina: int = Query(default=1, ge=1),
    limite: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),
    _=Depends(moderador),
):
    """Todos os pedidos, de qualquer status (administrador e editor)."""
    condicoes = []
    if q and q.strip():
        termo = q.strip()
        condicoes.append(or_(
            Pedido.titulo.icontains(termo, autoescape=True),
            Pedido.descricao.icontains(termo, autoescape=True),
        ))
    if status_filtro:
        condicoes.append(Pedido.status == status_filtro)
    if categoria:
        condicoes.append(Pedido.id_categoria == categoria)
    return _listar(db, condicoes, pagina, limite, [Pedido.data_publicacao.desc(), Pedido.id_pedido.desc()])


@router.get("/{id_pedido}", response_model=PedidoResposta)
def obter(id_pedido: int, db: Session = Depends(get_db), usuario: Usuario | None = Depends(usuario_opcional)):
    pedido = _buscar(db, id_pedido)
    if pedido.status not in STATUS_PUBLICOS:
        eh_autor = usuario is not None and usuario.id_usuario == pedido.id_usuario
        eh_moderador = usuario is not None and usuario.perfil.nome_perfil in MODERADORES
        if not (eh_autor or eh_moderador):
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Pedido não encontrado.")
    return _montar(db, [pedido])[0]


# ---------- criar e editar ----------

@router.post("", response_model=PedidoResposta, status_code=status.HTTP_201_CREATED)
def criar(dados: PedidoCriar, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    """Cria o pedido com status 'pendente' (vai para análise antes de aparecer no mural)."""
    _exigir_categoria(db, dados.id_categoria)

    if _titulo_duplicado(db, usuario.id_usuario, dados.titulo):
        raise HTTPException(status.HTTP_409_CONFLICT, "Você já tem um pedido ativo com este título.")

    desde = datetime.now() - timedelta(days=1)
    recentes = db.scalar(
        select(func.count()).select_from(Pedido)
        .where(Pedido.id_usuario == usuario.id_usuario, Pedido.data_publicacao >= desde)
    ) or 0
    if recentes >= LIMITE_PEDIDOS_POR_DIA:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"Limite de {LIMITE_PEDIDOS_POR_DIA} pedidos por dia atingido. Tente novamente amanhã.",
        )

    pedido = Pedido(
        id_usuario=usuario.id_usuario,
        id_categoria=dados.id_categoria,
        titulo=dados.titulo,
        descricao=dados.descricao,
        status=PENDENTE,
    )
    db.add(pedido)
    db.commit()
    db.refresh(pedido)
    return _montar(db, [pedido])[0]


@router.patch("/{id_pedido}", response_model=PedidoResposta)
def editar(
    id_pedido: int,
    dados: PedidoAtualizar,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_atual),
):
    """O autor edita (e o pedido volta para análise se já estava no mural ou rejeitado).
    Administrador e editor também editam qualquer pedido, sem mudar o status."""
    pedido = _buscar(db, id_pedido)
    eh_moderador = usuario.perfil.nome_perfil in MODERADORES
    if not eh_moderador:
        _exigir_autor(pedido, usuario)

    campos = {k: v for k, v in dados.model_dump(exclude_unset=True).items() if v is not None}
    if not campos:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Informe ao menos um campo para alterar.")
    if not eh_moderador and pedido.status not in STATUS_EDITAVEIS:
        raise HTTPException(status.HTTP_409_CONFLICT, f"Pedido com status '{pedido.status}' não pode ser editado.")

    if "id_categoria" in campos:
        _exigir_categoria(db, campos["id_categoria"])
    if "titulo" in campos and _titulo_duplicado(db, pedido.id_usuario, campos["titulo"], ignorar=pedido.id_pedido):
        raise HTTPException(status.HTTP_409_CONFLICT, "Você já tem um pedido ativo com este título.")

    mudou = any(getattr(pedido, campo) != valor for campo, valor in campos.items())
    for campo, valor in campos.items():
        setattr(pedido, campo, valor)
    if mudou and not eh_moderador and pedido.status in (ABERTO, REJEITADO):
        pedido.status = PENDENTE  # conteúdo alterado: passa por nova análise
    db.commit()
    db.refresh(pedido)
    return _montar(db, [pedido])[0]


# ---------- ações do autor ----------

@router.post("/{id_pedido}/inativar", response_model=PedidoResposta)
def inativar(id_pedido: int, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    pedido = _buscar(db, id_pedido)
    _exigir_autor(pedido, usuario)
    if pedido.status in (INATIVO, CONCLUIDO):
        raise HTTPException(status.HTTP_409_CONFLICT, f"Pedido já está '{pedido.status}'.")
    pedido.status = INATIVO
    db.commit()
    db.refresh(pedido)
    return _montar(db, [pedido])[0]


@router.post("/{id_pedido}/concluir", response_model=PedidoResposta)
def concluir(id_pedido: int, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    pedido = _buscar(db, id_pedido)
    _exigir_autor(pedido, usuario)
    if pedido.status not in (ABERTO, EM_ANDAMENTO):
        raise HTTPException(status.HTTP_409_CONFLICT, "Só pedidos abertos ou em andamento podem ser concluídos.")
    pedido.status = CONCLUIDO
    db.commit()
    db.refresh(pedido)
    return _montar(db, [pedido])[0]


# ---------- moderação ----------

@router.post("/{id_pedido}/aprovar", response_model=PedidoResposta)
def aprovar(id_pedido: int, db: Session = Depends(get_db), _=Depends(moderador)):
    pedido = _buscar(db, id_pedido)
    if pedido.status not in (PENDENTE, REJEITADO):
        raise HTTPException(status.HTTP_409_CONFLICT, "Só pedidos pendentes ou rejeitados podem ser aprovados.")
    pedido.status = ABERTO
    db.commit()
    db.refresh(pedido)
    return _montar(db, [pedido])[0]


@router.post("/{id_pedido}/rejeitar", response_model=PedidoResposta)
def rejeitar(id_pedido: int, db: Session = Depends(get_db), _=Depends(moderador)):
    pedido = _buscar(db, id_pedido)
    if pedido.status not in (PENDENTE, ABERTO):
        raise HTTPException(status.HTTP_409_CONFLICT, "Só pedidos pendentes ou abertos podem ser rejeitados.")
    pedido.status = REJEITADO
    db.commit()
    db.refresh(pedido)
    return _montar(db, [pedido])[0]


# ---------- exclusão ----------

@router.delete("/{id_pedido}", status_code=status.HTTP_204_NO_CONTENT)
def excluir(id_pedido: int, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    """O autor exclui o próprio pedido; administrador e editor removem qualquer um."""
    pedido = _buscar(db, id_pedido)
    eh_moderador = usuario.perfil.nome_perfil in MODERADORES
    if pedido.id_usuario != usuario.id_usuario and not eh_moderador:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Você só pode excluir os seus próprios pedidos.")
    db.delete(pedido)  # interesses, respostas e denúncias saem junto (ON DELETE CASCADE)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
