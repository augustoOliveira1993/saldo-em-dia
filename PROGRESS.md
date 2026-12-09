# Progresso do MVP

## Estado atual

Implementação do MVP concluída e validada localmente em 2026-12-08 e 2026-12-09. O monorepo integra Next.js, NestJS/Fastify e PostgreSQL, com as jornadas principais do protótipo e persistência real. Os commits locais por etapa foram registrados.

As três referências fornecidas foram preservadas em `artifacts/`: plano do produto, padrão backend e protótipo HTML.

## Funcionalidades entregues

- Monorepo pnpm/Turborepo com contratos, cliente HTTP e configurações compartilhados.
- API NestJS/Fastify com validação, Problem Details, OpenAPI, logs estruturados e health checks.
- Autenticação demo local, configuração OIDC e sessão BFF; autorização e isolamento de dados por workspace.
- Saldo de abertura, receitas, despesas recorrentes e avulsas, geração mensal idempotente e consulta por competência.
- Resumo financeiro calculado no backend, movimentações parciais/totais, idempotência, proteção contra excesso concorrente, estorno e histórico auditável.
- Fechamento mensal com confirmação de pendências, transporte de saldo e reabertura com motivo.
- Interface responsiva com dashboard, contas, receitas, recorrências, fluxos, histórico e configurações, integrada à API.
- Migration Prisma, seed demonstrativo, CI e runbook de desenvolvimento local.

## Stack fixada

- Node.js 24.21.0, pnpm 12.23.0 e TypeScript 6.0.3.
- Next.js 16.5.1, React 19.3.1, Tailwind CSS 4.3.5 e TanStack Query 5.108.7.
- NestJS 12.6.3, Fastify 5.12.8, Prisma 7.10.1 e PostgreSQL 17.
- Jest, Testcontainers, Playwright e Turborepo.

## Verificações concluídas

Lint, typecheck, build, testes unitários/funcionais, contratos e fronteiras foram executados em 2026-12-08. O E2E foi repetido em 2026-12-09 após a correção do provider do onboarding. A verificação de formatação desta documentação passou em 2026-12-09.

| Comando/verificação                              | Resultado                                                     |
| ------------------------------------------------ | ------------------------------------------------------------- |
| `pnpm lint`                                      | Passou em todos os pacotes                                    |
| `pnpm typecheck`                                 | Passou em todos os pacotes                                    |
| `pnpm build`                                     | Passou; API compilada e páginas Next.js geradas               |
| `pnpm check:boundaries`                          | Passou                                                        |
| `pnpm test:unit`                                 | 2 suítes, 5 testes aprovados                                  |
| `pnpm test:functional`                           | 5 testes aprovados contra PostgreSQL isolado                  |
| `pnpm contract:generate` e `pnpm contract:check` | OpenAPI gerado e contrato conferido                           |
| `pnpm test:e2e`                                  | 3 jornadas Playwright aprovadas, incluindo viewport de 390 px |
| `prettier --check` nos documentos atualizados    | Passou                                                        |

Os testes funcionais cobrem o cálculo financeiro de aceite (disponível R$ 3.000,00, a receber R$ 2.000,00, a pagar R$ 800,00 e projeção R$ 4.200,00), pagamento parcial/idempotente, estorno, excesso concorrente, isolamento entre workspaces, data efetiva em outra competência e fechamento/reabertura auditáveis. O E2E também confirma o dashboard e o registro de pagamento parcial na interface.

O PostgreSQL instalado localmente foi usado com bancos temporários exclusivos para as validações; os bancos temporários foram removidos ao final dos testes. Nenhum dado do banco persistente do usuário foi usado nos testes funcionais ou no E2E.

## Limites conhecidos

- A jornada validada usa autenticação demo. A integração OIDC está configurável no código, mas depende de credenciais e validação com um provedor externo.
- O workflow de CI está configurado, mas ainda não foi executado em um serviço remoto.
- Deploy, rollback, backup/restauração e monitoramento de produção ainda precisam ser ensaiados antes de disponibilizar o sistema publicamente.
- Convites familiares, notificações, anexos, CSV, cartões e integração bancária estão fora do MVP.

## Commits locais

- `5d5d7fa chore: scaffold monorepo and shared contracts`
- `1739484 feat: implement financial API and persistence`
- `3040873 feat: implement integrated responsive finance app`
- Um commit final de documentação registra o aceite e o progresso.

O `README.md` foi atualizado com as funcionalidades e comandos reproduzíveis. Ele permanece fora desses commits porque já continha alterações anteriores ao conjunto de implementação; foi preservado para revisão independente.

## Próximos passos antes de produção

Validar o fluxo com um provedor OIDC real, ensaiar deploy/rollback e restauração de backup, e revisar a operação no ambiente de hospedagem escolhido.
