"""Bloqueio de login: 3 falhas seguidas bloqueiam o e-mail por 5 minutos.

Guardado em memória (zera ao reiniciar o servidor), suficiente para esta etapa.
"""
import math
from datetime import datetime, timedelta

MAX_TENTATIVAS = 3
BLOQUEIO_MINUTOS = 5

_falhas: dict[str, dict] = {}


def minutos_restantes(email: str) -> int:
    info = _falhas.get(email)
    if not info or not info["ate"]:
        return 0
    restante = (info["ate"] - datetime.now()).total_seconds()
    if restante <= 0:
        _falhas.pop(email, None)
        return 0
    return math.ceil(restante / 60)


def registrar_falha(email: str) -> None:
    info = _falhas.setdefault(email, {"n": 0, "ate": None})
    info["n"] += 1
    if info["n"] >= MAX_TENTATIVAS:
        info["n"] = 0
        info["ate"] = datetime.now() + timedelta(minutes=BLOQUEIO_MINUTOS)


def limpar(email: str) -> None:
    _falhas.pop(email, None)
