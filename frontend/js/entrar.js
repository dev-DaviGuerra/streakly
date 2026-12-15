import { api } from './api.js';

const form = document.querySelector('#form-entrar');
const erro = form.querySelector('.erro');
const enviar = form.querySelector('[type=submit]');
const trocar = form.querySelector('#trocar-modo');
let cadastrando = false;

function desenhar() {
  form.querySelector('h1').textContent = cadastrando ? 'Criar conta' : 'Entrar';
  enviar.textContent = cadastrando ? 'Criar conta' : 'Entrar';
  trocar.textContent = cadastrando ? 'Já tenho conta' : 'Criar uma conta';
  erro.textContent = '';
  form.elements.nome.disabled = !cadastrando;
  form.elements.senha.autocomplete = cadastrando ? 'new-password' : 'current-password';
  for (const campo of form.querySelectorAll('[data-cadastro]')) campo.hidden = !cadastrando;
}

export function pedirLogin(aoEntrar) {
  document.querySelector('#tela-entrar').hidden = false;
  desenhar();
  trocar.onclick = () => {
    cadastrando = !cadastrando;
    desenhar();
  };
  form.onsubmit = async (evento) => {
    evento.preventDefault();
    enviar.disabled = true;
    erro.textContent = '';
    try {
      const dados = Object.fromEntries(new FormData(form));
      const corpo = { ...dados, exemplos: form.elements.exemplos.checked };
      await api.incluir(cadastrando ? '/auth/cadastro' : '/auth/entrar', corpo);
      form.reset();
      document.querySelector('#tela-entrar').hidden = true;
      aoEntrar();
    } catch (falha) {
      erro.textContent = falha.message;
    } finally {
      enviar.disabled = false;
    }
  };
}
