import pg from 'pg';

// DATE (OID 1082) volta como texto 'AAAA-MM-DD', sem conversão de fuso horário
pg.types.setTypeParser(1082, (valor) => valor);

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
});

// Sem este tratamento, uma conexão ociosa encerrada pelo Neon derruba o processo
pool.on('error', (erro) => {
  console.error('Conexão ociosa encerrada:', erro.message);
});
