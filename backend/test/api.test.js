// Testes de integração. ATENÇÃO: recriam as tabelas do banco de DATABASE_URL_TESTE.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const urlTeste = process.env.DATABASE_URL_TESTE;
const opcoes = { skip: urlTeste ? false : 'defina DATABASE_URL_TESTE' };
let servidor;
let pool;
let base;
let ana; // cookies de sessão de duas pessoas diferentes
let bia;

async function chamar(metodo, rota, corpo, cookie = ana) {
  const resposta = await fetch(base + rota, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', Cookie: cookie ?? '' },
    body: corpo && JSON.stringify(corpo),
  });
  const texto = await resposta.text();
  return {
    status: resposta.status,
    corpo: texto && JSON.parse(texto),
    cookie: resposta.headers.get('set-cookie'),
  };
}

before(async () => {
  if (!urlTeste) return;
  process.env.DATABASE_URL = urlTeste;
  ({ pool } = await import('../src/db.js'));
  const { criarApp } = await import('../src/app.js');
  await pool.query(await readFile(new URL('../../sql/01_schema.sql', import.meta.url), 'utf8'));
  servidor = criarApp().listen(0);
  await new Promise((pronto) => { servidor.once('listening', pronto); });
  base = `http://localhost:${servidor.address().port}/api`;
  const conta = async (nome, exemplos) => {
    const corpo = { nome, email: `${nome}@teste.com`, senha: 'senha-de-teste', exemplos };
    return (await chamar('POST', '/auth/cadastro', corpo, '')).cookie.split(';')[0];
  };
  ana = await conta('ana', true);
  bia = await conta('bia', false);
});

after(async () => {
  servidor?.close();
  await pool?.end();
});

const novo = { nome: 'Meditar', categoria: 'saude', meta_diaria: 10, unidade: 'minutos', passo: 5 };

test('inclui, altera e exclui um hábito', opcoes, async () => {
  const criado = await chamar('POST', '/habitos', novo);
  assert.equal(criado.status, 201);
  const { id } = criado.corpo;

  assert.equal((await chamar('POST', '/habitos', { ...novo, nome: 'MEDITAR' })).status, 409);

  const alterado = await chamar('PUT', `/habitos/${id}`, { ...novo, meta_diaria: 15, ativo: false });
  assert.equal(alterado.corpo.meta_diaria, 15);
  assert.equal(alterado.corpo.ativo, false);

  assert.equal((await chamar('DELETE', `/habitos/${id}`)).status, 204);
  assert.equal((await chamar('DELETE', `/habitos/${id}`)).status, 404);
});

test('pagina sem repetir nem perder registros', opcoes, async () => {
  const { corpo: primeira } = await chamar('GET', '/registros?limite=50&ordenar=quantidade');
  const ids = new Set();
  for (let pagina = 1; pagina <= Math.ceil(primeira.total / 50); pagina += 1) {
    const { corpo } = await chamar('GET', `/registros?limite=50&ordenar=quantidade&pagina=${pagina}`);
    corpo.itens.forEach((item) => ids.add(item.id));
  }
  assert.equal(ids.size, primeira.total);
});

test('filtra e ordena no banco', opcoes, async () => {
  const { corpo: h } = await chamar('GET', '/habitos?categoria=exercicio&situacao=pausado');
  assert.deepEqual(h.itens.map((i) => i.nome), ['Alongar']);

  const { corpo: r } = await chamar('GET', '/registros?situacao=parcial&habito_id=1&ordenar=data&direcao=asc');
  assert.ok(r.total > 0);
  assert.ok(r.itens.every((i) => i.habito_id === 1 && !i.cumprido));
  assert.deepEqual(r.itens.map((i) => i.data), r.itens.map((i) => i.data).toSorted());
});

test('injeção de SQL na ordenação e na busca não passa', opcoes, async () => {
  const ataque = encodeURIComponent('nome; DROP TABLE registros;--');
  assert.equal((await chamar('GET', `/habitos?ordenar=${ataque}`)).status, 400);
  const busca = await chamar('GET', `/habitos?busca=${encodeURIComponent("' OR 1=1 --")}`);
  assert.equal(busca.corpo.total, 0);
});

