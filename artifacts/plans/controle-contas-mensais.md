# Plano de produto — Controle de contas mensais

Status: proposta para revisão e desenvolvimento futuro. Nome provisório: **Saldo do Mês**. Valores das telas são fictícios. Este plano não implementa pagamentos bancários.

## 1. Objetivo e premissas

Permitir que uma pessoa ou família planeje um mês com um ou mais salários, acompanhe vencimentos, registre recebimentos e pagamentos e saiba quanto tem agora e quanto deverá sobrar. Base técnica: [Padrão 1 — NestJS/Fastify](../specifications/nestjs-fastify-backend-standard.md).

Premissas propostas: moeda BRL, mês civil, fuso America/Sao_Paulo, confirmação manual de movimentações e espaço financeiro isolado por família/pessoa. Um espaço pode ter vários membros, mas uma conta pertence sempre a um espaço. Nome de salário é livre: pessoa, empresa ou fonte. Múltiplos salários não exigem múltiplos usuários.

## 2. Escopo por versão

| Versão | Entregas |
|---|---|
| MVP | Acesso, espaço financeiro, saldo de abertura, fontes de receita, salários mensais, receitas extras, despesas recorrentes/avulsas, recebimento e pagamento parciais, estorno, mês, resumo, atrasos e fechamento |
| V1.1 | Convites familiares, alertas opt-in, exportação CSV, anexos, histórico comparativo e simulação de cenários |
| Futuro | Contas bancárias separadas, transferências, importação conciliada, cartões/parcelamentos completos e integração bancária mediante plano próprio |

Não há pagamento automático, recomendação de investimento, cálculo tributário ou juros presumidos. Juros/descontos exigem ajuste explícito. Uma fatura de cartão pode ser uma despesa agregada; lançar também suas compras como saídas no mesmo controle duplicaria a despesa. Controle detalhado de cartões fica fora do MVP.

## 3. Conceitos e regras de saldo

Competência (mês planejado), vencimento (data limite) e liquidação (data real da movimentação) são distintos. O painel apresenta duas perspectivas nomeadas: orçamento por competência e caixa por data de liquidação. Uma conta vencida em janeiro paga em fevereiro continua no orçamento de janeiro, mas sua saída de caixa ocorre em fevereiro. Valores são armazenados em centavos inteiros com limites seguros e serializados na API como decimal string; nenhum cálculo monetário usa ponto flutuante binário.

| Indicador | Regra |
|---|---|
| Saldo inicial de caixa | Saldo transportado do fechamento anterior, ou abertura inicial explícita uma única vez |
| Recebido no mês | Recebimentos efetivos cuja data real pertence ao mês, descontados estornos |
| Pago no mês | Pagamentos efetivos cuja data real pertence ao mês, descontados estornos |
| Saldo disponível agora | Saldo inicial + recebimentos efetivos até a data de consulta − pagamentos efetivos até essa data |
| Saldo realizado do mês | Saldo inicial + todos os recebimentos efetivos do mês − pagamentos efetivos do mês |
| A receber no horizonte | Residual de receitas abertas com recebimento esperado no mês; cada residual contado uma vez |
| A pagar no horizonte | Residual das contas abertas com pagamento esperado no mês; inclui atrasadas trazidas para o horizonte, sem duplicar |
| Saldo previsto ao fim do mês | Saldo realizado do mês + a receber no horizonte − a pagar no horizonte |
| Orçamento de competência | Receita planejada da competência − despesa planejada da competência, sem misturar saldo transportado |

Para o mês atual sem movimentos futuros confirmados, realizado e disponível coincidem. Movimentos reais com data futura são rejeitados; previsão futura é ocorrência planejada, não movimentação. No futuro, projeção usa saldo previsto anterior identificado como estimativa, nunca saldo realizado fictício. Em meses passados, disponível deve mostrar posição na data selecionada, não o saldo atual do espaço.

Residual = valor previsto/ajustado − liquidações válidas vinculadas. Não subtrair o total de contas de novo após já subtrair pagamentos. Receitas/contas canceladas saem da previsão; movimentações reais só desaparecem por estorno. Se não houver data esperada de liquidação, usar data prevista/vencimento como padrão e sinalizar a hipótese. Previsão pode ser negativa, com alerta sem bloquear registro.

