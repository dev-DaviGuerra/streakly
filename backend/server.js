import { criarApp } from './src/app.js';

const porta = Number(process.env.PORT) || 3000;

criarApp().listen(porta, () => {
  console.log(`Streakly no ar na porta ${porta}`);
});
