from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from .pedido import AutorResumo


class RespostaCriar(BaseModel):
    mensagem: str = Field(min_length=1, max_length=1000)

    @field_validator("mensagem")
    @classmethod
    def limpar(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Escreva uma mensagem")
        return v


class RespostaItem(BaseModel):
    id_resposta: int
    id_pedido: int
    mensagem: str
    data_resposta: datetime
    autor: AutorResumo
