# Padrão 1 — Backend escalável NestJS + Fastify

Versão 1.0 • 08/12/2026 • Rascunho de especificação para implementação futura.

Define um template novo com TypeScript, Node.js LTS, NestJS/Fastify, PostgreSQL e Prisma. Não é uma migração executada do backend-base-ts. DEVE indica requisito; RECOMENDA-SE indica preferência que pode ser alterada por ADR; OPCIONAL indica capacidade cuja ativação torna seus requisitos obrigatórios.

## 1. Objetivo e escopo

Base reutilizável para APIs web/mobile, SaaS e sistemas administrativos, com monólito modular que evolui para réplicas, workers e serviços seletivos. Abrange arquitetura, contratos, identidade, dados, eventos, qualidade, entrega e operação. Domínios de produto são acrescentados separadamente.

Porte depende de concorrência, volume de dados, criticidade, orçamento e equipe. Não há capacidade comprovada ou limite universal de usuários. O template deve permitir iniciar pequeno com segurança e confiabilidade; infraestrutura adicional exige necessidade demonstrada.

## 2. Stack e compatibilidade

| Área | Decisão proposta | Regra |
|---|---|---|
| Runtime | Node.js Active/Maintenance LTS + TypeScript strict | Fixar patch suportado e imagem por digest no piloto |
| Framework | NestJS + @nestjs/platform-fastify | Pacotes Nest compatíveis; validar plugins e adapter |
| DTO HTTP | class-validator/class-transformer + @nestjs/swagger | Validar entrada e serializar saída com contrato único |
| Configuração | @nestjs/config + schema Zod de ambiente | Falhar no boot sem expor valores secretos |
| Banco | PostgreSQL + Prisma | Fixar driver/adapter e migrations; verificar compatibilidade com ESM/CommonJS |
| Logs | Pino com integração Nest/Fastify | JSON, correlação, redaction e um único log HTTP |
| Telemetria | prom-client + OpenTelemetry | Sem instrumentação duplicada; sampling e retenção |
| Cache | Redis via adapter | Opcional; TTL e invalidação por caso de uso |
| Jobs | BullMQ + Redis de filas | Opcional; persistência, noeviction e idempotência |
| Arquivos | Object storage compatível com S3 | Opcional; bucket privado e autorização |
| Testes | Jest, @nestjs/testing, Fastify inject, Testcontainers, k6 | Integração com banco/fila reais; carga representativa |
| Tooling | pnpm workspaces, ESLint, Prettier | Lockfile congelado no CI e ferramentas fixadas |
| Entrega | Docker OCI + CI/CD | Imagem imutável e processo worker separado quando necessário |

As composições são propostas a validar, não uma matriz já certificada. F01 deve registrar versões exatas, suporte, modo de módulos, driver e testes de compatibilidade. Não copiar middleware Express/Multer sem conferir suporte ao adapter; para upload avaliar @fastify/multipart. Benchmarks sintéticos não dimensionam o produto.

## 3. Pequeno, médio e grande

| Capacidade | Pequeno | Médio | Grande/crítico |
|---|---|---|---|
| API | Uma instância modular | Réplicas sem estado quando necessário | Réplicas em domínios de falha distintos |
| Banco | Instância durável + backup | HA conforme SLO; pool controlado | HA, PITR e failover ensaiado |
| Jobs | Desligados ou worker por necessidade | Workers separados por carga | Filas críticas isoladas e backpressure |
| Cache | Desligado por padrão | Ativar por gargalo medido | Escalar/particionar com evidência |
| Operação | Logs, métricas, probes, alertas e restore | Traces, rolling deploy e falha de réplica | SLO, incidentes, recuperação e custos controlados |
| Deploy | Compose/VPS ou serviço gerenciado | Containers gerenciados ou infraestrutura equivalente | Kubernetes somente com justificativa operacional |
| Arquitetura | Monólito modular | Monólito modular + workers | Monólito modular ou serviços extraídos seletivamente |

Duas réplicas na mesma VPS não resistem à perda da máquina. Replicação não substitui backup. Réplicas de leitura têm atraso; leitura após escrita que exija consistência deve ir ao primário.