Exemplo fictício: abertura R$ 500; salários de R$ 4.000 e R$ 2.000; contas R$ 2.300. Recebido o primeiro salário e pago aluguel de R$ 1.500: disponível R$ 3.000; a receber R$ 2.000; a pagar R$ 800; previsto R$ 4.200. Após receber o segundo salário, disponível R$ 5.000 e previsto continua R$ 4.200. Após todas as contas, ambos são R$ 4.200.

## 4. Fluxos principais

### F01 — Primeiro acesso

Entrar → criar espaço financeiro → definir moeda/fuso e mês inicial → informar saldo de abertura (pode ser zero/negativo) → cadastrar uma ou mais fontes salariais → cadastrar contas recorrentes → gerar ocorrências do mês → revisar resumo. Onboarding pode ser retomado e receitas/contas não são obrigatórias para abrir o painel.

### F02 — Abrir e planejar o mês

Selecionar competência → gerar ocorrências faltantes sem duplicar → revisar salários e vencimentos → ajustar valor variável somente nesta ocorrência ou desta competência em diante → acrescentar avulsos → verificar saldo previsto. Geração é transacional/idempotente, sem depender de cron para o usuário acessar o mês.

### F03 — Receber salário

Receitas → selecionar ocorrência → registrar valor, data real e observação → revisar → confirmar → atualizar residual, recebido e saldo em uma transação. Pode haver recebimento parcial, adiantamento ou diferença; ajuste do valor esperado é uma ação explícita, sem alterar silenciosamente recorrências.

### F04 — Pagar uma conta

Contas → filtrar pendentes/atrasadas → abrir detalhe → informar valor, data e meio de pagamento → revisar → confirmar pagamento manual → atualizar caixa, residual e histórico. Mensagem: “Registro de pagamento; nenhuma transferência será realizada”. Clique repetido não duplica o pagamento.

### F05 — Corrigir e estornar

Detalhe → escolher movimentação → solicitar estorno com motivo → revisar impacto → confirmar → criar lançamento inverso auditado e reabrir residual quando aplicável. Nunca apagar movimento efetivo ou editar seu valor em silêncio. Conta com liquidação não pode ser cancelada até resolver/estornar a liquidação.

### F06 — Encerrar e reabrir mês

Revisar recebimentos/pagamentos e saldo → alertar pendências → confirmar fechamento com saldo realizado → transportar esse saldo uma única vez para abertura seguinte. Pendência continua na competência original e recebe nova expectativa de liquidação quando necessário; não criar nova dívida. Fechar não marca todas as contas como pagas. Reabrir exige permissão/motivo; mudança retroativa recalcula aberturas posteriores e invalida/reconfirma fechamentos afetados, sem duplicar abertura.

## 5. Recorrência, estados e exceções

Fonte recorrente define nome, responsável opcional, valor esperado, dia, início/fim e ativa. Despesa recorrente define descrição, categoria, valor fixo/estimado, dia de vencimento e período. Dia 29/30/31 inexistente usa último dia do mês; não ajustar para dia útil sem configuração futura explícita.

Ocorrência é snapshot versionado da regra: alteração futura não muda passado. Escopos de edição: “somente este mês” e “deste mês em diante”; segundo cria nova versão da regra e atualiza apenas ocorrências futuras abertas/não liquidadas com revisão. Desativar regra impede próximas gerações, sem apagar histórico.

| Entidade | Estados e derivação |
|---|---|
| Receita | Prevista, parcial, recebida, cancelada; atraso calculado por data e residual |
| Despesa | Pendente, parcial, paga, cancelada; badge atrasada se vencimento anterior a hoje e residual > 0 |
| Movimentação | Efetiva ou estornada via inverso vinculado |
| Mês | Aberto, fechado; reabertura auditada |

Pagamento/recebimento tem valor > 0 e não pode exceder residual; diferença exige ajuste explícito. Cada pagamento pode ser parcial. Conta sem valor conhecido deve pedir estimativa ou ficar “valor a definir”, fora do total com aviso de projeção incompleta; nunca assumir zero silenciosamente. Saldo de abertura já inclui recursos existentes e não deve ser lançado novamente como receita. Atraso não presume pagamento nem juros.

## 6. Requisitos e critérios de aceitação

