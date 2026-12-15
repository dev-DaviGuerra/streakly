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
  WHERE h.usuario_id = $1
    AND ($2::int IS NULL OR r.habito_id = $2)
    AND ($3::date IS NULL OR r.data >= $3)
    AND ($4::date IS NULL OR r.data <= $4)
    AND ($5::boolean IS NULL OR (r.quantidade >= h.meta_diaria) = $5)`;

export async function listar(usuarioId, consulta) {
  const { habitoId, de, ate, cumprido, ordenar, direcao, limite, deslocamento } = consulta;
  const filtros = [usuarioId, habitoId, de, ate, cumprido];
  const sentido = direcao === 'asc' ? 'ASC' : 'DESC';
  const sqlPagina = `
    SELECT r.id, r.habito_id, h.nome AS habito, h.categoria, h.unidade, h.meta_diaria,
           r.data, r.quantidade, r.observacao,
           r.quantidade >= h.meta_diaria AS cumprido
    ${ORIGEM}
    ORDER BY ${COLUNAS[ordenar]} ${sentido}, r.id
    LIMIT $6 OFFSET $7`;
  const sqlTotal = `SELECT COUNT(*)::int AS total ${ORIGEM}`;

  const [pagina, contagem] = await Promise.all([
    pool.query(sqlPagina, [...filtros, limite, deslocamento]),
    pool.query(sqlTotal, filtros),
  ]);
  return { itens: pagina.rows, total: contagem.rows[0].total };
}

// O registro não tem usuario_id: o dono é o do hábito. Cada comando confere isso
// no próprio SQL e, se o hábito for de outra pessoa, nenhuma linha é afetada.
export async function inserir(usuarioId, r) {
  const { rows } = await pool.query(
    `INSERT INTO registros (habito_id, data, quantidade, observacao)
     SELECT id, $2::date, $3::int, $4::text
     FROM habitos
     WHERE id = $1 AND usuario_id = $5
     RETURNING *`,
    [r.habito_id, r.data, r.quantidade, r.observacao, usuarioId],
  );
  return rows[0];
}

// Botões + e − do painel: soma no banco, em um único comando,
// para que dois cliques rápidos não sobrescrevam um ao outro
export async function somar(usuarioId, habitoId, dia, variacao) {
  const { rows } = await pool.query(
    `INSERT INTO registros (habito_id, data, quantidade)
     SELECT id, $2::date, GREATEST($3::int, 0)
     FROM habitos
     WHERE id = $1 AND usuario_id = $4
     ON CONFLICT (habito_id, data)
     DO UPDATE SET quantidade = GREATEST(registros.quantidade + $3::int, 0)
     RETURNING *`,
    [habitoId, dia, variacao, usuarioId],
  );
  return rows[0];
}

// Confere o dono do registro atual e também do hábito de destino
export async function alterar(usuarioId, id, r) {
  const { rows } = await pool.query(
    `UPDATE registros
     SET habito_id = $1, data = $2, quantidade = $3, observacao = $4
     WHERE id = $5
       AND habito_id IN (SELECT id FROM habitos WHERE usuario_id = $6)
       AND $1 IN (SELECT id FROM habitos WHERE usuario_id = $6)
     RETURNING *`,
    [r.habito_id, r.data, r.quantidade, r.observacao, id, usuarioId],
  );
  return rows[0];
}

export async function excluir(usuarioId, id) {
  const { rowCount } = await pool.query(
    `DELETE FROM registros
     WHERE id = $1
       AND habito_id IN (SELECT id FROM habitos WHERE usuario_id = $2)`,
    [id, usuarioId],
  );
  return rowCount > 0;
}