Gatilhos: replicar API após medir saturação e confirmar orçamento de conexões; adicionar worker para tarefas fora do orçamento HTTP; cache para leituras repetidas com tolerância de stale definida; extrair serviço com domínio proprietário, dados e contratos estáveis e benefício de deploy independente. Registrar métrica antes/depois e ADR.

## 4. Arquitetura e fronteiras

Fluxo: controller → caso de uso execute() → domínio/porta → adapter Prisma → banco. Guards autenticam/autorizam; pipes validam; filters traduzem erros; interceptors instrumentam. Controllers não contêm negócio. Domínio não importa Nest, Fastify ou Prisma. Application conhece portas; infra implementa portas; composition root Nest injeta adapters.

Contextos não importam repositories concretos, controllers ou tipos Prisma de outros contextos. Exportar somente contratos públicos e portas; rejeitar ciclos. Não consultar diretamente tabelas de outro dono. Operação atômica entre módulos no mesmo processo exige orquestração e unidade de trabalho explícitas; extração de serviço exige redesenhar consistência.

| Caminho no novo projeto | Responsabilidade |
|---|---|
| apps/api/src/main.ts | Bootstrap Fastify, entrada e shutdown |
| apps/api/src/app.module.ts | Composition root Nest |
| apps/api/src/modules/<contexto>/domain/ | Entidades, value objects, invariantes e erros |
| apps/api/src/modules/<contexto>/application/ | Casos de uso, DTOs internos e portas I*Repository |
| apps/api/src/modules/<contexto>/infra/http/ | Controllers, DTOs públicos e mappers |
| apps/api/src/modules/<contexto>/infra/persistence/ | Repositories Prisma e mappers |
| apps/api/src/modules/<contexto>/<contexto>.module.ts | Imports, providers e exports do contexto |
| apps/api/src/platform/ | Config, identidade, acesso, erros, saúde e telemetria |
| apps/worker/src/ | Bootstrap separado e consumidores opcionais |
| packages/contracts/ | Contratos serializáveis sem ORM |
| packages/config/ e packages/observability/ | Infra reutilizável sem domínio de produto |
| prisma/schema.prisma e prisma/migrations/ | Modelo e histórico com propriedade por contexto |
| tests/integration/, tests/e2e/, tests/load/ | Integração, jornadas e carga |
| docs/adr/, docs/runbooks/, deploy/ | Decisões, operação e infraestrutura sem segredos |

Pode-se iniciar somente com apps/api. Pacotes surgem com consumidor/limite real; não transformar shared em biblioteca universal. Na base atual continuam valendo module.ts/defineModule, context, dependsOn e boundaries.config.json. A estrutura Nest é proposta para um novo projeto e não substitui o loader existente.

## 5. Módulos da fundação

| Módulo | Ativação | Responsabilidade |
|---|---|---|
| Config | Obrigatória | Ambiente tipado e validado, sem process.env espalhado |
| HTTP/Core | Obrigatória | Bootstrap, limites, validação, erros e requestId |
| Health/Observability | Obrigatória | Probes, logs, métricas e traces configuráveis |
| Identity | API privada | OIDC e vínculo interno por issuer+subject |
| Access | API privada | Permissões, recurso, vínculo tenant e negação por padrão |
| Audit | Ações sensíveis | Ator, ação, recurso, resultado e correlação |
| Tenancy | Produto multi-tenant | Contexto confiável em request, job e dados |
| Cache | Opcional | Cache-aside e invalidação pós-commit |
| Jobs/Outbox | Jornada assíncrona | Entrega durável, recuperação e idempotência |
| Storage/Notification/Realtime | Opcionais | Objetos, mensagens e canais autorizados |
| Domínio do produto | Por projeto | Regras próprias isoladas da plataforma |

## 6. Requisitos e aceitação

