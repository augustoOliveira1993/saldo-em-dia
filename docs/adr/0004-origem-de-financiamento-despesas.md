# ADR 0004 — Origem do dinheiro das despesas

**Estado:** aceita.

## Decisão

Cada despesa pode ser marcada como paga por uma fonte de renda do mesmo espaço, pelo saldo compartilhado ou como não classificada. As fontes de renda existentes representam salários individuais; não é necessário criar um usuário ou uma conta bancária por pessoa.

Regras recorrentes carregam essa classificação para cada competência. Despesas avulsas recebem a mesma escolha. Valores, pagamentos parciais e saldos continuam calculados no caixa consolidado do espaço; a classificação organiza o orçamento e não limita nem movimenta dinheiro entre fontes.

## Consequências

- Um salário pode ser nomeado, por exemplo, `Salário do Augusto` ou `Salário da Alessandra`.
- Contas recorrentes e avulsas podem apontar para um salário específico ou para `Saldo compartilhado`.
- Registros existentes permanecem `UNSPECIFIED` até que sejam cadastrados novamente com uma origem.
- Uma conta mantém uma origem por vez; divisão de uma mesma conta entre origens diferentes fica fora deste ajuste.
- Pagamentos parciais existentes continuam reduzindo o saldo em aberto da conta, sem transferência bancária.
