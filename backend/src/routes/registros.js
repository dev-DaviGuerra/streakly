import { Router } from 'express';
import * as registros from '../repositories/registros.js';
import * as v from '../validacao.js';
import { ErroHttp } from '../erros.js';

export const rotasRegistros = Router();

const NAO_ENCONTRADO = 'Registro não encontrado.';

rotasRegistros.get('/', async (req, res) => {
  const { query } = req;
  const pagina = v.paginacao(query);
  const situacao = v.opcional(query.situacao, (s) => v.umDe(s, ['cumprido', 'parcial'], 'Situação'));
  const resultado = await registros.listar(req.usuario.id, {
    ...pagina,
    habitoId: v.opcional(query.habito_id, v.id),
    de: v.opcional(query.de, (d) => v.data(d, 'Data inicial')),
    ate: v.opcional(query.ate, (d) => v.data(d, 'Data final')),
    cumprido: situacao && situacao === 'cumprido',
    ordenar: v.umDe(query.ordenar ?? 'data', registros.ORDENACOES, 'Ordenação'),
    direcao: v.umDe(query.direcao ?? 'desc', ['asc', 'desc'], 'Direção'),
  });
  res.json({ ...resultado, pagina: pagina.pagina, limite: pagina.limite });
});

rotasRegistros.post('/', async (req, res) => {
  const registro = await registros.inserir(req.usuario.id, v.corpoRegistro(req.body));
  if (!registro) throw new ErroHttp(404, 'Hábito não encontrado.');
  res.status(201).json(registro);
});

rotasRegistros.post('/somar', async (req, res) => {
  const corpo = req.body ?? {};
  const registro = await registros.somar(
    req.usuario.id,
    v.id(corpo.habito_id),
    v.data(corpo.data),
    v.inteiro(corpo.variacao, 'Variação', -100000, 100000),
  );
  if (!registro) throw new ErroHttp(404, 'Hábito não encontrado.');
  res.json(registro);
});

rotasRegistros.put('/:id', async (req, res) => {
  const registro = await registros.alterar(
    req.usuario.id,
    v.id(req.params.id),
    v.corpoRegistro(req.body),
  );
  if (!registro) throw new ErroHttp(404, NAO_ENCONTRADO);
  res.json(registro);
});

rotasRegistros.delete('/:id', async (req, res) => {
  const excluiu = await registros.excluir(req.usuario.id, v.id(req.params.id));
  if (!excluiu) throw new ErroHttp(404, NAO_ENCONTRADO);
  res.status(204).end();
});
