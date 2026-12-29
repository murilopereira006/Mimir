# Fase 0: relatório

27/12/2026, atualizado em 28/12. **A fase 0 não está concluída.** Os testes 5 e 6 passaram num celular Android; o teste 1 passou nele para dois livros, mas está incompleto. O teste 2 não foi executado, e nada rodou em tablet nem no Ryzen.

> **Pausada em 28/12/2026 por decisão do Murilo: UI e UX primeiro.** Nenhum teste deve ser iniciado até ele retomar a fase.

| Teste | Onde parou | Para retomar |
|---|---|---|
| 1 | 44 de 44 marcas no celular (2 livros) | Baixar o terceiro EPUB (falta autorização); exportar no celular e importar no tablet |
| 2 | Roteiro e registro passivo prontos ([README](README.md)); áudio nunca tocado | Carregar o celular, desligar o modo avião, fone Bluetooth; 60 min em cada aparelho |
| 3 | Capítulo gerado na nuvem | Suas notas; medir no Ryzen |
| 4 | Kit de palavras pronto | Marcar as palavras; calcular |
| 5 | Aprovado no celular | Tablet |
| 6 | Aprovado no celular | Tablet |
| 7 | Aprovado | Nada |

## 1. Situação dos sete testes

| Teste | Situação | Contêiner | Falta |
|---|---|---|---|
| 1. Marcações | **Incompleto:** 2 livros aprovados no celular (44 de 44) | 1.800 de 1.800 | Terceiro EPUB e tablet |
| 2. Áudio em segundo plano | **Não executado** | Só o protótipo | Tudo, no aparelho |
| 3. Narração em pt-BR | **Pendente de escuta e Ryzen** | Capítulo de 21,9 min gerado | Suas notas; medição no Ryzen |
| 4. Palavra por palavra | **Pendente de marcação humana** | Kit com 99 + 97 + 38 palavras | Você marcar; calcular |
| 5. Persistência offline | **Aprovado no celular**; tablet pendente | 0 perdas em 30 encerramentos | Tablet |
| 6. Segurança do EPUB | **Aprovado no celular**; tablet pendente | Ataques bloqueados | Tablet |
| 7. Conflitos | **Aprovado** | 7 cenários e 10.000 sequências | Nada para a fase 0 |

## 2. Evidências

- **Teste 1** ([json](results/test1-anchors.json)): 200 marcas em três EPUBs (36 atravessando parágrafos), 9 configurações, incluindo margens isoladas e tema escuro.
- **Teste 1, EPUB alterado:** com parágrafo inserido, o CFI falhou em 200 de 200; a recuperação reposicionou 183, pediu confirmação em 17, errou 0 e perdeu 0. Com frases em `<span>`, o CFI resistiu em 41 e a recuperação achou as outras 159.
- **Teste 5** ([json](results/test5-offline-web.json)): navegador morto com SIGKILL 30 vezes durante gravações; 5.875 marcas confirmadas, 5.880 no banco, `integrity_check` ok, nenhuma sem outbox. Cota estourada: erro explícito e nada perdido.
- **Teste 6** ([json](results/test6-security.json)): sem defesa rodaram 5 scripts, o armazenamento foi lido e saíram 24 requisições. Só CSP, só sanitização e as duas: zero em tudo.
- **Teste 7** ([log](results/test7-vitest.txt)): PostgreSQL 16, 10.000 sequências, 35.371 operações, cerca de 3 min.
- **Testes preliminares:** [preliminary](preliminary/README.md).

- **No computador do Murilo** (Docker 29.10 por snap): a imagem do narrador foi construída (354 MB) e passou num teste rápido de importações; o backend respondeu `200` em `/health` (imagem `sync` de 142 MB), usando `compose.snap-docker.yaml`. Depois, contêineres e volume do projeto foram removidos.

Verificações: tipos (`tsc --strict`), Biome (lint e formato), testes de unidade (9) e de sincronização (8) passando.

## 2.1 APK de debug (computador do Murilo)

