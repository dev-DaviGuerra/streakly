import * as usuarios from './repositories/usuarios.js';
import { novoToken, resumirToken } from './senha.js';
import { ErroHttp } from './erros.js';

const COOKIE = 'sessao';
const DIAS = 7;

// httpOnly: o JavaScript da página não lê o cookie.
// sameSite strict: outro site não consegue usar a sessão em requisições forjadas.
const OPCOES = { httpOnly: true, secure: true, sameSite: 'strict', path: '/' };

function lerToken(req) {
  const prefixo = `${COOKIE}=`;
  const partes = (req.headers.cookie ?? '').split(';').map((parte) => parte.trim());
  return partes.find((parte) => parte.startsWith(prefixo))?.slice(prefixo.length);
}

export async function iniciarSessao(res, usuarioId) {
  const token = novoToken();
  await usuarios.abrirSessao(resumirToken(token), usuarioId, DIAS);
  res.cookie(COOKIE, token, { ...OPCOES, maxAge: DIAS * 24 * 60 * 60 * 1000 });
}

export async function encerrarSessao(req, res) {
  const token = lerToken(req);
  if (token) await usuarios.fecharSessao(resumirToken(token));
  res.clearCookie(COOKIE, OPCOES);
}

export async function exigirLogin(req, _res, next) {
  const token = lerToken(req);
  const usuario = token && await usuarios.buscarPorSessao(resumirToken(token));
  if (!usuario) throw new ErroHttp(401, 'Entre na sua conta para continuar.');
  req.usuario = usuario;
  next();
}
