from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..models.categoria import Categoria
from ..schemas.categoria import CategoriaAtualizar, CategoriaCriar, CategoriaResposta
from ..services.auth_deps import exigir_perfil, usuario_atual

router = APIRouter(prefix="/categorias", tags=["Categorias"])

# Usuários autenticados podem adicionar categorias ao publicar pedidos.


def _buscar(db: Session, id_categoria: int) -> Categoria:
    categoria = db.get(Categoria, id_categoria)
    if categoria is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Categoria não encontrada.")
    return categoria


def _garantir_nome_livre(db: Session, nome: str, ignorar_id: int | None = None) -> None:
    consulta = select(Categoria).where(func.lower(Categoria.nome) == nome.lower())
    existente = db.scalar(consulta)
    if existente and existente.id_categoria != ignorar_id:
        raise HTTPException(status.HTTP_409_CONFLICT, "Já existe uma categoria com esse nome.")


@router.get("", response_model=list[CategoriaResposta])
def listar(db: Session = Depends(get_db)):
    """Lista pública, usada nos filtros do mural e no formulário de pedido."""
    return db.scalars(select(Categoria).order_by(Categoria.nome)).all()


@router.get("/{id_categoria}", response_model=CategoriaResposta)
def obter(id_categoria: int, db: Session = Depends(get_db)):
    return _buscar(db, id_categoria)


@router.post("", response_model=CategoriaResposta, status_code=status.HTTP_201_CREATED)
def criar(dados: CategoriaCriar, db: Session = Depends(get_db), usuario=Depends(usuario_atual)):
    _garantir_nome_livre(db, dados.nome)
    categoria = Categoria(nome=dados.nome, descricao=dados.descricao)
    db.add(categoria)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Já existe uma categoria com esse nome.")
    db.refresh(categoria)
    return categoria


@router.patch("/{id_categoria}", response_model=CategoriaResposta)
def atualizar(
    id_categoria: int,
    dados: CategoriaAtualizar,
    db: Session = Depends(get_db),
    _=Depends(exigir_perfil("administrador", "editor")),
):
    categoria = _buscar(db, id_categoria)
    campos = dados.model_dump(exclude_unset=True)

    if "nome" in campos:
        if campos["nome"] is None:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "O nome não pode ficar vazio.")
        _garantir_nome_livre(db, campos["nome"], ignorar_id=id_categoria)

    for campo, valor in campos.items():
        setattr(categoria, campo, valor)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Já existe uma categoria com esse nome.")
    db.refresh(categoria)
    return categoria


@router.delete("/{id_categoria}", status_code=status.HTTP_204_NO_CONTENT)
def excluir(id_categoria: int, db: Session = Depends(get_db), _=Depends(exigir_perfil("administrador", "editor"))):
    categoria = _buscar(db, id_categoria)

    # Todo pedido precisa de uma categoria existente: não dá para excluir uma em uso.
    em_uso = db.execute(
        text("SELECT COUNT(*) FROM PEDIDO_AJUDA WHERE id_categoria = :id"),
        {"id": id_categoria},
    ).scalar()
    if em_uso:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"Não é possível excluir: {em_uso} pedido(s) usam esta categoria.",
        )

    db.delete(categoria)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Não é possível excluir: categoria em uso.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
