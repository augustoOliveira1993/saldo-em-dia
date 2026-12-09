# ADR 0006: Carga inicial do histórico mensal de 2026

- Status: Aceita
- Data: 2026-12-09

## Contexto

A planilha `Conta ano 2026.xlsx` resume receitas e contas de julho a novembro por competência. Ela não contém dias individuais de pagamento, nem o saldo real que existia antes de julho. Linhas de resumo e fórmulas não devem virar lançamentos adicionais.

## Decisão

- Disponibilizar um importador de prévia para este formato de planilha, processado no navegador. O arquivo não é enviado à API; somente as linhas revisadas são enviadas.
- Importar contas detalhadas e receitas de cada competência entre julho e novembro de 2026. Não importar a aba de cálculos como lançamentos separados. Quando o mês só mostra uma receita consolidada, preservá-la como um único lançamento histórico.
- Interpretar `CHECK = OK` como pago e célula sem marca como pendente. Salários ficam previstos por padrão; o usuário pode optar por registrá-los como recebidos.
- Usar o último dia de cada mês como data de referência quando a planilha não fornece uma data exata e expor essa hipótese na prévia.
- Exigir que a data do saldo de abertura seja igual ou anterior a 01/07/2026. As recorrências atuais não são alteradas pelo histórico importado.
- Classificar cartões nomeados por pessoa e babá pela fonte de renda correspondente quando disponível. Demais contas são sugeridas como compartilhadas e podem ser revisadas linha a linha.
- Criar lançamentos e liquidações em uma transação, com idempotência por arquivo, aba e célula. Reimportações idênticas são ignoradas; conteúdo alterado para uma origem já importada é rejeitado.

## Consequências

- O caixa mensal fica somável desde que o usuário informe o saldo real de abertura antes de julho e escolha como tratar o recebimento dos salários.
- A carga mantém valores históricos sem alterar os salários recorrentes atuais.
- Outras planilhas com layouts diferentes precisam de um importador ou mapeamento próprio.
