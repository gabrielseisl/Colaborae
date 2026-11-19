"""Cria o primeiro administrador (a senha é digitada e guardada com hash).

Rode na pasta backend, com o venv ativo:
    python -m scripts.criar_admin
"""
import getpass

from sqlalchemy import select

from app.database import SessionLocal
from app.models.usuario import Usuario
from app.services.cpf import cpf_valido, somente_digitos
from app.services.seguranca import hash_senha

PERFIL_ADMIN = 3


def main():
    nome = input("Nome: ").strip()
    email = input("E-mail: ").strip().lower()
    cpf = input("CPF: ").strip()
    senha = getpass.getpass("Senha (mín. 8, com letras e números): ")

    if len(nome) < 3 or "@" not in email:
        raise SystemExit("Nome ou e-mail inválido.")
    if not cpf_valido(cpf):
        raise SystemExit("CPF inválido.")
    if len(senha) < 8 or not any(c.isalpha() for c in senha) or not any(c.isdigit() for c in senha):
        raise SystemExit("Senha fraca: use 8+ caracteres com letras e números.")

    cpf = somente_digitos(cpf)
    with SessionLocal() as db:
        existente = db.scalar(select(Usuario).where((Usuario.email == email) | (Usuario.cpf == cpf)))
        if existente:
            raise SystemExit("Já existe usuário com esse e-mail ou CPF.")
        db.add(Usuario(nome=nome, email=email, cpf=cpf, senha=hash_senha(senha), perfil_id=PERFIL_ADMIN))
        db.commit()
    print("Administrador criado com sucesso.")


if __name__ == "__main__":
    main()
