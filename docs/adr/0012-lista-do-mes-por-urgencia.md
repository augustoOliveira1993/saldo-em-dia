# Contas e Receitas por urgência

- Estado: aceita
- Data: 2026-12-19

## Contexto

Contas e Receitas mostravam uma tabela por data, com até três ações por linha. A lista vinha paginada em 50 itens e a tela não avisava quando havia mais. Também não havia indicação de atraso.

## Decisão

- `GET /v1/workspaces/:workspaceId/months/:month/ledger?kind=` devolve, sem paginação, os lançamentos do mês com a urgência de cada um, os totais por grupo e da competência e os atrasos de meses anteriores. É só leitura.
- Ordem dos grupos: atrasadas, sem valor definido, próximos 7 dias, mais adiante, pagas ou recebidas e canceladas. A regra de atraso é a mesma da previsão do mês (ADR 0011).
- Cada linha tem uma ação: pagar, receber ou definir o valor. Editar, cancelar, ver as movimentações e estornar ficam no detalhe do lançamento.
- O filtro e a busca rodam na web sobre a lista completa. Com busca ativa, o total do grupo não aparece, pois não corresponderia às linhas visíveis.
- Atrasos de meses anteriores continuam na competência original. A tela mostra a soma e leva à Visão do mês.

## Consequências

- A web deixa de usar `GET /occurrences`, que permanece na API.
- Janelas sem gatilho próprio passam a devolver o foco ao elemento que as abriu.
