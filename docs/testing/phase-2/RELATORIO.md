# Fase 2: marcações, post-its e caderno

Data: 29/12/2026. Branch `claude/cool-mcnulty-b75f23`, sem push. A fase 3 parte dela.

## Resumo

Barra de seleção com lápis e post-it em um toque, abas na margem, Caderno, Post-its, pessoas, projetos, categorias, versões do arquivo, lixeira e exportação em JSON e Markdown. Ver ADR 0005.

## Critérios de aceite

| Critério | Navegador (Chrome, automatizado) | Android (emulador API 34, WebView 113) |
|---|---|---|
| Marca salva em dois toques após selecionar (feito em um) | Passa | Passa |
| Marca sobrevive a encerramento forçado | Passa | Passa |
| Casos de sobreposição da especificação | Passa | Não testado |
| EPUB alterado: reposiciona, confirma ou "sem posição", sem perda | Passa | Não testado |
| Tudo sobre uma pessoa em uma tela, de vários livros | Passa | Não testado |
| JSON exportado e importado em banco vazio dá os mesmos dados | Passa | Só a exportação |

Também no emulador: instalar este APK por cima do APK da fase 1 manteve o livro importado. Celular e tablet reais: **não testados**.

## Testes

- `npm test`: 59 testes, 8 arquivos, todos passam (inclui a migração do banco da fase 1).
- `npm run e2e`: 14 de 14.
- `npm run typecheck`: sem erros. `npm run build` e `npm run apk`: concluídos.
- `npm run lint`: 12 avisos e **1 erro**, de formatação das tabelas do `README.md`. O erro já existia no commit final da fase 1 (o relatório anterior dizia 0) e ficou como está, porque havia uma mudança de formatação nesse arquivo, fora deste trabalho, que não devia entrar nos commits. A CI falharia nele.
- CI nunca executou, porque não houve push.

## Medidas

| Item | Valor |
|---|---|
| APK de depuração | 11,2 MB |
| Bundle principal | 528 kB (189 kB gzip) |
| Listar 10 mil marcas (Node, sem interface) | 165 a 240 ms |

Não medidos: a lista com 10 mil marcas na tela, abertura, memória e bateria.

## Segurança

O app continua sem permissão `INTERNET`. A importação de backup valida formato, versão e colunas aceitas. `npm audit --omit=dev`: 0 vulnerabilidades. Nenhuma dependência nova.

## Limitações

- Sem lembretes (POS-06, desejável), sem aba "Início" do design, sem "ouvir trecho".
- A barra não explica por que uma seleção que cruza capítulos não é aceita.
- Mesclar marcas só é oferecido no aviso que aparece ao salvar.
- O backup não leva os arquivos dos livros.
- Exportação e lixeira sem lápide: a fase 3 precisa tratar exclusões definitivas.
- No emulador, não foram testadas a importação de backup nem a troca de versão do arquivo.
- TalkBack e acessibilidade em aparelho não testados.

## Pendências

- Teste em celular real, com livros reais (a fase 1 também ainda não tem esse registro).

## Próximo passo recomendado

Instalar o APK, marcar um capítulo real e anotar o que incomodar antes da fase 3.
