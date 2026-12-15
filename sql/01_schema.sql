-- Streakly: estrutura do banco (PostgreSQL)
-- Atenção: recria as tabelas do zero.

DROP TABLE IF EXISTS registros;
DROP TABLE IF EXISTS habitos;
DROP TABLE IF EXISTS sessoes;
DROP TABLE IF EXISTS usuarios;

CREATE TABLE usuarios (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome       VARCHAR(60)  NOT NULL CHECK (LENGTH(TRIM(nome)) > 0),
  email      VARCHAR(120) NOT NULL UNIQUE CHECK (email = LOWER(email)),
  senha_hash VARCHAR(200) NOT NULL, -- nunca a senha, só o hash com sal
  criado_em  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE sessoes (
  token_hash CHAR(64)    PRIMARY KEY,
  usuario_id INTEGER     NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  expira_em  TIMESTAMPTZ NOT NULL
);

CREATE TABLE habitos (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id  INTEGER      NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  nome        VARCHAR(60)  NOT NULL CHECK (LENGTH(TRIM(nome)) > 0),
  categoria   VARCHAR(20)  NOT NULL
              CHECK (categoria IN ('saude', 'estudo', 'exercicio', 'leitura', 'hobby')),
  meta_diaria INTEGER      NOT NULL CHECK (meta_diaria BETWEEN 1 AND 100000),
  unidade     VARCHAR(20)  NOT NULL CHECK (LENGTH(TRIM(unidade)) > 0),
  passo       INTEGER      NOT NULL DEFAULT 1 CHECK (passo > 0),
  ativo       BOOLEAN      NOT NULL DEFAULT TRUE,
  criado_em   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_passo_ate_meta CHECK (passo <= meta_diaria)
);

-- O mesmo usuário não repete o nome do hábito, ignorando maiúsculas
CREATE UNIQUE INDEX uq_habitos_nome ON habitos (usuario_id, LOWER(nome));

CREATE TABLE registros (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  habito_id  INTEGER      NOT NULL REFERENCES habitos (id) ON DELETE CASCADE,
  data       DATE         NOT NULL,
  quantidade INTEGER      NOT NULL CHECK (quantidade BETWEEN 0 AND 1000000),
  observacao VARCHAR(200),
  -- Um registro por hábito por dia. Também serve de índice para habito_id.
  CONSTRAINT uq_registro_por_dia UNIQUE (habito_id, data)
);

CREATE INDEX ix_registros_data ON registros (data DESC);
