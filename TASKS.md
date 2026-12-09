# Tarefas do MVP

| ID   | Tarefa                                                                    | Dependência | Estado                                                                 |
| ---- | ------------------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------- |
| T001 | Ler plano, padrão backend, protótipo, README e convenções disponíveis     | —           | Concluída                                                              |
| T002 | Copiar referências preservadas para artifacts/ e registrar objetivo/plano | T001        | Concluída                                                              |
| T003 | Fixar stack e decisões iniciais em ADRs                                   | T001        | Concluída                                                              |
| T004 | Configurar pnpm Workspaces, Turborepo e pacotes compartilhados            | T003        | Concluída                                                              |
| T005 | Configurar PostgreSQL, Prisma 7, schema, migration e seed                 | T004        | Concluída                                                              |
| T006 | Implementar config, bootstrap Nest/Fastify, logs, probes e OpenAPI        | T004        | Concluída                                                              |
| T007 | Implementar identidade OIDC, sessão BFF e autorização por workspace       | T006        | Concluída                                                              |
| T008 | Implementar receitas, despesas, recorrências e geração mensal idempotente | T005,T007   | Concluída                                                              |
| T009 | Implementar liquidação parcial, idempotência, concorrência e estorno      | T008        | Concluída                                                              |
| T010 | Implementar resumo, competências, fechamento e reabertura                 | T009        | Concluída                                                              |
| T011 | Criar testes Jest e PostgreSQL funcional com Testcontainers               | T005–T010   | Concluída; 5 testes funcionais PostgreSQL passaram                     |
| T012 | Implementar shell, dashboard, receitas, contas e fluxos do protótipo      | T004        | Concluída                                                              |
| T013 | Implementar recorrências, histórico, configuração e fechamento web        | T010,T012   | Concluída                                                              |
| T014 | Criar E2E Playwright e validar desktop/mobile                             | T012,T013   | Concluída; 3 jornadas Playwright passaram                              |
| T015 | Configurar lint, typecheck, build, boundaries, contrato e CI              | T004        | Concluída e validada localmente                                        |
| T016 | Atualizar README, ADRs, runbooks e progresso                              | T003–T015   | Concluída                                                              |
| T017 | Executar gates, corrigir falhas e criar commits locais por etapa          | T011–T016   | Concluída; gates passaram e commits locais por etapa foram registrados |
