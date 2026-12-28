# Fase 0: evidências dos testes preliminares

Testes de 27/12/2026 (horário de Brasília) em um contêiner de nuvem com 4 vCPUs. **Nada foi medido em Android nem no Ryzen.** Conclusões em `../planejamento-v2/PHASE_0.md`. Não há texto nem áudio dos livros aqui.

## Onde está cada coisa

| Pasta | Conteúdo |
|---|---|
| `amostras/` | Não versionada: 4 MP3 de textos em domínio público (vozes Dora, Alex, Heart, Dora em espanhol). Ninguém os ouviu ainda |
| `scripts/` | Scripts originais dos testes |
| `evidencias/scripts-extra/` | `am.py` (amostras), `mem.py` (memória e threads), `t1.py`, `export.py` (exporta dados sem texto), `make_k_dur.py`, preview do app Android, geração do PDF |
| `evidencias/resultados/` | Logs e dados brutos |
| `evidencias/ambiente/` | Sistema, versões, `pip freeze`, `package.json` e lockfiles, SHA-256 dos modelos |
| `evidencias/app-audio-android/` | Código do app de teste de áudio |

## Resultados

| Arquivo | O que é |
|---|---|
| `marcas-6-configuracoes.log` | 200 marcas x 6 configurações: 1200/1200 |
| `marcas-200-sem-texto.json` | CFI, seção e tamanho de cada marca |
| `marcas-epub-alterado.log` | CFI e busca por texto em EPUB alterado |
| `memoria-threads.log` | Memória e velocidade com 1, 2 e 4 threads |
| `comparacao-palavra.log` | Kokoro x estie (palavras do livro omitidas) |
| `tempos-palavra-{pt,en}.csv` | Tempos de cada par de palavras, sem o texto |
| `tempos-frase-{pt,en}.csv` | Tempos de cada frase |

Os logs foram **gerados de novo em 28/12 (UTC)** com os mesmos scripts e arquivos, porque as saídas originais não tinham sido salvas. As marcas, a comparação por palavra e a memória deram os mesmos números (RTF variou na terceira casa).

## Como reproduzir

Os scripts usam caminhos fixos (`/tmp/work`, `/tmp/kok`, `/tmp/b`, `/mnt/user-data/uploads`). Ajuste-os antes. Os dois EPUBs são do Murilo e precisam ser fornecidos por ele.

1. **Marcas:** em `/tmp/work`, `npm ci` com `work.package-lock.json`; foliate-js no commit de `ambiente.txt` em `/tmp/work/foliate`; `node run.mjs`. Para o EPUB alterado: extrair o EPUB em português em `/tmp/b/ta`, `node recov.mjs span`, `node recov.mjs para`, `node run2.mjs`.
2. **Voz:** venv Python 3.13 com `pip-freeze-narrador.txt`. `kokoro-v1.0.onnx` e `voices-v1.0.bin` vêm das releases do GitHub de `thewh1teagle/kokoro-onnx` (conferir o SHA-256). `python make_k_dur.py kokoro-v1.0.onnx k-dur.onnx` recria o modelo com durações (reconstruído; o resultado tem o mesmo SHA-256). `python narr.py pt <capitulo.xhtml> pf_dora pt-br <maximo_de_palavras>` e `mem.py <threads>`.
3. **estie:** versão 0.1.3, com Node 24. `mk.py pt pt` monta o EPUB de entrada a partir de `map.json`; depois `estie` com o áudio e `--granularity word`; `cmp.py` compara.

## O que falta

- **Comandos digitados direto no terminal** não foram salvos: download do modelo, chamada exata do `estie` (a do passo 3 é uma descrição), o teste de deslocamento por codec (AAC, MP3, Opus: 0 ms no início e aos 110 s; cerca de +21 ms no fim do AAC) e a contagem de tamanhos por minuto. Para o codec não há script nem log.
- **Argumentos exatos do `narr.py`** (capítulo usado e limite de palavras) e o log da geração completa (pt: 317,8 s de áudio em 89,9 s; en: 379,8 s em 107,7 s, dois processos com 2 threads). Só restam esses números, anotados na sessão.
- **Áudio, mapas com texto, EPUBs gerados e emissões do estie:** deixados de fora porque contêm o texto ou o áudio dos livros.
- **Modelos** (`.onnx`, `voices.bin`): não copiados (cerca de 680 MB).
- **Testes 2, 5, 6 e 7:** não foram executados.

## App de teste de áudio (estado)

Nunca foi compilado nem instalado. A compilação Android no contêiner depende de `dl.google.com`, que o Murilo recusou liberar; deve ser feita no computador dele. O preview web falhava com "configure is not supported for web"; o último `src/app.js` ignora esse erro, mas o último preview ainda o mostrou. O `www/app.js` copiado corresponde ao `src/app.js` atual; não testei de novo. Para montar: `npm ci`, `npx esbuild src/app.js --bundle --outfile=www/app.js`, copiar `amostras/portugues-dora.mp3`, `portugues-alex.mp3` e `ingles-heart.mp3` para `www/`, e `npx cap sync android`.

> Nota da cópia no repositório: as amostras de áudio (`amostras/`) não são versionadas. Para gerá-las de novo, use `evidencias/scripts-extra/am.py` (dentro do `evidencias.tar.gz`), ajustando antes os caminhos fixos; requer os modelos do passo 2 e o `ffmpeg`. As outras pastas estão em `evidencias.tar.gz` (`tar -xzf evidencias.tar.gz`). A pasta `evidencias/app-audio-android/android` (gerada por `npx cap add android`) foi omitida.
