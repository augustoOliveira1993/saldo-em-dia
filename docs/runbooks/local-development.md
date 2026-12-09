# Executar o MVP localmente

## Requisitos

- Node.js `24.21.0` (ou versão LTS 24 compatível).
- pnpm `12.23.0`.
- PostgreSQL 17 local ou Docker Desktop com Compose.

## Preparar o ambiente

Na raiz do repositório, copie `.env.example` para `.env` e instale as dependências:

```powershell
pnpm install
pnpm db:generate
pnpm db:deploy
pnpm db:seed
```

Com Docker Desktop, inicie a instância do projeto com `pnpm infra:up` antes das migrations. Se usar um PostgreSQL já instalado, crie um banco vazio chamado `saldo` e configure `DATABASE_URL` e `DIRECT_URL` no `.env` com as credenciais locais; nesse caso, pule `pnpm infra:up`. As duas URLs devem apontar ao mesmo banco.

O seed cria o workspace `demo` com saldo inicial de R$ 500,00, duas receitas e quatro contas recorrentes. Registra o salário de R$ 4.000,00 e o aluguel de R$ 1.500,00 como recebimento e pagamento realizados para mostrar o saldo disponível de R$ 3.000,00.

## Iniciar web e API

```powershell
pnpm dev
```

Abra `http://localhost:3000`. O modo demo funciona apenas fora de produção. A API fica em `http://localhost:4000`; health checks estão em `/health/live` e `/health/ready`, e o Swagger local em `/docs`.

O cadastro de uma regra recorrente cria a ocorrência da competência atual e a geração mensal é idempotente. Pagamentos e recebimentos são sempre lançamentos manuais: a aplicação não acessa banco nem realiza transferências.

## Verificações de desenvolvimento

```powershell
pnpm lint
pnpm typecheck
pnpm build
pnpm check:boundaries
pnpm test:unit
pnpm test:functional
pnpm contract:check
pnpm test:e2e
```

Os testes funcionais usam Testcontainers e iniciam um PostgreSQL isolado. Para executar em ambiente sem Docker, defina `TEST_DATABASE_URL` para um banco PostgreSQL **vazio e exclusivo de testes**; o teste aplica a migration nele. O E2E usa o PostgreSQL local configurado por `DATABASE_URL` e os dados do seed; execute `pnpm db:seed` novamente para restaurar os dados demonstrativos. Evite apontar testes a um banco com dados que queira preservar.

## Identidade OIDC

Para integrar um provedor, configure `AUTH_MODE=oidc`, `OIDC_ISSUER`, `OIDC_JWKS_URI`, `OIDC_AUDIENCE`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` e a URL pública de callback. O provedor deve emitir um access token com audiência da API. O BFF mantém o token em sessão cifrada `HttpOnly` e encaminha a autorização ao NestJS.

O modo demo é bloqueado quando `NODE_ENV=production`. Defina `SESSION_PASSWORD` com segredo aleatório de pelo menos 32 caracteres.

## Observabilidade

Logs estruturados passam pelo logger Fastify/Pino; cabeçalhos de autorização e cookies são redigidos. Para enviar traces, configure `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`. `/metrics` fica desligado por padrão. Ao habilitá-lo, configure `METRICS_BEARER_TOKEN` com pelo menos 32 caracteres e exponha a rota somente por rede confiável.

## Persistência local

`pnpm infra:down` para o banco e mantém o volume. Para apagar o volume e os dados locais, execute `docker compose down --volumes` conscientemente.
