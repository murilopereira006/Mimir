# ADR 0005: decisões de implementação da fase 2

Data: 29/12/2026. Estado: aplicado; Murilo ainda não revisou.

| Decisão | Motivo | Custo |
|---|---|---|
| Âncora guarda posição relativa ao capítulo, o trecho, 64 caracteres de cada lado e o CFI | Permite reposicionar quando o arquivo muda | O CFI fica guardado, mas as marcas são desenhadas pela posição no texto |
| Confiança = 0,6 texto + 0,3 contexto + 0,1 proximidade; ≥ 0,90 com folga de 0,10 reposiciona, ≥ 0,60 ou empate pede confirmação, abaixo disso fica "sem posição" | Segue a especificação do leitor e nunca apaga | Pesos a calibrar com livros reais |
| Trecho curto (menos de 20 caracteres) repetido sempre pede confirmação | Evita colar a marca na frase errada | Mais confirmações em marcas de uma palavra |
| Um toque após selecionar: lápis ou post-it das categorias favoritas (Retomar e Conversar de início) | Decisão do Murilo, no lugar do plano | As outras categorias exigem mais um toque |
| Barra de seleção abaixo do trecho | Não disputa espaço com o menu de seleção do Android | Em seleção no rodapé ela sobe |
| Comentário e trecho nascem privados; não há tela para torná-los públicos | O compartilhamento é de fase posterior | As colunas de visibilidade já existem, sem uso |
| Lixeira apaga de vez após 30 dias, sem lápide | Simples enquanto não há sincronização | A fase 3 precisa criar a lápide antes de sincronizar |
| Remover um livro mantém as marcas visíveis no Caderno | Nenhum conteúdo do usuário some sem ordem explícita | Diverge de DATABASE.md, que as manda para a lixeira |
| Busca do Caderno filtrada em memória, sem FTS5 | 10 mil marcas são lidas do banco em cerca de 0,2 s no Node | Reavaliar se ficar lento no celular |
| Exportação JSON `mimir-backup` v1, importada só em banco vazio | A importação nunca sobrescreve nem mistura | Não há mesclagem; os EPUBs precisam ser reimportados |
| No Android, plugin próprio `MimirFiles` abre a tela de salvar do sistema | Sem permissão de armazenamento e sem dependência nova | Código nativo para manter |