| ID | Requisito | Evidência obrigatória |
|---|---|---|
| CFG-01 | Validar ambiente | Config inválida impede startup; erro não expõe segredo |
| MOD-01 | Isolar módulos/DI | Check rejeita ciclo e import concreto; caso de uso funciona com fake |
| API-01 | Validar e serializar DTO | Entrada extra inválida rejeitada; campos internos ausentes na saída |
| API-02 | Gerar OpenAPI | CI valida documento e detecta mudança incompatível |
| AUTH-01 | Validar identidade | Token expirado, issuer/audience/algoritmo inválidos dão 401 |
| AUTH-02 | Autorizar recurso/tenant | Sem permissão negado; acesso cruzado não revela existência |
| DATA-01 | Constraints/transações | Corrida não duplica chave; falha intermediária desfaz escrita atômica |
| DATA-02 | Paginação estável | Cursor inválido rejeitado; ordem com desempate e limite máximo |
| JOB-01 | Recuperar processamento | Reentrega não duplica efeito; retries esgotados são operáveis |
| OBS-01 | Correlacionar sem vazar dados | requestId liga logs; segredos ausentes; labels com cardinalidade controlada |
| OPS-01 | Startup/shutdown seguro | Readiness antes de receber tráfego e drenagem dentro do grace period |
| OPS-02 | Recuperar dados | Restore ensaiado e comparado ao RTO/RPO aprovado |
| SEC-01 | Limitar abuso | Payload excessivo dá 413; autenticação abusiva limitada sem revelar contas |
| REL-01 | Evoluir com compatibilidade | Versões antiga/nova convivem durante expand/contract |

## 7. API REST e erros

Prefixo /api/v1. Cada rota declara DTOs, permissão e respostas. /health/live, /health/ready e /metrics são operacionais e ficam fora do prefixo, com exposição controlada. Swagger UI protegida ou desativada em produção; OpenAPI exportada no build.

| Contrato ilustrativo | Sucesso | Falhas |
|---|---|---|
| POST /api/v1/resources | 201 + Location | 400, 401, 403, 409 |
| GET /api/v1/resources?limit=20&cursor=... | 200 + items/pageInfo | 400, 401, 403 |
| GET /api/v1/resources/{id} | 200 | 401, 404 ausente/inacessível conforme política |
| PATCH /api/v1/resources/{id} | 200 | 400, 401, 404, 409 versão/estado |
| DELETE /api/v1/resources/{id} | 204 sem body | 401, 404, 409 restrição |
| POST /api/v1/exports | 202 + jobId/status URL | 400, 401, 403, 429, 503 sem aceite durável |

resources é exemplo, não requisito de negócio aprovado. Consulta de job e resultado verificam dono/tenant. Erro usa Problem Details: type, title, status, detail, instance, code, requestId e errors opcional por campo; nunca stack, SQL ou segredo. 400 para DTO; 409 para estado/versão; 429 com Retry-After; 503 para dependência obrigatória indisponível.

Listas: {items, pageInfo:{nextCursor, hasNextPage}}; limit proposto 20, máximo 100; filtros/sort em allowlist; cursor opaco validado, ordem estável (createdAt,id), escopo protegido e comportamento concorrente documentado. Total opcional pelo custo. Datas ISO-8601 UTC; dinheiro decimal string + moeda; IDs opacos; null/ausência definidos. Nunca retornar entidade Prisma diretamente.

Idempotency-Key em mutações críticas: chave escopada por ator/tenant/operação e hash do payload, unicidade atômica e estado de processamento recuperável. Mesma chave/payload reproduz resultado; payload diferente dá 409. Retenção deve cobrir janela de repetição do negócio.

## 8. Identidade e segurança

Preferir OIDC mantido; frontend/mobile usa Authorization Code + PKCE conforme cliente. Backend valida assinatura, algoritmos permitidos, issuer, audience e expiração; JWKS com expiração/atualização controlada e teste de rotação. Refresh é do provedor quando ele controla o fluxo; não duplicar implementação.

Login local exige ADR própria: Argon2id calibrado, recuperação de uso único, MFA privilegiado, refresh rotativo armazenado como hash, revogação por sessão e detecção de reuse. JWT autônomo não permite revogação imediata por si só; definir prazo de revogação e usar introspecção/controle de sessão quando exigido.

