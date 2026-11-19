from datetime import datetime

from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..database import Base
from .categoria import Categoria
from .usuario import Usuario

# Status possíveis (iguais ao ENUM do banco)
PENDENTE = "pendente"          # aguardando aprovação
ABERTO = "aberto"              # visível no mural
EM_ANDAMENTO = "em_andamento"  # alguém está ajudando
CONCLUIDO = "concluido"        # ajuda combinada / encerrado
REJEITADO = "rejeitado"        # reprovado na moderação
INATIVO = "inativo"            # inativado pelo autor


class Pedido(Base):
    __tablename__ = "PEDIDO_AJUDA"

    id_pedido: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    id_usuario: Mapped[int] = mapped_column(ForeignKey("USUARIO.id_usuario"))
    id_categoria: Mapped[int] = mapped_column(ForeignKey("CATEGORIA.id_categoria"))
    titulo: Mapped[str] = mapped_column(String(150))
    descricao: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default=PENDENTE)
    data_publicacao: Mapped[datetime] = mapped_column(default=datetime.now)
    data_atualizacao: Mapped[datetime] = mapped_column(default=datetime.now, onupdate=datetime.now)

    autor: Mapped[Usuario] = relationship(lazy="joined")
    categoria: Mapped[Categoria] = relationship(lazy="joined")
