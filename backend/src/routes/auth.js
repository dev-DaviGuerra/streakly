import { Router } from 'express';
import * as usuarios from '../repositories/usuarios.js';
import * as v from '../validacao.js';
import { encerrarSessao, exigirLogin, iniciarSessao } from '../autenticacao.js';
import { conferir, gerarHash } from '../senha.js';
import { ErroHttp } from '../erros.js';

export const rotasAuth = Router();

rotasAuth.post('/cadastro', async (req, res) => {
  const { nome, email, senha, exemplos } = v.corpoCadastro(req.body);
  const senhaHash = await gerarHash(senha);
  const usuario = await usuarios.cadastrar({ nome, email, senhaHash, exemplos });
  await iniciarSessao(res, usuario.id);
  res.status(201).json(usuario);
});

rotasAuth.post('/entrar', async (req, res) => {
  const { email, senha } = v.corpoLogin(req.body);
  const usuario = await usuarios.buscarPorEmail(email);
  const confere = usuario && await conferir(senha, usuario.senha_hash);
  // Mesma mensagem nos dois casos, para não revelar quais e-mails têm conta
  if (!confere) throw new ErroHttp(401, 'E-mail ou senha incorretos.');
  await iniciarSessao(res, usuario.id);
  res.json({ id: usuario.id, nome: usuario.nome, email: usuario.email });
});

rotasAuth.post('/sair', async (req, res) => {
  await encerrarSessao(req, res);
  res.status(204).end();
});

rotasAuth.get('/eu', exigirLogin, (req, res) => {
  res.json(req.usuario);
});
