from datetime import datetime

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from ..database import Base


class Interesse(Base):
    __tablename__ = "INTERESSE_AJUDA"

    id_interesse: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    id_pedido: Mapped[int] = mapped_column(ForeignKey("PEDIDO_AJUDA.id_pedido", ondelete="CASCADE"))
    id_usuario: Mapped[int] = mapped_column(ForeignKey("USUARIO.id_usuario"))
    mensagem: Mapped[str | None] = mapped_column(String(500))
    status: Mapped[str] = mapped_column(String(20), default="pendente")
    data_interesse: Mapped[datetime] = mapped_column(default=datetime.now)