test('soma do dia é atômica e a sequência conta dias seguidos', opcoes, async () => {
  const { corpo: h } = await chamar('POST', '/habitos', { ...novo, nome: 'Sequência', meta_diaria: 10, passo: 1 });
  const registrar = (data) => chamar('POST', '/registros', { habito_id: h.id, data, quantidade: 10 });
  const sequencia = async (dia) => {
    const { corpo } = await chamar('GET', `/habitos/painel?data=${dia}`);
    return corpo.find((i) => i.id === h.id).sequencia;
  };
  await registrar('2026-03-01');
  await registrar('2026-03-03');
  await registrar('2026-03-04');
  assert.equal(await sequencia('2026-03-04'), 2);
  assert.equal(await sequencia('2026-03-05'), 2);
  assert.equal(await sequencia('2026-03-06'), 0);

  const soma = { habito_id: h.id, data: '2026-03-05', variacao: 1 };
  await Promise.all(Array.from({ length: 10 }, () => chamar('POST', '/registros/somar', soma)));
  assert.equal(await sequencia('2026-03-05'), 3);
  assert.equal((await registrar('2026-03-05')).status, 409);

  await chamar('DELETE', `/habitos/${h.id}`);
  const { corpo: orfaos } = await chamar('GET', `/registros?habito_id=${h.id}`);
  assert.equal(orfaos.total, 0);
});

test('entradas inválidas respondem 400 ou 404, nunca 500', opcoes, async () => {
  assert.equal((await chamar('PUT', '/habitos/abc', novo)).status, 400);
  assert.equal((await chamar('PUT', '/habitos/999999', novo)).status, 404);
  assert.equal((await chamar('POST', '/habitos')).status, 400);
  assert.equal((await chamar('POST', '/registros', { habito_id: 999999, data: '2026-12-01', quantidade: 1 })).status, 404);
  assert.equal((await chamar('GET', '/registros?de=2026-02-30')).status, 400);
  assert.equal((await chamar('GET', '/nada')).status, 404);
});

test('sem login, a API recusa tudo', opcoes, async () => {
  for (const rota of ['/habitos', '/habitos/painel?data=2026-12-01', '/registros', '/auth/eu']) {
    assert.equal((await chamar('GET', rota, undefined, '')).status, 401);
    assert.equal((await chamar('GET', rota, undefined, 'sessao=inventada')).status, 401);
  }
});

test('uma pessoa não vê nem altera os dados da outra', opcoes, async () => {
  const { corpo: deAna } = await chamar('GET', '/registros');
  const [registro] = deAna.itens;
  assert.ok(deAna.total > 100);
  assert.equal((await chamar('GET', '/habitos', undefined, bia)).corpo.total, 0);
  assert.equal((await chamar('GET', '/registros', undefined, bia)).corpo.total, 0);
  assert.deepEqual((await chamar('GET', '/habitos/painel?data=2026-12-01', undefined, bia)).corpo, []);

  const alvo = { habito_id: registro.habito_id, data: '2026-01-01', quantidade: 1 };
  const proprio = (await chamar('POST', '/habitos', novo, bia)).corpo;
  const tentativas = [
    ['PUT', `/habitos/${registro.habito_id}`, novo],
    ['DELETE', `/habitos/${registro.habito_id}`],
    ['POST', '/registros', alvo],
    ['POST', '/registros/somar', { ...alvo, variacao: 1 }],
    ['PUT', `/registros/${registro.id}`, { ...alvo, habito_id: proprio.id }],
    ['DELETE', `/registros/${registro.id}`],
  ];
  for (const [metodo, rota, corpo] of tentativas) {
    assert.equal((await chamar(metodo, rota, corpo, bia)).status, 404, `${metodo} ${rota}`);
  }
  // Nem mover um registro próprio para o hábito de outra pessoa
  const meu = await chamar('POST', '/registros', { ...alvo, habito_id: proprio.id }, bia);
  assert.equal((await chamar('PUT', `/registros/${meu.corpo.id}`, alvo, bia)).status, 404);
  assert.equal((await chamar('GET', '/registros')).corpo.total, deAna.total);
});

test('login confere a senha, e sair encerra a sessão', opcoes, async () => {
  const dados = { email: ' ANA@teste.com ', senha: 'senha-de-teste' };
  assert.equal((await chamar('POST', '/auth/entrar', { ...dados, senha: 'errada-errada' }, '')).status, 401);
  assert.equal((await chamar('POST', '/auth/cadastro', { ...dados, nome: 'Outra' }, '')).status, 409);

  const entrada = await chamar('POST', '/auth/entrar', dados, '');
  assert.match(entrada.cookie, /HttpOnly; Secure; SameSite=Strict/);
  assert.equal(entrada.corpo.senha_hash, undefined);
  const cookie = entrada.cookie.split(';')[0];
  assert.equal((await chamar('GET', '/auth/eu', undefined, cookie)).corpo.nome, 'ana');
  assert.equal((await chamar('POST', '/auth/sair', undefined, cookie)).status, 204);
  assert.equal((await chamar('GET', '/auth/eu', undefined, cookie)).status, 401);

  const { rows } = await pool.query('SELECT senha_hash FROM usuarios');
  assert.ok(rows.every((u) => !u.senha_hash.includes('senha-de-teste')));
});
