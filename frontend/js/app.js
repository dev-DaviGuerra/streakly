import { api } from './api.js';
import { pedirLogin } from './entrar.js';
import { carregarHoje } from './hoje.js';
import { criarTabela } from './tabela.js';
import { CATEGORIAS, abrirDialogo, avisar, confirmarExclusao, dataBr, el, hojeLocal, nivel, numero } from './ui.js';

const $ = (seletor) => document.querySelector(seletor);

for (const select of document.querySelectorAll('[data-categorias]')) {
  select.append(...Object.entries(CATEGORIAS).map(([valor, nome]) => el('option', { value: valor }, nome)));
}

// Mantém os dois seletores de hábito iguais ao cadastro, percorrendo todas as páginas
async function atualizarSeletores() {
  const habitos = [];
  let total = 1;
  for (let pagina = 1; habitos.length < total; pagina += 1) {
    const dados = await api.buscar('/habitos', { limite: 50, pagina });
    if (dados.itens.length === 0) break;
    habitos.push(...dados.itens);
    total = dados.total;
  }
  for (const select of document.querySelectorAll('[data-habitos]')) {
    const atual = select.value;
    select.querySelectorAll('option:not([value=""])').forEach((opcao) => opcao.remove());
    select.append(...habitos.map((h) => el('option', { value: h.id }, h.nome)));
    if (habitos.some((h) => String(h.id) === atual)) select.value = atual;
  }
}

/* Hábitos */
const tabelaHabitos = criarTabela({
  rota: '/habitos',
  alvo: $('#tabela-habitos'),
  filtros: $('#filtros-habitos'),
  ordenar: 'nome',
  direcao: 'asc',
  colunas: [
    { titulo: 'Nome', ordem: 'nome', classe: 'texto forte', valor: (h) => h.nome },
    { titulo: 'Categoria', ordem: 'categoria', valor: (h) => el('span', { class: `selo ${h.categoria}` }, CATEGORIAS[h.categoria]) },
    { titulo: 'Meta por dia', ordem: 'meta_diaria', valor: (h) => `${numero(h.meta_diaria)} ${h.unidade}` },
    { titulo: 'Criado em', ordem: 'criado_em', valor: (h) => new Date(h.criado_em).toLocaleDateString('pt-BR') },
    { titulo: 'Situação', valor: (h) => (h.ativo ? 'Ativo' : 'Pausado') },
  ],
  acoes: {
    editar: (h) => editarHabito(h),
    excluir: (h) => confirmarExclusao(`Excluir "${h.nome}"?`, 'Todos os registros deste hábito também serão apagados.', async () => {
      await api.excluir(`/habitos/${h.id}`);
      avisar('Hábito excluído.');
      await tabelaHabitos.carregar();
    }),
  },
});

function editarHabito(habito) {
  const dialogo = $('#dialogo-habito');
  const campos = dialogo.querySelector('form').elements;
  const valores = habito ?? { nome: '', categoria: 'saude', meta_diaria: 1, unidade: '', passo: 1, ativo: true };
  $('#titulo-habito').textContent = habito ? 'Editar hábito' : 'Novo hábito';
  for (const nome of ['nome', 'categoria', 'meta_diaria', 'unidade', 'passo']) campos[nome].value = valores[nome];
  campos.ativo.checked = valores.ativo;
  abrirDialogo(dialogo, async (dados) => {
    const corpo = { ...dados, ativo: campos.ativo.checked };
    if (habito) await api.alterar(`/habitos/${habito.id}`, corpo);
    else await api.incluir('/habitos', corpo);
    avisar(habito ? 'Hábito alterado.' : 'Hábito incluído.');
    await TELAS[telaAtual()](); // a janela também abre pela tela Hoje
  });
}
$('#novo-habito').addEventListener('click', () => editarHabito());

/* Histórico */
const tabelaHistorico = criarTabela({
  rota: '/registros',
  alvo: $('#tabela-historico'),
  filtros: $('#filtros-historico'),
  ordenar: 'data',
  direcao: 'desc',
  colunas: [
    { titulo: 'Data', ordem: 'data', valor: (r) => dataBr(r.data) },
    { titulo: 'Hábito', ordem: 'habito', classe: 'texto forte', valor: (r) => r.habito },
    { titulo: 'Quantidade', ordem: 'quantidade', valor: (r) => `${numero(r.quantidade)} ${r.unidade}` },
    {
      titulo: 'Progresso',
      ordem: 'progresso',
      valor: (r) => el('span', { class: `progresso ${r.categoria}` },
        el('i', { style: nivel(r.quantidade, r.meta_diaria) }),
        r.cumprido ? 'Cumprido' : `Parcial, ${Math.floor((r.quantidade / r.meta_diaria) * 100)}%`),
    },
    { titulo: 'Observação', classe: 'texto', valor: (r) => r.observacao ?? '' },
  ],
  acoes: {
    editar: (r) => editarRegistro(r),
    excluir: (r) => confirmarExclusao('Excluir este registro?', `${r.habito}, ${dataBr(r.data)}.`, async () => {
      await api.excluir(`/registros/${r.id}`);
      avisar('Registro excluído.');
      await tabelaHistorico.carregar();
    }),
  },
});

function editarRegistro(registro) {
  const dialogo = $('#dialogo-registro');
  const campos = dialogo.querySelector('form').elements;
  $('#titulo-registro').textContent = registro ? 'Editar registro' : 'Novo registro';
  if (registro) campos.habito_id.value = registro.habito_id;
  campos.data.value = registro?.data ?? hojeLocal();
  campos.quantidade.value = registro?.quantidade ?? '';
  campos.observacao.value = registro?.observacao ?? '';
  abrirDialogo(dialogo, async (dados) => {
    if (registro) await api.alterar(`/registros/${registro.id}`, dados);
    else await api.incluir('/registros', dados);
    avisar(registro ? 'Registro alterado.' : 'Registro incluído.');
    await tabelaHistorico.carregar();
  });
}
$('#novo-registro').addEventListener('click', () => editarRegistro());

/* Navegação */
const TELAS = {
  hoje: carregarHoje,
  habitos: tabelaHabitos.carregar,
  historico: async () => {
    await atualizarSeletores().catch((falha) => avisar(falha.message));
    await tabelaHistorico.carregar();
  },
};

function telaAtual() {
  const pedida = location.hash.slice(1);
  return Object.hasOwn(TELAS, pedida) ? pedida : 'hoje';
}

function navegar() {
  const tela = telaAtual();
  for (const nome of Object.keys(TELAS)) $(`#tela-${nome}`).hidden = nome !== tela;
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === `#${tela}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  TELAS[tela]();
}

/* Sessão */
function abrirApp() {
  $('nav').hidden = false;
  window.addEventListener('hashchange', navegar);
  navegar();
}

$('#sair').addEventListener('click', async () => {
  try {
    await api.incluir('/auth/sair');
    location.reload(); // descarta da memória tudo o que era desta conta
  } catch (falha) {
    avisar(falha.message);
  }
});

const logado = await api.buscar('/auth/eu').then(() => true, () => false);
if (logado) abrirApp();
else pedirLogin(abrirApp);
