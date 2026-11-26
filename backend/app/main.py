import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from . import models  # noqa: F401  (registra todas as tabelas)
from .config import settings
from .database import Base, SessionLocal, engine, get_db
from .routers import admin, auth, categorias, denuncias, interesses, mensagens, pedidos, respostas
from .services.contas_base import garantir_dados_base

log = logging.getLogger("colaborae")


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.JWT_SECRET_PADRAO:
        log.error("JWT_SECRET não definido no .env. Configure uma chave forte antes de autenticar usuários.")
    try:
        Base.metadata.create_all(engine)  # só cria o que faltar; não mexe em tabelas existentes
        with SessionLocal() as db:
            garantir_dados_base(db)
    except Exception as erro:  # a API sobe mesmo assim; /saude mostra o problema
        log.error("Não foi possível preparar o banco: %s", erro)
    yield


app = FastAPI(title="Colaboraê API", version="0.8.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,  # em produção, trocar pelo endereço do front
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(categorias.router)
app.include_router(pedidos.router)
app.include_router(interesses.router)
app.include_router(respostas.router)
app.include_router(mensagens.router)
app.include_router(denuncias.router)
app.include_router(admin.router)


@app.get("/")
def raiz():
    return {"mensagem": "API do Colaboraê funcionando"}


@app.get("/saude")
def saude(db: Session = Depends(get_db)):
    total = db.execute(text("SELECT COUNT(*) FROM PERFIL")).scalar()
    return {"banco": "conectado", "perfis_cadastrados": total}
