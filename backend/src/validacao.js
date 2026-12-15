import { ErroHttp } from './erros.js';

export const CATEGORIAS = ['saude', 'estudo', 'exercicio', 'leitura', 'hobby'];
const ID_MAXIMO = 2147483647;
const LIMITE_MAXIMO = 50;

export function inteiro(valor, campo, minimo, maximo) {
  const numero = typeof valor === 'string' && valor.trim() !== '' ? Number(valor) : valor;
  if (!Number.isInteger(numero) || numero < minimo || numero > maximo) {
    throw new ErroHttp(400, `${campo} deve ser um número inteiro entre ${minimo} e ${maximo}.`);
  }
  return numero;
}

export const id = (valor) => inteiro(valor, 'Identificador', 1, ID_MAXIMO);

function texto(valor, campo, maximo) {
  const limpo = typeof valor === 'string' ? valor.trim() : '';
  if (limpo === '' || limpo.length > maximo) {
    throw new ErroHttp(400, `${campo} é obrigatório e deve ter até ${maximo} caracteres.`);
  }
  return limpo;
}

export function data(valor, campo = 'Data') {
  const formatoValido = typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor);
  const convertida = formatoValido ? new Date(`${valor}T00:00:00Z`) : new Date(Number.NaN);
  // Comparar de volta rejeita datas inexistentes, como 2026-02-30
  if (Number.isNaN(convertida.getTime()) || convertida.toISOString().slice(0, 10) !== valor) {
    throw new ErroHttp(400, `${campo} inválida. Use o formato AAAA-MM-DD.`);
  }
  return valor;
}

export function umDe(valor, opcoes, campo) {
  if (!opcoes.includes(valor)) {
    throw new ErroHttp(400, `${campo} deve ser um destes valores: ${opcoes.join(', ')}.`);
  }
  return valor;
}

// Filtro ausente ou vazio vira null, e o SQL ignora a condição
export function opcional(valor, validar) {
  return valor === undefined || valor === '' ? null : validar(valor);
}

export function paginacao(query) {
  const pagina = inteiro(query.pagina ?? 1, 'Página', 1, 100000);
  const limite = inteiro(query.limite ?? 10, 'Limite', 1, LIMITE_MAXIMO);
  return { pagina, limite, deslocamento: (pagina - 1) * limite };
}

export function corpoHabito(corpo = {}) {
  const meta = inteiro(corpo.meta_diaria, 'Meta diária', 1, 100000);
  return {
    nome: texto(corpo.nome, 'Nome', 60),
    categoria: umDe(corpo.categoria, CATEGORIAS, 'Categoria'),
    meta_diaria: meta,
    unidade: texto(corpo.unidade, 'Unidade', 20),
    passo: inteiro(corpo.passo ?? 1, 'Passo', 1, meta),
    ativo: corpo.ativo !== false,
  };
}

export function corpoRegistro(corpo = {}) {
  return {
    habito_id: id(corpo.habito_id),
    data: data(corpo.data),
    quantidade: inteiro(corpo.quantidade, 'Quantidade', 0, 1000000),
    observacao: opcional(corpo.observacao ?? '', (valor) => texto(valor, 'Observação', 200)),
  };
}
