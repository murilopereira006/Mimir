# ADR 0006: decisões de implementação da fase 3

Data: 29/12/2026. Estado: aplicado; Murilo ainda não revisou.

| Decisão | Motivo | Custo |
|---|---|---|
| Uma tabela `items` no servidor por (usuário, entidade, chave), com versão por campo | Uma regra de mesclagem serve para todas as entidades | O PostgreSQL não valida as relações entre elas; a validação é do protocolo |
| Gatilhos SQLite anotam as colunas alteradas em `outbox` | A mudança e a fila entram na mesma transação, sem mudar os repositórios | Um gatilho por coluna a manter nas migrações |
| Ids derivados do conteúdo (`w:`, `e:`, `f:` + SHA-256) | O mesmo arquivo em dois aparelhos vira um livro só | A migração reescreve os ids da fase 2 |
| Conflito de comentário guarda as duas versões e pede escolha | Nada escrito é descartado | Uma tela a mais para o usuário |
| Apagar de vez é recusado se outro aparelho mudou o texto sem ser visto | Evita destruir texto que o usuário não leu | A marca volta à lixeira |
| Token de acesso opaco de 15 min conferido no banco; refresh rotativo | Revogar um aparelho vale na requisição seguinte | Uma consulta por requisição |
| Refresh em cookie HttpOnly na web e no Android Keystore no app | O token não fica no banco nem no web storage | Plugin nativo `MimirSecrets` |
| O app Android voltou a pedir `INTERNET`; HTTP sem TLS só para `localhost` | Conectar ao servidor do usuário | O app deixa de ser incapaz de rede |
| A CSP do app permite `connect-src https:`; o servidor manda uma mais estrita para a web | O endereço do servidor é escolhido pelo usuário | No Android a CSP não limita o destino |
| Arquivos endereçados por SHA-256, baixados quando o livro é aberto | Não ocupa o aparelho com livros não lidos | O primeiro abrir precisa do servidor |
| Contas criadas por linha de comando | Sem cadastro aberto e sem tela de administração | Administração só no terminal |
| Espera entre tentativas limitada a 1 min com o app na tela | Um servidor que volta é percebido logo | Mais tentativas com o servidor desligado |
| Restauração troca o `epoch` | Os aparelhos reenviam o que o backup não tinha | Um reenvio completo depois de restaurar |
