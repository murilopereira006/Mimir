# ADR 0004: decisões de implementação da fase 1

Data: 29/12/2026. Estado: aplicado; Murilo ainda não revisou.

| Decisão | Motivo | Custo |
|---|---|---|
| npm workspaces | pnpm não está instalado na máquina; nenhuma ferramenta nova | Sem o isolamento estrito de dependências do pnpm |
| Folhas e diálogos com `<dialog>` nativo, sem Base UI | Foco, Esc e camada superior vêm do navegador; menos uma dependência | Componentes mais ricos terão de ser avaliados depois |
| Arquivos de livro, capa e ContentMap no OPFS, na web e no Android | Um só caminho de código; o banco guarda só metadados e progresso | No Android os arquivos ficam no armazenamento da WebView |
| Na web, sqlite-wasm com `opfs-sahpool` em um worker, uma aba por vez | Não exige cabeçalhos COOP/COEP | A segunda aba é recusada |
| No Android, plugin próprio sobre `androidx.sqlite` bundled | Segue o ADR 0002 | Código nativo para manter |
| foliate-js copiado no commit `78914aef`, atrás de um adaptador | Versão fixa e auditável; PDF, MOBI e FB2 substituídos por stubs | Atualização manual |
| CSP injetada só no build e app Android sem permissão `INTERNET` | Segunda e terceira barreira além da sanitização (ADR 0003) | A sincronização (fase 3) terá de pedir a permissão |
| `Object.groupBy` e `Map.groupBy` próprios quando faltam | O foliate-js os usa; sem eles nenhum livro era importado na WebView 113 | Remover quando o mínimo for WebView 117 |
| Voltar do Android tratado na `MainActivity` | Sem ele, o botão saía do app de dentro do leitor; evita a dependência `@capacitor/app` | Folhas abertas não fecham sozinhas com Voltar |
| Progresso por cobertura: trecho conta só após 25% do tempo esperado a 250 palavras/min (mínimo 2 s), avançando | Ir ao fim e voltar não pode mudar o progresso | Valores iniciais, a calibrar com uso real |
| Fontes só com o subconjunto latino; OpenDyslexic fora | Tamanho do app | Outros alfabetos usam a fonte do sistema |