Roles agrupam permissões; autorização também considera recurso/propriedade. API privada nega por padrão. Tenant recebido por header/path é apenas candidato e exige vínculo validado. Repositories e jobs recebem tenant confiável explicitamente. Uniques incluem tenant quando unicidade é local. Testar leitura, alteração, exclusão, export, cache e arquivo cruzados. RLS opcional exige contexto por transação compatível com pool, nunca SET global inseguro numa conexão reutilizada.

CORS allowlist; cookies Secure/HttpOnly/SameSite e proteção CSRF quando aplicável. TLS na borda e internamente conforme ameaça. trustProxy restrito aos proxies conhecidos. Limitar payload, upload e rate por rota/identidade/IP; em réplicas usar estado compartilhado quando necessário e política explícita de falha. Segredos em cofre/identidade da plataforma, .env só local; redaction em logs/traces.

## 9. Dados de referência

| Entidade conceitual | Campos principais | Restrição |
|---|---|---|
| Account | id, issuer, subject, status | UNIQUE(issuer,subject) |
| Tenant/Membership | tenantId, accountId, status | Condicional; UNIQUE(tenantId,accountId) |
| Role/Permission/Grant | code, scope, membershipId | Nenhuma elevação por payload |
| AuditEvent | actor, action, resource, outcome, requestId, createdAt | Apêndice controlado e retenção |
| IdempotencyRecord | scope, keyHash, requestHash, state, resultRef, expiresAt | UNIQUE(scope,keyHash), claim recuperável |
| OutboxEvent | id, type, schemaVersion, aggregateId, payload, tenantId?, publishedAt? | Inserção na transação de negócio |
| ConsumerReceipt | consumer, eventId, processedAt | UNIQUE(consumer,eventId) |

Schema do produto define status, PII, retenção e cascades. Usar FK, NOT NULL e constraints para invariantes; soft delete somente com necessidade e unicidade definida. Não usar cascade destrutivo sem decisão explícita.

Portas retornam tipos puros e métodos de negócio, sem PrismaClient/filtro SQL arbitrário. Um pool controlado por processo; nunca criar cliente por request. Unidade de trabalho propaga transação; não aguardar HTTP externo dentro de transação longa. Concorrência otimista por version; locks/serializable com necessidade demonstrada e retry limitado/idempotente.

## 10. Pool, consultas e migrations

Soma de réplicas API × pool API + workers × pool worker + migrator/admin/outros deve ficar abaixo do limite utilizável com reserva operacional. Configuração depende do driver/adapter Prisma escolhido. Não copiar parâmetros de outra major. PgBouncer exige ensaio de pooling mode, prepared statements e migrations.

Índices seguem tenant, seletividade e ordenação reais; verificar EXPLAIN ANALYZE com dados representativos, custo de escrita, N+1, selects e paginação. Impor timeout de query, espera de pool e transação. Operações em massa por lotes/checkpoint.

Release executa migrations uma vez com credencial específica; runtime sem DDL. Expand/contract: campo compatível → código transicional → backfill retomável → verificação → remoção em release posterior. Índices grandes/locks exigem procedimento próprio. Rollback de imagem depende de schema compatível; restore tem impacto em RPO e não é downgrade automático.

## 11. Cache, filas e eventos

Cache-aside: app:env:tenant:resource:version:id, TTL por uso+jitter, invalidação pós-commit, limites de stale/stampede e degradação conhecida. Cache não decide sozinho saldo/estoque/autorização sensível. Redis de cache e Redis de jobs têm políticas separadas; prefixo não separa eviction/memória da instância.

BullMQ: Redis de filas com persistência e noeviction, memória/conexões monitoradas; attempts, backoff+jitter, concorrência, timeout do handler, retenção e falhas operáveis. Produtor falha rápido se não pode aceitar duravelmente; worker tem reconexão adequada. Scheduling com identidade estável e handler idempotente, sem cron duplicado por réplica.