| ID | Requisito | Aceite |
|---|---|---|
| FIN-01 | Múltiplos salários/receitas | Dois salários no mesmo espaço somam corretamente, independentemente do usuário dono |
| FIN-02 | Ocorrências recorrentes | Reabrir/gerar mês 10 vezes mantém uma ocorrência por regra/competência |
| FIN-03 | Caixa e previsão distintos | Exemplo da seção 3 produz R$ 3.000 disponível e R$ 4.200 previsto |
| FIN-04 | Liquidação parcial | Conta de R$ 300 paga em R$ 100 fica parcial com residual R$ 200 |
| FIN-05 | Idempotência/concorrência | Mesma chave não duplica movimento; dois pagamentos concorrentes não excedem residual |
| FIN-06 | Estorno auditável | Estornar pagamento restaura caixa e residual, mantendo histórico |
| FIN-07 | Competência diferente de caixa | Janeiro pago em fevereiro afeta caixa de fevereiro e dívida original |
| FIN-08 | Recorrência versionada | Alterar regra futura não muda mês fechado/ocorrência já liquidada |
| FIN-09 | Fechamento/abertura | Pendência não vira pagamento; abertura seguinte corresponde ao realizado anterior uma vez |
| FIN-10 | Isolamento | Usuário de outro espaço não lê/edita/exporta recursos mesmo conhecendo UUID |
| UX-01 | Responsivo/acessível | Fluxo principal cabe em 390 px; teclado, labels, foco e estados sem depender só de cor |
| UX-02 | Estados de operação | Loading, vazio, erro com retry, confirmação e conflito sem perder formulário |

## 7. Telas e navegação frontend

Aplicação web responsiva com **Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui**, organizada por **features**, conforme escolha do usuário. TanStack Query para estado remoto interativo, React Hook Form e Zod para formulários. Versões compatíveis serão fixadas na implementação. API NestJS permanece fonte de verdade; não enviar valores monetários em float nem confiar no cálculo do browser para liquidar.

### Organização por features

| Caminho no frontend | Responsabilidade |
|---|---|
| src/app/(public)/login/page.tsx | Entrada pública |
| src/app/(protected)/layout.tsx | Shell e verificação server-side de acesso |
| src/app/(protected)/[workspaceId]/dashboard/page.tsx | Composição da visão do mês |
| src/app/(protected)/[workspaceId]/receitas/page.tsx | Composição de receitas |
| src/app/(protected)/[workspaceId]/contas/page.tsx | Composição de contas |
| src/app/(protected)/[workspaceId]/recorrencias/page.tsx | Composição de recorrências |
| src/app/(protected)/[workspaceId]/historico/page.tsx | Composição de histórico/fechamento |
| src/app/(protected)/[workspaceId]/configuracoes/page.tsx | Composição de configurações |
| src/features/auth/ e src/features/onboarding/ | Acesso e primeira configuração |
| src/features/dashboard/ | Cards e resumo da competência |
| src/features/incomes/ e src/features/bills/ | Receitas, contas e liquidações |
| src/features/recurrences/ e src/features/month-closing/ | Regras e fechamento |
| src/features/workspaces/ | Contexto financeiro, membros e configuração |
| src/components/ui/ | Componentes shadcn/ui compartilhados |
| src/components/layout/ | Sidebar, navegação mobile e cabeçalho |
| src/lib/api/ e src/lib/auth/ | Transporte HTTP server/client e sessão server-only |
| src/providers/ | QueryClient e providers da aplicação |

Cada feature contém components/, hooks/, api/, schemas/, types/, utils/ e tests/ somente quando necessários, com index.ts público. Páginas finas compõem features; não concentram regras financeiras. Uma feature não importa arquivo interno de outra; compartilhamento passa por contrato público ou primitiva transversal. Evitar shared genérico com regras de produto.

Server Components carregam shell, sessão e dados apropriados à renderização inicial; Client Components ficam nas tabelas interativas, filtros, formulários e dialogs. Definir uma única estratégia de revalidação por jornada: o resumo interativo usa QueryClient com chaves incluindo workspaceId e competência. Mutação confirmada invalida resumo, ocorrência e histórico relacionados. Limpar caches ao trocar usuário e nunca renderizar dados de um espaço após mudança de contexto. Dados financeiros personalizados não usam cache público/compartilhado; consultas server-side explicitam política privada sem cache compartilhado.

Sessão em cookie HttpOnly/Secure e controles CSRF/origem conforme fluxo escolhido; tokens sensíveis ficam no servidor. Route Handlers/Server Actions podem funcionar como BFF fino para o navegador: validam sessão/entrada e repassam à API NestJS, sem acesso Prisma ou duplicação de liquidação/cálculo. A API sempre autoriza identidade, espaço e objeto. Definir proteção de origem e vínculo entre sessão do BFF e credencial de API; não confiar em workspaceId enviado pelo cliente.

