from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from .pedido import AutorResumo

Motivo = Literal["ofensivo", "discriminatorio", "falso", "spam", "inadequado", "outro"]

MOTIVOS_ROTULOS = {
    "ofensivo": "Conteúdo ofensivo",
    "discriminatorio": "Conteúdo discriminatório",
    "falso": "Informação falsa",
    "spam": "Spam ou propaganda",
    "inadequado": "Conteúdo inadequado",
    "outro": "Outro motivo",
}


class DenunciaCriar(BaseModel):
    motivo: Motivo
    descricao: str | None = Field(default=None, max_length=500)

    @field_validator("descricao")
    @classmethod
    def limpar(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        return v or None

    @model_validator(mode="after")
    def outro_exige_descricao(self):
        if self.motivo == "outro" and not self.descricao:
            raise ValueError("Descreva o motivo da denúncia")
        return self


class DenunciaDecisao(BaseModel):
    decisao: Literal["procedente", "improcedente"]
    remover_pedido: bool = False

    @model_validator(mode="after")
    def remocao_so_se_procedente(self):
        if self.remover_pedido and self.decisao != "procedente":
            raise ValueError("Só é possível remover o pedido quando a denúncia é procedente")
        return self


class MotivoItem(BaseModel):
    valor: str
    rotulo: str


class PedidoDenunciado(BaseModel):
    id_pedido: int
    titulo: str
    status: str
    autor: AutorResumo


class DenunciaItem(BaseModel):
    id_denuncia: int
    motivo: str
    motivo_rotulo: str
    descricao: str | None = None
    status: str
    data_denuncia: datetime
    denunciante: AutorResumo
    pedido: PedidoDenunciado


class DenunciaLista(BaseModel):
    total: int
    pagina: int
    limite: int
    itens: list[DenunciaItem]
