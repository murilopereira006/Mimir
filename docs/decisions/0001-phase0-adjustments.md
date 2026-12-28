# ADR 0001: ajustes pontuais aprovados antes da fase 0

Data: 27/12/2026. Aprovado por Murilo. Complementa o planejamento consolidado v2; onde houver conflito, vale este registro.

| # | Ajuste | Efeito no planejamento v2 |
|---|---|---|
| 1 | Marcar com lápis exige **um toque** após selecionar | RN-01 passa de "no máximo dois toques" para um |
| 2 | Criar o post-it padrão exige **um toque** | A barra de seleção tem "Post-it" (categoria padrão) |
| 3 | Escolher categoria alternativa: **até dois toques** | "Categoria ▾" e a categoria |
| 4 | Comentário, pessoa, projeto e lembrete são opcionais e posteriores | Nenhum formulário na criação |
| 5 | **Narração passa a ser a fase 4; Edux e Obsidian, a fase 5** | ROADMAP, seções 1 e 3, e PRODUCT_REQUIREMENTS |
| 6 | Resolver SQLite/SQLCipher antes de consolidar a persistência | [ADR 0002](0002-sqlite-engine.md) |
| 7 | Preservar as evidências reproduzíveis dos testes preliminares | [`docs/testing/phase-0/preliminary`](../testing/phase-0/preliminary/README.md) |

O ajuste 5 não muda as horas. Muda os marcos: ouvir com o texto acompanhando vem antes de atualizar Edux e Obsidian. O caminho crítico passa a ser 0 → 1 → 2 → 3 → 4 (narração) → 6.

Os critérios de aceite 1 a 3 estão no protótipo (`experiments/phase-0/android-app`) e são conferidos no Chrome por `test/smoke.browser.mjs`. Falta conferir no aparelho.
