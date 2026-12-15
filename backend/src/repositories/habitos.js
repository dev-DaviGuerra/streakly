import { pool } from '../db.js';

// Lista fechada: a coluna de ordenação nunca vem direto da URL
const COLUNAS = {
  nome: 'LOWER(nome)',
  categoria: 'categoria',
  meta_diaria: 'meta_diaria',
  criado_em: 'criado_em',
};
export const ORDENACOES = Object.keys(COLUNAS);

const FILTRO = `
  WHERE usuario_id = $1
    AND ($2::text IS NULL OR nome ILIKE '%' || $2 || '%')
    AND ($3::text IS NULL OR categoria = $3)
    AND ($4::boolean IS NULL OR ativo = $4)`;

export async function listar(usuarioId, consulta) {
  const { busca, categoria, ativo, ordenar, direcao, limite, deslocamento } = consulta;
  const filtros = [usuarioId, busca, categoria, ativo];
  const sentido = direcao === 'desc' ? 'DESC' : 'ASC';
  const sqlPagina = `
    SELECT id, nome, categoria, meta_diaria, unidade, passo, ativo, criado_em
    FROM habitos ${FILTRO}
    ORDER BY ${COLUNAS[ordenar]} ${sentido}, id
    LIMIT $5 OFFSET $6`;
  const sqlTotal = `SELECT COUNT(*)::int AS total FROM habitos ${FILTRO}`;

  const [pagina, contagem] = await Promise.all([
    pool.query(sqlPagina, [...filtros, limite, deslocamento]),
    pool.query(sqlTotal, filtros),
  ]);
  return { itens: pagina.rows, total: contagem.rows[0].total };
}

export async function inserir(usuarioId, h) {
  const { rows } = await pool.query(
    `INSERT INTO habitos (nome, categoria, meta_diaria, unidade, passo, ativo, usuario_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [h.nome, h.categoria, h.meta_diaria, h.unidade, h.passo, h.ativo, usuarioId],
  );
  return rows[0];
}

export async function alterar(usuarioId, id, h) {
  const { rows } = await pool.query(
    `UPDATE habitos
     SET nome = $1, categoria = $2, meta_diaria = $3, unidade = $4, passo = $5, ativo = $6
     WHERE id = $7 AND usuario_id = $8
     RETURNING *`,
    [h.nome, h.categoria, h.meta_diaria, h.unidade, h.passo, h.ativo, id, usuarioId],
  );
  return rows[0];
}

// Os registros do hábito saem junto, pelo ON DELETE CASCADE
export async function excluir(usuarioId, id) {
  const { rowCount } = await pool.query(
    'DELETE FROM habitos WHERE id = $1 AND usuario_id = $2',
    [id, usuarioId],
  );
  return rowCount > 0;
}

// Painel do dia: progresso, últimos 14 dias e sequência de cada hábito ativo.
// Em dias cumpridos seguidos, data + posição dá sempre o mesmo valor (grupo).
// O maior grupo é a sequência mais recente; ela vale se terminou hoje ou ontem.
const SQL_PAINEL = `
  WITH cumpridos AS (
    SELECT r.habito_id,
           r.data + ROW_NUMBER() OVER (PARTITION BY r.habito_id ORDER BY r.data DESC)::int AS grupo
    FROM registros r
    JOIN habitos h ON h.id = r.habito_id
    WHERE h.usuario_id = $2 AND r.data <= $1::date AND r.quantidade >= h.meta_diaria
  ),
  sequencias AS (
    SELECT DISTINCT ON (habito_id) habito_id, grupo, COUNT(*)::int AS dias
    FROM cumpridos
    GROUP BY habito_id, grupo
    ORDER BY habito_id, grupo DESC
  )
  SELECT h.id, h.nome, h.categoria, h.meta_diaria, h.unidade, h.passo,
         CASE WHEN s.grupo >= $1::date THEN s.dias ELSE 0 END AS sequencia,
         (SELECT JSON_AGG(COALESCE(r.quantidade, 0) ORDER BY d.dia)
          FROM GENERATE_SERIES($1::date - 13, $1::date, INTERVAL '1 day') AS d(dia)
          LEFT JOIN registros r ON r.habito_id = h.id AND r.data = d.dia::date) AS ultimos_dias
  FROM habitos h
  LEFT JOIN sequencias s ON s.habito_id = h.id
  WHERE h.usuario_id = $2 AND h.ativo
  ORDER BY h.id`;

export async function painel(usuarioId, dia) {
  const { rows } = await pool.query(SQL_PAINEL, [dia, usuarioId]);
  return rows;
}
