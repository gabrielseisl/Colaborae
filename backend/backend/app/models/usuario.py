from datetime import datetime

from sqlalchemy import ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..database import Base


class Perfil(Base):
    __tablename__ = "PERFIL"

    id_perfil: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    nome_perfil: Mapped[str] = mapped_column(String(30), unique=True)
    descricao: Mapped[str | None] = mapped_column(String(150))


class Usuario(Base):
    __tablename__ = "USUARIO"

    id_usuario: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    nome: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(120), unique=True)
    cpf: Mapped[str] = mapped_column(String(11), nullable=False)
    senha: Mapped[str] = mapped_column(String(255))
    telefone: Mapped[str | None] = mapped_column(String(20))
    perfil_id: Mapped[int] = mapped_column(ForeignKey("PERFIL.id_perfil"), default=1)
    ativo: Mapped[bool] = mapped_column(default=True)
    data_cadastro: Mapped[datetime] = mapped_column(server_default=func.now())

    perfil: Mapped[Perfil] = relationship(lazy="joined")
