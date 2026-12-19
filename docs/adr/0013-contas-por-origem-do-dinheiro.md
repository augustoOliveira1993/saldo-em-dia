# Soma das contas por origem do dinheiro

- Estado: aceita
- Data: 2026-12-19

## Contexto

Cada conta já guarda a origem do dinheiro (ADR 0004), mas nenhuma consulta somava as contas por origem. Faltava responder quanto de cada salário já está comprometido.

## Decisão

- `GET /v1/workspaces/:workspaceId/months/:month/funding` soma as contas previstas da competência por fonte de renda, saldo compartilhado e sem origem. É só leitura.
- A sobra de uma fonte é a receita prevista menos as contas previstas ligadas a ela, pagas ou não. Pode ser negativa.
- Cancelados ficam fora. Contas sem valor definido são contadas à parte e não entram na soma.
- Sem receita ligada à fonte no mês, a sobra é nula. É o caso dos meses importados da planilha, cujas receitas não apontam para uma fonte; tratá-las como zero indicaria uma falta que não existe.

## Consequências

- A sobra organiza o orçamento. Ela não é dinheiro disponível nem limita pagamentos.
- Receitas avulsas não aparecem por fonte, apenas no total de Receitas.
