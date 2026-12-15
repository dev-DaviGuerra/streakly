# Streakly

Controle de hábitos diários (Habit Tracker). Projeto individual de Davi Guerra para a AVS das disciplinas DBE2, BD2 e QSS, UNIFOA, 2026.

Stack: Node.js 22, Express 5, PostgreSQL (Neon), HTML, CSS e JavaScript sem framework.

## Onde está cada requisito

| Disciplina | Requisito | Código | Na tela |
|---|---|---|---|
| DBE2 | Paginação, filtros e ordenação | função `listar` em `backend/src/repositories/` | Hábitos e Histórico |
| BD2 | Inclusão, alteração e exclusão | `inserir`, `alterar` e `excluir` nos mesmos arquivos; tabelas em `sql/01_schema.sql` | Hábitos e Histórico |
| QSS | Relatório do SonarQube | escopo em `.sonarcloud.properties` (`backend/src`) | Painel do SonarQube Cloud |

## API

| Método | Rota | O que faz |
|---|---|---|
| GET | `/api/habitos` | Lista com `pagina`, `limite`, `busca`, `categoria`, `situacao`, `ordenar`, `direcao` |
| GET | `/api/habitos/painel?data=AAAA-MM-DD` | Progresso do dia, últimos 14 dias e sequência |
| POST, PUT, DELETE | `/api/habitos` e `/api/habitos/:id` | Inclui, altera e exclui |
| GET | `/api/registros` | Lista com `pagina`, `limite`, `habito_id`, `de`, `ate`, `situacao`, `ordenar`, `direcao` |
| POST | `/api/registros/somar` | Soma ou subtrai a quantidade do dia |
| POST, PUT, DELETE | `/api/registros` e `/api/registros/:id` | Inclui, altera e exclui |

## Rodar localmente

1. Crie um banco PostgreSQL e execute `sql/01_schema.sql` e depois `sql/02_dados_exemplo.sql`.
2. Copie `.env.example` para `.env` e preencha `DATABASE_URL`.
3. `npm install` e `npm run dev`. Abra http://localhost:3000.

## Testes

`npm test`. Os testes de integração só rodam com `DATABASE_URL_TESTE` definida e **recriam as tabelas desse banco**: use um banco separado.

## Publicar no Render

Web Service ligado a este repositório, com build `npm ci --omit=dev`, start `npm start` e a variável `DATABASE_URL` com a string de conexão do Neon.

## Limitações conhecidas

- Não há login: todos que abrem o site veem e editam os mesmos dados.
- Mudar a meta de um hábito recalcula a situação dos registros antigos.
