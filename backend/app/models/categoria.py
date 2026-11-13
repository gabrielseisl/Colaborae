from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from ..database import Base


class Categoria(Base):
    __tablename__ = "CATEGORIA"

    id_categoria: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    nome: Mapped[str] = mapped_column(String(50), unique=True)
    descricao: Mapped[str | None] = mapped_column(String(150))
