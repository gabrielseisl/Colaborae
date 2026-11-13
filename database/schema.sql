-- Colaboraê: criação das tabelas
-- Execute com o banco já selecionado (duplo clique no Workbench).

CREATE TABLE PERFIL (
  id_perfil   INT AUTO_INCREMENT PRIMARY KEY,
  nome_perfil VARCHAR(30)  NOT NULL UNIQUE,
  descricao   VARCHAR(150)
);

CREATE TABLE USUARIO (
  id_usuario    INT AUTO_INCREMENT PRIMARY KEY,
  nome          VARCHAR(100) NOT NULL,
  email         VARCHAR(120) NOT NULL UNIQUE,
  cpf           CHAR(11)     NOT NULL UNIQUE,
  senha         VARCHAR(255) NOT NULL,          -- hash bcrypt
  telefone      VARCHAR(20),
  perfil_id     INT          NOT NULL DEFAULT 1,
  ativo         TINYINT(1)   NOT NULL DEFAULT 1,
  data_cadastro DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_usuario_perfil FOREIGN KEY (perfil_id) REFERENCES PERFIL(id_perfil)
);

CREATE TABLE CATEGORIA (
  id_categoria INT AUTO_INCREMENT PRIMARY KEY,
  nome         VARCHAR(50) NOT NULL UNIQUE,
  descricao    VARCHAR(150)
);

CREATE TABLE PEDIDO_AJUDA (
  id_pedido        INT AUTO_INCREMENT PRIMARY KEY,
  id_usuario       INT          NOT NULL,
  id_categoria     INT          NOT NULL,
  titulo           VARCHAR(150) NOT NULL,
  descricao        TEXT         NOT NULL,
  status           ENUM('pendente','aberto','em_andamento','concluido','rejeitado','inativo')
                   NOT NULL DEFAULT 'pendente',
  data_publicacao  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  data_atualizacao DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_pedido_usuario   FOREIGN KEY (id_usuario)   REFERENCES USUARIO(id_usuario),
  CONSTRAINT fk_pedido_categoria FOREIGN KEY (id_categoria) REFERENCES CATEGORIA(id_categoria),
  INDEX idx_pedido_status (status),
  INDEX idx_pedido_categoria (id_categoria)
);

CREATE TABLE INTERESSE_AJUDA (
  id_interesse   INT AUTO_INCREMENT PRIMARY KEY,
  id_pedido      INT NOT NULL,
  id_usuario     INT NOT NULL,
  mensagem       VARCHAR(500),
  status         ENUM('pendente','aceito','recusado') NOT NULL DEFAULT 'pendente',
  data_interesse DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_interesse_pedido  FOREIGN KEY (id_pedido)  REFERENCES PEDIDO_AJUDA(id_pedido) ON DELETE CASCADE,
  CONSTRAINT fk_interesse_usuario FOREIGN KEY (id_usuario) REFERENCES USUARIO(id_usuario),
  CONSTRAINT uq_interesse UNIQUE (id_pedido, id_usuario)
);

CREATE TABLE RESPOSTA (
  id_resposta   INT AUTO_INCREMENT PRIMARY KEY,
  id_pedido     INT  NOT NULL,
  id_usuario    INT  NOT NULL,
  mensagem      TEXT NOT NULL,
  data_resposta DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_resposta_pedido  FOREIGN KEY (id_pedido)  REFERENCES PEDIDO_AJUDA(id_pedido) ON DELETE CASCADE,
  CONSTRAINT fk_resposta_usuario FOREIGN KEY (id_usuario) REFERENCES USUARIO(id_usuario)
);

CREATE TABLE DENUNCIA (
  id_denuncia   INT AUTO_INCREMENT PRIMARY KEY,
  id_usuario    INT          NOT NULL,
  id_pedido     INT          NOT NULL,
  motivo        VARCHAR(100) NOT NULL,
  descricao     VARCHAR(500),
  status        ENUM('pendente','em_analise','procedente','improcedente') NOT NULL DEFAULT 'pendente',
  data_denuncia DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_denuncia_usuario FOREIGN KEY (id_usuario) REFERENCES USUARIO(id_usuario),
  CONSTRAINT fk_denuncia_pedido  FOREIGN KEY (id_pedido)  REFERENCES PEDIDO_AJUDA(id_pedido) ON DELETE CASCADE
);

CREATE TABLE MENSAGEM (
  id_mensagem     INT AUTO_INCREMENT PRIMARY KEY,
  id_remetente    INT  NOT NULL,
  id_destinatario INT  NOT NULL,
  conteudo        TEXT NOT NULL,
  data_envio      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  lida            TINYINT(1) NOT NULL DEFAULT 0,
  CONSTRAINT fk_msg_remetente    FOREIGN KEY (id_remetente)    REFERENCES USUARIO(id_usuario),
  CONSTRAINT fk_msg_destinatario FOREIGN KEY (id_destinatario) REFERENCES USUARIO(id_usuario),
  INDEX idx_msg_destinatario (id_destinatario, lida)
);
