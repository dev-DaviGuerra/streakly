import { api } from './api.js';
import { CATEGORIAS, avisar, el, hojeLocal, nivel, numero } from './ui.js';

const lista = document.querySelector('#lista-hoje');
const resumo = document.querySelector('#resumo-hoje');
const niveisAnteriores = new Map();

function textoSequencia(dias) {
  if (dias === 0) return 'Sem sequência';
  return dias === 1 ? '1 dia seguido' : `${dias} dias seguidos`;
}

function cartao(habito) {
  const feito = habito.ultimos_dias.at(-1);
  const meta = habito.meta_diaria;
  const cumpridos = habito.ultimos_dias.filter((q) => q >= meta).length;
  const somar = async (variacao) => {
    try {
      await api.incluir('/registros/somar', { habito_id: habito.id, data: hojeLocal(), variacao });
      await carregarHoje();
    } catch (falha) {
      avisar(falha.message);
    }
  };
  const botao = (sinal, variacao, rotulo) => el('button', {
    type: 'button',
    id: `${rotulo}-${habito.id}`,
    class: sinal === '+' ? 'botao' : 'botao leve',
    'aria-label': `${rotulo} ${habito.passo} ${habito.unidade} em ${habito.nome}`,
    disabled: variacao < 0 && feito === 0 && '',
    onclick: () => somar(variacao),
  }, sinal);

  // Desenha no nível anterior e sobe para o atual no quadro seguinte
  const atual = nivel(feito, meta);
  const no = el('article', { class: `habito ${habito.categoria}`, style: niveisAnteriores.get(habito.id) ?? atual },
    el('h2', {}, habito.nome),
    el('p', { class: 'detalhe' }, feito >= meta ? 'Meta de hoje cumprida' : CATEGORIAS[habito.categoria]),
    el('div', { class: 'contador' },
      el('div', {},
        el('strong', {}, numero(feito)),
        el('span', {}, `de ${numero(meta)} ${habito.unidade}`)),
      botao('−', -habito.passo, 'Tirar'),
      botao('+', habito.passo, 'Somar')),
    el('ul', { class: 'dias', role: 'img', 'aria-label': `Meta cumprida em ${cumpridos} dos últimos 14 dias` },
      ...habito.ultimos_dias.map((q) => el('li', { style: nivel(q, meta) }))),
    el('p', { class: 'pe' },
      el('span', {}, 'Últimos 14 dias'),
      el('span', {}, textoSequencia(habito.sequencia))));
  niveisAnteriores.set(habito.id, atual);
  requestAnimationFrame(() => requestAnimationFrame(() => no.setAttribute('style', atual)));
  return no;
}

function desenharResumo(habitos) {
  const cumpridos = habitos.filter((h) => h.ultimos_dias.at(-1) >= h.meta_diaria).length;
  resumo.replaceChildren(
    el('p', {}, `${cumpridos} de ${habitos.length} hábitos cumpridos`),
    el('div', { class: 'segmentos', 'aria-hidden': 'true' },
      ...habitos.map((h) => el('i', { class: h.categoria, style: nivel(h.ultimos_dias.at(-1), h.meta_diaria) }))),
  );
}

export async function carregarHoje() {
  document.querySelector('#data-hoje').textContent = new Date()
    .toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
    .replace(/^./, (letra) => letra.toUpperCase());
  try {
    const habitos = await api.buscar('/habitos/painel', { data: hojeLocal() });
    if (habitos.length === 0) {
      resumo.replaceChildren();
      lista.replaceChildren(el('div', { class: 'vazio' },
        el('p', {}, 'Você ainda não tem hábitos ativos.'),
        el('a', { href: '#habitos' }, 'Cadastrar um hábito')));
      return;
    }
    desenharResumo(habitos);
    // Redesenhar tira o foco do botão clicado; aqui ele volta
    const focado = document.activeElement?.id;
    lista.replaceChildren(el('div', { class: 'cartoes' }, ...habitos.map(cartao),
      el('button', { type: 'button', class: 'adicionar', onclick: () => document.querySelector('#novo-habito').click() }, '+ Novo hábito')));
    if (focado) document.getElementById(focado)?.focus();
  } catch (falha) {
    resumo.replaceChildren();
    lista.replaceChildren(el('div', { class: 'vazio' },
      el('p', {}, falha.message),
      el('button', { type: 'button', class: 'botao leve', onclick: carregarHoje }, 'Tentar de novo')));
  }
}
