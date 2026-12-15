export const CATEGORIAS = {
  saude: 'Saúde',
  estudo: 'Estudo',
  exercicio: 'Exercício',
  leitura: 'Leitura',
  hobby: 'Hobby',
};

// Cria elementos com textContent: o que o usuário digita nunca vira HTML
export function el(tag, atributos = {}, ...filhos) {
  const no = document.createElement(tag);
  for (const [nome, valor] of Object.entries(atributos)) {
    if (nome.startsWith('on')) no.addEventListener(nome.slice(2), valor);
    else if (valor !== false && valor != null) no.setAttribute(nome, valor);
  }
  no.append(...filhos.filter((filho) => filho != null));
  return no;
}

// Percentual da meta, de 0 a 100, para preencher cartões e barras
export const nivel = (quantidade, meta) => `--nivel: ${Math.min(100, Math.floor((quantidade / meta) * 100))}%`;

export function hojeLocal() {
  const agora = new Date();
  const dois = (n) => String(n).padStart(2, '0');
  return `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`;
}

export const dataBr = (iso) => iso.split('-').toReversed().join('/');
export const numero = (n) => n.toLocaleString('pt-BR');

let temporizador;
export function avisar(texto) {
  const aviso = document.querySelector('#aviso');
  aviso.textContent = texto;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => { aviso.textContent = ''; }, 4000);
}

// Abre uma janela e só fecha quando aoSalvar termina sem erro
export function abrirDialogo(dialogo, aoSalvar) {
  const form = dialogo.querySelector('form');
  const erro = dialogo.querySelector('.erro');
  const enviar = form.querySelector('[type=submit]');
  erro.textContent = '';
  dialogo.querySelector('[data-fechar]').onclick = () => dialogo.close();
  form.onsubmit = async (evento) => {
    evento.preventDefault();
    enviar.disabled = true;
    try {
      await aoSalvar(Object.fromEntries(new FormData(form)));
      dialogo.close();
    } catch (falha) {
      erro.textContent = falha.message;
    } finally {
      enviar.disabled = false;
    }
  };
  dialogo.showModal();
}

export function confirmarExclusao(titulo, texto, aoConfirmar) {
  const dialogo = document.querySelector('#dialogo-excluir');
  dialogo.querySelector('h2').textContent = titulo;
  dialogo.querySelector('#texto-excluir').textContent = texto;
  abrirDialogo(dialogo, aoConfirmar);
}
