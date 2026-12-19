# Previsão do mês calculada na API

- Estado: aceita
- Data: 2026-12-19

## Contexto

A Visão do mês precisa mostrar atrasos e o dia de menor saldo. A lista de lançamentos cobre só uma competência, mas o “A pagar” do resumo inclui pendências de meses anteriores. Calcular isso na web duplicaria regra financeira.

## Decisão

- `GET /v1/workspaces/:workspaceId/months/:month/forecast` devolve os lançamentos em aberto até o fim do mês, os atrasos e o saldo previsto por data. É só leitura e usa o mesmo controle de acesso do resumo.
- Atrasado é o lançamento com data prevista anterior a hoje, no fuso do espaço, e valor em aberto maior que zero. Sem valor definido, não conta como atrasado nem entra na projeção.
- A projeção parte do disponível e supõe cada pendência cumprida na data prevista. O que já venceu entra no primeiro dia possível. No mês atual e nos futuros, o último ponto é igual ao saldo previsto do resumo.
- Meses passados não têm projeção.

## Consequências

- Contas e Receitas podem usar a mesma regra de atraso quando adotarem a lista por urgência.
- O total previsto por origem do dinheiro, presente na proposta de layout, ainda depende de uma consulta própria.