Alteração que exige evento grava outbox na mesma transação. Publicador faz claim/lease, envia e marca após confirmação; crash após envio pode duplicar. Consumidor deduplica por eventId: efeito local+receipt na mesma transação. Efeito externo exige chave idempotente do provedor e reconciliação; receipt local não elimina janela de crash após envio. Definir ordenação por agregado e não prometer exactly-once global.

Envelope: eventId, type, schemaVersion, occurredAt UTC, tenantId se aplicável, correlationId, aggregateId e payload validado. Evolução aditiva; versão incompatível gera falha visível. Webhook valida assinatura no raw body limitado, timestamp/replay quando disponível e persiste aceite antes do 2xx. Integrações têm timeout e retries somente transitórios/seguros; circuit breaker conforme uso.

## 12. Arquivos e realtime opcionais

Storage privado, autorização por recurso/tenant, tamanho/tipo real, nomes gerados, staging e quarentena quando conteúdo exigir. URLs assinadas curtas após autorização; verificar objeto antes de confirmar upload. Disco local não é storage definitivo para réplicas.

Realtime autentica handshake, autoriza canal/tenant, limita conexões/mensagens e define revalidação de sessão. Réplicas usam adapter e afinidade se transporte exigir. Reconexão não garante replay; eventos importantes têm recuperação por API/cursor/log durável.

## 13. Observabilidade e lifecycle

Logs JSON: timestamp, level, service, env, version, requestId, traceId, route template, status, duration. Validar requestId recebido. Nunca tokens, cookies, senhas ou corpos sensíveis. Auditoria separada de debug e com acesso/retenção próprios.

Métricas: tráfego, latência, erros, event loop lag, memória/CPU, query/pool, Redis, idade/falhas de fila e outbox. Labels por rota normalizada, sem IDs de usuário/tenant ou URL bruta. Traces propagam HTTP/jobs, com sampling e redaction; instrumentar antes da inicialização quando exigido.

Liveness verifica processo sem dependências externas. Readiness exige banco e dependências necessárias para receber tráfego; cache opcional só degrada. Jornada de fila pode responder 503 sem tornar toda API indisponível. Probes detalhadas e métricas internas.

SIGTERM: não pronto → parar admissão → drenar HTTP/jobs → fechar workers, telemetria e pools. Grace period da plataforma maior que prazo de drenagem. Jobs longos precisam checkpoint/cancelamento e repetição segura. Testar desligamento sob carga.

## 14. Metas propostas e capacidade

Valores iniciais para negociação, não resultados medidos ou compromissos aprovados. SLIs na borda, janela móvel de 30 dias; excluir probes e erros válidos de cliente do indicador de falha de servidor.

| Indicador | Pequeno | Médio | Grande/crítico |
|---|---|---|---|
| Disponibilidade da jornada principal | 99,5% | 99,9% | 99,95% |
| p95 CRUD interativo limitado | até 500 ms | até 300 ms | até 300 ms |
| RPO de dados críticos | até 24 h | até 1 h | até 5 min |
| RTO da jornada principal | até 8 h | até 2 h | até 30 min |

Produto/operação devem aprovar infraestrutura e custos coerentes com metas; PITR e restore ensaiado podem ser necessários. Relatórios longos têm SLO assíncrono próprio. Definir pico, mistura de operações, payload, volume do banco e margem; medir antes de anunciar RPS. Carga/soak/falha de réplica devem verificar banco, API e filas. Autoscaling tem teto por conexões/custo. Porte pequeno com dados críticos pode exigir continuidade de grande.

## 15. Privacidade, segurança operacional e continuidade

CI verifica dependências, segredos, imagem e configuração; falha crítica explorável bloqueia release salvo exceção formal com responsável/prazo. Container sem root e privilégios mínimos; banco em rede privada; roles separadas de runtime/migration/admin.

Produto define finalidade, minimização, retenção, exclusão e obrigações de dados pessoais, inclusive logs/backups. Restore considera reexecução de exclusões quando aplicável. Auditoria não guarda payload integral por padrão.

