from pydantic import BaseModel, ConfigDict, Field, field_validator


def _limpar(v: str | None) -> str | None:
    if v is None:
        return None
    v = " ".join(v.split())
    return v or None


class CategoriaCriar(BaseModel):
    nome: str = Field(min_length=2, max_length=50)
    descricao: str | None = Field(default=None, max_length=150)

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, v: str) -> str:
        v = _limpar(v)
        if not v or len(v) < 2:
            raise ValueError("Informe o nome da categoria")
        return v

    @field_validator("descricao")
    @classmethod
    def validar_descricao(cls, v: str | None) -> str | None:
        return _limpar(v)


class CategoriaAtualizar(BaseModel):
    nome: str | None = Field(default=None, min_length=2, max_length=50)
    descricao: str | None = Field(default=None, max_length=150)

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = _limpar(v)
        if not v or len(v) < 2:
            raise ValueError("Informe o nome da categoria")
        return v

    @field_validator("descricao")
    @classmethod
    def validar_descricao(cls, v: str | None) -> str | None:
        return _limpar(v)


class CategoriaResposta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_categoria: int
    nome: str
    descricao: str | None = None
