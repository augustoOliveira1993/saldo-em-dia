# ADR 0001 — Monorepo e versões do MVP

**Estado:** aceita para o piloto local.

## Contexto

O MVP precisa entregar frontend e backend independentes com contratos HTTP compartilhados e limites claros. O padrão fornecido propõe pnpm workspaces; o objetivo atualizado requer Turborepo.

## Decisão

Usar pnpm Workspaces e Turborepo, mantendo apps/web e apps/api como aplicações separadas. Compartilhar somente contratos serializáveis, cliente REST, configuração TypeScript e configuração ESLint. Fixar versões exatas nos manifests e no lockfile.

Versões iniciais: Node 24.21.0, pnpm 12.23.0, Next 16.5.1/React 19.3.1, Nest 12.6.3/Fastify adapter, Prisma 7.10.1, TypeScript 6.0.3 e Tailwind 4.3.5.

## Consequências

- Os builds e deploys podem evoluir independentemente.
- O contrato compartilhado não inclui models Prisma nem regras internas.
- A matriz será aprovada pelo lockfile e pelos builds/testes funcionais; versões exatas do piloto devem ser reavaliadas antes de produção.