shadcn/ui: Button, Card, Table, Badge, Input, Select, Dialog/Sheet, AlertDialog, Tabs, DropdownMenu, Skeleton e componentes de formulário. Tailwind centraliza tokens de cor, spacing e estados; preferência visual por valores legíveis e distinção textual entre previsto/realizado. Dialogs de pagamento/estorno têm foco preso, retorno de foco, erros associados e confirmação explícita. O protótipo HTML acompanha essa direção visual; os componentes Next/shadcn reais serão construídos na implementação.

### Padrão de escalabilidade frontend adotado

**App Router + Server Components por padrão + arquitetura modular por features**, com composição por página e biblioteca visual central. Objetivo: escalar produto, equipe e tráfego sem criar uma SPA inteira no cliente. A organização por features é convenção deste projeto; não é um padrão obrigatório do Next.js nem um ranking comprovado de adoção.

| Aspecto | Convenção obrigatória | Como verificar |
|---|---|---|
| Direção de dependências | app compõe features; features dependem de componentes/lib e de contratos públicos; componentes genéricos não importam features | ESLint de imports e detector de ciclos em CI |
| Fronteira pública | Cada feature exporta somente interface pública em index.ts; sem imports profundos externos | Regras automatizadas, sem aumentar baseline de violações |
| UI e domínio | components/ui contém primitivas shadcn; componentes financeiros ficam na feature | Review e restrição de imports |
| Server/client | Server Components por padrão; use client no menor componente interativo necessário | Analisar bundle por rota e impedir imports server-only no cliente |
| Estado remoto | TanStack Query apenas em jornadas interativas; chave inclui identidade/espaço/mês/filtro | Testes de troca de sessão/espaço e invalidação após liquidação |
| Estado local | Formulário em React Hook Form; UI em estado local; filtros compartilháveis em URL | Navegação voltar/avançar e reabertura de link |
| Estado global | Somente preferências/contexto transversal realmente necessário; sem copiar saldo/contas para store global | Fonte única de verdade e testes sem divergência |
| Contratos | Cliente/types gerados de OpenAPI quando viável, DTO público e adapter por feature | Geração reproduzível e diff em CI |
| Renderização/caching | Rotas privadas dinâmicas, sem cache público financeiro; cache de assets estáticos independente | Testar dois usuários/espaços e inspecionar headers |
| Interação financeira | Estado de submissão, chave idempotente e reconciliação da resposta antes de atualizar saldo | Retry/conflito/duplo clique sem duplicar movimento |
| Performance | Paginação no servidor; busca com debounce; lazy load de gráficos pesados e export assíncrono | Medir bundle, requests e renderização com dados reais |
| Escala de equipe | Ownership por feature, decisões em ADR, testes colocalizados e PRs pequenos | CI e revisão por responsáveis |

Composição de dashboard específica fica em sua feature; se um bloco precisar ser reutilizado por várias páginas, extrair sua interface pública ou componente transversal explícito, sem criar ciclos dashboard↔bills. Não aplicar DDD/Clean Architecture de backend a cada Button. Feature usa api/ para acesso remoto, schemas/ para validação de formulário e hooks/ para interação; camada extra só quando reduzir acoplamento demonstrável.

App Router acrescenta loading.tsx, error.tsx e not-found.tsx conforme segmento, layouts por área autenticada, route groups sem alterar URLs e metadata pública sem dados financeiros. Auth não depende apenas do layout: cada Server Action/Route Handler e cada chamada de API valida sessão/permissão. Usar módulos server-only para credenciais e transporte autenticado; nunca NEXT_PUBLIC para segredo.

Deploy inicial Next e Nest como aplicações independentes; frontend pode escalar em réplicas com sessão/cofre compartilhados ou provedor adequado, sem dados persistentes no disco local. Se for usado cache de renderização/ISR, definir armazenamento e invalidação compartilhados conforme plataforma; não aplicar ISR ao saldo privado. CDN serve assets versionados; limites de conexões/timeouts e orçamento do BFF consideram a API. Multi-região só após definir localização dos dados e consistência de leitura/escrita.

