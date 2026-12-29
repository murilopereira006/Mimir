# Fase 1: biblioteca e leitor

Data: 29/12/2026. Branch `claude/gifted-bouman-ccc225`, sem push.

## Resumo

Monorepo com CI, tokens e componentes do design aprovado, importação validada de EPUB, banco local com migrações, ContentMap, leitor paginado com sumário, busca e aparência, progresso, PWA e APK de depuração.

## Critérios de aceite

| Critério | Navegador (Chrome, automatizado) | Android (emulador API 34, WebView 113, modo avião, manual) |
|---|---|---|
| Livro inteiro lido em modo avião | Passa, até 100% | Importou e leu até 24,8%; o livro inteiro não foi percorrido |
| EPUB hostil contido | Passa: 0 requisições ao alvo, nenhum script | Abriu só o texto, sem erro no log; sem servidor-isca |
| Mesmo arquivo duas vezes não duplica | Passa | Passa |
| Mesma porcentagem em duas telas | Passa (390×844 e 1280×800) | Não testado |
| Ir ao fim e voltar não muda o progresso | Passa | Não testado |

Também no emulador: progresso e posição mantidos após encerrar o app, e botão Voltar do sistema volta à biblioteca. Celular e tablet reais: **não testados**.

## Testes

- `npm test`: 33 testes, 5 arquivos, todos passam.
- `npm run e2e`: 8 de 8.
- `npm run typecheck`: sem erros. `npm run lint`: 0 erros, 9 avisos.
- `npm run build` e `npm run apk`: concluídos.
- CI (`.github/workflows/ci.yml`) nunca executou, porque não houve push. Ela não compila o APK.

## Falhas encontradas e corrigidas

- A última página de cada capítulo nunca contava no progresso (Chrome).
- Nome de arquivo inseguro no ZIP era informado como "não é EPUB" (Chrome).
- Nenhum livro era importado na WebView 113 (`Object.groupBy`) (emulador).
- Voltar do Android saía do app de dentro do leitor (emulador).

## Medidas

| Item | Valor |
|---|---|
| APK de depuração | 11,1 MB |
| Bundle principal | 463 kB (169 kB gzip) |
| SQLite WASM (só web) | 909 kB (420 kB gzip) |
| Precache da PWA | 52 arquivos, 2,0 MB |

Tempo de abertura, de importação, memória e bateria não foram medidos. O emulador sem aceleração gráfica não serve para isso.

## Segurança

Ver ADR 0003 e 0004. `npm audit --omit=dev`: 0 vulnerabilidades. Com dependências de desenvolvimento: 4 moderadas em `minimatch`/`glob`, usados no build da PWA (`workbox-build`); a correção sugerida pelo npm rebaixa o `vite-plugin-pwa`, então ficou como está.

## Limitações

- Importação escolhendo arquivos; sem pastas vigiadas (pasta inteira só na web de computador).
- Só EPUB, sem DRM.
- Sem folha de notas de rodapé, marcadores, ajuste de progresso por capítulo ou "marcar lido até aqui".
- ContentMap montado na thread principal; livros grandes podem travar a tela na importação.
- Voltar do Android não fecha folhas abertas antes de sair do leitor.
- TalkBack e acessibilidade em aparelho não testados.
- App instalável para computador não existe: o plano não o previa e falta decidir.

## Pendências

- Testes da fase 0 ainda abertos: áudio com tela bloqueada, tablet, terceiro EPUB e escuta. O relatório da fase 0 recomendava fechar os do leitor antes da fase 1.
- Teste em celular real, com livros reais.

## Próximo passo recomendado

Antes da fase 2 (marcações e post-its): instalar o APK no celular, ler um livro real em modo avião e anotar o que incomodar.
