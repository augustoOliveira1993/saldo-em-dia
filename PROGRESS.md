# Progresso do MVP

## Estado atual

Implementação do MVP concluída e validada localmente em 2026-12-08 e 2026-12-09. O monorepo integra Next.js, NestJS/Fastify e PostgreSQL, com as jornadas principais do protótipo e persistência real. Os commits locais por etapa foram registrados.

As três referências fornecidas foram preservadas em `artifacts/`: plano do produto, padrão backend e protótipo HTML.

## Funcionalidades entregues

- Monorepo pnpm/Turborepo com contratos, cliente HTTP e configurações compartilhados.
- API NestJS/Fastify com validação, Problem Details, OpenAPI, logs estruturados e health checks.
- Autenticação OIDC com Keycloak local, sessão BFF e autorização/isolamento por workspace; modo demo mantido para demonstrações locais.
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

## Ajuste de inicialização da API — 2026-12-09

O comando `dev` da API agora gera o Prisma Client antes de iniciar o Nest em modo watch, evitando falhas de compilação quando `apps/api/src/generated/prisma` ainda não existe.

| Comando/verificação                        | Resultado                                                              |
| ------------------------------------------ | ---------------------------------------------------------------------- |
| `pnpm --filter @saldo/api prisma:generate` | Passou; Prisma Client 7.10.1 gerado em `apps/api/src/generated/prisma` |
| `pnpm --filter @saldo/api typecheck`       | Passou                                                                 |

## Alternância e visão consolidada de espaços — 2026-12-09

- O cabeçalho agora permite trocar de espaço mantendo a área atual; a opção também fica acessível em telas pequenas.
- A nova visão consolidada consulta a API e soma, por competência, o saldo disponível de todos os espaços vinculados à conta, exibindo também o detalhamento e a data de referência de cada espaço.
- O consolidado é somente leitura e avisa que não transfere dinheiro e que saldos repetidos em espaços diferentes serão contados novamente.
- Configurações orienta usar um único espaço da casa com uma receita para cada salário e associar despesas à renda correspondente ou ao saldo compartilhado.
- Validações: `pnpm --filter @saldo/contracts build`, `pnpm --filter @saldo/api contract:check` (compila a API e confere OpenAPI) e `pnpm --filter @saldo/web typecheck` passaram. E2E não executado.
- A primeira tentativa foi bloqueada por credenciais inválidas (P1000). Depois de corrigir a conexão, a migration seguinte falhou por nomes de coluna incompatíveis; a recuperação está registrada ao final deste arquivo.

## Carga histórica da planilha doméstica — 2026-12-09

- Histórico > Importar planilha agora lê no navegador as abas de julho a novembro de 2026, mostra 45 linhas (6 receitas e 39 contas) e não envia o arquivo original à API.
- A prévia preserva `CHECK = OK` como pago e itens sem marca como pendentes. Salários ficam previstos por padrão; há uma opção explícita para marcá-los recebidos. Sem datas na origem, o último dia de cada mês fica visível como data de referência.
- Totais da prévia conferidos contra os valores e fórmulas salvos na planilha. Totais de resumo não são importados; receitas consolidadas de setembro a novembro são preservadas como uma só entrada por mês.
- A API grava o lote de forma transacional, exige saldo de abertura iniciado até 01/07/2026, evita reimportar a mesma origem e audita lançamentos e liquidações. A tela de criação de espaço permite informar a data do saldo.
- Validações: `pnpm --filter @saldo/contracts build`, `pnpm --filter @saldo/api contract:generate`, `pnpm --filter @saldo/api contract:check`, `pnpm --filter @saldo/web typecheck` e leitura/reconciliação focada da planilha passaram. E2E e carga real não executados.
- A carga real ainda depende do saldo de abertura real, anterior a julho, informado ao criar o espaço Casa. As migrations foram aplicadas localmente na recuperação registrada ao final deste arquivo.

Os testes não foram executados para este ajuste.

## Origem das despesas por salário — 2026-12-09

Despesas recorrentes e avulsas agora podem sair de uma fonte de renda nomeada ou do saldo compartilhado. O pagamento parcial já existente continua registrando o valor pago e o saldo em aberto; contas antigas ficam sem classificação até serem cadastradas com uma origem.

| Comando/verificação                                 | Resultado                                                          |
| --------------------------------------------------- | ------------------------------------------------------------------ |
| `pnpm --filter @saldo/api prisma:generate`          | Passou; schema válido e cliente gerado                             |
| `pnpm --filter @saldo/contracts build`              | Passou                                                             |
| `pnpm --filter @saldo/api typecheck`                | Passou                                                             |
| `pnpm --filter @saldo/web typecheck`                | Passou                                                             |
| `pnpm --filter @saldo/api contract:generate`        | Passou; OpenAPI atualizado                                         |
| `pnpm --filter @saldo/api contract:check`           | Passou                                                             |
| `pnpm exec prettier --check` nos arquivos alterados | Passou                                                             |
| Prisma `db execute` com `SELECT 1` na URL local     | P1000 na tentativa inicial; credenciais corrigidas depois          |