Backups criptografados em destino isolado, chaves recuperáveis com controle de acesso, alerta de falha e restore em ambiente isolado. Medir ponto restaurado, integridade e duração versus RPO/RTO. Runbooks para banco, Redis/fila, disco, OIDC e integrações. Perfil crítico tem responsável por incidente/escalonamento e ensaios de failover.

## 16. Testes e gates

| Camada | Mínimo exigido |
|---|---|
| Unitários | Invariantes, permissão e erros dos casos de uso sem framework/banco |
| Integração | Constraints, transações, tenant, migrations, repositories e outbox em PostgreSQL real; Redis quando usado |
| Contrato | DTO, erros, paginação, OpenAPI e versão de eventos |
| E2E | Identidade, CRUD privado, acesso cruzado, export e falha de dependência |
| Confiabilidade | SIGTERM, duplicação, crash pós-publish, restore e rollback |
| Carga | Jornada real, pico, soak e perda de réplica com recursos/pool dentro do orçamento |

Happy path e negações dos fluxos críticos são obrigatórios; cobertura percentual isolada não aprova produto. Mock não comprova transação/constraint. Sem credencial de produção nos testes.

Novo template oferece lint, typecheck, build, check:boundaries, test:unit, test:integration, test:e2e e contract:check; CI gera Prisma/OpenAPI e instala frozen-lockfile. Release adiciona smoke/migrations. Na base atual os gates de código seguem npm run lint, npm run build, npm run check:boundaries e npm run test.

## 17. CI/CD e configuração

Pipeline: validação/contratos → testes → imagem → scan/SBOM → staging → migration compatível única → smoke → promoção progressiva → verificação SLO → rollback compatível se necessário. Promover mesmo digest; configuração/segredos por ambiente. Política de branch/release define publicação.

| Configuração proposta | Regra |
|---|---|
| NODE_ENV, APP_NAME, PORT, LOG_LEVEL | Schema tipado e allowlist |
| DATABASE_URL | Secreta, role mínima, TLS conforme ambiente, nunca logar |
| DB_POOL_MAX, DB_POOL_TIMEOUT_MS | Mapear ao adapter escolhido e verificar por teste |
| OIDC_ISSUER, OIDC_AUDIENCE | URL/identificador válidos e confiança explícita |
| CACHE_ENABLED, CACHE_REDIS_URL | URL obrigatória só quando ligado; pode conter segredo |
| JOBS_ENABLED, QUEUE_REDIS_URL | Política Redis de jobs distinta; URL protegida |
| TENANCY_MODE | single/multi validado com testes |
| STORAGE_ENABLED, STORAGE_BUCKET, STORAGE_ENDPOINT | Endpoint permitido e credencial por cofre/identidade |
| OTEL_EXPORTER_OTLP_ENDPOINT | Destino permitido, sem PII |
| HTTP_BODY_LIMIT_BYTES, REQUEST_TIMEOUT_MS, SHUTDOWN_GRACE_MS | Coerentes com proxy e plataforma |
| CORS_ORIGINS, TRUSTED_PROXIES | Allowlist, sem confiança em qualquer origem/proxy |

Nomes acima são contrato de config proposto, não opções nativas Prisma/BullMQ. Valores exatos e comandos de scaffold serão fixados na implementação com a matriz validada.

## 18. ADRs propostas

| ADR | Decisão | Consequência |
|---|---|---|
| 001 | Monólito modular | Extração precisa fronteira/dados e ganho demonstrados |
| 002 | NestJS/Fastify | Plugins e upload compatíveis, sem pressupor Express |
| 003 | PostgreSQL/Prisma | Portas puras, pool e migrations controlados |
| 004 | REST/OpenAPI | DTOs e diff de contrato em CI |
| 005 | OIDC preferencial | Definir provedor, MFA e prazo de revogação |
| 006 | Cache/jobs opcionais | Ativação inclui recuperação e teste de falha |
| 007 | pnpm workspace | Compartilhar pacote apenas com necessidade real |
| 008 | Versões e ESM/driver fixados em piloto | Compilar/testar conjunto antes de padronizar |

