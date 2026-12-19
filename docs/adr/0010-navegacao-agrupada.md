# Navegação agrupada por finalidade

- Estado: aceita
- Data: 2026-12-19

## Contexto

O menu listava nove itens sem hierarquia. No celular, os atalhos ficavam no topo, em uma faixa com rolagem horizontal, e parte das telas só aparecia em “Mais”.

## Decisão

- O menu passa a ter os grupos Dia a dia, Planejar e Acompanhar, com Configurações separada.
- Abaixo de 1024 px, uma barra inferior fixa traz Mês, Contas, Novo lançamento, Receitas e Mais. “Mais” abre um painel lateral com o menu completo.
- Novo lançamento pede o tipo e usa o formulário avulso existente. O botão não aparece para o perfil somente leitura; a API continua responsável pela autorização.

## Consequências

- “Fechamento do mês” fica em Planejar, com tela própria (`/fechamento`). Configurações mantém apenas um atalho.
- O menu não mostra contador de contas atrasadas, porque a API não expõe essa informação e a web não deve calculá-la.