Metas de qualidade propostas: fluxos essenciais utilizáveis em 390 px, teclado e leitor de tela; medir Core Web Vitals e estabelecer orçamento por rota no piloto; nenhuma promessa numérica sem teste. CI frontend: lint, typecheck, build, check de fronteiras, testes de componentes/formulários, contratos e Playwright para login/espaço/recebimento/pagamento/estorno, incluindo sessão cruzada. Budget de bundle/regressão definido com baseline real antes de release. Monorepo e packages opcionais somente com mais consumidores; microfrontends fora do escopo inicial.

| Tela | Conteúdo e hierarquia | Ações / estados |
|---|---|---|
| Acesso | Entrar, recuperação/provedor e criar espaço | Erro de acesso sem revelar conta, loading |
| Onboarding | Abertura → salários → recorrências → revisão | Salvar etapa, pular opcional, retomar |
| Visão do mês | Seletor do mês, disponível/previsto, recebido/pago, pendências e próximos vencimentos | Ir a receitas/contas; explicar fórmulas; alerta negativo/incompleto |
| Receitas | Fontes e ocorrências, esperado/recebido/residual, data | Nova fonte, avulsa, receber parcial/total, histórico |
| Contas | Vencimento, descrição, categoria, valor/residual e status | Buscar, filtrar, nova conta, pagar, detalhe |
| Detalhe/liquidação | Planejamento, histórico, valor/data/meio e revisão | Confirmar, cancelar sem perda, estornar com motivo |
| Recorrências | Regras ativas/inativas, frequência e versões | Criar/editar escopo, pausar futuras gerações |
| Histórico e fechamento | Competência vs caixa, resumo, fechamento e impacto de reabertura | Fechar, reabrir com permissão; CSV V1.1 |
| Configurações | Nome do espaço, fuso, categorias e membros conforme versão | Permissões e preferências; sem banco/senha nos logs |

Desktop: sidebar e conteúdo; mobile: navegação compacta, cartões empilhados e linhas legíveis, ações mínimas de 44 px. Valores têm rótulos claros; “previsto” nunca aparece como dinheiro confirmado. Formulário mantém inputs após falha. Confirmação de alteração recorrente mostra meses impactados.

## 8. Arquitetura backend e limites

Monólito modular NestJS/Fastify, PostgreSQL/Prisma, DTOs validados, OpenAPI, domínio puro e casos de uso execute(). Mesmos princípios do Padrão 1. MVP sem Redis, cache, broker, cron financeiro ou microsserviços. Dashboard consulta dados reais com índices; não materializar saldo mutável independente dos movimentos.

| Contexto | Módulos propostos | Portas/casos de uso |
|---|---|---|
| platform | Identity, Access, Config, Audit, Health, Observability | Identidade e autorização por espaço |
| household | FinancialWorkspace, Membership, Category | Criar espaço, validar vínculo, gerir categorias |
| planning | IncomeSource, ExpenseRule, MonthlyOccurrence | Gerar mês, criar avulso, versionar recorrência |
| treasury | CashMovement, Settlement, MonthClose | Receber, pagar, estornar, fechar/reabrir |
| reporting | MonthlySummary, History | Projeções de leitura via contratos públicos |

Não importar Prisma model/repository concreto de outro contexto. Orquestração de liquidação coordena ocorrência, movimento e auditoria numa unidade de trabalho explícita; interfaces de contexto definem a transação. Banco e contratos possuem workspaceId obrigatório. Relatórios usam portas de leitura públicas ou read model próprio; não fazem SQL ad hoc em tabelas de outro dono sem contrato.

Se houver implementação nesta base atual, módulos devem respeitar defineModule/context/dependsOn e boundaries.config.json. O plano é para um novo sistema Nest; não transforma a aplicação Express/Mongo atual.

## 9. Modelo de dados conceitual

| Entidade | Campos relevantes / restrições |
|---|---|
| FinancialWorkspace | id, nome, currency=BRL, timezone, ownerId |
| Membership | workspaceId, accountId, role=owner/editor/viewer; UNIQUE vínculo |
| OpeningBalance | workspaceId, startDate, amountCents; abertura inicial única e auditada |
| IncomeSource / ExpenseRule | workspaceId, nome, categoria?, versões de valor/dia/início/fim |
| MonthlyOccurrence | workspaceId, kind, competence, ruleVersionId?, ruleIdentityId?, expectedDate, dueDate?, expectedCents?, cancelledAt, version |
| CashMovement | workspaceId, occurrenceId?, signedAmountCents, settledOn, method?, reversalOf?, createdBy, createdAt |
| MonthClose | workspaceId, month, realizedClosingCents, revision, closedAt/by, reopenedAt/by/reason; UNIQUE espaço+mês |
| IdempotencyRecord | workspaceId, actorId, operation, keyHash, requestHash, state, resultRef; UNIQUE escopo+chave |
| AuditEvent | workspaceId, actor, action, resource, result, requestId, createdAt; sem payload financeiro integral |

