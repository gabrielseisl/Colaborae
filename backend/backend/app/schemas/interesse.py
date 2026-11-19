from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from .pedido import AutorResumo


class InteresseCriar(BaseModel):
    mensagem: str | None = Field(default=None, max_length=500)

    @field_validator("mensagem")
    @classmethod
    def limpar(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        return v or None


class InteresseResposta(BaseModel):
    id_interesse: int
    id_pedido: int
    mensagem: str | None = None
    status: str
    data_interesse: datetime
    usuario: AutorResumo


class PedidoResumo(BaseModel):
    id_pedido: int
    titulo: str
    status: str


class InteresseMeu(BaseModel):
    id_interesse: int
    mensagem: str | None = None
    status: str
    data_interesse: datetime
    pedido: PedidoResumo
