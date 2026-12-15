import { pool } from '../db.js';

const COLUNAS = {
  data: 'r.data',
  habito: 'LOWER(h.nome)',
  quantidade: 'r.quantidade',
  progresso: 'r.quantidade::numeric / h.meta_diaria',
};
export const ORDENACOES = Object.keys(COLUNAS);

const ORIGEM = `
  FROM registros r
  JOIN habitos h ON h.id = r.habito_id
  WHERE ($1::int IS NULL OR r.habito_id = $1)
    AND ($2::date IS NULL OR r.data >= $2)
    AND ($3::date IS NULL OR r.data <= $3)
    AND ($4::boolean IS NULL OR (r.quantidade >= h.meta_diaria) = $4)`;

export async function listar(consulta) {
  const { habitoId, de, ate, cumprido, ordenar, direcao, limite, deslocamento } = consulta;
  const filtros = [habitoId, de, ate, cumprido];
  const sentido = direcao === 'asc' ? 'ASC' : 'DESC';
  const sqlPagina = `
    SELECT r.id, r.habito_id, h.nome AS habito, h.categoria, h.unidade, h.meta_diaria,
           r.data, r.quantidade, r.observacao,
           r.quantidade >= h.meta_diaria AS cumprido
    ${ORIGEM}
    ORDER BY ${COLUNAS[ordenar]} ${sentido}, r.id
    LIMIT $5 OFFSET $6`;
  const sqlTotal = `SELECT COUNT(*)::int AS total ${ORIGEM}`;

  const [pagina, contagem] = await Promise.all([
    pool.query(sqlPagina, [...filtros, limite, deslocamento]),
    pool.query(sqlTotal, filtros),
  ]);
  return { itens: pagina.rows, total: contagem.rows[0].total };
}

export async function inserir(r) {
  const { rows } = await pool.query(
    `INSERT INTO registros (habito_id, data, quantidade, observacao)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [r.habito_id, r.data, r.quantidade, r.observacao],
  );
  return rows[0];
}

// Botões + e − do painel: soma no banco, em um único comando,
// para que dois cliques rápidos não sobrescrevam um ao outro
export async function somar(habitoId, dia, variacao) {
  const { rows } = await pool.query(
    `INSERT INTO registros (habito_id, data, quantidade)
     VALUES ($1, $2, GREATEST($3::int, 0))
     ON CONFLICT (habito_id, data)
     DO UPDATE SET quantidade = GREATEST(registros.quantidade + $3::int, 0)
     RETURNING *`,
    [habitoId, dia, variacao],
  );
  return rows[0];
}

export async function alterar(id, r) {
  const { rows } = await pool.query(
    `UPDATE registros
     SET habito_id = $1, data = $2, quantidade = $3, observacao = $4
     WHERE id = $5
     RETURNING *`,
    [r.habito_id, r.data, r.quantidade, r.observacao, id],
  );
  return rows[0];
}

export async function excluir(id) {
  const { rowCount } = await pool.query('DELETE FROM registros WHERE id = $1', [id]);
  return rowCount > 0;
}
