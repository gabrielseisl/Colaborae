from datetime import datetime

from sqlalchemy import ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column

from ..database import Base


class Resposta(Base):
    __tablename__ = "RESPOSTA"

    id_resposta: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    id_pedido: Mapped[int] = mapped_column(ForeignKey("PEDIDO_AJUDA.id_pedido", ondelete="CASCADE"))
    id_usuario: Mapped[int] = mapped_column(ForeignKey("USUARIO.id_usuario"))
    mensagem: Mapped[str] = mapped_column(Text)
    data_resposta: Mapped[datetime] = mapped_column(default=datetime.now)
