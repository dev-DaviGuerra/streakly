-- Dados de exemplo: 6 hábitos e 30 dias de registros até hoje.
-- Rode depois do 01_schema.sql.

INSERT INTO habitos (nome, categoria, meta_diaria, unidade, passo, ativo) VALUES
  ('Beber água',     'saude',     2000, 'ml',      250, TRUE),
  ('Estudar SQL',    'estudo',      60, 'minutos',  15, TRUE),
  ('Caminhar',       'exercicio',   30, 'minutos',  10, TRUE),
  ('Ler',            'leitura',     20, 'páginas',   5, TRUE),
  ('Tocar violão',   'hobby',       30, 'minutos',  10, TRUE),
  ('Alongar',        'exercicio',   10, 'minutos',   5, FALSE);

-- Padrão determinístico: alguns dias cumpridos, outros parciais, outros sem registro
INSERT INTO registros (habito_id, data, quantidade)
SELECT h.id,
       d.dia,
       CASE WHEN (d.n * 7 + h.id * 3) % 5 = 0
            THEN GREATEST(h.passo, h.meta_diaria / 2)
            ELSE h.meta_diaria
       END
FROM habitos h
CROSS JOIN (
  SELECT n, (NOW() AT TIME ZONE 'America/Sao_Paulo')::date - n AS dia
  FROM generate_series(1, 30) AS n
) d
WHERE (d.n + h.id * 2) % 7 <> 0
  AND (h.ativo OR d.n > 15);