| Item | Resultado |
|---|---|
| Ambiente | Ubuntu, Node 24.24.0, OpenJDK 21.0.13, SDK 37.0, Build-Tools 37.0.0, Gradle 9.8.2, AGP 9.4.1 |
| Arquivo | `experiments/phase-0/android-app/android/app/build/outputs/apk/debug/app-debug.apk` (não versionado) |
| Tamanho | 25,6 MB (25.626.277 bytes), dos quais 11,1 MB são o capítulo em áudio |
| SHA-256 | `fb3286791fb1bccc66a4173f9d3bb84546bb7942328c2e888cc4c068f2f93139` |
| Compilação | 2 min 40 s na primeira compilação completa |
| `SqlitePlugin.java` | Compilou sem alterações |
| Conteúdo conferido | Classes `MainActivity`, `SqlitePlugin`, player e `BundledSQLiteDriver`; `libsqliteJni.so` para 4 ABIs, alinhada em 16 KB no ZIP; áudio idêntico ao original |
| Páginas | CSP em `index.html` e `audio.html`; `control.html` sem CSP, de propósito (teste 6) |
| Manifesto | `INTERNET`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `WAKE_LOCK`; as bibliotecas acrescentam `POST_NOTIFICATIONS` e `ACCESS_NETWORK_STATE`. `allowBackup=false` |
| `lintDebug` | 0 erros e 20 avisos, quase todos do modelo do Capacitor. A tarefa **termina em falha**: o gerador do relatório SARIF do AGP 9.4.1 quebra (`ArrayIndexOutOfBoundsException`) depois da análise |
| Licença do `sqlite-bundled` 2.7.1 | Apache-2.0, lida no POM |

Este APK é só para teste: é depurável, permite tráfego sem TLS (teste 6) e traz uma página sem CSP. Não distribuir.

No mesmo computador passaram: lint e formato, tipos, 9 testes de unidade, teste 6 na web, teste 5 na web (30 encerramentos, 980 marcas confirmadas, 0 perdidas) e o teste de tela do app com ponte nativa simulada e um livro sintético. O teste 7 também passou (8 de 8, 10.000 sequências, PostgreSQL 18, cerca de 7 min), com `fsync` desligado no banco descartável; com ele ligado não terminou em pouco mais de 9 min. O teste 1 não foi repetido, porque usa os seus livros.

Duas correções foram necessárias: o `fetch:foliate` baixava para a pasta errada quando o caminho tinha espaço ou acento; e o AGP pedia Build-Tools 36, então o projeto agora fixa o 37.0.0.

## 2.2 Teste 6 no Galaxy S8 (Android 9, WebView 131.0.6778.200)

Resultado em [test6-android.json](results/test6-android.json). SQLite nativo 3.50.1.

- **Controle, sem proteção:** rodaram 5 scripts do livro, todos alcançando a ponte do Capacitor; o armazenamento foi lido; o servidor-isca recebeu 21 requisições diferentes.
- **Protegido (CSP e sanitização):** os 6 capítulos abriram, nenhum script, armazenamento não lido, nenhuma requisição, e os botões e a ponte nativa funcionaram.
- **Só a CSP:** um teste sintético (quadro `blob:` injetado pelo DevTools, não o EPUB) teve script, imagem, `srcdoc` e `javascript:` bloqueados na página protegida; na página sem CSP os quatro saíram.
- **Limite:** no controle, o redirecionamento do capítulo 5 travou o leitor, então o capítulo `srcdoc` e o link `javascript:` do EPUB não foram exercitados ali.
- **Fragilidade encontrada:** quando o capítulo navega para fora (sem proteção), o paginador do foliate-js lança erros e entra em laço (`ResizeObserver`, mais de 15 mil linhas de log), com a área do livro em branco. A fase 1 precisa tratar um capítulo que se torne inacessível. Um laço de `ResizeObserver` também apareceu no modo protegido com um livro real (seção 2.4).

## 2.3 Teste 5 no Galaxy S8

Resultado em [test5-android.json](results/test5-android.json). Modo avião, gravação contínua, `am force-stop` no meio e reinício do aparelho.

- 841 marcas no banco, numeradas de 0 a 840 sem falhas; `integrity_check` ok; nenhuma marca sem item na fila de envio, nem o contrário.
- As 413 confirmações capturadas no log (marcas 427 a 839) estão todas no banco: **0 perdidas**. As marcas 0 a 426 foram gravadas antes de a captura do log ser reiniciada.
- Foi uma única rodada, com SQLite nativo em WAL e `synchronous=FULL`. Não testa queda de energia.

