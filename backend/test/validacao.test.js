import test from 'node:test';
import assert from 'node:assert/strict';
import * as v from '../src/validacao.js';

test('data aceita dia real e rejeita dia inexistente', () => {
  assert.equal(v.data('2026-12-15'), '2026-12-15');
  for (const invalida of ['2026-02-30', '15/12/2026', '', undefined, ['2026-12-15']]) {
    assert.throws(() => v.data(invalida), { status: 400 });
  }
});

test('paginação calcula o deslocamento e limita o tamanho da página', () => {
  assert.deepEqual(v.paginacao({ pagina: '3', limite: '10' }), { pagina: 3, limite: 10, deslocamento: 20 });
  assert.throws(() => v.paginacao({ limite: '1000' }), { status: 400 });
  assert.throws(() => v.paginacao({ pagina: '0' }), { status: 400 });
});

test('hábito exige nome, categoria conhecida e passo até a meta', () => {
  const valido = { nome: ' Ler ', categoria: 'leitura', meta_diaria: 20, unidade: 'páginas', passo: 5 };
  assert.equal(v.corpoHabito(valido).nome, 'Ler');
  for (const troca of [{ nome: ' ' }, { categoria: 'x' }, { meta_diaria: 0 }, { passo: 21 }]) {
    assert.throws(() => v.corpoHabito({ ...valido, ...troca }), { status: 400 });
  }
});