UNIQUE(workspaceId, ruleIdentityId, competence, kind) nas ocorrências recorrentes, inclusive sob versões diferentes; avulsas não usam essa chave. Movimento e ocorrência devem pertencer ao mesmo espaço via constraint/validação transacional. Reversão vincula original e impede estornar duas vezes. Datas de calendário no banco como date; timestamps UTC para auditoria. Limites/overflow validados em entradas e somas. Exclusão lógica de regra não elimina evidência financeira.

## 10. API proposta

Prefixo /api/v1; todas as rotas financeiras autenticadas e autorizadas por workspace. Montantes como "1500.00", moeda BRL, datas YYYY-MM-DD, competência YYYY-MM. Backend converte rigorosamente para centavos. Problem Details e códigos estáveis; nunca confiar só em workspaceId do body.

| Método / rota relativa | Responsabilidade |
|---|---|
| POST /workspaces | Criar espaço e abertura inicial em operação consistente |
| GET /workspaces/{id}/months/{month}/summary | Disponível, realizado, previsto, residual, avisos e fórmulas/escopo |
| POST /workspaces/{id}/months/{month}/generate | Gerar ocorrências faltantes de forma idempotente |
| GET/POST /workspaces/{id}/income-sources | Consultar/criar fontes salariais |
| GET/POST /workspaces/{id}/expense-rules | Consultar/criar contas recorrentes |
| POST /workspaces/{id}/rules/{ruleId}/revisions | Alterar com effectiveFrom e revisão de impacto |
| GET/POST /workspaces/{id}/occurrences | Listar/criar receita ou despesa avulsa; filtros/paginação |
| PATCH /workspaces/{id}/occurrences/{occurrenceId} | Ajustar somente ocorrência, com version/controle de concorrência |
| POST /workspaces/{id}/occurrences/{occurrenceId}/settlements | Registrar recebimento/pagamento manual; Idempotency-Key |
| GET /workspaces/{id}/occurrences/{occurrenceId}/movements | Histórico autorizado, paginado |
| POST /workspaces/{id}/movements/{movementId}/reversals | Estorno com motivo, chave idempotente e transação |
| POST /workspaces/{id}/months/{month}/close | Fechar com confirmação de pendências |
| POST /workspaces/{id}/months/{month}/reopen | Reabrir e devolver meses afetados para reconfirmação |

Status: 201 criação/movimento; 200 consulta/geração idempotente; 400 entrada; 401 identidade; 403 permissão; 404 ausente/inacessível; 409 versão, fechamento ou pagamento acima do residual. Datas futuras reais rejeitadas. Retry com mesma chave preserva resultado, e payload diferente na mesma chave gera 409. Pagamentos concorrentes usam lock ou update condicional + constraints/transação, não leitura seguida de escrita desprotegida.

## 11. Segurança e operação

API de finanças privada: owner gerencia espaço e fechamento; editor planeja e registra movimentos; viewer apenas consulta. Permissões explícitas e verificação de objeto em todas as rotas. OIDC conforme Padrão 1; convites familiares completos podem entrar em V1.1, mantendo isolamento no MVP. Sem credenciais bancárias, telemetria com redaction e mínima retenção de PII.

Começar com uma API + PostgreSQL durável, TLS, backup, restore ensaiado, logs correlacionados e health/readiness. Notificações V1.1 podem adicionar BullMQ/outbox com consumidores idempotentes; nenhuma notificação marca conta como paga. Escala média: réplicas sem sessão em memória, pool global dimensionado. Grande: HA/PITR, domínios de falha e runbooks conforme SLO. Nunca fragmentar liquidação/ledger cedo por tamanho do produto.

## 12. Backlog de desenvolvimento

