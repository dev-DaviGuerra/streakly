import { Router } from 'express';
import * as habitos from '../repositories/habitos.js';
import * as v from '../validacao.js';
import { ErroHttp } from '../erros.js';

export const rotasHabitos = Router();

const NAO_ENCONTRADO = 'Hábito não encontrado.';

rotasHabitos.get('/', async (req, res) => {
  const { query } = req;
  const pagina = v.paginacao(query);
  const situacao = v.opcional(query.situacao, (s) => v.umDe(s, ['ativo', 'pausado'], 'Situação'));
  const resultado = await habitos.listar(req.usuario.id, {
    ...pagina,
    busca: v.opcional(query.busca, (b) => String(b).trim().slice(0, 60)),
    categoria: v.opcional(query.categoria, (c) => v.umDe(c, v.CATEGORIAS, 'Categoria')),
    ativo: situacao && situacao === 'ativo',
    ordenar: v.umDe(query.ordenar ?? 'nome', habitos.ORDENACOES, 'Ordenação'),
    direcao: v.umDe(query.direcao ?? 'asc', ['asc', 'desc'], 'Direção'),
  });
  res.json({ ...resultado, pagina: pagina.pagina, limite: pagina.limite });
});

rotasHabitos.get('/painel', async (req, res) => {
  res.json(await habitos.painel(req.usuario.id, v.data(req.query.data)));
});

rotasHabitos.post('/', async (req, res) => {
  res.status(201).json(await habitos.inserir(req.usuario.id, v.corpoHabito(req.body)));
});

rotasHabitos.put('/:id', async (req, res) => {
  const habito = await habitos.alterar(
    req.usuario.id,
    v.id(req.params.id),
    v.corpoHabito(req.body),
  );
  if (!habito) throw new ErroHttp(404, NAO_ENCONTRADO);
  res.json(habito);
});

rotasHabitos.delete('/:id', async (req, res) => {
  const excluiu = await habitos.excluir(req.usuario.id, v.id(req.params.id));
  if (!excluiu) throw new ErroHttp(404, NAO_ENCONTRADO);
  res.status(204).end();
});
