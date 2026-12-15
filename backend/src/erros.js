export class ErroHttp extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.name = 'ErroHttp';
    this.status = status;
  }
}

// Códigos de erro do PostgreSQL traduzidos para respostas HTTP
const ERROS_DO_BANCO = new Map([
  ['23505', [409, 'Já existe um cadastro com esses dados.']],
  ['23503', [404, 'Hábito não encontrado.']],
  ['23514', [400, 'Valor fora do permitido.']],
]);

export function tratarErro(erro, _req, res, next) {
  if (res.headersSent) {
    next(erro);
    return;
  }
  const doBanco = ERROS_DO_BANCO.get(erro.code);
  if (doBanco) {
    const [status, mensagem] = doBanco;
    res.status(status).json({ erro: mensagem });
    return;
  }
  if (erro instanceof ErroHttp) {
    res.status(erro.status).json({ erro: erro.message });
    return;
  }
  if (erro.type === 'entity.parse.failed') {
    res.status(400).json({ erro: 'JSON inválido.' });
    return;
  }
  // O detalhe fica só no log do servidor
  console.error(erro);
  res.status(500).json({ erro: 'Erro interno. Tente novamente.' });
}
