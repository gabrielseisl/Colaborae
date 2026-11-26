from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from ..services.cpf import cpf_valido, somente_digitos


class UsuarioCadastro(BaseModel):
    nome: str = Field(min_length=3, max_length=100)
    email: EmailStr
    cpf: str
    senha: str = Field(min_length=8, max_length=72)
    telefone: str | None = Field(default=None, max_length=20)

    @field_validator("nome")
    @classmethod
    def limpar_nome(cls, v: str) -> str:
        v = " ".join(v.split())
        if len(v) < 3:
            raise ValueError("Informe o nome completo")
        return v

    @field_validator("cpf")
    @classmethod
    def validar_cpf(cls, v: str) -> str:
        if not cpf_valido(v):
            raise ValueError("CPF inválido")
        return somente_digitos(v)

    @field_validator("senha")
    @classmethod
    def validar_senha(cls, v: str) -> str:
        if not any(c.isalpha() for c in v) or not any(c.isdigit() for c in v):
            raise ValueError("A senha deve ter letras e números")
        return v


class UsuarioLogin(BaseModel):
    email: EmailStr
    senha: str = Field(min_length=1, max_length=72)


class UsuarioResposta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_usuario: int
    nome: str
    email: EmailStr
    telefone: str | None = None
    perfil: str


class TokenResposta(BaseModel):
    access_token: str
    token_type: str = "bearer"
    usuario: UsuarioResposta


class PerfilAtualizar(BaseModel):
    nome: str | None = Field(default=None, min_length=3, max_length=100)
    telefone: str | None = Field(default=None, max_length=20)

    @field_validator("nome")
    @classmethod
    def limpar_nome(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = " ".join(v.split())
        if len(v) < 3:
            raise ValueError("Informe o nome completo")
        return v

    @field_validator("telefone")
    @classmethod
    def limpar_telefone(cls, v: str | None) -> str | None:
        if v is None:
            return v
        return v.strip()


class SenhaAlterar(BaseModel):
    senha_atual: str = Field(min_length=1, max_length=72)
    senha_nova: str = Field(min_length=8, max_length=72)

    @field_validator("senha_nova")
    @classmethod
    def validar_senha(cls, v: str) -> str:
        if not any(c.isalpha() for c in v) or not any(c.isdigit() for c in v):
            raise ValueError("A senha deve ter letras e números")
        return v
