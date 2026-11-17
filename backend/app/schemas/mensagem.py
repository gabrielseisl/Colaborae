from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from .pedido import AutorResumo


class MensagemCriar(BaseModel):
    id_destinatario: int = Field(gt=0)
    conteudo: str = Field(min_length=1, max_length=2000)

    @field_validator("conteudo")
    @classmethod
    def limpar(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Escreva uma mensagem")
        return v


class MensagemItem(BaseModel):
    id_mensagem: int
    id_remetente: int
    id_destinatario: int
    conteudo: str
    data_envio: datetime
    lida: bool
    minha: bool  # true quando quem está logado é o remetente


class ConversaResumo(BaseModel):
    usuario: AutorResumo          # a outra pessoa da conversa
    ultima_mensagem: MensagemItem
    nao_lidas: int


class NaoLidas(BaseModel):
    total: int
