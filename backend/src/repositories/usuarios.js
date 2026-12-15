import { pool } from '../db.js';

const HABITOS_EXEMPLO = `
  INSERT INTO habitos (usuario_id, nome, categoria, meta_diaria, unidade, passo, ativo) VALUES
    ($1, 'Beber água',   'saude',     2000, 'ml',      250, TRUE),
    ($1, 'Estudar SQL',  'estudo',      60, 'minutos',  15, TRUE),
    ($1, 'Caminhar',     'exercicio',   30, 'minutos',  10, TRUE),
    ($1, 'Ler',          'leitura',     20, 'páginas',   5, TRUE),
    ($1, 'Tocar violão', 'hobby',       30, 'minutos',  10, TRUE),
    ($1, 'Alongar',      'exercicio',   10, 'minutos',   5, FALSE)`;

// 30 dias em padrão fixo: alguns cumpridos, outros parciais, outros sem registro
const REGISTROS_EXEMPLO = `
  INSERT INTO registros (habito_id, data, quantidade)
  SELECT h.id, d.dia,
         CASE WHEN (d.n * 7 + h.ordem * 3) % 5 = 0
              THEN GREATEST(h.passo, h.meta_diaria / 2)
              ELSE h.meta_diaria
         END
  FROM (SELECT *, ROW_NUMBER() OVER (ORDER BY id) AS ordem FROM habitos WHERE usuario_id = $1) h
  CROSS JOIN (
    SELECT n, (NOW() AT TIME ZONE 'America/Sao_Paulo')::date - n AS dia
    FROM GENERATE_SERIES(1, 30) AS n
  ) d
  WHERE (d.n + h.ordem * 2) % 7 <> 0
    AND (h.ativo OR d.n > 15)`;

// Transação: ou cria a conta com todos os exemplos, ou não cria nada
export async function cadastrar({ nome, email, senhaHash, exemplos }) {
  const conexao = await pool.connect();
  try {
    await conexao.query('BEGIN');
    const { rows } = await conexao.query(
      `INSERT INTO usuarios (nome, email, senha_hash)
       VALUES ($1, $2, $3)
       RETURNING id, nome, email`,
      [nome, email, senhaHash],
    );
    const [usuario] = rows;
    if (exemplos) {
      await conexao.query(HABITOS_EXEMPLO, [usuario.id]);
      await conexao.query(REGISTROS_EXEMPLO, [usuario.id]);
    }
    await conexao.query('COMMIT');
    return usuario;
  } catch (erro) {
    await conexao.query('ROLLBACK');
    throw erro;
  } finally {
    conexao.release();
  }
}

export async function buscarPorEmail(email) {
  const { rows } = await pool.query(
    'SELECT id, nome, email, senha_hash FROM usuarios WHERE email = $1',
    [email],
  );
  return rows[0];
}

export async function abrirSessao(tokenHash, usuarioId, dias) {
  await pool.query('DELETE FROM sessoes WHERE expira_em < NOW()');
  await pool.query(
    `INSERT INTO sessoes (token_hash, usuario_id, expira_em)
     VALUES ($1, $2, NOW() + MAKE_INTERVAL(days => $3))`,
    [tokenHash, usuarioId, dias],
  );
}

export async function buscarPorSessao(tokenHash) {
  const { rows } = await pool.query(
    `SELECT u.id, u.nome, u.email
     FROM sessoes s
     JOIN usuarios u ON u.id = s.usuario_id
     WHERE s.token_hash = $1 AND s.expira_em > NOW()`,
    [tokenHash],
  );
  return rows[0];
}

export async function fecharSessao(tokenHash) {
  await pool.query('DELETE FROM sessoes WHERE token_hash = $1', [tokenHash]);
}