Testes unitários e funcionais não foram executados neste ajuste.

Os testes funcionais cobrem o cálculo financeiro de aceite (disponível R$ 3.000,00, a receber R$ 2.000,00, a pagar R$ 800,00 e projeção R$ 4.200,00), pagamento parcial/idempotente, estorno, excesso concorrente, isolamento entre workspaces, data efetiva em outra competência e fechamento/reabertura auditáveis. O E2E também confirma o dashboard e o registro de pagamento parcial na interface.

O PostgreSQL instalado localmente foi usado com bancos temporários exclusivos para as validações; os bancos temporários foram removidos ao final dos testes. Nenhum dado do banco persistente do usuário foi usado nos testes funcionais ou no E2E.

## Recuperação da migration local — 2026-12-09

- A migration `20261209010000_historical_import_idempotency` usava nomes snake_case, mas o schema Prisma dessa tabela usa colunas camelCase (`workspaceId`, `importSourceKey`, `importHash`). O primeiro comando já tinha criado as colunas snake_case antes de falhar ao criar o índice.
- A migration foi corrigida. No banco local, renomeei as duas colunas existentes e criei o índice único dentro de uma transação, preservando as linhas. Não havia chaves de importação preenchidas.
- `prisma migrate resolve --applied 20261209010000_historical_import_idempotency` e `pnpm db:deploy` passaram; não há migrations pendentes.
- `pnpm dev` iniciou Web e API; `/health/ready` e `/api/v1/session` responderam 200. Prisma Client foi regenerado no início da API.
- `DATABASE_URL` e `DIRECT_URL` apontam para o mesmo banco e as colunas esperadas estão presentes. Após a recuperação, `pnpm db:seed` passou e persistiu o cenário demonstrativo de dezembro no workspace `demo`.
- Uma segunda inicialização encontrou a porta 3000 ocupada pela instância anterior. Encerrei a instância antiga e iniciei apenas um `pnpm dev`; a página do histórico, `/health/ready` e a sessão BFF responderam 200 em `localhost:3000/4000`.
- Testes automatizados e importação da planilha não foram executados. A importação ainda depende do saldo de abertura real.

## Limites conhecidos

- A configuração local confirmou descoberta OIDC, cadastro habilitado e redirecionamento com PKCE. Ainda falta percorrer o cadastro e o primeiro login com uma pessoa real no navegador.
- O Keycloak local usa modo de desenvolvimento, HTTP e sem SMTP. Antes de produção, configure HTTPS, domínio estável, modo de produção, SMTP e segredos gerenciados.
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

Criar a primeira conta pela tela de login e concluir o onboarding; antes de produção, ensaiar deploy/rollback e restauração de backup e revisar a operação no ambiente de hospedagem escolhido.

## Persistência da competência selecionada — 2026-12-09

- A seleção já era armazenada na query `month`, mas links internos descartavam a query e retornavam à competência atual.
- Adicionei `workspaceHref` e passei o mês atual da tela nos links do shell, dashboard, consolidado, histórico, importação e configurações, inclusive ao trocar de espaço.
- `git diff --check` passou. Testes automatizados e typecheck não foram executados.

## SQLite local com PostgreSQL preservado — 2026-12-09

- Adicionei seleção de provedor em `DATABASE_PROVIDER`, usando `PrismaBetterSqlite3` para SQLite e mantendo `PrismaPg` para PostgreSQL. Cada provedor tem schema e migrations próprios.
- Configurei o `.env` local para `sqlite`, em `prisma/sqlite/saldo.db`. A migration inicial foi criada e aplicada. O seed também aceita os dois provedores, mas não foi executado para não inserir valores demonstrativos.
- O PostgreSQL persistente foi mantido e `prisma migrate status` confirmou o schema atualizado. As tabelas de domínio estavam vazias na inspeção, então não havia registros para copiar; o histórico da planilha ainda precisa ser importado pela interface.
- Verificações: `pnpm --filter @saldo/api prisma:migrate:dev` informou schema em sincronia; `pnpm --filter @saldo/api prisma:generate` gerou o cliente SQLite; consulta focada via Prisma conectou ao arquivo SQLite (`accounts=0`); `prisma migrate status` com a configuração PostgreSQL confirmou as 3 migrations aplicadas.
- Build, lint e testes não foram executados.
- No primeiro start da API, o cliente SQLite revelou que `createMany.skipDuplicates` não é suportado. A geração mensal agora consulta as chaves únicas já existentes antes de inserir, mantendo a operação idempotente sem essa opção; typecheck não foi executado nesta correção.

## SSO local com Keycloak — 2026-12-09

