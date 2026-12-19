# Saldo diário e totais recorrentes na API

- Estado: aceita
- Data: 2026-12-19

## Contexto

Fluxo de caixa calculava o saldo de cada dia no navegador, a partir de uma lista limitada às 50 movimentações mais recentes. Com mais movimentações no mês, o saldo mostrado ficava errado e o Histórico, incompleto. Recorrências não tinha um total do que entra e sai todo mês.

Também havia uma falha ao remover uma recorrência com alteração já agendada para um mês seguinte: a alteração agendada continuava ativa e a remoção não tinha efeito a partir dela.

## Decisão

- `GET /v1/workspaces/:workspaceId/months/:month/cash-flow` devolve saldo inicial, recebido, pago, saldo final e todas as movimentações do mês por dia, com o saldo ao fim de cada um. Estornos reduzem o recebido ou o pago.
- `GET /v1/workspaces/:workspaceId/recurrence-totals` soma as regras ativas e devolve a sobra, que pode ser negativa.
- Remover ou reativar uma recorrência vale do mês escolhido em diante, inclusive para alterações já agendadas. Os valores agendados são mantidos e voltam se a regra for reativada.

## Consequências

- O navegador não calcula mais saldos; Histórico e Fluxo de caixa leem a mesma consulta.
- Os totais recorrentes usam a versão mais recente de cada regra, mesmo que ela só valha a partir do mês seguinte. Lançamentos avulsos ficam fora.
