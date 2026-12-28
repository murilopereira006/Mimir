# Fase 0: como reproduzir

Comece pelo [relatório](RELATORIO.md). Código em [`experiments/phase-0`](../../../experiments/phase-0), resultados em [`results`](results), testes preliminares em [`preliminary`](preliminary/README.md).

Nenhum texto ou áudio dos livros pessoais está no repositório. Os testes que usam livros recebem os caminhos por variável de ambiente.

## Ambiente usado

Contêiner de nuvem Linux 6.18, 4 vCPUs Intel Xeon 2,6 GHz, 16 GB. Node 22.24 (Node 24.24 para o Capacitor), Chrome 159, PostgreSQL 16.16 nos testes e 18 no Compose, Docker 29.10, Python 3.13, eSpeak NG 1.51. Versões das bibliotecas: os `package-lock.json` e `narration/requirements.txt`. **Não é o Ryzen nem um Android.**

## Comandos

A partir de `experiments/phase-0` (`npm ci && npm run check` confere lint e formato).

```bash
# Teste 7 (precisa de um PostgreSQL)
cd sync && npm ci && DATABASE_URL=postgres://... SYNC_RUNS=10000 npm test

# Testes 1, 5 e 6 (precisam do Google Chrome; CHROME=/caminho se necessário)
cd reader && npm ci && npm run fetch:foliate && npm test
EPUBS=a.epub,b.epub,c.epub npm run test:anchors
npm run test:security
npm run test:offline
npm run test:reopen

# Backend de prova em contêiner (só em 127.0.0.1)
cp .env.example .env   # troque a senha
docker compose up -d --build postgres sync && curl localhost:3000/health
docker compose down
```

**Docker instalado por snap:** com o AppArmor, a opção `no-new-privileges` impede qualquer processo de iniciar (`exec ...: operation not permitted`). Só nesse caso, acrescente o arquivo de ajuste, que retira essa única opção (as demais proteções continuam):

```bash
docker compose -f compose.yaml -f compose.snap-docker.yaml up -d --build postgres sync
```

Terceiro EPUB do teste 1: [accessible_epub_3](https://github.com/IDPF/epub3-samples/releases/download/20230704/accessible_epub_3.epub).

### Narração (testes 3 e 4)

Em `models/`: `kokoro-v1.0.onnx` e `voices-v1.0.bin` (releases de `thewh1teagle/kokoro-onnx`), `machado.zip` e `gutenberg.zip` (corpora do `nltk_data`). Hashes em [model-hashes.txt](results/model-hashes.txt).

Antes, crie o `.env` (o Compose o exige em qualquer comando) e as pastas; se o Docker as criar, ficam como `root` e o narrador não consegue gravar. No Docker por snap, acrescente os dois `-f` acima.

```bash
mkdir -p models out
docker compose --profile narration run --rm --build narrator      # capítulo de ~22 min
python narration/label_kit.py --model k-dur.onnx --voices voices-v1.0.bin \
  --corpus-pt machado.zip --corpus-en gutenberg.zip --out kit
python narration/score.py marcas-portugues.json results/tempos-portugues.json
```

A imagem do narrador foi **construída no computador do Murilo** (Docker 29.10 por snap; eSpeak NG 1.52.0, e não 1.51). Lá foram conferidos só as importações e o `--help`; nenhum áudio foi gerado nela. Os resultados dos testes 3 e 4 vêm dos scripts rodando direto no sistema da nuvem.

## Testes no celular e no tablet

O APK de debug já compila (ver a seção 2.1 do [relatório](RELATORIO.md)). Falta instalar nos aparelhos.

No computador: Node 24, JDK 21 (em `JAVA_HOME`), Android SDK (em `ANDROID_HOME`) com a plataforma 37 e o Build-Tools 37.0.0, e depuração USB ligada no aparelho. Não é preciso um Android Studio novo nem emulador.

```bash
cd reader && npm ci && npm run fetch:foliate && cd ../android-app && npm ci
# copie capitulo-20min-dora.m4a para android-app/audio/
npm run setup:android
(cd android && ./gradlew assembleDebug -Pandroid.builder.sdkDownload=false)
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

| Teste | Roteiro | Aprovado se |
|---|---|---|
| 1 | Abrir cada livro, fazer 20 marcas (várias atravessando parágrafos), girar, tocar "Verificar". "Exportar" no celular e "Importar" no tablet | Todas com o mesmo texto e visíveis |
| 2 | Tela "Áudio", "Iniciar", e o roteiro de 60 min do PHASE_0. "Anotar posição" após cada ação | Sem parada indevida e posição com erro de até 250 ms |
| 5 | `adb logcat \| grep CONFIRMED > confirmadas.log`; modo avião; "Gravar sem parar"; `adb shell am force-stop dev.mimir.phase0`; reiniciar o aparelho; "Verificar" | Total de marcas ≥ confirmadas, integridade ok, zero sem outbox |
| 6 | `node tools/make-hostile.mjs`, `node tools/canary.mjs`, `adb reverse tcp:9999 tcp:9999`. Abrir `hostile.epub` primeiro em "Controle sem CSP", folhear, "Ataques"; depois em "Protegido" | No controle há ataques; no protegido, nenhum script e nenhum `CANARY HIT` |

### Teste 2: roteiro de 60 min

Antes: carregar o aparelho, desligar o modo avião e manter a economia de bateria no padrão. Anotar a bateria no início e no fim.

| Minuto | Ação | Quem |
|---|---|---|
| 0 | "Iniciar" e bloquear a tela | à mão |
| 10 | Pausar e continuar pela tela bloqueada | à mão |
| 15 | Avançar e voltar 15 s | à mão |
| 20 | Alternar entre três apps | à mão |
| 25 | Mudar para 1,5× | à mão |
| 30 | Outro app toca áudio por 30 s | à mão |
| 40 | Conectar e desconectar um fone Bluetooth | à mão |
| 45 a 60 | Tela bloqueada, sem tocar no aparelho | ninguém |

Registrar, após cada ação, a posição informada pelo player contra o áudio real, e o atraso de saída. **Aprovado** se não houver parada indevida e o erro de posição ficar em até 250 ms. Falha que se resolve por configuração: corrigir e repetir. Falha do plugin: plugin próprio com Media3, +15 a 25 h.

**Registro passivo pelo cabo** (não controla a reprodução; grava estado e posição da sessão de mídia, bateria e linhas `AUDIO` do app), a partir de `experiments/phase-0`:

```bash
node tools/audio-log.mjs
```

Limites: o registro não mede o áudio que sai do fone, então a posição real e o atraso de saída dependem de ouvido ou de uma gravação externa. Se o cabo carregar o aparelho, a medida de bateria não vale (o campo `powered` indica). A leitura da sessão de mídia ainda não foi conferida com áudio tocando.

No teste 6, se o controle também não registrar nada, o teste é **inconclusivo**, não aprovado. Confira ainda em "Protegido" que os botões do app funcionam: a CSP não pode bloquear a ponte do Capacitor.

Registre modelo, versão do Android e da WebView de cada aparelho.