| Etapa | Entregas / tarefas | Dependência | Aceite |
|---|---|---|---|
| P01 Fundação | T001 scaffold Nest/Fastify/Prisma; T002 config/CI; T003 login/espaço; T004 schema/migrations | Decisões básicas | Build, acesso e isolamento testados |
| P02 Planejamento | T005 abertura; T006 fontes; T007 regras; T008 geração idempotente/versionamento | P01 | FIN-01/02/08 |
| P03 Caixa | T009 liquidação parcial; T010 idempotência/concorrência; T011 estorno | P02 | FIN-04/05/06 |
| P04 Resumo | T012 projeções de saldo; T013 competência/caixa; T014 fechamento/reabertura | P03 | FIN-03/07/09 |
| P05 Frontend | T015 Next App Router, Tailwind, shadcn, features e shell/onboarding; T016 dashboard/queries; T017 receitas/contas; T018 forms/detalhe; T019 histórico/config e BFF/sessão | P02–P04 em paralelo ao contrato pronto | UX-01/02, fronteiras entre features e jornadas completas |
| P06 Produção MVP | T020 integração/E2E; T021 carga; T022 audit/segurança; T023 backup/restore/deploy | P04/P05 | FIN-10 e gates do Padrão 1 |
| P07 Evolução | T024 convites; T025 alertas; T026 CSV/anexos; T027 comparativos | MVP aceito | Critérios próprios e compatibilidade |

Primeira entrega testável: P02 com login, espaço, fontes e contas do mês. Primeira entrega que resolve o objetivo completo: P04+P05 com recebimento, pagamento e saldos corretos. Cronograma em dias depende da equipe e escopo; não estimado sem esses dados.

## 13. Estratégia de testes

Unitários para centavos, fórmulas, datas curtas/ano bissexto, status e recorrência. Integração PostgreSQL real para unicidade, concorrência, lock, ledger e estorno. E2E para onboarding, dois salários, pagamento parcial/total, reentrega, atraso, conta cancelada, mês diferente, fechamento/reabertura e acesso cruzado.

Caso de referência usa os números da seção 3 e verifica todos os cards em cada ação. Testar mês sem receitas, saldo negativo, despesa sem estimativa e exclusão de regra sem apagar passado. Exemplo intermensal: janeiro saldo final 100, dívida 50 ainda aberta; fevereiro começa 100 e pagar 50 reduz a 50, sem baixar janeiro novamente. Correção retroativa recalcula carryover uma vez.

Frontend: navegação/teclado, celular 390 px, validação monetária pt-BR, loading/vazio/erro/retry e proteção contra dupla submissão. Gates futuros: lint, typecheck, build, boundaries, unit, integração, contrato e E2E conforme Padrão 1; nesta entrega há somente documentos/protótipo, não aplicação.

## 14. Proposta de protótipo e limites

[Abrir telas e fluxos interativos](../prototypes/controle-contas-mensais.html). Navegação entre dashboard, receitas, contas, recorrências, histórico, configurações e fluxos; recebimento e pagamento parciais/totais, estorno direto demonstrativo no histórico e mudança de mês. Dados fictícios, mantidos apenas em memória e perdidos ao recarregar. Janeiro é cenário independente vazio, sem carryover implementado. Formulários novos simulam ocorrências avulsas do mês; recorrência, autenticação, confirmação/motivo de estorno, fechamento e permissões completos pertencem à implementação futura.

O protótipo permite avaliar hierarquia e fluxo principal; não é integração bancária, persistência real ou implementação das garantias transacionais. Seu saldo usa mês demonstrativo corrente com abertura e datas dentro do mês. O plano especifica os casos completos, inclusive meses cruzados.

## 15. Decisões antes de implementar

Confirmar nome, primeiro uso individual ou familiar, provedor de acesso, hospedagem/orçamento, necessidade de alertas e política de retenção/exportação. Valores históricos de salários/contas não foram presumidos como atuais. Contas bancárias múltiplas, cartão detalhado e pagamentos automáticos exigem expansão explícita do domínio.

Fontes locais: [padrão de API](../specifications/nestjs-fastify-backend-standard.md), [módulos existentes](../../docs/MODULES.md) e [fronteiras existentes](../../docs/BOUNDARIES.md). Plano complementar, sem modificação do código-fonte nem promoção a specs canônicas.

Referências oficiais de frontend consultadas: [organização App Router](https://nextjs.org/docs/app/getting-started/project-structure), [segurança de dados Next.js](https://nextjs.org/docs/app/guides/data-security) e [shadcn/ui com Next.js](https://ui.shadcn.com/docs/installation/next). A estrutura por features e os critérios de manutenção são decisões deste plano, sem alegação estatística de ser a organização mais usada.
