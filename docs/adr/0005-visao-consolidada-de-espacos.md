# ADR 0005: Visão consolidada de espaços financeiros

- Status: Aceita
- Data: 2026-12-09

## Contexto

Uma conta pode ter acesso a mais de um espaço financeiro. Para planejar as finanças da casa, é útil comparar o resultado de somar esses espaços sem misturar seus lançamentos nem mudar os saldos registrados.

## Decisão

- Expor uma soma do saldo disponível, somente para leitura, calculada pela API para a competência selecionada. Receitas previstas e contas não pagas não entram no total.
- Incluir apenas espaços com vínculo ativo para o ator autenticado e mostrar os valores individuais junto ao total.
- Avisar que a soma não faz transferências e pode contar o mesmo dinheiro mais de uma vez se ele foi registrado em espaços diferentes.
- Recomendar um único espaço doméstico com várias fontes de renda quando os salários e as despesas fazem parte do mesmo orçamento. Espaços separados permanecem independentes.

## Consequências

- O consolidado facilita comparar o orçamento somado sem alterar os dados originais.
- Uma transferência real entre espaços e uma detecção de saldos duplicados ficam fora deste fluxo.
- Cada espaço continua sujeito às mesmas regras de acesso e à própria competência financeira.
