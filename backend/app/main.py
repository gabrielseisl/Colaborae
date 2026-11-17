from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from .database import get_db
from .routers import admin, auth, categorias, denuncias, interesses, mensagens, pedidos, respostas

app = FastAPI(title="Colaboraê API", version="0.7.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # em produção, trocar pelo endereço do front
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
