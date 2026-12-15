import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derivar = promisify(scrypt);
const TAMANHO = 64;

// Formato guardado no banco: sal:hash
export async function gerarHash(senha) {
  const sal = randomBytes(16).toString('hex');
  const hash = await derivar(senha, sal, TAMANHO);
  return `${sal}:${hash.toString('hex')}`;
}

export async function conferir(senha, guardado) {
  const [sal, hash] = guardado.split(':');
  const calculado = await derivar(senha, sal, TAMANHO);
  return timingSafeEqual(calculado, Buffer.from(hash, 'hex'));
}

export const novoToken = () => randomBytes(32).toString('hex');

// O banco guarda só o hash do token: quem ler a tabela não consegue usar a sessão
export const resumirToken = (token) => createHash('sha256').update(token).digest('hex');