## 2.4 Teste 1 no Galaxy S8 (dois livros aprovados no celular; teste incompleto)

Resultado em [test1-android.json](results/test1-android.json). Dois livros pessoais, um em inglês e um em português, sem nenhum texto registrado.

| Origem das marcas | Inglês | Português |
|---|---|---|
| Feitas à mão pelo Murilo | 4 (2 entre parágrafos) | 0 |
| Automáticas no aparelho, com toque real (`adb`) | 3 | 5 |
| Automáticas no aparelho, seleção por script e botões do app | 15 | 17 |
| **Total (entre parágrafos)** | **22 (10)** | **22 (8)** |

- **No aparelho:** as 44 marcas têm o mesmo texto ("Verificar": 22 de 22 em cada livro) e o destaque desenhado na tela, em retrato, em paisagem e depois de encerrar e reabrir o app. Todas com item na fila de envio; os 841 registros do teste 5 continuam intactos.
- **Seleção por toque:** o menu do Android ("Copiar", "Selecionar tudo") apareceu sobre os botões do topo; nas telas capturadas não cobriu a barra Lápis / Post-it / Categoria. Nenhuma marca automática por toque abrangeu texto de dois parágrafos; isso foi feito à mão (2) e por script.
- **Não coberto:** terceiro EPUB, exportar e importar no tablet, tablet, mudança de fonte e margens no aparelho (o protótipo não tem esse controle; só foi testada no computador), e o conforto de seleção, que as marcas automáticas não avaliam.

- **Defeito encontrado e corrigido:** o app registrava `ResizeObserver loop completed with undelivered notifications` sem parar (mais de 10 mil vezes em 3 min), com cerca de 54% de um núcleo em uso.
  - **Causa (comprovada no aparelho e no Chrome do computador):** ao abrir outro livro, o app removia o leitor anterior sem chamar `close()`. O paginador do foliate-js continuava observando o `body` do iframe removido. O primeiro livro aberto não apresenta o problema; o segundo sim.
  - **Correção:** `disposeView()` fecha o leitor antes de removê-lo ([dispose.ts](../../../experiments/phase-0/reader/src/dispose.ts)), com teste de regressão (`npm run test:reopen`: 60 erros por segundo só removendo, 0 com a correção). O motor não foi alterado.
  - **No aparelho, APK novo** (SHA-256 `5c08b642…e973`): quatro aberturas seguidas sem nenhum erro, CPU parada com o livro aberto, 2 marcas e 841 registros preservados, integridade ok.
  - **Suposição:** que foi essa a sequência usada quando o defeito apareceu; o registro anterior não mostra quais livros foram abertos.
  - O laço do EPUB hostil sem proteção tem outro gatilho (o capítulo navega para fora) e continua em aberto para a fase 1. Os testes 5 e 6 no aparelho usaram o APK anterior; a mudança não toca banco, CSP nem sanitizador, e o teste 6 no computador continua passando, então não precisam ser repetidos.

## 3. Comprovado (só no contêiner)

- Âncoras estáveis entre layouts e recuperáveis quando o arquivo muda.
- Gravação atômica de marca e fila de envio, sobrevivendo a encerramento forçado, na web.
- Cada camada de isolamento do EPUB funciona sozinha no Chrome.
- O protocolo de sincronização mantém as cinco propriedades.
- Capítulo longo em pt-BR gerado com o eSpeak NG como programa separado (opção B da auditoria de licenças).
- Lápis e post-it em um toque, categoria em dois (lógica de tela, com ponte nativa simulada).

## 4. Não comprovado

- Em aparelho: marcações em livro real, player de áudio, menu nativo de seleção e tudo no tablet.
- Qualidade da voz. Precisão por palavra (só há concordância entre métodos).
- Desempenho no Ryzen. Bateria. Geração de áudio dentro da imagem do narrador.

## 5. Problemas encontrados