- Adicionei Keycloak e PostgreSQL de identidade isolado ao Compose, scripts `infra:auth:*`, realm com autorregistro, client confidencial, PKCE S256, claims `profile`/`email` e audience `saldo-api`. O `.env` local recebeu segredos aleatórios e não é versionado.
- Liguei o link de cadastro ao fluxo hospedado do Keycloak, removi `prompt=select_account` para reutilizar a sessão SSO e implementei logout OIDC com retorno à tela de login.
- A descoberta OIDC permite HTTP somente para issuer loopback em desenvolvimento; produção mantém HTTPS obrigatório.
- Verificações focadas: `docker compose config --quiet`, JSON do realm, discovery/JWKS/end-session, cadastro e client settings via Admin API, correspondência do segredo/callback e rota `/api/auth/login` chegando ao formulário Keycloak com link de cadastro e PKCE S256. A API exige bearer token (401 sem autenticação). `pnpm dev` reiniciado com `AUTH_MODE=oidc`; compilação watch do cliente e da API sem erros.
- Não foi criada nenhuma conta e não foi executado o fluxo completo de cadastro com credenciais de uma pessoa. Testes, build, lint e typecheck globais não foram executados.

## Correção de host no callback OIDC — 2026-12-09

- Corrigi o realm para disponibilizar os escopos `profile` e `email` solicitados pelo login, evitando a resposta `invalid_scope` do Keycloak.
- O dev server web agora escuta em `localhost`. O callback usa a origem registrada em `OIDC_REDIRECT_URI` para trocar o código e `WEB_ORIGIN` para redirecionar, mantendo a sessão consistente mesmo quando chega um host interno.
- O Next ignora logs de requisição em `/api/auth/callback` durante o desenvolvimento para não registrar os parâmetros transitórios `code` e `state`.
- Verificações focadas: login redireciona para o realm com PKCE, formulário Keycloak retorna 200 com cadastro visível, callback sem sessão retorna para `localhost`, tela de erro retorna 200 e as portas web/API estão ativas. Compilação watch da API e do cliente sem erros; testes globais não executados.

## Aplicação central de autenticação — 2026-12-09

- Extraí login, cadastro, callback e logout para a aplicação independente `apps/auth` na porta local 3003. `apps/web` redireciona para ela e lê a mesma sessão cifrada por meio do pacote `@saldo/auth`; as rotas OIDC foram removidas de `apps/web`.
- O Keycloak usa o client central `saldo-auth`, com PKCE, escopos de perfil/e-mail e audience da API. O client anterior `saldo-web` foi mantido para rollback; não criei usuários.
- Configurei allowlist de retorno e CORS de logout por origem. O cookie é compartilhado entre portas no host `localhost`; em produção com subdomínios, `SESSION_COOKIE_DOMAIN` e `SESSION_PASSWORD` precisam ser configurados apenas para aplicações confiáveis.
- A porta 3002 já estava ocupada por outro projeto; `apps/auth` usa 3003.
- Verificações focadas: `pnpm install` passou; build do pacote `@saldo/auth` ocorreu via Turbo; web redireciona para auth (307), portal retorna 200 com cadastro e login redireciona ao Keycloak com PKCE/client/callback corretos. A rota de cadastro usa `prompt=create` e abre diretamente o formulário de registro; o login comum mantém o formulário de entrada. Logout CORS retorna 200/preflight 204 e API retorna 401 sem bearer. A compilação watch da API e cliente passou.
- Não foi criado usuário nem percorrido o callback com credenciais reais. Testes, build e lint globais não foram executados.

## Diagnóstico do acesso central — 2026-12-09

- A conta informada existe no realm, está habilitada e não está bloqueada; a verificação de e-mail não é exigida pela configuração local.
- Corrigi a leitura da transação OIDC no callback e reconstruí a URL de retorno a partir da origem configurada. Os dados PKCE agora usam o cookie temporário `saldo.oidc`, isolado da sessão compartilhada entre aplicações.
- Verificações focadas: build de `@saldo/auth`, typecheck de `@saldo/auth-app` e rodada HTTP iniciando login, retornando o cookie transacional e chegando ao code exchange com código deliberadamente inválido (o callback não reportou mais sessão ausente). `git diff --check` passou.
- O login completo foi confirmado no navegador e chegou ao painel do espaço financeiro.
- Causa do 401: o realm importado no Keycloak 26.8.2 não tinha o escopo padrão `basic`, então o access token saía sem `sub`. Adicionei o escopo com o mapper `oidc-sub-mapper` ao cliente `saldo-auth`, tanto no realm versionado quanto na instância local.
- O cookie compartilhado permaneceu host-only em `localhost`, sem atributo `Domain` ou porta; o navegador o enviou entre as portas 3000 e 3003.
- Verificações finais: typecheck de `@saldo/auth-app`, `@saldo/api` e `@saldo/web`; JSON do realm válido; `git diff --check`; login real e acesso ao painel confirmados. Testes globais não executados.

