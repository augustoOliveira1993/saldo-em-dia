# ADR 0007: SQLite local com PostgreSQL preservado

- Status: Aceita
- Data: 2026-12-09

## Contexto

O desenvolvimento local precisa iniciar sem depender do serviço PostgreSQL, mas o PostgreSQL instalado e seu histórico devem continuar disponíveis. Também é importante permitir que outro provedor seja escolhido sem mudar os serviços financeiros da aplicação.

## Decisão

- Selecionar o provedor com `DATABASE_PROVIDER`. A configuração local usa `sqlite`; `postgresql` continua disponível.
- Usar `PrismaBetterSqlite3` para SQLite e manter `PrismaPg` para PostgreSQL. Os repositórios e regras financeiras continuam usando Prisma.
- Manter schema e migrations independentes: `prisma/sqlite/schema.prisma` e `prisma/sqlite/migrations/` para SQLite; `prisma/schema.prisma` e `prisma/migrations/` para PostgreSQL.
- Configurar o arquivo local como `SQLITE_DATABASE_URL=file:./sqlite/saldo.db`, relativo à pasta `prisma/`. O arquivo do banco fica fora do Git.
- Preservar o nível de isolamento pedido por cada transação; o SQLite suporta `Serializable`. O bloqueio de espaço mantém `FOR UPDATE` no PostgreSQL e verifica a existência do espaço no fluxo SQLite.
- Gerar o Prisma Client com o schema do provedor selecionado antes de iniciar a API. Os testes existentes continuam usando o schema PostgreSQL.

## Consequências

- Trocar `DATABASE_PROVIDER` troca a conexão; isso não sincroniza nem copia dados entre os dois bancos.
- O PostgreSQL local foi mantido sem alterações e está com as migrations aplicadas. Na inspeção desta decisão, suas tabelas de domínio estavam vazias; portanto, nenhum dado foi copiado para o SQLite.
- SQLite e PostgreSQL precisam receber suas próprias migrations quando o schema mudar. Para outro provedor, será necessário criar e validar um schema e migrations compatíveis.
- A planilha histórica continua sendo uma importação separada, feita pela tela do sistema, e não foi carregada nesta mudança.
