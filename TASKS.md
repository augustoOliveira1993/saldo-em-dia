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
| T018 | Gerar Prisma Client antes de iniciar a API em modo watch                  | T005        | Concluída; `dev` gera o cliente antes do Nest                          |
| T019 | Atribuir despesas ao salário de uma pessoa ou ao saldo compartilhado      | T005,T008   | Implementado; migration corrigida e aplicada no PostgreSQL local       |
| T020 | Alternar espaços e consultar soma consolidada por competência            | T019        | Implementado; OpenAPI e typechecks passaram; E2E pendente               |
| T021 | Importar histórico de julho a novembro de 2026 da planilha doméstica      | T019,T020   | Implementado; carga local aplicada pelo seed pessoal, saldo inicial R$ 0 provisório |
| T022 | Preservar competência selecionada ao navegar entre telas e espaços        | T020        | Implementado; links internos carregam `?month=`                         |
| T023 | Alternar entre SQLite local e PostgreSQL preservado                        | T005        | Implementado; migrations separadas, SQLite inicializado e geração mensal compatível |
| T024 | Configurar cadastro OIDC central e SSO do monorepo                         | T007        | Concluído; `sub` habilitado no Keycloak 26.8.2 e login real abriu o painel                  |
| T025 | Diagnosticar indisponibilidade do issuer OIDC e registrar falhas de início   | T007        | Concluída; Keycloak local iniciado e descoberta OIDC validada                               |
| T026 | Documentar variáveis de ambiente em `.env.example`                           | T016        | Concluída em 2026-12-12                                                                      |
| T027 | Aplicar migration SQLite pendente e restaurar seed demo                       | T005        | Concluída; tabela e membership demo confirmadas                                               |
| T028 | Implementar edição e cancelamento seguros na API financeira                   | T008,T009   | Backend implementado; testes funcionais/unitários, typecheck, lint e OpenAPI passaram        |
| T029 | Disponibilizar edição/cancelamento seguros na interface financeira            | T028        | Concluída; 7 E2E, typecheck, lint e build web passaram; parcial/concluído direcionam ao Histórico |
| T030 | Criar seed pessoal 2026 que limpa a base local e carrega salários/contas       | T021        | Concluída; SQLite local renovado; 39 despesas reconciliadas e salários pagos até novembro |
| T031 | Remover receitas e contas recorrentes da lista ativa                           | T029        | Concluída; regras arquivadas ficam ocultas por padrão e podem ser reativadas |
| T032 | Tratar cartões Alessandra e Augusto como despesas mensais de valor variável     | T030        | Concluída; seed aplicada e dezembro fica sem estimativa para os cartões |
| T033 | Melhorar o fluxo de escolha da competência no cabeçalho                         | T022        | Concluída; seletor por ano/mês, atalho para mês atual e 10 E2E aprovados |
| T034 | Exibir análises anuais, fluxo, saldo e aumento de contas recorrentes            | T010,T013   | Concluída; API funcional, 10 E2E, typecheck e lint passaram |
| T035 | Escolher dois meses para comparar aumentos de contas recorrentes                | T034        | Concluída; 10 funcionais, 11 E2E e OpenAPI atualizados |
| T036 | Agrupar o menu e criar barra inferior com novo lançamento no celular            | T012        | Concluída; 17 E2E, typecheck, lint e build web passaram |
| T037 | Criar a tela de Fechamento do mês e liberar a consulta de meses fechados       | T010,T036   | Concluída; 23 E2E, typecheck, lint e build web passaram |
| T038 | Refazer a Visão do mês com atrasos e menor saldo calculados na API              | T010,T036   | Concluída; 8 unitários, 11 funcionais, 26 E2E e OpenAPI atualizados |
| T039 | Agrupar Contas e Receitas por urgência, com uma ação por linha e detalhe         | T017,T038   | Concluída; 9 unitários, 12 funcionais, 29 E2E e OpenAPI atualizados |
| T040 | Somar as contas por origem do dinheiro na Visão do mês e em Receitas            | T038,T039   | Concluída; 9 unitários, 13 funcionais, 30 E2E e OpenAPI atualizados |
| T041 | Levar o novo layout às demais telas, ao primeiro acesso e à entrada              | T036–T040   | Concluída; 9 unitários, 17 funcionais, 37 E2E e OpenAPI atualizados |
