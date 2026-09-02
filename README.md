# Monkey Planning Backend

Backend do Monkey Planning Poker — ferramenta de estimativa ágil para times de sprint. Fornece a API REST e a comunicação em tempo real (WebSocket via Socket.IO) usada pelo frontend.

## Stack

- NestJS 12
- Socket.IO (tempo real)
- Config via `@nestjs/config`
- Testes com Vitest + Supertest

O estado das salas é mantido **em memória** (não há banco de dados).

## Setup

```bash
# Instalar dependências
npm install

# Copiar variáveis de ambiente
cp .env.example .env

# Iniciar em modo dev
npm run start:dev
```

O servidor roda em `http://localhost:3000`.

## Variáveis de Ambiente

| Variável | Descrição | Padrão |
|---|---|---|
| `PORT` | Porta da API | `3000` |
| `POKER_DISCONNECT_TIMEOUT_MS` | Tempo (ms) de tolerância de desconexão antes de remover o jogador | `60000` |
| `CLICKUP_API_TOKEN` | Token pessoal da API do ClickUp | — |

## Scripts

| Comando | Descrição |
|---|---|
| `npm run start:dev` | Servidor em modo watch |
| `npm run build` | Build de produção (Nest CLI) |
| `npm run start:prod` | Inicia o build de produção (`node dist/main`) |
| `npm test` | Testes unitários (Vitest) |
| `npm run test:e2e` | Testes end-to-end |
| `npm run lint` | Lint com oxlint |
| `npm run format` | Formatar com Prettier |

## Deploy (PaaS)

Qualquer PaaS que suporte Node.js (Railway, Render, Fly.io, Heroku) funciona:

1. Aponte o PaaS para este repositório
2. **Build command:** `npm install && npm run build`
3. **Start command:** `npm run start:prod`
4. Defina as variáveis de ambiente: `PORT`, `POKER_DISCONNECT_TIMEOUT_MS`, `CLICKUP_API_TOKEN`

> Nota: como o estado é armazenado em memória, rode apenas uma instância do backend.

## Endpoints

| Método | Rota | Descrição |
|---|---|---|
| GET | `/` | Health check |
| POST | `/rooms` | Criar sala |
| GET | `/rooms` | Listar salas |
| GET | `/rooms/:id` | Buscar sala |
| POST | `/clickup/title` | Buscar título de tarefa no ClickUp |
| POST | `/clickup/task` | Buscar detalhes completos da tarefa no ClickUp |
