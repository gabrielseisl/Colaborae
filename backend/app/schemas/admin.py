from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class UsuarioAdmin(BaseModel):
    # sem CPF nem senha: dados pessoais continuam protegidos
    id_usuario: int
    nome: str
    email: str
    telefone: str | None = None
    perfil: str
    ativo: bool
    data_cadastro: datetime


class UsuarioAdminLista(BaseModel):
    total: int
    pagina: int
    limite: int
    itens: list[UsuarioAdmin]


class PerfilAlterar(BaseModel):
    perfil: Literal["usuario", "editor", "administrador"]


class AtivoAlterar(BaseModel):
    ativo: bool


class ContagemCategoria(BaseModel):
    categoria: str
    total_pedidos: int


class Estatisticas(BaseModel):
    usuarios_total: int
    usuarios_ativos: int
    usuarios_por_perfil: dict[str, int]
    pedidos_total: int
    pedidos_por_status: dict[str, int]
    pedidos_por_categoria: list[ContagemCategoria]
    interesses_total: int
    respostas_total: int
    mensagens_total: int
    denuncias_total: int
    denuncias_por_status: dict[str, int]