## 19. Backlog incremental

| Etapa | Tarefas | Depende de | Pronto quando |
|---|---|---|---|
| F01 Fundação | T001 versões/ADRs; T002 bootstrap; T003 config; T004 tooling/CI | Nenhuma | Build sobe e CFG-01 passa |
| F02 Limites | T005 contextos/portas; T006 check ciclos/imports; T007 caso de uso piloto | F01 | MOD-01 passa |
| F03 HTTP | T008 DTOs; T009 erros; T010 OpenAPI/diff; T011 paginação | F02 | API-01/02 e DATA-02 passam |
| F04 Dados | T012 Prisma/pool; T013 migration; T014 transações; T015 concorrência/idempotência | F02/F03 | DATA-01, corrida e rollback demonstrados |
| F05 Identidade | T016 OIDC; T017 policies; T018 tenancy se aplicável; T019 audit | F03/F04 | AUTH-01/02, SEC-01 e negações passam |
| F06 Produção pequena | T020 telemetria/probes; T021 Docker/staging; T022 shutdown; T023 restore | F04/F05 | OBS-01, OPS-01/02 e SLO aprovados |
| F07 Async opcional | T024 BullMQ/Redis; T025 outbox; T026 worker; T027 falhas/reconciliação | F04/F06 + jornada real | JOB-01 e crash/reentrega passam |
| F08 Escala média | T028 réplicas; T029 budget pool; T030 carga/falha; T031 cache se medido | F06/F07 quando usado | SLO no teste e limites documentados |
| F09 Crítico | T032 HA/PITR; T033 failover/restore; T034 incidentes; T035 avaliar extração/orquestração | F08 + criticidade | RTO/RPO/SLO exercitados |

Cada etapa entrega PR revisável, testes, docs, plano de deploy e reversão. Opções não exigidas não bloqueiam F06. Criticidade pode antecipar requisitos de continuidade. Não há prazo estimado sem equipe/escopo de negócio.

## 20. Decisões pendentes e riscos

| Decisão | Proposta provisória | Resolver até |
|---|---|---|
| Domínio e jornadas críticas | resources é somente exemplo | F03 |
| Single/multi-tenant | Single com contratos preparados; migração futura planejada | Antes do schema real |
| Provedor e revogação | OIDC sem provedor contratado | F05 |
| Região, plataforma e orçamento | VPS/serviço gerenciado a comparar | F06 |
| SLO/RPO/RTO e retenção | Metas propostas da seção 14 | Aceite de produção |
| Versões, ESM e driver/plugins | Matriz fixa e testada | F01/F04 |
| Jobs/cache/storage/realtime | Desligados até necessidade | Ativação via ADR |
| Migração Express/Mongo existente | Plano de dados/contratos próprio | Fora da fundação |

Riscos: reescrita sem benefício, acoplamento ao ORM, pool esgotado por réplicas, perda/duplicação de eventos, vazamento tenant, restore inviável, plugins incompatíveis e custos operacionais. Cada risco precisa de teste/runbook correspondente, não apenas declaração de arquitetura.

## 21. Fontes e limites

Fontes locais: [estudo da stack](../reports/backend-escalavel.md), [monorepo](../reports/backend-monorepo.md), [módulos atuais](../../docs/MODULES.md), [fronteiras atuais](../../docs/BOUNDARIES.md), [package.json atual](../../package.json). Especificação complementar; não altera contratos canônicos nem implementa Nest nesta base.

Referências oficiais consultadas em 08/12/2026:

- [NestJS/Fastify](https://docs.nestjs.com/techniques/performance): adapters e integração.
- [NestJS/OpenAPI](https://docs.nestjs.com/openapi/introduction): geração de descrição de API.
- [Prisma/pool](https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections/connection-pool): configuração dependente de versão/adapter.
- [BullMQ/produção](https://docs.bullmq.io/guide/going-to-production): persistência, memória e operação.

Módulos, metas, contratos ilustrativos e backlog são decisões propostas. Não constituem benchmark, certificação de segurança ou prova de compatibilidade do conjunto.