## Recuperação do issuer OIDC local — 2026-12-10

- O `.env` local já definia `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `OIDC_REDIRECT_URI` e `SESSION_PASSWORD`, sem placeholders; os segredos não foram alterados nem exibidos.
- A causa observada foi o Docker Desktop desligado, deixando `127.0.0.1:8080` indisponível. Iniciei o Docker Desktop e executei `docker compose up -d keycloak`; o banco de identidade ficou saudável.
- A rota de início agora registra etapa e classe/código de causa com campos filtrados, sem registrar tokens, cookies, credenciais ou mensagens arbitrárias.
- Verificações focadas: descoberta OIDC respondeu, issuer correspondeu à configuração, `authorization_endpoint` estava presente, `pnpm --filter @saldo/auth-app typecheck` passou e `git diff --check` passou. Testes E2E e globais, build e lint não foram executados.

## Documentação das variáveis de ambiente — 2026-12-12

- Comentei cada variável de `.env.example`, incluindo requisitos por modo demo/OIDC, banco, URLs entre aplicações, sessão, Keycloak local, métricas e OpenTelemetry. Preservei os valores de exemplo e não alterei o `.env` local.
- Verificação: `git diff --check` passou. Testes automatizados não foram executados por se tratar de uma alteração documental.

## Recuperação do banco SQLite local — 2026-12-12

- Os logs mostraram que `memberships` não existia. O `.env` local usa SQLite e a migration inicial estava pendente; a inspeção somente leitura confirmou que o arquivo do banco ainda não tinha tabelas nem dados.
- `pnpm --filter @saldo/api prisma:migrate:deploy` aplicou `20261209145309_init_sqlite`; `pnpm db:seed` restaurou o cenário demonstrativo de dezembro de 2026 no workspace `demo`.
- Verificações: `prisma migrate status` informou schema atualizado; consulta SQLite somente leitura confirmou a tabela `memberships` e uma associação para `demo`/`demo-user`. Testes automatizados não foram executados.

## Edição e cancelamento seguros — backend — 2026-12-12

- Adicionei revisão por competência para fontes de renda e regras recorrentes, com controle otimista de versão, auditoria e atualização apenas dos planejamentos abertos e sem liquidação efetiva. Competências anteriores são rejeitadas como início de revisão.
- Implementei edição de ocorrência, cancelamento lógico após estornos, consulta de cancelados em `status=all` e geração mensal baseada na revisão vigente. O histórico financeiro e movimentos originais permanecem no banco.
- Incluí migrations PostgreSQL e SQLite, backfill de revisões legadas, relações de workspace, schemas Prisma, contratos compartilhados, endpoints Swagger, seed e testes funcionais.
- Preparação executada antes do build: `pnpm install --frozen-lockfile`, `pnpm db:deploy`, `pnpm db:seed` e geração Prisma para SQLite.
- Verificações: validação dos schemas Prisma PostgreSQL/SQLite; `pnpm --filter @saldo/api typecheck`; `pnpm --filter @saldo/api test:unit` (2 suítes, 5 testes); `pnpm --filter @saldo/api lint`; testes funcionais PostgreSQL (9 testes); `pnpm --filter @saldo/api contract:generate` (build da API e geração OpenAPI).
- O Docker/Testcontainers não estava disponível. Os testes funcionais passaram com um PostgreSQL temporário isolado em `localhost:5433`; o serviço foi parado ao final. O diretório de dados temporário permaneceu em `%TEMP%`.
- A etapa frontend está vinculada como dependência desta task backend no MCP.

## Edição e cancelamento seguros — frontend — 2026-12-12

- Incluí edição e cancelamento lógico de receitas e contas planejadas; ocorrências canceladas continuam visíveis. Liquidações parciais/totais permanecem imutáveis e direcionam ao Histórico para estorno auditado.
- Adicionei revisão de recorrências por competência efetiva, confirmação de impacto para desativar/reativar, cache atualizado, erros 403/409 preservando os formulários e bloqueio de ações para perfil somente leitura.
- Ações de criação, edição, cancelamento, liquidação e estorno mostram ícones, cores semânticas e tooltips; formulários e confirmações mantêm rótulos, foco de teclado e layout responsivo.
- Preparação para verificação/build: `pnpm install --frozen-lockfile`; Prisma Client gerado; migrations SQLite aplicadas e seed executado em bancos isolados ignorados pelo Git. O E2E rodou em modo demo com API e web nas portas 4317/4318; Keycloak não é necessário para esse modo.
- Verificações: `pnpm --filter @saldo/web typecheck`; `pnpm --filter @saldo/web lint`; `pnpm --filter @saldo/web exec eslint e2e/mvp.spec.ts`; `pnpm test:e2e` (7 testes passaram: criação/edição/cancelamento, recorrência, conflito/403, somente leitura, tooltips, viewport de 390 px e bloqueio de edição para status parcial/concluído com link para o Histórico).
- Build: `pnpm exec turbo run build --filter=@saldo/web --force --env-mode=loose` (4 tarefas passaram, incluindo dependências do web e build otimizado Next). O diretório `.next-e2e-build` isolou os artefatos do servidor local já ativo.

## Seed pessoal 2026 — 2026-12-12

- Criei `prisma/seed-personal-2026.ts` e os comandos `pnpm db:seed:personal-2026` / `pnpm --filter @saldo/api prisma:seed:personal-2026`. A execução limpa transacionalmente os registros de domínio e recria a conta proprietária e o espaço financeiro.
- A seed só permite a limpeza quando `RESET_LOCAL_FINANCIAL_DATA=YES`, `DATABASE_PROVIDER=sqlite`, `AUTH_MODE=demo`, fora de produção e com URL apontando exatamente para `prisma/sqlite/saldo.db`. O PostgreSQL local e bancos fora desse arquivo não são alterados.
- Foram cadastradas as duas fontes salariais informadas, com ocorrências planejadas de julho a dezembro e recebimentos de julho a novembro. O histórico da planilha contém contas apenas de julho a novembro; suas 39 despesas foram importadas como compartilhadas e pagas, independentemente das células CHECK não marcadas, conforme pedido.
- As sete contas presentes em mais de um mês viraram regras recorrentes com revisões de valores por competência; quatro itens que aparecem uma única vez permanecem somente no mês da planilha. Dezembro recebe as sete contas recorrentes usando os valores mais recentes de novembro, sem pagamentos registrados.
- A planilha não informa saldo de abertura nem dia exato das movimentações. Foi usado saldo inicial provisório de R$ 0,00 em 01/07/2026, configurável por `PERSONAL_SEED_OPENING_BALANCE_CENTS` (centavos inteiros); o último dia do mês fica como data de referência. O padrão de dezembro pode ser desativado com `PERSONAL_SEED_DECEMBER_EXPENSES=NO`.
- Preparação e execução: `pnpm db:generate` passou; `pnpm db:deploy` confirmou 2 migrations sem pendências; `pnpm db:seed:personal-2026` concluiu com 1 conta proprietária, 1 espaço, 2 fontes de renda, 7 regras recorrentes, 58 ocorrências e 49 movimentações.
- Verificação: compilação estrita isolada de `prisma/seed-personal-2026.ts` passou; reconciliação somente leitura com a planilha confirmou 39 de 39 despesas, sem diferenças, todas compartilhadas e pagas; salários de julho a novembro integralmente recebidos; itens de dezembro planejados e sem baixa.
- `pnpm exec prettier --write package.json apps/api/package.json prisma/seed-personal-2026.ts` passou. Build e testes não foram executados, pois a alteração é uma seed e não muda regras ou fluxos da aplicação.

## Remoção de recorrências — 2026-12-12

- Troquei a ação “Desativar” por “Remover” para receitas e contas recorrentes. A regra arquivada some da lista ativa; “Mostrar inativas” permite consultar e reativar regras arquivadas.
- A confirmação esclarece que a remoção interrompe novas gerações, preserva lançamentos já criados e orienta a cancelá-los em Contas ou Receitas caso necessário. Mantive a regra financeira de preservar histórico e pagamentos.
- Preparação: `pnpm --filter @saldo/api prisma:migrate:deploy` e `pnpm db:seed` em SQLite temporário, com `AUTH_MODE=demo` e portas E2E 4317/4318.
- Validações: `pnpm --filter @saldo/web typecheck`; `pnpm --filter @saldo/web lint`; `pnpm --filter @saldo/web exec eslint e2e/mvp.spec.ts`; `pnpm test:e2e` (7 testes passaram); depois dos ajustes de texto e viewport, o E2E focado de recorrências passou (1 teste, incluindo viewport de 390 px); `pnpm exec prettier --write` nos três arquivos alterados.
- O arquivo local `prisma/saldo-e2e-recorrencias-2026-12-12.db` contém somente dados de demonstração e não será incluído no commit. A política do executor bloqueou a exclusão desse artefato temporário.

## Cartões com valor variável na seed — 2026-12-12

- Marquei os cartões de Alessandra e Augusto como despesas recorrentes de valor variável. Os valores históricos de cada competência continuam preservados e geram revisões conforme mudam.
- Como não há faturas de dezembro na planilha, as ocorrências de dezembro desses cartões são criadas sem valor estimado; a interface exibe “A definir”. As demais contas recorrentes continuam usando o valor mais recente conhecido.
- Formatação: `pnpm exec prettier --write prisma/seed-personal-2026.ts` (arquivo já estava formatado).
- Execução autorizada da seed pessoal no SQLite local: variável temporária `RESET_LOCAL_FINANCIAL_DATA=YES`; `pnpm --filter @saldo/api prisma:seed:personal-2026` concluiu com 2 salários, 39 despesas históricas compartilhadas e 7 contas recorrentes.
- Verificação somente leitura com `node:sqlite` confirmou `CARTAO ALESSANDRA` e `CARTAO AUGUSTO` em dezembro com `expectedCents = null` e `recurring = 1`.
- `pnpm --filter @saldo/api typecheck` passou; a compilação estrita isolada de `prisma/seed-personal-2026.ts` passou com `pnpm --filter @saldo/api exec tsc --ignoreConfig --noEmit --target ES2022 --module ESNext --moduleResolution Bundler --moduleDetection force --strict --skipLibCheck --types node --baseUrl ./node_modules --ignoreDeprecations 6.0 ../../prisma/seed-personal-2026.ts`; `pnpm --filter @saldo/api test:unit` passou (2 suítes, 5 testes).
- `git diff --check` passou.
- `pnpm --filter @saldo/api test:functional` não conseguiu iniciar os 9 testes porque Testcontainers não encontrou runtime. Tentei criar um banco temporário isolado no PostgreSQL local, mas a autenticação da URL local falhou antes da criação; nenhum banco PostgreSQL foi alterado.

## Análises anuais do espaço financeiro — 2026-12-12

- Adicionei `GET /v1/workspaces/:workspaceId/annual-overview?year=YYYY`, protegido pelo vínculo e papel do membro no espaço. A API calcula recebido, pago, resultado líquido, saldo disponível e projeção com os cálculos financeiros já usados no resumo mensal; os movimentos são agrupados pela data efetiva e os estornos são considerados.
- A página Análises traz cartões de totais, gráfico mensal de recebimentos/pagamentos, linha de saldo disponível e projeção, resumo de cada competência e detalhamento expansível de orçamento, lançamentos, pendências e movimentações (incluindo competência original, método, observação e motivo de estorno).
- Acrescentei comparação de contas recorrentes com a competência imediatamente anterior, mostrando valor anterior/atual, aumento em reais e percentual. Contas avulsas e meses sem uma ocorrência correspondente não são comparados. Meses anteriores ao início dos dados do espaço não são apresentados como zero.
- Ajustei a ordem da navegação compacta para manter os quatro atalhos móveis e deixar Análises disponível na navegação completa; a verificação E2E também cobre o acesso por “Mais” e a largura em viewport de 390 px.
- Preparação E2E: `DATABASE_PROVIDER=sqlite`, banco isolado `apps/web/.next-e2e-analysis/annual-overview-release.db`, migrations SQLite, `pnpm db:generate` e `pnpm db:seed`. A seed continha apenas dados demonstrativos e não tocou a base financeira pessoal.
- Verificações: `pnpm --filter @saldo/contracts build`; typecheck de contracts, API e web; lint de API, web e specs E2E; `pnpm --filter @saldo/api test:unit` (5 testes); `pnpm --filter @saldo/api test:functional` (10 testes em PostgreSQL temporário isolado); `pnpm test:e2e` (10 testes passaram, incluindo viewports de 320 e 390 px); `git diff --check`.
- Build de produção: gerei o Prisma Client para SQLite com `pnpm db:generate` usando a base demonstrativa isolada e executei `pnpm exec turbo run build --filter=@saldo/web --force --env-mode=loose`; as 4 tarefas (contratos, auth, cliente da API e web) passaram e o Next compilou a rota `/[workspaceId]/analises`.

## Seletor de competência — 2026-12-12

- Substituí a lista vertical do cabeçalho por uma janela de seleção com navegação por ano e grade de 12 meses. O mês selecionado e o mês atual têm identificação visual e acessível; meses fora do intervalo continuam desabilitados. O período preserva a janela existente de 13 meses anteriores e dois meses futuros.
- Incluí o atalho “Mês atual”, mantive a competência em `?month=YYYY-MM` e preservei a tela durante a troca. O app continua preparando ocorrências idempotentemente antes de mostrar os dados; carregamento e falha identificam a competência, com nova tentativa.
- Acrescentei E2E para abrir/fechar por teclado, escolher um mês, retornar ao mês atual e conferir a janela em viewports de 390 px e 320 px.
- Preparação E2E: migrations e seed executadas em bancos SQLite temporários isolados sob `prisma/sqlite/`; nenhuma base financeira local foi usada. A revisão automática bloqueou a remoção dos artefatos temporários; os bancos isolados e a saída de build permanecem locais e fora do commit.
- Verificações: `pnpm --filter @saldo/web typecheck`; `pnpm --filter @saldo/web lint`; `pnpm --filter @saldo/web exec eslint e2e/month-picker.spec.ts`; `pnpm test:e2e` (10 testes aprovados); `git diff --check` — todos passaram.
- Build de produção: `pnpm --filter @saldo/web build` com `NEXT_DIST_DIR=.next-month-picker-build-2026-12-12` — compilação otimizada e geração das rotas passaram. `pnpm --filter @saldo/contracts build` e `pnpm --filter @saldo/api typecheck` também passaram para permitir a inicialização da API com as alterações locais de Análises.

## Comparação de contas em meses escolhidos — 2026-12-12

- Incluí os seletores “Mês base” e “Comparar com” na página Análises. O padrão usa as duas competências mais recentes disponíveis; o usuário pode escolher outra dupla na ordem cronológica dentro do ano selecionado.
- A comparação é calculada na API por identificador da regra recorrente e valor previsto em centavos. O resultado lista somente aumentos; contas avulsas, canceladas ou com valor indefinido em um dos meses não são comparadas. A rota valida as competências e rejeita mês base igual ou posterior ao mês comparado.
- Adicionei `GET /v1/workspaces/:workspaceId/annual-overview/expense-increases?fromCompetence=YYYY-MM&toCompetence=YYYY-MM`; a rota permanece protegida pelo acesso ao espaço. Atualizei `apps/api/openapi.json`. O teste funcional cobre meses não consecutivos (R$ 100,00 → R$ 130,00) e a rejeição de ordem inválida.
- Preparação E2E: SQLite isolado `apps/web/.next-e2e-analysis/annual-comparison-final.db`, migrations aplicadas, Prisma Client gerado e seed demonstrativa carregada. Testes funcionais usaram um PostgreSQL temporário em `%TEMP%`, na porta 5433; o serviço foi parado ao final.
- Verificações: typecheck API/web, lint API/web/E2E; `pnpm --filter @saldo/api test:functional` (10 testes passaram); `pnpm test:e2e` (11 testes passaram, incluindo seleção de meses e viewports de 320/390 px); `pnpm --filter @saldo/api contract:generate` e `contract:check` passaram; build `pnpm exec turbo run build --filter=@saldo/api --filter=@saldo/web --force --env-mode=loose` (5 tarefas passaram com Prisma SQLite gerado); `git diff --check`.

## Navegação agrupada e barra inferior — 2026-12-19

- Reorganizei o menu em Dia a dia, Planejar e Acompanhar, com Configurações separada. Abaixo de 1024 px, uma barra inferior substitui os atalhos do topo e traz o botão “Novo lançamento”, oculto para o perfil somente leitura. “Mais” abre o menu completo em um painel lateral.
- Criar um lançamento também atualiza a Visão consolidada. O nome do espaço financeiro não transborda mais do seletor.
- “Fechamento do mês” e o contador de contas atrasadas ficaram fora: o primeiro depende de uma tela própria; o segundo, de um dado da API.
- Preparação E2E: bancos SQLite temporários fora do repositório, com migrations e seed demonstrativa. A API de teste rodou pelo build existente (`node dist/main.js`, porta 4317) e a web na porta 4318, sem usar a base pessoal.
- Verificações: `pnpm --filter @saldo/web typecheck`; `pnpm --filter @saldo/web lint`; `pnpm --filter @saldo/web exec eslint e2e`; `pnpm check:boundaries`; Playwright com `playwright.config.ts` (17 testes passaram, 6 novos, com viewports de 320 e 390 px); `pnpm --filter @saldo/web build`; `git diff --check`.
- A primeira rodada E2E encontrou perda de foco ao abrir o formulário pelo botão “+”, corrigida antes do commit. Os testes da API não foram executados, pois ela não mudou.

## Tela de Fechamento do mês — 2026-12-19

- Criei `/[workspaceId]/fechamento`, em três passos: conferir o saldo, resolver o que está em aberto e fechar. O mês fechado mostra o saldo levado adiante e permite reabrir com motivo. A lista lateral traz a situação dos meses do ano. O cartão saiu de Configurações, que mantém um atalho, e o link da Visão do mês aponta para a nova tela.
- Fechar e reabrir aparecem só para o proprietário, como a API já exige. Valores e contagem de pendências vêm do resumo da API e incluem meses anteriores.
- Corrigi um travamento reproduzido em E2E antes da correção: a web tratava como erro a recusa da API em gerar recorrências e ficava presa no carregamento em mês fechado (409) e para o perfil leitor (403). O 409 só é aceito quando o resumo confirma `CLOSED`. A API não mudou.
- Verificações: typecheck e lint da web; `pnpm --filter @saldo/web exec eslint e2e`; `pnpm check:boundaries`; Playwright em SQLite temporário isolado (23 testes passaram, 6 novos, com 320 e 390 px); `pnpm --filter @saldo/web build`; `git diff --check`. Testes da API não foram executados, pois ela não mudou.

## Visão do mês no novo layout — 2026-12-19

- A tela mostra a conta completa (disponível + a receber − a pagar = previsto), a lista “O que fazer agora” com atrasados primeiro e ação de pagar ou receber, o gráfico do saldo até o fim do mês com o ponto mais baixo e o orçamento com acesso ao fechamento.
- Adicionei `GET /v1/workspaces/:workspaceId/months/:month/forecast` (ADR 0011) e atualizei `apps/api/openapi.json`.
- “De onde sai cada conta” ficou fora, pois a API não expõe o total por origem.
- As verificações rodaram em uma cópia isolada do projeto, para não interferir na API e na base em uso. Testes funcionais em PostgreSQL temporário (porta 5439, parado ao final); E2E em SQLite temporário.
- Verificações: typecheck e lint de API e web; lint dos E2E; `pnpm check:boundaries`; `pnpm --filter @saldo/api test:unit` (8 testes, 3 novos); `pnpm --filter @saldo/api test:functional` (11 testes, 1 novo); `contract:generate` e `contract:check`; Playwright (26 testes, 3 novos, com 320 e 390 px); build da API e da web; `git diff --check`.

## Contas e Receitas por urgência — 2026-12-19

- As telas mostram o total em aberto, o atraso e o quanto já foi pago ou recebido; a lista vem agrupada por urgência, com filtros, busca sem acento e uma ação por linha. O detalhe reúne edição, cancelamento, movimentações e estorno.
- Adicionei `GET /v1/workspaces/:workspaceId/months/:month/ledger` (ADR 0012) e atualizei `apps/api/openapi.json`. A lista deixa de parar em 50 lançamentos.
- Corrigi a perda de foco ao fechar janelas abertas por outro botão. Leitores e meses fechados não veem mais os botões de alteração nessas telas.
- O resumo por pessoa em Receitas ficou fora, pois a API não expõe o total de contas por origem.
- As verificações rodaram em uma cópia isolada, com PostgreSQL e SQLite temporários.
- Verificações: typecheck e lint de API e web; lint dos E2E; `pnpm check:boundaries`; `pnpm --filter @saldo/api test:unit` (9 testes, 1 novo); `pnpm --filter @saldo/api test:functional` (12 testes, 1 novo); `contract:generate` e `contract:check`; Playwright (29 testes, 3 novos, com 320 e 390 px); build da web; `git diff --check`.

## Contas por origem do dinheiro — 2026-12-19

- A Visão do mês ganhou “De onde sai cada conta”, e Receitas mostra, por fonte de renda, o previsto, as contas ligadas e a sobra. Os dois avisam quando as contas passam da receita.
- Adicionei `GET /v1/workspaces/:workspaceId/months/:month/funding` (ADR 0013) e atualizei `apps/api/openapi.json`.
- As verificações rodaram em uma cópia isolada, com PostgreSQL e SQLite temporários.
- Verificações: typecheck e lint de API e web; lint dos E2E; `pnpm check:boundaries`; `pnpm --filter @saldo/api test:unit` (9 testes); `pnpm --filter @saldo/api test:functional` (13 testes, 1 novo); `contract:generate` e `contract:check`; Playwright (30 testes, 1 novo, com 320 e 390 px); build da API e da web; `git diff --check`.

## Demais telas no novo layout — 2026-12-19

- Refiz Recorrências, Fluxo de caixa, Histórico, importação de planilha, Análises, Visão consolidada, Configurações, primeiro acesso e as duas telas de entrada (demonstração na web e app de autenticação). Com isso, todas as telas da proposta estão no app.
- Adicionei `GET .../months/:month/cash-flow` e `GET .../recurrence-totals` (ADR 0014) e atualizei `apps/api/openapi.json`. O Histórico deixa de parar em 50 movimentações e o saldo diário passa a vir da API.
- Corrigi a remoção de recorrências com alteração agendada, que não tinha efeito a partir do mês agendado. Encontrada pelo E2E e coberta por testes funcionais para contas e receitas.
- O primeiro acesso cria espaço, receitas e contas em quatro etapas. Se algo falhar no meio, a nova tentativa continua de onde parou. As contas entram com a categoria “Geral” e saem do saldo compartilhado.
- Leitores não veem mais “Estornar” e “Importar planilha”. Os campos de valor aceitam separador de milhar.
- A revisão do primeiro acesso não mostra um saldo previsto, pois a API só o calcula depois que o espaço existe.
- As verificações rodaram em uma cópia isolada, com PostgreSQL e SQLite temporários. O login OIDC real não foi testado; no app de autenticação, conferi a tela e os links no build de produção.
- Verificações: typecheck e lint de API, web e autenticação; lint dos E2E; `pnpm check:boundaries`; `pnpm --filter @saldo/api test:unit` (9 testes); `pnpm --filter @saldo/api test:functional` (17 testes, 4 novos); `contract:generate` e `contract:check`; Playwright (37 testes, 7 novos, com 320 e 390 px); depois de tornar `/onboarding` dinâmica, repeti os 4 testes de `workspace.spec.ts`; build da API, da web e da autenticação; `git diff --check`.
