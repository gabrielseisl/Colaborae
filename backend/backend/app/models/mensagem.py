from datetime import datetime

from sqlalchemy import ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column

from ..database import Base


class Mensagem(Base):
    __tablename__ = "MENSAGEM"

    id_mensagem: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    id_remetente: Mapped[int] = mapped_column(ForeignKey("USUARIO.id_usuario"))
    id_destinatario: Mapped[int] = mapped_column(ForeignKey("USUARIO.id_usuario"))
    conteudo: Mapped[str] = mapped_column(Text)
    data_envio: Mapped[datetime] = mapped_column(default=datetime.now)
    lida: Mapped[bool] = mapped_column(default=False)
