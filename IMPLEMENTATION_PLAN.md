# Plano de implementação

| Fase | Entrega                                                                                           | Estado                                  |
| ---- | ------------------------------------------------------------------------------------------------- | --------------------------------------- |
| F00  | Ler referências, inspecionar repositório, fixar decisões e criar plano rastreável                 | Concluída                               |
| F01  | pnpm/Turborepo, pacotes compartilhados, configs, PostgreSQL, migrations e CI                      | Concluída                               |
| F02  | Bootstrap Nest/Fastify, config, Problem Details, OpenAPI, identidade, workspace e observabilidade | Concluída                               |
| F03  | Saldo inicial, receitas, despesas, recorrências e geração mensal                                  | Concluída                               |
| F04  | Liquidações, idempotência, concorrência, estornos e histórico                                     | Concluída                               |
| F05  | Dashboard, projeções, fechamento, transporte e reabertura                                         | Concluída                               |
| F06  | Next.js, design system e páginas integradas conforme protótipo                                    | Concluída                               |
| F07  | Jest/Testcontainers, Playwright, gates, documentação e commits finais                             | Em conclusão; aprovação local concluída |

## Dependências principais

- F01 → F02 → F03 → F04 → F05.
- Contratos da API desbloqueiam F06 em paralelo a F03–F05.
- F07 começa quando os fluxos verticais estão implementados e continua durante a integração.

## Critério por etapa

Uma fase só muda para concluída quando os critérios correspondentes estiverem implementados, os comandos pertinentes forem executados e os resultados estiverem documentados em PROGRESS.md.
