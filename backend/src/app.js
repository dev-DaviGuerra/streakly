import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { pool } from './db.js';
import { tratarErro } from './erros.js';
import { exigirLogin } from './autenticacao.js';
import { rotasAuth } from './routes/auth.js';
import { rotasHabitos } from './routes/habitos.js';
import { rotasRegistros } from './routes/registros.js';

const PASTA_FRONTEND = path.join(import.meta.dirname, '../../frontend');

export function criarApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '10kb' }));
  app.use(express.static(PASTA_FRONTEND));

  app.get('/api/saude', async (_req, res) => {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', rotasAuth);
  app.use('/api/habitos', exigirLogin, rotasHabitos);
  app.use('/api/registros', exigirLogin, rotasRegistros);
  app.use('/api', (_req, res) => {
    res.status(404).json({ erro: 'Rota não encontrada.' });
  });

  app.use(tratarErro);
  return app;
}