1. No modo rolagem, uma marca dentro de `<pre>` largo ficava fora da tela. Corrigido com quebra de linha; repetido com 1.800 de 1.800.
2. O plano atual de SQLite arrasta SQLCipher e uma biblioteca alfa ([ADR 0002](../../decisions/0002-sqlite-engine.md)).
3. O pacote `foliate-js` do npm é publicado por terceiros. Usar o commit oficial fixado.
4. Escapes em CSS furavam um filtro ingênuo de `url()`.
5. Sem Node 24, o npm instala em silêncio o Capacitor CLI 8. A versão foi fixada em 9.2.1.
6. O Android Studio 2022.3 instalado não precisou ser atualizado: a compilação pela linha de comando funcionou com a plataforma 37 do SDK e o JDK 21.
7. No Docker por snap com AppArmor, `no-new-privileges` impede o início dos contêineres. O padrão foi mantido; o ajuste é opcional, em `compose.snap-docker.yaml`.
8. O HLC com relógio muito atrasado pode perder a disputa de um campo simples (título, categoria) para uma edição mais antiga feita offline. Comentários não se perdem.

## 6. Alternativas avaliadas

Motor SQLite: quatro opções no [ADR 0002](../../decisions/0002-sqlite-engine.md). Isolamento: sandbox sozinho (insuficiente), CSP, sanitização. Âncora: só CFI (insuficiente) contra CFI com texto e contexto.

## 7. Consumo medido (contêiner)

| Item | Valor |
|---|---|
| Narração, 2 threads | 9,2 min para 21,9 min de áudio (fator 0,42, com outros testes rodando junto) |
| Narrador, pico de memória | 1.272 MB montando o capítulo inteiro em memória (limite de 2 GB no Compose) |
| Capítulo em AAC 64 kbps | 11 MB (cerca de 30 MB por hora) |
| Sincronização em contêiner, ociosa | 36 MB; PostgreSQL 62 MB |
| Imagens | sync 207 MB; postgres:18-alpine 449 MB |
| JavaScript do protótipo Android | 428 KB, sem minificar |

Ainda sem medida: bateria, abertura de EPUB no aparelho, memória do app.

## 8. Dependências

`npm audit`: zero vulnerabilidades nos três pacotes. Execução: MIT, ISC, BSD-3, Apache-2.0, 0BSD; MPL-2.0 no player de áudio; DOMPurify usado sob Apache-2.0. Nenhuma GPL no app ou no servidor. O narrador tem `phonemizer` (GPL-3.0) instalado pelo `kokoro-onnx`: não publicar a imagem.

TypeScript 7.1, Vitest 5.1, Elysia 1.4, Capacitor 9.2.1 (Gradle 9.8.2, AGP 9.4.1, compileSdk 37, minSdk 26), sqlite-wasm 3.55.

## 9. O que depende de você

| O quê | Tempo |
|---|---|
| Instalar o APK nos aparelhos (USB com depuração) | 0,5 h |
| Testes 1, 5 e 6 no celular e no tablet | 2–3 h |
| Teste 2 (60 min em cada aparelho) | 2,5 h |
| Ouvir o capítulo, as vozes e a comparação A/B e dar notas de 1 a 5 | 1 h |
| Marcar 234 palavras no kit | 2–3 h |
| Autorizar um contêiner temporário no Ryzen | 0,5 h |

## 10. Cronograma revisado

Restam na fase 0 cerca de **9 a 14 h suas**, mais 4 a 12 h de correções se algo falhar no aparelho, abaixo das 36–50 h previstas para a fase inteira. O seu ritmo semanal ainda não foi observado, então as fases seguintes mantêm as horas do plano, com a ordem nova:

| Fase | Horas |
|---|---|
| 1. Biblioteca e leitor | 90–130 |
| 2. Lápis, post-its e Caderno | 75–110 |
| 3. Servidor e sincronização | 85–125 |
| 4. Narração | 95–145 |
| 5. Edux e Obsidian | 45–70 |
| 6. Estabilidade e 1.0 | 45–70 |

## 11. Recomendação sobre a fase 1

**Ainda não começar.** O critério do plano é os testes 1, 5 e 6 passarem. O 5 e o 6 passaram no celular, e o maior risco (a CSP não alcançar conteúdo `blob:` na WebView) não se confirmou nesse aparelho. Faltam o 1 e o tablet. Os resultados não indicam motivo para mudar a arquitetura.
