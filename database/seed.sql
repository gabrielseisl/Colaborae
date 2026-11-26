-- Colaboraê: dados iniciais
-- Execute com o banco já selecionado, depois do schema.sql.
-- Pode rodar mais de uma vez: não duplica nada (INSERT IGNORE).
-- Obs.: a própria API também cria estes dados ao iniciar, então este arquivo é opcional.

INSERT IGNORE INTO PERFIL (id_perfil, nome_perfil, descricao) VALUES
  (1, 'usuario',       'Publica pedidos, demonstra interesse e envia mensagens'),
  (2, 'editor',        'Revisa publicações e organiza categorias'),
  (3, 'administrador', 'Gerencia usuários, permissões, denúncias e publicações');

INSERT IGNORE INTO CATEGORIA (nome, descricao) VALUES
  ('Estudos',     'Reforço escolar, trabalhos e orientação'),
  ('Doações',     'Roupas, alimentos, móveis e outros itens'),
  ('Tecnologia',  'Suporte com computadores, celulares e internet'),
  ('Animais',     'Cuidados, adoção e apoio com pets'),
  ('Comunidade',  'Ações e necessidades do bairro');

-- Por seguranca, este seed nao cria contas de usuario ou administracao.
-- Crie o primeiro administrador localmente com: python -m scripts.criar_admin
