import { api } from './api.js';
import { el } from './ui.js';

// Tabela com paginação, filtros e ordenação. Os três são resolvidos no banco:
// aqui só se monta a URL e se desenha a página recebida.
export function criarTabela({ rota, alvo, filtros, colunas, ordenar, direcao, acoes }) {
  const estado = { pagina: 1, limite: 10, ordenar, direcao };
  let pedidoAtual = 0;

  async function carregar() {
    pedidoAtual += 1;
    const pedido = pedidoAtual;
    const parametros = { ...Object.fromEntries(new FormData(filtros)), ...estado };
    try {
      const dados = await api.buscar(rota, parametros);
      if (pedido !== pedidoAtual) return; // chegou uma resposta antiga
      const ultima = Math.max(1, Math.ceil(dados.total / estado.limite));
      if (estado.pagina > ultima) {
        estado.pagina = ultima;
        await carregar();
        return;
      }
      desenhar(dados, ultima);
    } catch (falha) {
      if (pedido === pedidoAtual) desenharVazio(falha.message, 'Tentar de novo', carregar);
    }
  }

  function mudar(novo) {
    Object.assign(estado, { pagina: 1 }, novo);
    return carregar();
  }

  function desenharVazio(texto, rotulo, acao) {
    alvo.replaceChildren(el('div', { class: 'vazio' },
      el('p', {}, texto),
      el('button', { type: 'button', class: 'botao leve', onclick: acao }, rotulo)));
  }

  function cabecalho(coluna) {
    if (!coluna.ordem) return el('th', { scope: 'col' }, coluna.titulo);
    const atual = estado.ordenar === coluna.ordem;
    const sentido = estado.direcao === 'asc' ? 'ascending' : 'descending';
    const inverter = atual && estado.direcao === 'asc' ? 'desc' : 'asc';
    return el('th', { scope: 'col', 'aria-sort': atual && sentido },
      el('button', { type: 'button', onclick: () => mudar({ ordenar: coluna.ordem, direcao: inverter }) }, coluna.titulo));
  }

  function rodape(total, ultima) {
    const inicio = (estado.pagina - 1) * estado.limite + 1;
    const fim = Math.min(estado.pagina * estado.limite, total);
    const limite = el('select', { onchange: (e) => mudar({ limite: Number(e.target.value) }) },
      ...[5, 10, 20, 50].map((n) => el('option', { value: n, selected: n === estado.limite && '' }, String(n))));
    const ir = (texto, pagina) => el('button', {
      type: 'button',
      class: 'botao leve',
      disabled: (pagina < 1 || pagina > ultima) && '',
      onclick: () => mudar({ pagina }),
    }, texto);
    return el('div', { class: 'paginas' },
      el('span', {}, `${inicio} a ${fim} de ${total}`),
      el('label', {}, 'Por página', limite),
      el('div', {}, ir('Anterior', estado.pagina - 1), `${estado.pagina} de ${ultima}`, ir('Próxima', estado.pagina + 1)));
  }

  function desenhar({ itens, total }, ultima) {
    if (total === 0) {
      desenharVazio('Nenhum resultado com esses filtros.', 'Limpar filtros', () => filtros.reset());
      return;
    }
    const linhas = itens.map((item) => el('tr', {},
      ...colunas.map((c) => el('td', { class: c.classe }, c.valor(item))),
      el('td', { class: 'botoes' },
        el('button', { type: 'button', class: 'link', onclick: () => acoes.editar(item) }, 'Editar'),
        el('button', { type: 'button', class: 'link perigo', onclick: () => acoes.excluir(item) }, 'Excluir'))));
    alvo.replaceChildren(
      el('div', { class: 'rolagem' }, el('table', {},
        el('thead', {}, el('tr', {}, ...colunas.map(cabecalho), el('th', { scope: 'col' }, ''))),
        el('tbody', {}, ...linhas))),
      rodape(total, ultima),
    );
  }

  let espera;
  filtros.addEventListener('submit', (evento) => evento.preventDefault());
  filtros.addEventListener('input', () => {
    clearTimeout(espera);
    espera = setTimeout(() => mudar({}), 250);
  });
  // O reset só limpa os campos depois deste evento
  filtros.addEventListener('reset', () => setTimeout(() => mudar({})));

  return { carregar };
}
