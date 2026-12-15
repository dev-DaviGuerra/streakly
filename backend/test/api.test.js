// Testes de integração. ATENÇÃO: recriam as tabelas do banco de DATABASE_URL_TESTE.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const urlTeste = process.env.DATABASE_URL_TESTE;
const opcoes = { skip: urlTeste ? false : 'defina DATABASE_URL_TESTE' };
let servidor;
let pool;
let base;

async function chamar(metodo, rota, corpo) {
  const resposta = await fetch(base + rota, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: corpo && JSON.stringify(corpo),
  });
  const texto = await resposta.text();
  return { status: resposta.status, corpo: texto && JSON.parse(texto) };
}

before(async () => {
  if (!urlTeste) return;
  process.env.DATABASE_URL = urlTeste;
  ({ pool } = await import('../src/db.js'));
  const { criarApp } = await import('../src/app.js');
  for (const arquivo of ['01_schema.sql', '02_dados_exemplo.sql']) {
    await pool.query(await readFile(new URL(`../../sql/${arquivo}`, import.meta.url), 'utf8'));
  }
  servidor = criarApp().listen(0);
  await new Promise((pronto) => { servidor.once('listening', pronto); });
  base = `http://localhost:${servidor.address().port}/api`;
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
