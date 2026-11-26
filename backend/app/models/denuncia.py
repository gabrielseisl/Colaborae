from datetime import datetime

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from ..database import Base


class Denuncia(Base):
    __tablename__ = "DENUNCIA"

    id_denuncia: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    id_usuario: Mapped[int] = mapped_column(ForeignKey("USUARIO.id_usuario"))   # quem denunciou
    id_pedido: Mapped[int] = mapped_column(ForeignKey("PEDIDO_AJUDA.id_pedido", ondelete="CASCADE"))
    motivo: Mapped[str] = mapped_column(String(100))
    descricao: Mapped[str | None] = mapped_column(String(500))
    # pendente -> em_analise -> procedente | improcedente
    status: Mapped[str] = mapped_column(String(20), default="pendente")
    data_denuncia: Mapped[datetime] = mapped_column(default=datetime.now)
