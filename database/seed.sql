-- Colaboraê: dados iniciais
-- Execute com o banco já selecionado, depois do schema.sql.

INSERT INTO PERFIL (id_perfil, nome_perfil, descricao) VALUES
  (1, 'usuario',       'Publica pedidos, demonstra interesse e envia mensagens'),
  (2, 'editor',        'Revisa publicações e organiza categorias'),
  (3, 'administrador', 'Gerencia usuários, permissões, denúncias e publicações');

INSERT INTO CATEGORIA (nome, descricao) VALUES
  ('Estudos',     'Reforço escolar, trabalhos e orientação'),
  ('Doações',     'Roupas, alimentos, móveis e outros itens'),
  ('Tecnologia',  'Suporte com computadores, celulares e internet'),
  ('Animais',     'Cuidados, adoção e apoio com pets'),
  ('Comunidade',  'Ações e necessidades do bairro');
