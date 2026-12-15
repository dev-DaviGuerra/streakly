async function chamar(metodo, rota, corpo) {
  let resposta;
  try {
    resposta = await fetch(`/api${rota}`, {
      method: metodo,
      headers: corpo ? { 'Content-Type': 'application/json' } : {},
      body: corpo && JSON.stringify(corpo),
    });
  } catch {
    throw new Error('Sem conexão com o servidor. Verifique a internet e tente de novo.');
  }
  if (resposta.status === 204) return null;
  // Sessão expirada no meio do uso: recarregar leva à tela de entrada
  if (resposta.status === 401 && !rota.startsWith('/auth')) location.reload();
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(dados.erro ?? 'O servidor não respondeu como esperado.');
  return dados;
}

export const api = {
  buscar: (rota, parametros = {}) => chamar('GET', `${rota}?${new URLSearchParams(parametros)}`),
  incluir: (rota, corpo) => chamar('POST', rota, corpo),
  alterar: (rota, corpo) => chamar('PUT', rota, corpo),
  excluir: (rota) => chamar('DELETE', rota),
};
