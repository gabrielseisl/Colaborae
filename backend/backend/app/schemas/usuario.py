from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class UsuarioCadastro(BaseModel):
    nome: str = Field(min_length=3, max_length=100)
    email: EmailStr
    senha: str = Field(min_length=8, max_length=72)
    cpf: str = Field(min_length=11, max_length=11)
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
    def validar_formato_cpf(cls, v: str) -> str:
        # CPF fictício permitido: exige apenas 11 dígitos, sem validar dígitos verificadores.
        digitos = "".join(c for c in v if c.isdigit())
        if len(digitos) != 11:
            raise ValueError("Informe 11 dígitos para o CPF (pode ser fictício).")
        return digitos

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


class UsuarioAtualizar(BaseModel):
    nome: str = Field(min_length=3, max_length=100)
    telefone: str | None = Field(default=None, max_length=20)

    @field_validator("nome")
    @classmethod
    def limpar_nome_atualizacao(cls, v: str) -> str:
        v = " ".join(v.split())
        if len(v) < 3:
            raise ValueError("Informe um nome com pelo menos 3 caracteres")
        return v

    @field_validator("telefone")
    @classmethod
    def limpar_telefone_atualizacao(cls, v: str | None) -> str | None:
        return v.strip() if v and v.strip() else None
