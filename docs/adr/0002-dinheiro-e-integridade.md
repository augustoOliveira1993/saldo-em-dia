# ADR 0002 — Valores monetários e integridade

**Estado:** aceita.

## Decisão

Persistir valores como BIGINT de centavos em PostgreSQL, manipular como bigint no domínio e transmitir como decimal string com duas casas. A aplicação calcula saldo e residual no backend. Liquidações e fechamento usam transação, chave idempotente, bloqueio da linha do workspace e controle serializável.

## Consequências

- Não há aritmética financeira com ponto flutuante.
- O frontend apenas formata e envia decimal string.
- Valores fora do intervalo seguro definido na entrada são rejeitados.
- Idempotência não substitui constraints ou autorização.
