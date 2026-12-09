# Objetivo

Desenvolver, integrar, testar e documentar o MVP completo do Saldo em Dia em monorepo pnpm/Turborepo, seguindo o plano de produto, o padrão NestJS/Fastify e o protótipo HTML.

## Escopo

- Frontend Next.js responsivo e acessível.
- API NestJS/Fastify com PostgreSQL/Prisma e OpenAPI.
- Workspaces privados, recorrências, ocorrências mensais, liquidações parciais, estornos, histórico, resumo financeiro e fechamento/reabertura.
- Sessão OIDC genérica para produção e sessão demonstrativa restrita ao desenvolvimento.
- Persistência real, migrations, CI, documentação operacional e commits locais incrementais.

## Restrições

- Dinheiro em centavos inteiros no banco e decimal string na API.
- A API é a fonte de verdade dos cálculos e das permissões.
- Sem pagamentos/transferências bancárias, Redis, filas ou serviços separados no MVP.
- Preservar README.md e referências anexadas, atualizando-os sem descartar alterações existentes.
- Não declarar produção pronta sem decisões de hospedagem, continuidade e segurança pendentes.

## Critérios de conclusão

- Fluxos do MVP persistidos e integrados de ponta a ponta.
- Cenário financeiro de aceite resulta em disponível R$ 3.000,00, a receber R$ 2.000,00, a pagar R$ 800,00 e previsto R$ 4.200,00.
- Testes funcionais cobrem recorrência idempotente, liquidação parcial, idempotência, concorrência, estorno, competências diferentes, fechamento e isolamento de workspace.
- Testes E2E cobrem navegação principal e jornadas web em desktop e viewport mobile.
- Lint, typecheck, build, check de fronteiras, testes e contrato OpenAPI executados com resultados registrados.
- README e runbook permitem reproduzir ambiente local.
