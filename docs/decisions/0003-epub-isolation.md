# ADR 0003: isolamento do EPUB em duas camadas independentes

Data: 27/12/2026. Estado: aceito para a web; falta a WebView do Android.

- O foliate-js (commit `78914aef`) usa `sandbox="allow-same-origin allow-scripts"`. O sandbox sozinho não protege: no controle sem defesa, scripts do livro rodaram e leram o `localStorage` do app.
- A CSP e a sanitização (DOMPurify no evento `data` do foliate-js, mais limpeza de CSS) bloquearam, **cada uma sozinha**, todos os ataques do arquivo hostil no Chrome.
- As duas ficam sempre ligadas. O CSS precisa ter os escapes decodificados antes do filtro (`u\72l(` é `url(`).
- Limites do ZIP (`zip-limits.ts`) são verificados pelo diretório central. Falta limitar também durante a descompressão (fase 1).
- Blocos `<pre>` recebem `white-space: pre-wrap`: sem isso, uma marca ficava fora da tela no modo rolagem.
