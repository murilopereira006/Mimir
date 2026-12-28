# Fase 0: relatório

27/12/2026. **A fase 0 não está concluída.** Tudo que roda sem aparelho e sem ouvido humano foi feito. Nenhum teste foi executado em Android nem no Ryzen.

## 1. Situação dos sete testes

| Teste | Situação | Contêiner | Falta |
|---|---|---|---|
| 1. Marcações | **Pendente de aparelho** | 1.800 de 1.800 | Celular, tablet, troca entre os dois |
| 2. Áudio em segundo plano | **Não executado** | Só o protótipo | Tudo, no aparelho |
| 3. Narração em pt-BR | **Pendente de escuta e Ryzen** | Capítulo de 21,9 min gerado | Suas notas; medição no Ryzen |
| 4. Palavra por palavra | **Pendente de marcação humana** | Kit com 99 + 97 + 38 palavras | Você marcar; calcular |
| 5. Persistência offline | **Pendente de aparelho** (web passou) | 0 perdas em 30 encerramentos | Android; SQLite nativo |
| 6. Segurança do EPUB | **Pendente de aparelho** (web passou) | Ataques bloqueados | WebView do Android |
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

## 3. Comprovado (só no contêiner)

- Âncoras estáveis entre layouts e recuperáveis quando o arquivo muda.
- Gravação atômica de marca e fila de envio, sobrevivendo a encerramento forçado, na web.
- Cada camada de isolamento do EPUB funciona sozinha no Chrome.
- O protocolo de sincronização mantém as cinco propriedades.
- Capítulo longo em pt-BR gerado com o eSpeak NG como programa separado (opção B da auditoria de licenças).
- Lápis e post-it em um toque, categoria em dois (lógica de tela, com ponte nativa simulada).

## 4. Não comprovado

- Qualquer coisa em Android: compilação, plugin SQLite, player, CSP na WebView, menu nativo de seleção.
- Qualidade da voz. Precisão por palavra (só há concordância entre métodos).
- Desempenho no Ryzen. Bateria. Geração de áudio dentro da imagem do narrador.

## 5. Problemas encontrados

1. No modo rolagem, uma marca dentro de `<pre>` largo ficava fora da tela. Corrigido com quebra de linha; repetido com 1.800 de 1.800.
2. O plano atual de SQLite arrasta SQLCipher e uma biblioteca alfa ([ADR 0002](../../decisions/0002-sqlite-engine.md)).
3. O pacote `foliate-js` do npm é publicado por terceiros. Usar o commit oficial fixado.
4. Escapes em CSS furavam um filtro ingênuo de `url()`.
5. Sem Node 24, o npm instala em silêncio o Capacitor CLI 8. A versão foi fixada em 9.2.1.
6. Seu computador tem um Android Studio 2022.3 na pasta pessoal; o Capacitor 9 pede 2026.1.4. Para compilar pela linha de comando ele não precisa ser atualizado: bastam a plataforma 37 do SDK e o JDK 21 (ainda não testado).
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
| Instalar o SDK 37 (adiado por você) e compilar o protótipo | 1–3 h |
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

**Ainda não começar.** O critério do plano é os testes 1, 5 e 6 passarem, e os três dependem do aparelho. O maior risco é a CSP não alcançar o conteúdo `blob:` na WebView. O Node já foi atualizado (24.24.0). A instalação do SDK 37 foi adiada, então os testes em aparelho seguem pendentes. Quando ela for feita, o próximo passo é compilar o protótipo e rodar os testes 6, 5 e 1, nessa ordem. Os resultados na web não indicam motivo para mudar a arquitetura.
