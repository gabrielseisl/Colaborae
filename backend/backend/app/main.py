from pathlib import Path

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db
from .models.usuario import Perfil
from .models.categoria import Categoria
from .routers import (
    admin,
    auth,
    categorias,
    denuncias,
    interesses,
    mensagens,
    pedidos,
    respostas,
)

BASE_DIR = Path(__file__).resolve().parents[2]
FRONTEND_DIR = BASE_DIR / "frontend"

app = FastAPI(title="Colaboraê API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Rotas da API
app.include_router(auth.router)
app.include_router(categorias.router)
app.include_router(pedidos.router)
app.include_router(interesses.router)
app.include_router(respostas.router)
app.include_router(mensagens.router)
app.include_router(denuncias.router)
app.include_router(admin.router)


def inicializar_perfis(db: Session):
    perfis = [
        {"id_perfil": 1, "nome_perfil": "usuario", "descricao": "Usuário comum"},
        {"id_perfil": 2, "nome_perfil": "editor", "descricao": "Editor de conteúdo"},
        {"id_perfil": 3, "nome_perfil": "administrador", "descricao": "Administrador do sistema"},
    ]

    for dados in perfis:
        existente = db.scalar(
            select(Perfil).where(Perfil.nome_perfil == dados["nome_perfil"])
        )
        if existente is None:
            db.add(Perfil(**dados))

    categorias = [
        ("Estudos", "Reforço escolar, materiais e orientação"),
        ("Alimentação", "Alimentos, refeições e cestas básicas"),
        ("Roupas e calçados", "Doação de roupas, calçados e agasalhos"),
        ("Móveis e utensílios", "Móveis e itens para casa"),
        ("Saúde e bem-estar", "Apoio com cuidados e bem-estar"),
        ("Transporte", "Ajuda com deslocamento e transporte"),
        ("Tecnologia", "Computadores, celulares e internet"),
        ("Animais", "Cuidados, adoção e apoio a animais"),
        ("Moradia", "Itens e apoio relacionados à moradia"),
        ("Comunidade", "Ações e necessidades do bairro"),
        ("Outros", "Outras necessidades")
    ]
    for nome, descricao in categorias:
        existente = db.scalar(select(Categoria).where(func.lower(Categoria.nome) == nome.lower()))
        if existente is None:
            db.add(Categoria(nome=nome, descricao=descricao))
    db.commit()


@app.on_event("startup")
def startup():
    db = next(get_db())
    try:
        inicializar_perfis(db)
    finally:
        db.close()


@app.get("/api-info", tags=["Sistema"])
def api_info():
    return {"mensagem": "API do Colaboraê funcionando", "documentacao": "/docs"}


@app.get("/saude", tags=["Sistema"])
def saude(db: Session = Depends(get_db)):
    total = db.execute(text("SELECT COUNT(*) FROM PERFIL")).scalar()
    return {"banco": "conectado", "perfis_cadastrados": total}


@app.get("/", include_in_schema=False)
def pagina_inicial():
    return FileResponse(FRONTEND_DIR / "index.html")


# Arquivos estáticos: esta montagem fica por último para não interceptar a API.
app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
