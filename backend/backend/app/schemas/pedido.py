from datetime import datetime

from pydantic import BaseModel, Field, field_validator


def _limpar(v: str | None) -> str | None:
    if v is None:
        return None
    return " ".join(v.split())


class PedidoCriar(BaseModel):
    titulo: str = Field(min_length=5, max_length=150)
    descricao: str = Field(min_length=10, max_length=2000)
    id_categoria: int = Field(gt=0)

    @field_validator("titulo")
    @classmethod
    def limpar_titulo(cls, v: str) -> str:
        v = _limpar(v)
        if len(v) < 5:
            raise ValueError("O título deve ter pelo menos 5 caracteres")
        return v

    @field_validator("descricao")
    @classmethod
    def limpar_descricao(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 10:
            raise ValueError("A descrição deve ter pelo menos 10 caracteres")
        return v


class PedidoAtualizar(BaseModel):
    titulo: str | None = Field(default=None, min_length=5, max_length=150)
    descricao: str | None = Field(default=None, min_length=10, max_length=2000)
    id_categoria: int | None = Field(default=None, gt=0)

    @field_validator("titulo")
    @classmethod
    def limpar_titulo(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = _limpar(v)
        if len(v) < 5:
            raise ValueError("O título deve ter pelo menos 5 caracteres")
        return v

    @field_validator("descricao")
    @classmethod
    def limpar_descricao(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = v.strip()
        if len(v) < 10:
            raise ValueError("A descrição deve ter pelo menos 10 caracteres")
        return v


class CategoriaResumo(BaseModel):
    id_categoria: int
    nome: str


class AutorResumo(BaseModel):
    # só o necessário para o card: nunca e-mail, CPF ou telefone
    id_usuario: int
    nome: str


class PedidoResposta(BaseModel):
    id_pedido: int
    titulo: str
    descricao: str
    status: str
    data_publicacao: datetime
    data_atualizacao: datetime
    categoria: CategoriaResumo
    autor: AutorResumo
    total_apoios: int = 0
    total_comentarios: int = 0


class PedidoLista(BaseModel):
    total: int
    pagina: int
    limite: int
    itens: list[PedidoResposta]
